import { Server, Socket } from 'socket.io';
import {
  CITY_STYLES,
  CityStyle,
  DevCardType,
  GameState,
  HOUSE_STYLES,
  HouseStyle,
  MAP_DEFINITIONS,
  MapId,
  PLAYER_COLORS,
  PlayerColor,
  PlayerState,
  ResourceMap,
  ResourceType,
  RoomSettings,
  RoomSummary,
  TEAMS,
  TeamId,
  acceptTradeOffer,
  addLog,
  bankTrade,
  bankTradeBundle,
  buildBoat,
  buildCity,
  buildRoad,
  buildSettlement,
  buyDevCard,
  cancelTradeOffer,
  confirmTradeOffer,
  convertWildcard,
  createBalancedDiceDeck,
  createDevCardDeck,
  createTradeOffer,
  declineTradeOffer,
  discardCards,
  emptyResources,
  endTurn,
  forfeitPlayer,
  generateBoard,
  hasResources,
  moveRobber,
  pickGoldResources,
  placeSetupRoad,
  placeSetupSettlement,
  playDevCard,
  rollDice,
  sanitizeStateForPlayer,
  shareResourcesWithTeammate,
  shuffle,
  stealFromPlayer,
  totalResources,
} from '@catan/shared';
import { autoSkipTimeoutAction, stepBotIfNeeded } from './bot.js';
import { recordFinishedMatch, upsertPlayerProfile } from './db.js';
import { postMatchToDiscordWebhook } from './discord.js';

interface RoomContainer {
  state: GameState;
  devCardDeck: DevCardType[];
  balancedDiceDeck: Array<[number, number]>;
  socketToPlayer: Map<string, string>;
  spectators: Map<string, { playerId: string; name: string }>;
  recorded: boolean;
  botTimer?: NodeJS.Timeout;
  turnTimer?: NodeJS.Timeout;
  turnTimerKey?: string;
}

const BOT_NAMES = [
  'Captain Redbeard',
  'Lady Wheatfield',
  'Baron Brick',
  'Lord Ore',
  'Shepherd Sam',
  'Admiral Wood',
  'Duchess Gold',
];

export class RoomManager {
  private rooms = new Map<string, RoomContainer>(); // roomCode -> RoomContainer
  private discordChannelToRoom = new Map<string, string>(); // discordChannelId -> roomCode
  private io: Server;

  constructor(io: Server) {
    this.io = io;
  }

  private generateRoomCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    do {
      code = Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join(
        ''
      );
    } while (this.rooms.has(code));
    return code;
  }

  public getPublicRooms(): RoomSummary[] {
    const list: RoomSummary[] = [];
    for (const r of this.rooms.values()) {
      const host = r.state.players.find((p) => p.id === r.state.hostId);
      list.push({
        roomCode: r.state.roomCode,
        hostName: host?.name || 'Host',
        mapId: r.state.settings.mapId,
        playerCount: r.state.players.length,
        maxPlayers: r.state.settings.maxPlayers,
        spectatorCount: r.spectators.size,
        phase: r.state.phase,
        hasDiscordChannel: Boolean(r.state.discordChannelId),
      });
    }
    return list;
  }

  private createPlayer(
    id: string,
    name: string,
    color: PlayerColor,
    isBot = false,
    avatarUrl?: string
  ): PlayerState {
    return {
      id,
      name,
      avatarUrl,
      color,
      houseStyle: isBot
        ? HOUSE_STYLES[Math.floor(Math.random() * HOUSE_STYLES.length)].id
        : 'classic',
      cityStyle: isBot
        ? CITY_STYLES[Math.floor(Math.random() * CITY_STYLES.length)].id
        : 'castle',
      isBot,
      connected: true,
      ready: isBot,
      resources: emptyResources(),
      wildcards: 1,
      devCards: [],
      knightsPlayed: 0,
      settlementsLeft: 5,
      citiesLeft: 4,
      roadsLeft: 15,
      boatsLeft: 15,
      longestRoadLength: 0,
      hasLongestRoad: false,
      hasLargestArmy: false,
      victoryPoints: 0,
      secretVictoryPoints: 0,
    };
  }

  private nextAvailableColor(state: GameState): PlayerColor {
    const used = new Set(state.players.map((p) => p.color));
    return PLAYER_COLORS.find((c) => !used.has(c)) || 'red';
  }

  private broadcastState(room: RoomContainer, priorityPlayerId?: string) {
    room.state.spectatorCount = room.spectators.size;
    // Check if game just finished and hasn't been recorded yet
    if (room.state.phase === 'finished' && !room.recorded) {
      room.recorded = true;
      const record = recordFinishedMatch(room.state);
      if (record) {
        this.io.to(room.state.roomCode).emit('match_recorded', record);
        postMatchToDiscordWebhook(record).catch(() => {});
      }
    }

    // Update turn deadline BEFORE broadcasting so every client gets the exact countdown
    this.scheduleTurnTimerIfNeeded(room);

    // Send to the acting player FIRST so their own build/action updates with zero queue lag!
    if (priorityPlayerId) {
      for (const [socketId, playerId] of room.socketToPlayer.entries()) {
        if (playerId !== priorityPlayerId) continue;
        const sock = this.io.sockets.sockets.get(socketId);
        if (sock) {
          sock.emit('game_state', sanitizeStateForPlayer(room.state, playerId));
        }
      }
    }

    for (const [socketId, playerId] of room.socketToPlayer.entries()) {
      if (priorityPlayerId && playerId === priorityPlayerId) continue;
      const sock = this.io.sockets.sockets.get(socketId);
      if (sock) {
        sock.emit('game_state', sanitizeStateForPlayer(room.state, playerId));
      }
    }

    for (const socketId of room.spectators.keys()) {
      const sock = this.io.sockets.sockets.get(socketId);
      if (sock) {
        sock.emit('game_state', sanitizeStateForPlayer(room.state, '__spectator__'));
      }
    }

    this.scheduleBotTurnIfNeeded(room);
  }

  /** Adds extra time (e.g. +15s on a trade) to the active turn timer and reschedules timeout cleanly */
  private extendTurnTimer(room: RoomContainer, extraSeconds = 15) {
    if (
      room.state.phase !== 'main' ||
      !room.state.turnDeadline ||
      room.state.settings.turnTimerSeconds <= 0
    ) {
      return;
    }
    const now = Date.now();
    const nextDeadline = Math.max(now, room.state.turnDeadline) + extraSeconds * 1000;
    room.state.turnDeadline = nextDeadline;
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = undefined;
    }
    const remainingMs = Math.max(1000, nextDeadline - now);
    room.turnTimer = setTimeout(() => {
      if (!this.rooms.has(room.state.roomCode)) return;
      room.turnTimer = undefined;
      room.turnTimerKey = undefined;
      const acted = autoSkipTimeoutAction(room.state, room.balancedDiceDeck);
      if (acted) {
        this.broadcastState(room);
      }
    }, remainingMs);
  }

  private scheduleTurnTimerIfNeeded(room: RoomContainer) {
    const sec = room.state.settings.turnTimerSeconds;
    const isRollPhase = room.state.phase === 'roll';
    const isRobberPhase =
      room.state.phase === 'robber_move' || room.state.phase === 'robber_steal';

    if (
      room.state.phase === 'lobby' ||
      room.state.phase === 'finished' ||
      (!isRollPhase && sec <= 0)
    ) {
      if (room.turnTimer) {
        clearTimeout(room.turnTimer);
        room.turnTimer = undefined;
      }
      room.turnTimerKey = undefined;
      room.state.turnDeadline = undefined;
      return;
    }

    const key = `${room.state.phase}:${room.state.currentPlayerIndex}:${room.state.setupStep}:${room.state.turnNumber}:${Object.keys(room.state.pendingDiscards).join(',')}:${Object.keys(room.state.pendingGoldPicks).join(',')}`;
    if (room.turnTimerKey === key && room.state.turnDeadline && room.state.turnDeadline > Date.now()) {
      return; // Timer already running for this exact turn/phase
    }

    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = undefined;
    }

    room.turnTimerKey = key;
    // Roll phase: snappy 5-second window before auto-rolling!
    // Robber placement/steal: extra generous time (at least 90s / +30s over normal turn)
    const phaseSeconds = isRollPhase
      ? 5
      : isRobberPhase
      ? Math.max(sec + 30, 90)
      : sec;
    const durationMs = phaseSeconds * 1000;
    room.state.turnDeadline = Date.now() + durationMs;

    room.turnTimer = setTimeout(() => {
      if (!this.rooms.has(room.state.roomCode)) return;
      room.turnTimer = undefined;
      room.turnTimerKey = undefined;
      const acted = autoSkipTimeoutAction(room.state, room.balancedDiceDeck);
      if (acted) {
        this.broadcastState(room);
      }
    }, durationMs);
  }

  private scheduleBotTurnIfNeeded(room: RoomContainer) {
    if (room.botTimer) {
      clearTimeout(room.botTimer);
      room.botTimer = undefined;
    }
    if (room.state.phase === 'lobby' || room.state.phase === 'finished') return;

    const current = room.state.players[room.state.currentPlayerIndex];
    const botNeedsDiscard =
      room.state.phase === 'discard' &&
      Object.keys(room.state.pendingDiscards).some((pid) =>
        room.state.players.find((p) => p.id === pid && p.isBot)
      );
    const botNeedsGold =
      room.state.phase === 'gold_pick' &&
      Object.keys(room.state.pendingGoldPicks).some((pid) =>
        room.state.players.find((p) => p.id === pid && p.isBot)
      );

    if (current?.isBot || botNeedsDiscard || botNeedsGold) {
      room.botTimer = setTimeout(() => {
        const acted = stepBotIfNeeded(room.state, room.devCardDeck, room.balancedDiceDeck);
        if (acted) {
          this.broadcastState(room);
        }
      }, 650);
    }
  }

  public registerSocket(socket: Socket) {
    let currentRoomCode: string | null = null;
    let currentPlayerId: string | null = null;

    const getRoom = (): RoomContainer | null => {
      if (!currentRoomCode) return null;
      return this.rooms.get(currentRoomCode) || null;
    };

    const sendError = (msg: string) => {
      socket.emit('error_message', msg);
    };

    socket.on('list_rooms', () => {
      socket.emit('rooms_list', this.getPublicRooms());
    });

    socket.on(
      'check_discord_channel',
      (payload: { discordChannelId: string; playerId: string; name: string; avatarUrl?: string }) => {
        const existingCode = this.discordChannelToRoom.get(payload.discordChannelId);
        if (!existingCode) return;
        const room = this.rooms.get(existingCode);
        if (!room || room.state.phase === 'finished') {
          this.discordChannelToRoom.delete(payload.discordChannelId);
          return;
        }
        // If room is in lobby and has space (or player is already in it), auto-join; else auto-spectate!
        const alreadyIn = room.state.players.some((p) => p.id === payload.playerId);
        if (
          alreadyIn ||
          (room.state.phase === 'lobby' && room.state.players.length < room.state.settings.maxPlayers)
        ) {
          socket.emit('auto_join_code', existingCode);
        } else {
          // Auto-spectate ongoing voice channel match
          currentRoomCode = existingCode;
          currentPlayerId = payload.playerId;
          room.spectators.set(socket.id, { playerId: payload.playerId, name: payload.name });
          socket.join(existingCode);
          this.broadcastState(room);
        }
      }
    );

    socket.on('rename_player', (newName: string) => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      const clean = newName.trim().slice(0, 20);
      if (!clean) return;
      const p = room.state.players.find((pl) => pl.id === currentPlayerId);
      if (p) {
        p.name = clean;
        upsertPlayerProfile(p.id, clean, p.avatarUrl, p.id.startsWith('discord:'));
        this.broadcastState(room);
        this.io.emit('rooms_list', this.getPublicRooms());
      }
    });

    socket.on(
      'create_room',
      (payload: {
        playerId: string;
        name: string;
        avatarUrl?: string;
        mapId?: MapId;
        discordChannelId?: string;
        groupId?: string;
        groupName?: string;
      }) => {
        const { playerId, name, avatarUrl, discordChannelId, groupId, groupName } = payload;
        const mapId: MapId = payload.mapId || 'classic';
        const mapDef = MAP_DEFINITIONS[mapId] || MAP_DEFINITIONS.classic;

        // If joining from a Discord voice channel that already has an active (non-finished) room, join it!
        if (discordChannelId && this.discordChannelToRoom.has(discordChannelId)) {
          const existingCode = this.discordChannelToRoom.get(discordChannelId)!;
          const existingRoom = this.rooms.get(existingCode);
          if (existingRoom && existingRoom.state.phase !== 'finished') {
            socket.emit('auto_join_code', existingCode);
            return;
          }
          this.discordChannelToRoom.delete(discordChannelId);
        }

        upsertPlayerProfile(playerId, name, avatarUrl, playerId.startsWith('discord:'));

        const roomCode = this.generateRoomCode();
        const settings: RoomSettings = {
          mapId,
          maxPlayers: Math.min(8, Math.max(4, mapDef.maxPlayers)),
          vpToWin: mapDef.defaultVpToWin,
          turnTimerSeconds: 60,
          friendlyRobber: false,
          balancedDice: false,
          goldTiles: mapId === 'gold_rush',
          largeMap: false,
          teamsEnabled: false,
          discardLimit: mapDef.maxPlayers > 4 ? 9 : 7,
        };

        const hostPlayer = this.createPlayer(playerId, name, 'red', false, avatarUrl);
        hostPlayer.team = 'A';
        const state: GameState = {
          roomId: `room_${Date.now()}`,
          roomCode,
          hostId: playerId,
          discordChannelId,
          groupId: groupId || 'global',
          groupName: groupName || 'Global',
          settings,
          phase: 'lobby',
          turnNumber: 0,
          currentPlayerIndex: 0,
          setupStep: 'settlement',
          lastPlacedSettlementVertexId: null,
          dice: null,
          diceHistory: { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 },
          totalRolls: 0,
          playedDevCardThisTurn: false,
          roadBuildingRemaining: 0,
          pendingDiscards: {},
          pendingGoldPicks: {},
          stealCandidates: [],
          players: [hostPlayer],
          board: null,
          previewBoard: generateBoard(mapId, {
            goldTiles: settings.goldTiles,
            largeMap: settings.largeMap,
          }),
          devCardDeckCount: 25,
          activeTrades: [],
          logs: [],
          winnerId: null,
          spectatorCount: 0,
          turnStartedAt: Date.now(),
          createdAt: Date.now(),
        };

        addLog(state, `${name} created room ${roomCode}.`, 'system', hostPlayer);

        const room: RoomContainer = {
          state,
          devCardDeck: [],
          balancedDiceDeck: createBalancedDiceDeck(),
          socketToPlayer: new Map([[socket.id, playerId]]),
          spectators: new Map(),
          recorded: false,
        };

        this.rooms.set(roomCode, room);
        if (discordChannelId) {
          this.discordChannelToRoom.set(discordChannelId, roomCode);
        }

        currentRoomCode = roomCode;
        currentPlayerId = playerId;
        socket.join(roomCode);
        this.broadcastState(room);
        this.io.emit('rooms_list', this.getPublicRooms());
      }
    );

    socket.on(
      'spectate_room',
      (payload: { roomCode: string; playerId: string; name: string }) => {
        const code = payload.roomCode.trim().toUpperCase();
        const room = this.rooms.get(code);
        if (!room) {
          sendError(`Room "${code}" not found.`);
          return;
        }
        if (room.state.phase === 'finished') {
          sendError(`Match "${code}" has already ended.`);
          return;
        }
        currentRoomCode = code;
        currentPlayerId = payload.playerId;
        room.spectators.set(socket.id, { playerId: payload.playerId, name: payload.name });
        socket.join(code);
        addLog(room.state, `${payload.name} started spectating.`, 'system');
        this.broadcastState(room);
        this.io.emit('rooms_list', this.getPublicRooms());
      }
    );

    socket.on(
      'join_room',
      (payload: { roomCode: string; playerId: string; name: string; avatarUrl?: string }) => {
        const code = payload.roomCode.trim().toUpperCase();
        const room = this.rooms.get(code);
        if (!room) {
          sendError(`Room "${code}" not found.`);
          return;
        }
        if (room.state.phase === 'finished') {
          sendError(`Match "${code}" has already ended.`);
          return;
        }

        upsertPlayerProfile(
          payload.playerId,
          payload.name,
          payload.avatarUrl,
          payload.playerId.startsWith('discord:')
        );

        const existing = room.state.players.find((p) => p.id === payload.playerId);
        if (existing) {
          const wasOffline = !existing.connected;
          existing.connected = true;
          existing.name = payload.name;
          if (payload.avatarUrl) existing.avatarUrl = payload.avatarUrl;
          if (wasOffline && room.state.phase !== 'lobby') {
            addLog(room.state, `🔄 ${existing.name} reconnected to the match!`, 'system', existing);
          }
        } else {
          if (room.state.phase !== 'lobby') {
            sendError('Game has already started.');
            return;
          }
          if (room.state.players.length >= room.state.settings.maxPlayers) {
            sendError('Room is full.');
            return;
          }
          const color = this.nextAvailableColor(room.state);
          const p = this.createPlayer(
            payload.playerId,
            payload.name,
            color,
            false,
            payload.avatarUrl
          );
          p.team = room.state.players.length % 2 === 0 ? 'A' : 'B';
          room.state.players.push(p);
          addLog(room.state, `${payload.name} joined the room.`, 'system', p);
        }

        currentRoomCode = code;
        currentPlayerId = payload.playerId;
        room.socketToPlayer.set(socket.id, payload.playerId);
        socket.join(code);
        this.broadcastState(room);
        this.io.emit('rooms_list', this.getPublicRooms());
      }
    );

    socket.on('update_settings', (partial: Partial<RoomSettings>) => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      if (room.state.hostId !== currentPlayerId || room.state.phase !== 'lobby') return;

      const next: RoomSettings = { ...room.state.settings, ...partial };
      if (partial.mapId && MAP_DEFINITIONS[partial.mapId]) {
        const def = MAP_DEFINITIONS[partial.mapId];
        next.maxPlayers = Math.min(8, Math.max(room.state.players.length, def.maxPlayers));
        next.vpToWin = def.defaultVpToWin;
        next.discardLimit = next.maxPlayers > 4 ? 9 : 7;
      }
      if (partial.teamsEnabled) {
        room.state.players.forEach((p, idx) => {
          if (!p.team) p.team = idx % 2 === 0 ? 'A' : 'B';
        });
      }
      const mapChanged =
        partial.mapId !== undefined ||
        partial.largeMap !== undefined ||
        partial.goldTiles !== undefined;
      room.state.settings = next;
      if (mapChanged || !room.state.previewBoard) {
        room.state.previewBoard = generateBoard(next.mapId, {
          goldTiles: next.goldTiles,
          largeMap: next.largeMap,
        });
      }
      this.broadcastState(room);
      this.io.emit('rooms_list', this.getPublicRooms());
    });

    socket.on('shuffle_preview', () => {
      const room = getRoom();
      if (!room || !currentPlayerId || room.state.phase !== 'lobby') return;
      room.state.previewBoard = generateBoard(room.state.settings.mapId, {
        goldTiles: room.state.settings.goldTiles,
        largeMap: room.state.settings.largeMap,
      });
      this.broadcastState(room);
    });

    socket.on('change_color', (color: PlayerColor) => {
      const room = getRoom();
      if (!room || !currentPlayerId || room.state.phase !== 'lobby') return;
      if (room.state.players.some((p) => p.color === color && p.id !== currentPlayerId)) return;
      const p = room.state.players.find((pl) => pl.id === currentPlayerId);
      if (p) {
        p.color = color;
        this.broadcastState(room);
      }
    });

    socket.on(
      'change_styles',
      (payload: { houseStyle?: HouseStyle; cityStyle?: CityStyle }) => {
        const room = getRoom();
        if (!room || !currentPlayerId) return;
        const p = room.state.players.find((pl) => pl.id === currentPlayerId);
        if (!p) return;
        if (payload.houseStyle && HOUSE_STYLES.some((s) => s.id === payload.houseStyle)) {
          p.houseStyle = payload.houseStyle;
        }
        if (payload.cityStyle && CITY_STYLES.some((s) => s.id === payload.cityStyle)) {
          p.cityStyle = payload.cityStyle;
        }
        this.broadcastState(room);
      }
    );

    socket.on('change_team', (payload: { playerId?: string; team: TeamId }) => {
      const room = getRoom();
      if (!room || !currentPlayerId || room.state.phase !== 'lobby') return;
      if (!TEAMS.some((t) => t.id === payload.team)) return;
      const targetId = payload.playerId || currentPlayerId;
      // Players can change their own team; Host can change anyone's team (including bots)
      if (targetId !== currentPlayerId && room.state.hostId !== currentPlayerId) return;
      const p = room.state.players.find((pl) => pl.id === targetId);
      if (p) {
        p.team = payload.team;
        this.broadcastState(room);
      }
    });

    socket.on('add_bot', () => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      if (room.state.hostId !== currentPlayerId || room.state.phase !== 'lobby') return;
      if (room.state.players.length >= room.state.settings.maxPlayers) {
        sendError('Room is full.');
        return;
      }
      const usedNames = new Set(room.state.players.map((p) => p.name));
      const botName =
        BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot ${room.state.players.length + 1}`;
      const botId = `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const color = this.nextAvailableColor(room.state);
      const bot = this.createPlayer(botId, botName, color, true);
      bot.team = room.state.players.length % 2 === 0 ? 'A' : 'B';
      room.state.players.push(bot);
      addLog(room.state, `${botName} (AI) joined the table.`, 'system', bot);
      this.broadcastState(room);
      this.io.emit('rooms_list', this.getPublicRooms());
    });

    socket.on('remove_player', (targetId: string) => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      if (room.state.hostId !== currentPlayerId || room.state.phase !== 'lobby') return;
      if (targetId === room.state.hostId) return;
      room.state.players = room.state.players.filter((p) => p.id !== targetId);
      this.broadcastState(room);
      this.io.emit('rooms_list', this.getPublicRooms());
    });

    const launchMatch = (room: RoomContainer) => {
      room.state.players = shuffle(room.state.players);
      for (const p of room.state.players) {
        p.wildcards = 1;
        p.ready = true;
      }
      room.state.board =
        room.state.previewBoard ||
        generateBoard(room.state.settings.mapId, {
          goldTiles: Boolean(room.state.settings.goldTiles),
          largeMap: Boolean(room.state.settings.largeMap),
        });
      room.state.previewBoard = null;
      room.devCardDeck = createDevCardDeck(room.state.players.length);
      room.balancedDiceDeck = createBalancedDiceDeck();
      room.state.devCardDeckCount = room.devCardDeck.length;
      room.state.phase = 'setup_forward';
      room.state.currentPlayerIndex = 0;
      room.state.setupStep = 'settlement';
      room.state.turnNumber = 0;
      room.state.dice = null;
      room.state.diceHistory = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 };
      room.state.totalRolls = 0;
      room.state.winnerId = null;
      room.state.winnerTeam = null;
      room.recorded = false;

      const mapName = MAP_DEFINITIONS[room.state.settings.mapId].name;
      addLog(
        room.state,
        `Game started on ${mapName}! First to ${room.state.settings.vpToWin} VP wins.`,
        'system'
      );
      this.broadcastState(room);
      this.io.emit('rooms_list', this.getPublicRooms());
    };

    socket.on('toggle_ready', () => {
      const room = getRoom();
      if (!room || !currentPlayerId || room.state.phase !== 'lobby') return;
      const p = room.state.players.find((pl) => pl.id === currentPlayerId);
      if (!p || p.isBot) return;
      p.ready = !p.ready;
      addLog(
        room.state,
        p.ready ? `✅ ${p.name} is ready!` : `${p.name} is no longer ready.`,
        'system',
        p
      );
      if (
        room.state.players.length >= 2 &&
        room.state.players.every((pl) => pl.isBot || pl.ready)
      ) {
        launchMatch(room);
        return;
      }
      this.broadcastState(room);
    });

    socket.on('start_game', () => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      if (room.state.hostId !== currentPlayerId || room.state.phase !== 'lobby') return;
      if (room.state.players.length < 2) {
        sendError('Need at least 2 players (you can add an AI Bot!).');
        return;
      }
      const unready = room.state.players.filter(
        (p) => !p.isBot && p.id !== currentPlayerId && !p.ready
      );
      if (unready.length > 0) {
        sendError(`Waiting for ${unready.map((p) => p.name).join(', ')} to click "I'm Ready"!`);
        return;
      }

      launchMatch(room);
    });

    socket.on('rematch', () => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      if (room.state.hostId !== currentPlayerId) return;

      for (const p of room.state.players) {
        p.resources = emptyResources();
        p.wildcards = 1;
        p.ready = p.isBot;
        p.devCards = [];
        p.knightsPlayed = 0;
        p.settlementsLeft = 5;
        p.citiesLeft = 4;
        p.roadsLeft = 15;
        p.boatsLeft = 15;
        p.longestRoadLength = 0;
        p.hasLongestRoad = false;
        p.hasLargestArmy = false;
        p.victoryPoints = 0;
        p.secretVictoryPoints = 0;
        p.forfeited = false;
      }
      room.state.phase = 'lobby';
      room.state.board = null;
      room.state.previewBoard = generateBoard(room.state.settings.mapId, {
        goldTiles: room.state.settings.goldTiles,
        largeMap: room.state.settings.largeMap,
      });
      room.state.winnerId = null;
      room.state.winnerTeam = null;
      room.state.activeTrades = [];
      room.state.dice = null;
      room.state.diceHistory = { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 };
      room.state.totalRolls = 0;
      room.recorded = false;
      addLog(room.state, 'Returned to lobby for a rematch!', 'system');
      this.broadcastState(room);
      this.io.emit('rooms_list', this.getPublicRooms());
    });

    // --- GAMEPLAY ACTIONS ---
    const runAction = (
      fn: (room: RoomContainer, pid: string) => { ok: boolean; error?: string },
      opts?: { extendTimerSeconds?: number; allowForfeited?: boolean }
    ) => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      const actor = room.state.players.find((p) => p.id === currentPlayerId);
      if (!opts?.allowForfeited && actor?.forfeited) {
        sendError('You have forfeited this match and cannot play.');
        return;
      }
      const res = fn(room, currentPlayerId);
      if (!res.ok) {
        sendError(res.error || 'Action failed');
      } else {
        if (opts?.extendTimerSeconds) {
          this.extendTurnTimer(room, opts.extendTimerSeconds);
        }
        this.broadcastState(room, currentPlayerId);
      }
    };

    socket.on('place_setup_settlement', (vertexId: string) =>
      runAction((r, pid) => placeSetupSettlement(r.state, pid, vertexId))
    );
    socket.on('place_setup_road', (edgeId: string) =>
      runAction((r, pid) => placeSetupRoad(r.state, pid, edgeId))
    );
    socket.on('roll_dice', () =>
      runAction((r, pid) => rollDice(r.state, pid, r.balancedDiceDeck))
    );
    socket.on('discard_cards', (cards: Partial<ResourceMap>) =>
      runAction((r, pid) => discardCards(r.state, pid, cards))
    );
    socket.on('pick_gold', (picks: Partial<ResourceMap>) =>
      runAction((r, pid) => pickGoldResources(r.state, pid, picks))
    );
    socket.on('move_robber', (hexId: string) =>
      runAction((r, pid) => moveRobber(r.state, pid, hexId))
    );
    socket.on('steal_from', (targetId: string) =>
      runAction((r, pid) => stealFromPlayer(r.state, pid, targetId))
    );
    socket.on('build_road', (edgeId: string) =>
      runAction((r, pid) => buildRoad(r.state, pid, edgeId))
    );
    socket.on('build_boat', (edgeId: string) =>
      runAction((r, pid) => buildBoat(r.state, pid, edgeId))
    );
    socket.on('share_team_resources', (payload: { toPlayerId: string; cards: Partial<ResourceMap> }) =>
      runAction((r, pid) =>
        shareResourcesWithTeammate(r.state, pid, payload.toPlayerId, payload.cards)
      )
    );
    socket.on('build_settlement', (vertexId: string) =>
      runAction((r, pid) => buildSettlement(r.state, pid, vertexId))
    );
    socket.on('build_city', (vertexId: string) =>
      runAction((r, pid) => buildCity(r.state, pid, vertexId))
    );
    socket.on('buy_dev_card', () =>
      runAction((r, pid) => buyDevCard(r.state, pid, r.devCardDeck))
    );
    socket.on(
      'play_dev_card',
      (payload: {
        cardType: Exclude<DevCardType, 'victory_point'>;
        resource?: ResourceType;
        r1?: ResourceType;
        r2?: ResourceType;
      }) => runAction((r, pid) => playDevCard(r.state, pid, payload.cardType, payload))
    );
    socket.on('bank_trade', (payload: { give: ResourceType; receive: ResourceType }) =>
      runAction((r, pid) => bankTrade(r.state, pid, payload.give, payload.receive), {
        extendTimerSeconds: 15,
      })
    );
    socket.on(
      'bank_trade_bundle',
      (payload: { offering: ResourceMap; requesting: ResourceMap }) =>
        runAction((r, pid) => bankTradeBundle(r.state, pid, payload.offering, payload.requesting), {
          extendTimerSeconds: 15,
        })
    );
    socket.on(
      'create_trade',
      (payload: {
        offering: ResourceMap;
        requesting: ResourceMap;
        toPlayerId?: string | null;
        offeringAny?: number;
        requestingAny?: number;
      }) => {
        const room = getRoom();
        if (!room || !currentPlayerId) return;
        const actor = room.state.players.find((p) => p.id === currentPlayerId);
        if (actor?.forfeited) {
          sendError('You have forfeited this match and cannot play.');
          return;
        }
        const res = createTradeOffer(
          room.state,
          currentPlayerId,
          payload.offering,
          payload.requesting,
          payload.toPlayerId || null,
          payload.offeringAny || 0,
          payload.requestingAny || 0
        );
        if (!res.ok) {
          sendError(res.error || 'Trade failed');
          return;
        }
        this.extendTurnTimer(room, 15);
        this.broadcastState(room, currentPlayerId);

        // Let AI bots evaluate concrete trade offers after a short natural delay (just like Colonist.io!)
        const createdOffer = room.state.activeTrades[room.state.activeTrades.length - 1];
        if (createdOffer && !createdOffer.offeringAny && !createdOffer.requestingAny) {
          setTimeout(() => {
            const liveOffer = room.state.activeTrades.find((t) => t.id === createdOffer.id);
            if (!liveOffer || room.state.phase !== 'main') return;
            let changed = false;
            for (const bot of room.state.players) {
              if (!bot.isBot || bot.id === liveOffer.fromPlayerId) continue;
              if (liveOffer.toPlayerId && liveOffer.toPlayerId !== bot.id) continue;
              const canAfford = hasResources(bot, liveOffer.requesting);
              const fair = totalResources(liveOffer.offering) >= totalResources(liveOffer.requesting);
              if (canAfford && fair && Math.random() < 0.7) {
                acceptTradeOffer(room.state, bot.id, liveOffer.id);
              } else {
                declineTradeOffer(room.state, bot.id, liveOffer.id);
              }
              changed = true;
            }
            if (changed) this.broadcastState(room);
          }, 700);
        }
      }
    );
    socket.on('accept_trade', (tradeId: string) =>
      runAction((r, pid) => acceptTradeOffer(r.state, pid, tradeId), { extendTimerSeconds: 15 })
    );
    socket.on('confirm_trade', (payload: { tradeId: string; partnerId: string }) =>
      runAction((r, pid) => confirmTradeOffer(r.state, pid, payload.tradeId, payload.partnerId), {
        extendTimerSeconds: 15,
      })
    );
    socket.on('decline_trade', (tradeId: string) =>
      runAction((r, pid) => declineTradeOffer(r.state, pid, tradeId))
    );
    socket.on('cancel_trade', (tradeId: string) =>
      runAction((r, pid) => cancelTradeOffer(r.state, pid, tradeId))
    );
    socket.on('end_turn', () => runAction((r, pid) => endTurn(r.state, pid)));
    socket.on('forfeit_game', (payload?: { recipientId?: string | null }) =>
      runAction((r, pid) => forfeitPlayer(r.state, pid, payload?.recipientId))
    );
    socket.on('convert_wildcard', (resource: ResourceType) =>
      runAction((r, pid) => convertWildcard(r.state, pid, resource))
    );

    // Live multiplayer pointer pen drawing on the board
    socket.on(
      'board_draw_stroke',
      (stroke: { id: string; color: string; points: Array<{ x: number; y: number }> }) => {
        const room = getRoom();
        if (!room || !currentPlayerId || !Array.isArray(stroke?.points) || stroke.points.length < 2) {
          return;
        }
        const player = room.state.players.find((p) => p.id === currentPlayerId);
        const spec = room.spectators.get(socket.id);
        const cleanPoints = stroke.points
          .slice(0, 200)
          .map((pt) => ({ x: Math.round(pt.x * 10) / 10, y: Math.round(pt.y * 10) / 10 }));
        this.io.to(room.state.roomCode).emit('board_draw_stroke', {
          id: stroke.id || `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: currentPlayerId,
          playerName: player?.name || spec?.name || 'Player',
          color: stroke.color || '#fde047',
          points: cleanPoints,
          createdAt: Date.now(),
        });
      }
    );

    socket.on('clear_drawings', () => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      this.io.to(room.state.roomCode).emit('clear_drawings');
    });

    socket.on('send_chat', (text: string) => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      const clean = text.trim().slice(0, 240);
      if (!clean) return;
      const player = room.state.players.find((p) => p.id === currentPlayerId);
      if (player) {
        addLog(room.state, clean, 'chat', player);
      } else {
        const spec = room.spectators.get(socket.id);
        room.state.logs.push({
          id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
          playerId: currentPlayerId,
          playerName: `${spec?.name || 'Spectator'} (Spectator)`,
          message: clean,
          kind: 'chat',
        });
      }
      this.broadcastState(room);
    });

    socket.on('leave_room', () => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      socket.leave(room.state.roomCode);
      if (room.spectators.has(socket.id)) {
        room.spectators.delete(socket.id);
        currentRoomCode = null;
        this.broadcastState(room);
        this.io.emit('rooms_list', this.getPublicRooms());
        return;
      }
      room.socketToPlayer.delete(socket.id);
      if (room.state.phase === 'lobby') {
        room.state.players = room.state.players.filter((p) => p.id !== currentPlayerId);
        if (room.state.players.filter((p) => !p.isBot).length === 0) {
          if (room.botTimer) clearTimeout(room.botTimer);
          if (room.turnTimer) clearTimeout(room.turnTimer);
          this.rooms.delete(room.state.roomCode);
        } else {
          if (room.state.hostId === currentPlayerId) {
            const nextHost = room.state.players.find((p) => !p.isBot);
            if (nextHost) room.state.hostId = nextHost.id;
          }
          this.broadcastState(room);
        }
      } else {
        const p = room.state.players.find((pl) => pl.id === currentPlayerId);
        if (p) p.connected = false;
        this.broadcastState(room);
      }
      currentRoomCode = null;
      this.io.emit('rooms_list', this.getPublicRooms());
    });

    socket.on('disconnect', () => {
      const room = getRoom();
      if (!room || !currentPlayerId) return;
      if (room.spectators.has(socket.id)) {
        room.spectators.delete(socket.id);
        this.broadcastState(room);
        this.io.emit('rooms_list', this.getPublicRooms());
        return;
      }
      room.socketToPlayer.delete(socket.id);
      const stillConnected = Array.from(room.socketToPlayer.values()).includes(currentPlayerId);
      if (!stillConnected) {
        const p = room.state.players.find((pl) => pl.id === currentPlayerId);
        if (p) p.connected = false;
        this.broadcastState(room);
      }
    });
  }
}

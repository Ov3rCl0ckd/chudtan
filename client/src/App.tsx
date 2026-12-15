import { useEffect, useState } from 'react';
import {
  DevCardType,
  DrawStroke,
  GameState,
  MapId,
  MatchRecord,
  PlayerColor,
  ResourceMap,
  ResourceType,
  RoomSettings,
  RoomSummary,
} from '@catan/shared';
import { getSocket, apiUrl } from './lib/socket';
import { getLocalIdentity, initIdentity, saveLocalName, UserIdentity } from './lib/discord';
import { Lobby } from './components/Lobby';
import { GameView } from './components/GameView';
import { LeaderboardModal } from './components/LeaderboardModal';
import { RulesModal } from './components/RulesModal';

const ACTIVE_ROOM_KEY = 'catan_active_room';
const RECONNECT_ROOM_KEY = 'catan_reconnect_room';

/** Extracts a 5-character room code from /ABCDE or ?room=ABCDE */
function getRoomCodeFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const qCode = params.get('room');
  if (qCode && /^[A-Za-z0-9]{4,8}$/.test(qCode.trim())) {
    return qCode.trim().toUpperCase();
  }
  const seg = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (/^[A-Za-z0-9]{5}$/.test(seg)) {
    return seg.toUpperCase();
  }
  return null;
}

export default function App() {
  const [identity, setIdentity] = useState<UserIdentity>(() => getLocalIdentity());
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [drawStrokes, setDrawStrokes] = useState<DrawStroke[]>([]);
  const [reconnectCode, setReconnectCode] = useState<string | null>(() =>
    typeof window !== 'undefined' ? localStorage.getItem(RECONNECT_ROOM_KEY) : null
  );
  const [matchRecord, setMatchRecord] = useState<MatchRecord | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [isPip, setIsPip] = useState(
    () => typeof window !== 'undefined' && (window.innerWidth < 460 || window.innerHeight < 300)
  );

  useEffect(() => {
    const onResize = () => {
      setIsPip(window.innerWidth < 460 || window.innerHeight < 300);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3500);
  };

  // Keep browser URL synced to /ROOMCODE while in a room, and warn before closing mid-match
  useEffect(() => {
    if (gameState?.roomCode && !window.location.hostname.endsWith('discordsays.com')) {
      const targetPath = `/${gameState.roomCode}`;
      if (window.location.pathname !== targetPath) {
        window.history.replaceState({}, '', targetPath);
      }
    }

    const inActiveMatch = Boolean(
      gameState && gameState.phase !== 'lobby' && gameState.phase !== 'finished'
    );
    if (inActiveMatch && gameState) {
      const amSeated = gameState.players.some((p) => p.id === identity.playerId);
      if (amSeated) {
        localStorage.setItem(ACTIVE_ROOM_KEY, gameState.roomCode);
        localStorage.setItem(RECONNECT_ROOM_KEY, gameState.roomCode);
        setReconnectCode(gameState.roomCode);
      }
    } else if (gameState?.phase === 'finished') {
      localStorage.removeItem(ACTIVE_ROOM_KEY);
      localStorage.removeItem(RECONNECT_ROOM_KEY);
      setReconnectCode(null);
    }

    if (!inActiveMatch) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [gameState?.phase, gameState?.roomCode, identity.playerId]);

  useEffect(() => {
    const socket = getSocket();

    // Initialize Discord Activity SDK if running inside Discord (falls back seamlessly to browser)
    initIdentity().then((resolved) => {
      setIdentity(resolved);

      // Only auto-join a room if the URL explicitly specifies /ROOMCODE or ?room=CODE
      const urlCode = getRoomCodeFromUrl();
      if (urlCode) {
        socket.emit('join_room', {
          roomCode: urlCode,
          playerId: resolved.playerId,
          name:
            resolved.name.trim() ||
            resolved.discordDefaultName ||
            `Settler-${resolved.playerId.slice(-4).toUpperCase()}`,
          avatarUrl: resolved.avatarUrl,
        });
        return;
      }

      // If inside a Discord voice channel, check if an active room exists for this call
      if (resolved.isDiscord && resolved.discordChannelId) {
        socket.emit('check_discord_channel', {
          discordChannelId: resolved.discordChannelId,
          playerId: resolved.playerId,
          name: resolved.name,
          avatarUrl: resolved.avatarUrl,
        });
      }
    });

    socket.on('connect', () => {
      socket.emit('list_rooms');
      // Only auto-reconnect on socket drop if already on a /ROOMCODE URL
      const urlCode = getRoomCodeFromUrl();
      if (urlCode) {
        setIdentity((cur) => {
          socket.emit('join_room', {
            roomCode: urlCode,
            playerId: cur.playerId,
            name:
              cur.name.trim() ||
              cur.discordDefaultName ||
              `Settler-${cur.playerId.slice(-4).toUpperCase()}`,
            avatarUrl: cur.avatarUrl,
          });
          return cur;
        });
      }
    });

    socket.on('auto_join_code', (code: string) => {
      setIdentity((cur) => {
        socket.emit('join_room', {
          roomCode: code,
          playerId: cur.playerId,
          name: cur.name.trim() || cur.discordDefaultName || `Settler-${cur.playerId.slice(-4)}`,
          avatarUrl: cur.avatarUrl,
        });
        return cur;
      });
    });

    socket.on('rooms_list', (rooms: RoomSummary[]) => {
      setPublicRooms(rooms);
    });

    socket.on('game_state', (state: GameState) => {
      setGameState(state);
    });

    socket.on('match_recorded', (record: MatchRecord) => {
      setMatchRecord(record);
    });

    socket.on('board_draw_stroke', (stroke: DrawStroke) => {
      setDrawStrokes((cur) => [...cur.slice(-30), stroke]);
      setTimeout(() => {
        setDrawStrokes((cur) => cur.filter((s) => s.id !== stroke.id));
      }, 3500);
    });

    socket.on('clear_drawings', () => {
      setDrawStrokes([]);
    });

    socket.on('error_message', (msg: string) => {
      if (
        msg.includes('not found') ||
        msg.includes('already started') ||
        msg.includes('already ended')
      ) {
        localStorage.removeItem(ACTIVE_ROOM_KEY);
        if (getRoomCodeFromUrl() && !window.location.hostname.endsWith('discordsays.com')) {
          window.history.replaceState({}, '', '/');
        }
      }
      showToast(msg);
    });

    socket.emit('list_rooms');

    return () => {
      socket.off('connect');
      socket.off('auto_join_code');
      socket.off('rooms_list');
      socket.off('game_state');
      socket.off('match_recorded');
      socket.off('board_draw_stroke');
      socket.off('clear_drawings');
      socket.off('error_message');
    };
  }, []);

  const handleNameChange = (name: string) => {
    saveLocalName(name);
    setIdentity((prev) => ({ ...prev, name }));
    if (gameState && name.trim()) {
      getSocket().emit('rename_player', name.trim());
    }
  };

  const effectiveName = () =>
    identity.name.trim() ||
    identity.discordDefaultName ||
    `Settler-${identity.playerId.slice(-4).toUpperCase()}`;

  const socket = getSocket();

  const handleCreateRoom = (mapId: MapId) => {
    setMatchRecord(null);
    socket.emit('create_room', {
      playerId: identity.playerId,
      name: effectiveName(),
      avatarUrl: identity.avatarUrl,
      mapId,
      discordChannelId: identity.discordChannelId,
      groupId: identity.discordGuildId ? `guild:${identity.discordGuildId}` : 'global',
      groupName: identity.discordGuildName || 'Global',
    });
  };

  const handleJoinRoom = (roomCode: string) => {
    setMatchRecord(null);
    socket.emit('join_room', {
      roomCode,
      playerId: identity.playerId,
      name: effectiveName(),
      avatarUrl: identity.avatarUrl,
    });
  };

  const handleSpectateRoom = (roomCode: string) => {
    setMatchRecord(null);
    socket.emit('spectate_room', {
      roomCode,
      playerId: identity.playerId,
      name: effectiveName(),
    });
  };

  const handleLeaveRoom = () => {
    localStorage.removeItem(ACTIVE_ROOM_KEY);
    if (!gameState || gameState.phase === 'lobby' || gameState.phase === 'finished') {
      localStorage.removeItem(RECONNECT_ROOM_KEY);
      setReconnectCode(null);
    }
    socket.emit('leave_room');
    setGameState(null);
    setMatchRecord(null);
    // Clean /ROOMCODE or ?room= back to main URL /
    if (!window.location.hostname.endsWith('discordsays.com')) {
      window.history.replaceState({}, '', '/');
    }
  };

  // Clean, readable Discord Picture-in-Picture (PIP) mini view when minimized
  if (isPip) {
    const inGame = gameState && gameState.phase !== 'lobby';
    const current = inGame ? gameState.players[gameState.currentPlayerIndex] : null;
    const isMyTurn = current?.id === identity.playerId;
    const me = gameState?.players.find((p) => p.id === identity.playerId);

    return (
      <div className="h-full w-full bg-[radial-gradient(circle_at_30%_20%,_#232a3b_0%,_#151923_70%,_#0b0e14_100%)] text-[#f5efe6] flex flex-col items-center justify-center p-3 text-center select-none border-2 border-amber-500/50">
        <div className="text-base font-black tracking-tight text-amber-50 font-pixel-title">
          CHUD<span className="text-amber-400">TAN</span>
        </div>

        {inGame && current ? (
          <div className="mt-2.5 space-y-1.5 w-full">
            <div
              className={`px-2.5 py-1 text-xs font-black border ${
                isMyTurn
                  ? 'bg-amber-400 border-amber-200 text-[#1c140d]'
                  : 'bg-[#1f2533] border-amber-600/40 text-amber-100'
              }`}
            >
              {isMyTurn ? 'YOUR TURN!' : `${current.name}'s Turn`}
            </div>
            <div className="flex items-center justify-center gap-3 text-[11px] font-bold text-stone-300">
              {me && (
                <span className="text-amber-300">
                  {me.victoryPoints + me.secretVictoryPoints}/{gameState.settings.vpToWin} VP
                </span>
              )}
              {gameState.dice && (
                <span>🎲 {gameState.dice[0] + gameState.dice[1]}</span>
              )}
              <span>Turn {gameState.turnNumber}</span>
            </div>
          </div>
        ) : gameState ? (
          <div className="mt-2 text-xs font-bold text-amber-200">
            Room <span className="font-mono text-amber-400">#{gameState.roomCode}</span> •{' '}
            {gameState.players.length}/{gameState.settings.maxPlayers} Players
          </div>
        ) : (
          <div className="mt-2 text-[11px] font-semibold text-stone-300">
            Click to expand &amp; play
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="h-full w-full relative">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-bold shadow-2xl border border-rose-400">
          {toast}
        </div>
      )}

      {!gameState || gameState.phase === 'lobby' ? (
        <Lobby
          identity={identity}
          onNameChange={handleNameChange}
          gameState={gameState}
          publicRooms={publicRooms}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onSpectateRoom={handleSpectateRoom}
          onLeaveRoom={handleLeaveRoom}
          onUpdateSettings={(settings: Partial<RoomSettings>) =>
            socket.emit('update_settings', settings)
          }
          onChangeColor={(color: PlayerColor) => socket.emit('change_color', color)}
          onChangeStyles={(styles) => socket.emit('change_styles', styles)}
          onChangeTeam={(playerId, team) => socket.emit('change_team', { playerId, team })}
          onShufflePreview={() => socket.emit('shuffle_preview')}
          onAddBot={() => socket.emit('add_bot')}
          onRemovePlayer={(pid: string) => socket.emit('remove_player', pid)}
          onToggleReady={() => socket.emit('toggle_ready')}
          onStartGame={() => socket.emit('start_game')}
          reconnectRoomCode={
            reconnectCode &&
            publicRooms.some(
              (r) => r.roomCode === reconnectCode && r.phase !== 'finished'
            )
              ? reconnectCode
              : null
          }
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : (
        <GameView
          state={gameState}
          myPlayerId={identity.playerId}
          matchRecord={matchRecord}
          onPlaceSetupSettlement={(vid) => socket.emit('place_setup_settlement', vid)}
          onPlaceSetupRoad={(eid) => socket.emit('place_setup_road', eid)}
          onRollDice={() => socket.emit('roll_dice')}
          onDiscard={(cards: ResourceMap) => socket.emit('discard_cards', cards)}
          onPickGold={(picks: ResourceMap) => socket.emit('pick_gold', picks)}
          onMoveRobber={(hid) => socket.emit('move_robber', hid)}
          onSteal={(tid) => socket.emit('steal_from', tid)}
          onBuildRoad={(eid) => socket.emit('build_road', eid)}
          onBuildBoat={(eid) => socket.emit('build_boat', eid)}
          onBuildSettlement={(vid) => socket.emit('build_settlement', vid)}
          onBuildCity={(vid) => socket.emit('build_city', vid)}
          onBuyDevCard={() => socket.emit('buy_dev_card')}
          onPlayDevCard={(
            cardType: Exclude<DevCardType, 'victory_point'>,
            payload?: { resource?: ResourceType; r1?: ResourceType; r2?: ResourceType }
          ) => socket.emit('play_dev_card', { cardType, ...payload })}
          onBankTrade={(give, receive) => socket.emit('bank_trade', { give, receive })}
          onBankTradeBundle={(offering, requesting) =>
            socket.emit('bank_trade_bundle', { offering, requesting })
          }
          onCreateTrade={(offering, requesting, toPlayerId, offeringAny, requestingAny) =>
            socket.emit('create_trade', {
              offering,
              requesting,
              toPlayerId,
              offeringAny,
              requestingAny,
            })
          }
          onAcceptTrade={(tid) => socket.emit('accept_trade', tid)}
          onConfirmTrade={(tradeId, partnerId) =>
            socket.emit('confirm_trade', { tradeId, partnerId })
          }
          onDeclineTrade={(tid) => socket.emit('decline_trade', tid)}
          onCancelTrade={(tid) => socket.emit('cancel_trade', tid)}
          onEndTurn={() => socket.emit('end_turn')}
          onForfeit={(recipientId) => socket.emit('forfeit_game', { recipientId })}
          onShareTeamResources={(toPlayerId, cards) =>
            socket.emit('share_team_resources', { toPlayerId, cards })
          }
          onConvertWildcard={(resource) => socket.emit('convert_wildcard', resource)}
          drawStrokes={drawStrokes}
          onDrawStroke={(stroke) => socket.emit('board_draw_stroke', stroke)}
          onClearDrawings={() => socket.emit('clear_drawings')}
          onSendChat={(text) => socket.emit('send_chat', text)}
          onRematch={() => socket.emit('rematch')}
          onLeave={handleLeaveRoom}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onOpenRules={() => setRulesOpen(true)}
        />
      )}

      <LeaderboardModal
        open={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        defaultGroupId={
          gameState?.groupId ||
          (identity.discordGuildId ? `guild:${identity.discordGuildId}` : 'global')
        }
        currentGroupName={gameState?.groupName || identity.discordGuildName}
      />
      <RulesModal
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        vpToWin={gameState?.settings.vpToWin || 10}
      />
    </div>
  );
}

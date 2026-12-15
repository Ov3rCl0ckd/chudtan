import React, { useState } from 'react';
import {
  CITY_STYLES,
  CityStyle,
  GameState,
  HOUSE_STYLES,
  HouseStyle,
  MAP_DEFINITIONS,
  MAP_LIST,
  MapId,
  PLAYER_COLORS,
  PLAYER_COLOR_HEX,
  PlayerColor,
  RoomSettings,
  RoomSummary,
  TEAMS,
  TeamId,
} from '@catan/shared';
import {
  Bot,
  BookOpen,
  Compass,
  Copy,
  Crown,
  Eye,
  Globe,
  Play,
  Plus,
  RefreshCw,
  Settings,
  Trophy,
  Users,
  X,
  Check,
  LogOut,
  Map as MapIcon,
} from 'lucide-react';
import {
  UserIdentity,
  isDiscordOAuthConfigured,
  startBrowserDiscordLogin,
} from '../lib/discord';
import { isRunningInDiscord } from '../lib/socket';
import { MapPreviewSVG } from './MapPreviewSVG';
import { ResourceIcon } from './ResourceIcon';
import { CityPieceSVG, HousePieceSVG } from './BuildingPieceSVG';

const COUNTRY_MAPS = new Set<MapId>(['usa', 'canada', 'japan', 'italy', 'uk']);

interface LobbyProps {
  identity: UserIdentity;
  onNameChange: (name: string) => void;
  gameState: GameState | null;
  publicRooms: RoomSummary[];
  onCreateRoom: (mapId: MapId) => void;
  onJoinRoom: (code: string) => void;
  onSpectateRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onUpdateSettings: (settings: Partial<RoomSettings>) => void;
  onChangeColor: (color: PlayerColor) => void;
  onChangeStyles: (styles: { houseStyle?: HouseStyle; cityStyle?: CityStyle }) => void;
  onChangeTeam: (playerId: string, team: TeamId) => void;
  onShufflePreview: () => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onToggleReady: () => void;
  onStartGame: () => void;
  reconnectRoomCode?: string | null;
  onOpenLeaderboard: () => void;
  onOpenRules: () => void;
}

export const Lobby: React.FC<LobbyProps> = ({
  identity,
  onNameChange,
  gameState,
  publicRooms,
  onCreateRoom,
  onJoinRoom,
  onSpectateRoom,
  onLeaveRoom,
  onUpdateSettings,
  onChangeColor,
  onChangeStyles,
  onChangeTeam,
  onShufflePreview,
  onAddBot,
  onRemovePlayer,
  onToggleReady,
  onStartGame,
  reconnectRoomCode,
  onOpenLeaderboard,
  onOpenRules,
}) => {
  const [selectedMap, setSelectedMap] = useState<MapId>('expanded_6p');
  void publicRooms;
  const [mapFilter, setMapFilter] = useState<'all' | 'islands' | 'countries'>('all');
  const [previewSeed, setPreviewSeed] = useState(1);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const displayName = identity.name.trim() || 'Settler';

  const filteredMaps = MAP_LIST.filter((m) => {
    if (mapFilter === 'countries') return COUNTRY_MAPS.has(m.id);
    if (mapFilter === 'islands') return !COUNTRY_MAPS.has(m.id);
    return true;
  });

  const copyRoomCode = (code: string) => {
    const url = `${window.location.origin}/${code}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  // --- ROOM WAITING LOBBY ---
  if (gameState && gameState.phase === 'lobby') {
    const isHost = gameState.hostId === identity.playerId;
    const mapDef = MAP_DEFINITIONS[gameState.settings.mapId];
    const usedColors = new Set(gameState.players.map((p) => p.color));
    const me = gameState.players.find((p) => p.id === identity.playerId);

    return (
      <div className="h-full overflow-y-auto bg-[radial-gradient(circle_at_25%_15%,_#232a3b_0%,_#151923_50%,_#0e1118_100%)] text-[#f5efe6] p-5 md:p-8">
        <div className="max-w-6xl mx-auto">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3.5">
              <button
                onClick={onLeaveRoom}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#2a1f17] hover:bg-[#2c3446] border border-amber-700/35 text-sm font-bold text-amber-100 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Leave
              </button>
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl md:text-3xl font-black text-amber-50 tracking-tight">
                    Table <span className="text-amber-400 font-mono">{gameState.roomCode}</span>
                  </h1>
                  <button
                    onClick={() => copyRoomCode(gameState.roomCode)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-extrabold cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Invite Link Copied!' : 'Copy Invite Link'}
                  </button>
                </div>
                <p className="text-xs text-stone-400 mt-0.5">
                  Share the invite link with friends or fill seats with AI bots
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onOpenRules}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2a1f17] hover:bg-[#2c3446] border border-amber-500/40 text-sm font-extrabold text-amber-200 cursor-pointer"
                title="View Game Rules"
              >
                <BookOpen className="w-4 h-4" />
                Rules
              </button>
              <button
                onClick={onOpenLeaderboard}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2a1f17] hover:bg-[#2c3446] border border-amber-500/40 text-sm font-extrabold text-amber-300 cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                Leaderboard
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Players & Color Picker */}
            <div className="lg:col-span-5">
              <div className="bg-[#181c26]/95 border border-amber-700/35 rounded-2xl p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-black text-amber-100 flex items-center gap-2 text-sm uppercase tracking-wider">
                    <Users className="w-4 h-4 text-amber-400" />
                    Players ({gameState.players.length}/{gameState.settings.maxPlayers})
                  </h2>
                  {isHost && gameState.players.length < gameState.settings.maxPlayers && (
                    <button
                      onClick={onAddBot}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-amber-200 text-xs font-extrabold cursor-pointer"
                    >
                      <Bot className="w-4 h-4" />+ Add AI Bot
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  {gameState.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#222836] border border-amber-700/25"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-4 h-4 rounded-full ring-2 ring-white/40"
                          style={{ backgroundColor: PLAYER_COLOR_HEX[p.color].fill }}
                        />
                        <span className="font-bold text-amber-50 text-base">{p.name}</span>
                        {p.id === gameState.hostId && (
                          <Crown className="w-4 h-4 text-amber-400" />
                        )}
                        {p.isBot && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                            BOT
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {gameState.settings.teamsEnabled && (() => {
                          const teamMeta = TEAMS.find((t) => t.id === (p.team || 'A')) || TEAMS[0];
                          const canSwitchTeam = p.id === identity.playerId || isHost;
                          const nextTeam =
                            TEAMS[(TEAMS.findIndex((t) => t.id === teamMeta.id) + 1) % TEAMS.length].id;
                          return (
                            <button
                              type="button"
                              disabled={!canSwitchTeam}
                              onClick={() => canSwitchTeam && onChangeTeam(p.id, nextTeam)}
                              className={`text-[10px] px-2 py-0.5 font-extrabold border transition-transform ${
                                canSwitchTeam ? 'cursor-pointer hover:scale-105' : 'cursor-default'
                              }`}
                              style={{
                                backgroundColor: teamMeta.bg,
                                borderColor: teamMeta.border,
                                color: teamMeta.color,
                              }}
                              title={canSwitchTeam ? 'Click to switch Team' : teamMeta.name}
                            >
                              {teamMeta.name}
                            </button>
                          );
                        })()}
                        {p.isBot || p.ready ? (
                          <span className="text-[11px] px-2 py-0.5 bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-bold">
                            READY ✓
                          </span>
                        ) : (
                          <span className="text-[11px] px-2 py-0.5 bg-amber-500/15 border border-amber-500/40 text-amber-300 font-bold">
                            WAITING
                          </span>
                        )}
                        {isHost && p.id !== gameState.hostId && (
                          <button
                            onClick={() => onRemovePlayer(p.id)}
                            className="p-1 text-stone-400 hover:text-rose-400 rounded cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Editable Display Name + Color Picker */}
                {me && (
                  <div className="mt-5 pt-4 border-t border-amber-700/25 space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-extrabold uppercase tracking-wider text-stone-400">
                          Your Display Name
                        </label>
                        {identity.isDiscord && (
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-500/25 border border-indigo-400/50 text-indigo-200">
                            Discord Connected
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={identity.name}
                        onChange={(e) => onNameChange(e.target.value)}
                        placeholder={identity.discordDefaultName || 'Enter your nickname...'}
                        maxLength={20}
                        className="w-full px-3 py-2 bg-[#222836] border-2 border-amber-700/45 focus:border-amber-400 focus:outline-none text-amber-50 font-bold text-sm"
                      />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-stone-400 mb-2.5">
                        Your Piece Color
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {PLAYER_COLORS.map((c) => {
                          const taken = usedColors.has(c) && me.color !== c;
                          return (
                            <button
                              key={c}
                              disabled={taken}
                              onClick={() => onChangeColor(c)}
                              className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer ${
                                me.color === c
                                  ? 'border-white scale-110 ring-2 ring-amber-400'
                                  : 'border-stone-700'
                              } ${taken ? 'opacity-20 cursor-not-allowed' : 'hover:scale-105'}`}
                              style={{ backgroundColor: PLAYER_COLOR_HEX[c].fill }}
                              title={c}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Custom Settlement (House) Style Picker */}
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-stone-400 mb-2">
                        House Style
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {HOUSE_STYLES.map((hs) => {
                          const active = (me.houseStyle || 'classic') === hs.id;
                          return (
                            <button
                              key={hs.id}
                              type="button"
                              onClick={() => onChangeStyles({ houseStyle: hs.id })}
                              className={`p-1.5 border-2 flex flex-col items-center gap-1 transition-all cursor-pointer ${
                                active
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                                  : 'bg-[#222836] border-amber-700/30 text-stone-300 hover:border-amber-500/60'
                              }`}
                              title={hs.label}
                            >
                              <svg viewBox="-22 -24 44 40" className="w-8 h-7">
                                <HousePieceSVG color={me.color} style={hs.id} />
                              </svg>
                              <span className="text-[10px] font-bold leading-none truncate w-full text-center">
                                {hs.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Custom City Style Picker */}
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-stone-400 mb-2">
                        City Style
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {CITY_STYLES.map((cs) => {
                          const active = (me.cityStyle || 'castle') === cs.id;
                          return (
                            <button
                              key={cs.id}
                              type="button"
                              onClick={() => onChangeStyles({ cityStyle: cs.id })}
                              className={`p-1.5 border-2 flex flex-col items-center gap-1 transition-all cursor-pointer ${
                                active
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                                  : 'bg-[#222836] border-amber-700/30 text-stone-300 hover:border-amber-500/60'
                              }`}
                              title={cs.label}
                            >
                              <svg viewBox="-24 -30 48 48" className="w-8 h-8">
                                <CityPieceSVG color={me.color} style={cs.id} />
                              </svg>
                              <span className="text-[10px] font-bold leading-none truncate w-full text-center">
                                {cs.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Ready Check & Start Game */}
                <div className="mt-6 space-y-2.5">
                  {me && (
                    <button
                      onClick={onToggleReady}
                      className={`pixel-btn w-full py-3.5 font-black text-base flex items-center justify-center gap-2 border-2 transition-all cursor-pointer ${
                        me.ready
                          ? 'bg-emerald-500 border-emerald-200 text-stone-950'
                          : 'bg-amber-400 border-amber-200 text-[#1c140d]'
                      }`}
                    >
                      <Check className="w-5 h-5 stroke-[3]" />
                      {me.ready ? "I'm Ready ✓ (Click to Cancel)" : "Click When Ready — I'm Ready!"}
                    </button>
                  )}

                  {(() => {
                    const otherUnready = gameState.players.filter(
                      (p) => !p.isBot && p.id !== gameState.hostId && !p.ready
                    );
                    const totalReady = gameState.players.filter((p) => p.isBot || p.ready).length;
                    if (isHost) {
                      const canHostStart =
                        gameState.players.length >= 2 && otherUnready.length === 0;
                      return (
                        <button
                          onClick={onStartGame}
                          disabled={!canHostStart}
                          className="w-full py-3 rounded-xl font-black text-sm flex items-center justify-center gap-2 bg-emerald-600/25 hover:bg-emerald-600/35 border border-emerald-400/50 text-emerald-200 disabled:bg-[#222836] disabled:border-stone-700 disabled:text-stone-400 transition-all cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-current" />
                          {gameState.players.length < 2
                            ? 'Add a Bot or Friend to Start'
                            : otherUnready.length > 0
                            ? `Waiting for ${otherUnready.map((p) => p.name).join(', ')} (${totalReady}/${gameState.players.length} Ready)`
                            : `Start Match Now (${gameState.players.length} Players)`}
                        </button>
                      );
                    }
                    return (
                      <div className="text-center py-2.5 rounded-xl bg-[#222836] text-stone-300 text-xs font-semibold">
                        {me
                          ? `Match starts automatically once everyone clicks Ready (${totalReady}/${gameState.players.length} Ready)`
                          : '👁️ You are spectating — waiting for players to ready up...'}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>

            {/* Right: Live Map Preview + Map Picker & Match Rules */}
            <div className="lg:col-span-7">
              <div className="bg-[#181c26]/95 border border-amber-700/35 rounded-2xl p-6 shadow-2xl space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-black text-amber-100 flex items-center gap-2 text-sm uppercase tracking-wider">
                    <Compass className="w-4 h-4 text-amber-400" />
                    Map Preview — {mapDef.name}
                  </h2>
                  <button
                    onClick={onShufflePreview}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#222836] hover:bg-[#2c3446] border border-amber-700/35 text-xs font-bold text-amber-200 cursor-pointer"
                    title="Shuffle the map preview for everyone in the lobby"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Shuffle Preview
                  </button>
                </div>

                <MapPreviewSVG
                  mapId={gameState.settings.mapId}
                  board={gameState.previewBoard}
                  seed={previewSeed}
                  largeMap={Boolean(gameState.settings.largeMap)}
                  goldTiles={Boolean(gameState.settings.goldTiles)}
                  className="w-full h-56"
                />

                {/* Map List */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
                  {MAP_LIST.map((m) => {
                    const active = gameState.settings.mapId === m.id;
                    return (
                      <button
                        key={m.id}
                        disabled={!isHost}
                        onClick={() => onUpdateSettings({ mapId: m.id })}
                        className={`text-left p-3 rounded-xl border-2 transition-all ${
                          active
                            ? 'border-amber-400 bg-amber-500/15'
                            : 'border-amber-700/25 bg-[#222836] hover:bg-[#33271d]'
                        } ${isHost ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        <div className="font-extrabold text-amber-50 text-xs truncate">
                          {m.name}
                        </div>
                        <div className="text-[10px] text-amber-300/90 font-bold mt-1">
                          {m.badge}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Rules */}
                <div className="pt-4 border-t border-amber-700/25">
                  <h3 className="text-xs font-black uppercase tracking-wider text-stone-400 flex items-center gap-1.5 mb-3">
                    <Settings className="w-4 h-4" />
                    Match Rules
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="bg-[#222836] p-3 rounded-xl border border-amber-700/25">
                      <label className="text-xs text-stone-400 block">Max Players</label>
                      <select
                        disabled={!isHost}
                        value={gameState.settings.maxPlayers}
                        onChange={(e) =>
                          onUpdateSettings({ maxPlayers: Number(e.target.value) })
                        }
                        className="mt-1.5 w-full bg-[#131720] border border-amber-700/35 rounded-lg px-2.5 py-1.5 text-sm font-bold text-amber-50"
                      >
                        {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                          <option key={n} value={n}>
                            {n} Players
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-[#222836] p-3 rounded-xl border border-amber-700/25">
                      <label className="text-xs text-stone-400 block">VP to Win</label>
                      <select
                        disabled={!isHost}
                        value={gameState.settings.vpToWin}
                        onChange={(e) => onUpdateSettings({ vpToWin: Number(e.target.value) })}
                        className="mt-1.5 w-full bg-[#131720] border border-amber-700/35 rounded-lg px-2.5 py-1.5 text-sm font-bold text-amber-50"
                      >
                        {[8, 10, 12, 14, 15].map((n) => (
                          <option key={n} value={n}>
                            {n} VP
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-[#222836] p-3 rounded-xl border border-amber-700/25">
                      <label className="text-xs text-stone-400 block">Discard Limit</label>
                      <select
                        disabled={!isHost}
                        value={gameState.settings.discardLimit}
                        onChange={(e) =>
                          onUpdateSettings({ discardLimit: Number(e.target.value) })
                        }
                        className="mt-1.5 w-full bg-[#131720] border border-amber-700/35 rounded-lg px-2.5 py-1.5 text-sm font-bold text-amber-50"
                      >
                        {[7, 8, 9, 10].map((n) => (
                          <option key={n} value={n}>
                            {n} Cards
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="bg-[#222836] p-3 rounded-xl border border-amber-700/25 flex flex-col justify-between">
                      <label className="text-xs text-stone-400">Friendly Robber</label>
                      <button
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateSettings({
                            friendlyRobber: !gameState.settings.friendlyRobber,
                          })
                        }
                        className={`mt-1.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                          gameState.settings.friendlyRobber
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-[#131720] text-stone-400 border border-amber-700/30'
                        }`}
                      >
                        {gameState.settings.friendlyRobber ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="bg-[#222836] p-3 rounded-xl border border-amber-700/25 flex flex-col justify-between">
                      <label className="text-xs text-stone-400" title="Uses a shuffled 36-card 2d6 deck for fair roll distribution">
                        Balanced Dice
                      </label>
                      <button
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateSettings({
                            balancedDice: !gameState.settings.balancedDice,
                          })
                        }
                        className={`mt-1.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                          gameState.settings.balancedDice
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-[#131720] text-stone-400 border border-amber-700/30'
                        }`}
                      >
                        {gameState.settings.balancedDice ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="bg-[#222836] p-3 border border-amber-700/25 flex flex-col justify-between">
                      <label className="text-xs text-stone-400" title="Toggle between Standard (4-5P) and Large (6-8P) map size">
                        Map Size
                      </label>
                      <button
                        disabled={!isHost}
                        onClick={() => {
                          const nextLarge = !gameState.settings.largeMap;
                          onUpdateSettings({
                            largeMap: nextLarge,
                            maxPlayers: nextLarge ? 8 : Math.min(gameState.settings.maxPlayers, 6),
                          });
                        }}
                        className={`mt-1.5 py-1.5 text-xs font-extrabold cursor-pointer ${
                          gameState.settings.largeMap
                            ? 'bg-sky-500/25 text-sky-200 border border-sky-400/60'
                            : 'bg-[#131720] text-amber-200 border border-amber-700/35'
                        }`}
                      >
                        {gameState.settings.largeMap ? 'LARGE (6–8P)' : 'STANDARD (4–5P)'}
                      </button>
                    </div>

                    <div className="bg-[#222836] p-3 rounded-xl border border-amber-700/25 flex flex-col justify-between">
                      <label className="text-xs text-stone-400" title="Share resources & collaborate to build and win together as a team!">
                        Teams
                      </label>
                      <button
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateSettings({
                            teamsEnabled: !gameState.settings.teamsEnabled,
                          })
                        }
                        className={`mt-1.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                          gameState.settings.teamsEnabled
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-[#131720] text-stone-400 border border-amber-700/30'
                        }`}
                      >
                        {gameState.settings.teamsEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="bg-[#222836] p-3 rounded-xl border border-amber-700/25 flex flex-col justify-between">
                      <label className="text-xs text-stone-400" title="Enable/disable Gold River hexes (wild resource tiles)">
                        Gold Rush Tiles
                      </label>
                      <button
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateSettings({
                            goldTiles: !gameState.settings.goldTiles,
                          })
                        }
                        className={`mt-1.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                          gameState.settings.goldTiles
                            ? 'bg-amber-500/25 text-amber-300 border border-amber-400/50'
                            : 'bg-[#131720] text-stone-400 border border-amber-700/30'
                        }`}
                      >
                        {gameState.settings.goldTiles ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="bg-[#222836] p-3 rounded-xl border border-amber-700/25 flex flex-col justify-between">
                      <label className="text-xs text-stone-400" title="Auto-skips turn if a player doesn't act in time">
                        Turn Timer
                      </label>
                      <select
                        disabled={!isHost}
                        value={gameState.settings.turnTimerSeconds}
                        onChange={(e) =>
                          onUpdateSettings({ turnTimerSeconds: Number(e.target.value) })
                        }
                        className="mt-1.5 py-1.5 px-2 rounded-lg bg-[#131720] border border-amber-700/35 text-xs font-extrabold text-amber-200 focus:outline-none cursor-pointer disabled:opacity-60"
                      >
                        <option value={0}>Off</option>
                        <option value={30}>30s</option>
                        <option value={45}>45s</option>
                        <option value={60}>60s</option>
                        <option value={90}>90s</option>
                        <option value={120}>120s</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- HOME SCREEN ---
  return (
    <div className="h-full overflow-y-auto bg-[radial-gradient(circle_at_25%_15%,_#232a3b_0%,_#151923_50%,_#0e1118_100%)] text-[#f5efe6] p-5 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Hero Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-amber-700 p-3 flex items-center justify-center shadow-xl shadow-amber-500/25 border-2 border-amber-200/50">
              <ResourceIcon type="wheat" className="w-11 h-11" />
            </div>
            <div>
              <h1 className="text-4xl font-black tracking-tight text-amber-50">
                CHUD<span className="text-amber-400">TAN</span>
              </h1>
              <div className="flex items-center gap-2.5 mt-1">
                <div className="flex -space-x-1">
                  <ResourceIcon type="wood" className="w-5 h-5" />
                  <ResourceIcon type="brick" className="w-5 h-5" />
                  <ResourceIcon type="sheep" className="w-5 h-5" />
                  <ResourceIcon type="wheat" className="w-5 h-5" />
                  <ResourceIcon type="ore" className="w-5 h-5" />
                </div>
                <span className="text-sm text-amber-200/80 font-semibold">
                  11 Maps (Incl. USA, Canada, Japan, Italy, UK) • Up to 8 Players • Live Spectating
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenRules}
              className="pixel-btn flex items-center gap-2 px-4 py-3 bg-[#2a1f17] hover:bg-[#2c3446] border-2 border-amber-500/45 text-amber-200 font-extrabold text-sm cursor-pointer"
              title="View Game Rules"
            >
              <BookOpen className="w-5 h-5" />
              Rules
            </button>
            <button
              onClick={onOpenLeaderboard}
              className="pixel-btn flex items-center gap-2 px-5 py-3 bg-[#2a1f17] hover:bg-[#2c3446] border-2 border-amber-500/45 text-amber-300 font-extrabold text-sm cursor-pointer"
            >
              <Trophy className="w-5 h-5" />
              Leaderboard
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Play Panel & Live Tables (with Spectate!) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="bg-[#181c26] pixel-panel border-2 border-amber-700/50 p-6 space-y-5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-amber-200/80">
                    Your Settler Name
                  </label>
                  {identity.isDiscord ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-500/25 border border-indigo-400/50 text-indigo-200">
                      Discord Linked
                    </span>
                  ) : isDiscordOAuthConfigured() && !isRunningInDiscord() ? (
                    <button
                      onClick={startBrowserDiscordLogin}
                      className="text-[11px] font-bold px-2.5 py-0.5 bg-indigo-600 hover:bg-indigo-500 border border-indigo-300/60 text-white cursor-pointer"
                    >
                      Sign in with Discord
                    </button>
                  ) : null}
                </div>
                <input
                  type="text"
                  value={identity.name}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder={identity.discordDefaultName || 'Enter your nickname...'}
                  maxLength={20}
                  className="w-full px-4 py-3 bg-[#222836] border-2 border-amber-700/50 focus:border-amber-400 focus:outline-none text-amber-50 font-bold text-sm"
                />
              </div>

              {reconnectRoomCode && (
                <button
                  onClick={() => onJoinRoom(reconnectRoomCode)}
                  className="pixel-btn w-full py-3.5 px-4 bg-emerald-500 border-2 border-emerald-200 text-stone-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Reconnect to Match #{reconnectRoomCode}
                </button>
              )}

              <button
                onClick={() => onCreateRoom(selectedMap)}
                className="pixel-btn w-full py-4 font-bold text-sm flex items-center justify-center gap-2 bg-amber-400 border-2 border-amber-200 text-[#1c140d] cursor-pointer"
              >
                <Plus className="w-5 h-5 stroke-[2.8]" />
                Create Table ({MAP_DEFINITIONS[selectedMap].name})
              </button>

              <div className="relative flex items-center">
                <div className="flex-grow border-t border-amber-700/30" />
                <span className="mx-3 text-xs text-stone-400 font-bold uppercase tracking-wider">
                  or join / spectate by code
                </span>
                <div className="flex-grow border-t border-amber-700/30" />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="ROOM CODE"
                  maxLength={6}
                  className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[#222836] border border-amber-700/35 focus:border-amber-400 focus:outline-none text-amber-50 font-mono font-bold tracking-widest uppercase text-base"
                />
                <button
                  onClick={() => joinCode.trim() && onJoinRoom(joinCode.trim())}
                  className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-black text-sm cursor-pointer"
                >
                  Join
                </button>
                <button
                  onClick={() => joinCode.trim() && onSpectateRoom(joinCode.trim())}
                  className="pixel-btn px-4 py-3 bg-[#222836] hover:bg-[#2c3446] border-2 border-amber-500/45 text-amber-300 font-extrabold text-sm flex items-center gap-1.5 cursor-pointer"
                  title="Spectate this room by code"
                >
                  <Eye className="w-4 h-4" />
                  Watch
                </button>
              </div>
              <p className="text-xs text-stone-400">
                Rooms are private — enter a friend&apos;s Room Code above to join or spectate, or launch together in a Discord voice call.
              </p>
            </div>
          </div>

          {/* Right: Live Map Preview + 10-Map Selector */}
          <div className="lg:col-span-7">
            <div className="bg-[#181c26] pixel-panel border-2 border-amber-700/50 p-6 space-y-5">
              {/* Top: Live Map Preview */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h2 className="text-sm font-black uppercase tracking-wider text-amber-100 flex items-center gap-2">
                    <MapIcon className="w-4 h-4 text-amber-400" />
                    Live Map Preview
                  </h2>
                  <button
                    onClick={() => setPreviewSeed((s) => s + 1)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#222836] hover:bg-[#2c3446] border border-amber-700/35 text-xs font-bold text-amber-200 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Randomize Tiles
                  </button>
                </div>

                <MapPreviewSVG
                  mapId={selectedMap}
                  seed={previewSeed}
                  className="w-full h-60"
                />
                <p className="text-xs text-stone-300 mt-2">
                  {MAP_DEFINITIONS[selectedMap].description}
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-2 border-b border-amber-700/30 pb-3">
                <button
                  onClick={() => setMapFilter('all')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    mapFilter === 'all'
                      ? 'bg-amber-500 text-[#1c140d]'
                      : 'bg-[#222836] text-stone-300 hover:text-amber-200'
                  }`}
                >
                  All Maps ({MAP_LIST.length})
                </button>
                <button
                  onClick={() => setMapFilter('countries')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                    mapFilter === 'countries'
                      ? 'bg-amber-500 text-[#1c140d]'
                      : 'bg-[#222836] text-stone-300 hover:text-amber-200'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  Countries (5)
                </button>
                <button
                  onClick={() => setMapFilter('islands')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${
                    mapFilter === 'islands'
                      ? 'bg-amber-500 text-[#1c140d]'
                      : 'bg-[#222836] text-stone-300 hover:text-amber-200'
                  }`}
                >
                  Islands & Continents (6)
                </button>
              </div>

              {/* Map Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
                {filteredMaps.map((m) => {
                  const active = selectedMap === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => setSelectedMap(m.id)}
                      className={`text-left p-3.5 rounded-xl border-2 transition-all cursor-pointer ${
                        active
                          ? 'border-amber-400 bg-gradient-to-br from-amber-500/20 to-orange-500/10 shadow-lg'
                          : 'border-amber-700/25 bg-[#222836] hover:bg-[#33271d]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-amber-50 text-sm">{m.name}</span>
                        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-[#131720] text-amber-300 border border-amber-500/35 shrink-0">
                          {m.badge}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-2 text-xs">
                        <span className="text-amber-300 font-bold">{m.recommendedPlayers}</span>
                        <span className="text-stone-400 font-semibold">
                          {m.defaultVpToWin} VP
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export type ResourceType = 'wood' | 'brick' | 'sheep' | 'wheat' | 'ore';

export type TerrainType =
  | 'forest'    // wood
  | 'hills'     // brick
  | 'pasture'   // sheep
  | 'fields'    // wheat
  | 'mountains' // ore
  | 'desert'    // nothing (robber starts here)
  | 'gold'      // gold river - produces any resource of player's choice (or auto-picked)
  | 'sea';      // water tile (for archipelago)

export const RESOURCES: ResourceType[] = ['wood', 'brick', 'sheep', 'wheat', 'ore'];

export const TERRAIN_TO_RESOURCE: Partial<Record<TerrainType, ResourceType>> = {
  forest: 'wood',
  hills: 'brick',
  pasture: 'sheep',
  fields: 'wheat',
  mountains: 'ore',
};

export type PortType = 'any' | ResourceType;

export type DevCardType =
  | 'knight'
  | 'victory_point'
  | 'road_building'
  | 'year_of_plenty'
  | 'monopoly';

export type MapId =
  | 'classic'
  | 'expanded_6p'
  | 'grand_8p'
  | 'archipelago'
  | 'gold_rush'
  | 'desert_oasis'
  | 'usa'
  | 'japan'
  | 'italy'
  | 'uk'
  | 'canada';

export interface DrawStroke {
  id: string;
  playerId: string;
  playerName: string;
  color: string;
  points: Array<{ x: number; y: number }>;
  createdAt: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  description: string;
  recommendedPlayers: string;
  minPlayers: number;
  maxPlayers: number;
  defaultVpToWin: number;
  badge: string;
  hexCount: number;
}

export type PlayerColor =
  | 'red'
  | 'blue'
  | 'orange'
  | 'white'
  | 'green'
  | 'purple'
  | 'teal'
  | 'pink';

export const PLAYER_COLORS: PlayerColor[] = [
  'red',
  'blue',
  'orange',
  'white',
  'green',
  'purple',
  'teal',
  'pink',
];

export const PLAYER_COLOR_HEX: Record<PlayerColor, { fill: string; stroke: string; text: string; bg: string }> = {
  red:    { fill: '#e53935', stroke: '#8e0000', text: '#ffffff', bg: '#ef4444' },
  blue:   { fill: '#1e88e5', stroke: '#0d47a1', text: '#ffffff', bg: '#3b82f6' },
  orange: { fill: '#fb8c00', stroke: '#a84300', text: '#ffffff', bg: '#f97316' },
  white:  { fill: '#f1f5f9', stroke: '#475569', text: '#0f172a', bg: '#e2e8f0' },
  green:  { fill: '#43a047', stroke: '#1b5e20', text: '#ffffff', bg: '#22c55e' },
  purple: { fill: '#8e24aa', stroke: '#4a0072', text: '#ffffff', bg: '#a855f7' },
  teal:   { fill: '#00acc1', stroke: '#006064', text: '#ffffff', bg: '#06b6d4' },
  pink:   { fill: '#ec407a', stroke: '#880e4f', text: '#ffffff', bg: '#ec4899' },
};

export interface HexTile {
  id: string; // `${q},${r}`
  q: number;
  r: number;
  terrain: TerrainType;
  numberToken: number | null; // 2..12 excluding 7, null for desert/sea
  hasRobber: boolean;
}

export interface Vertex {
  id: string;
  x: number;
  y: number;
  hexIds: string[];
  adjacentVertexIds: string[];
  adjacentEdgeIds: string[];
  port: PortType | null;
  building: {
    playerId: string;
    type: 'settlement' | 'city';
  } | null;
}

export type TeamId = 'A' | 'B' | 'C' | 'D';

export const TEAMS: Array<{ id: TeamId; name: string; color: string; bg: string; border: string }> = [
  { id: 'A', name: 'Team Red', color: '#f87171', bg: 'rgba(239,68,68,0.2)', border: '#ef4444' },
  { id: 'B', name: 'Team Blue', color: '#60a5fa', bg: 'rgba(59,130,246,0.2)', border: '#3b82f6' },
  { id: 'C', name: 'Team Green', color: '#4ade80', bg: 'rgba(34,197,94,0.2)', border: '#22c55e' },
  { id: 'D', name: 'Team Gold', color: '#facc15', bg: 'rgba(234,179,8,0.2)', border: '#eab308' },
];

export interface Edge {
  id: string;
  v1: string;
  v2: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  hexIds: string[];
  roadPlayerId: string | null;
  roadType?: 'road' | 'boat'; // 'boat' for Seafarers sea-crossing ships
  isWater?: boolean;          // touches at least 1 sea hex (valid for boats)
  isLand?: boolean;           // touches at least 1 land hex (valid for roads)
}

export interface PortVisual {
  id: string;
  type: PortType;
  v1: string;
  v2: string;
  x: number;
  y: number;
  vx1: number;
  vy1: number;
  vx2: number;
  vy2: number;
}

export interface BoardState {
  mapId: MapId;
  hexes: Record<string, HexTile>;
  vertices: Record<string, Vertex>;
  edges: Record<string, Edge>;
  ports: PortVisual[];
  robberHexId: string;
}

export type ResourceMap = Record<ResourceType, number>;

export interface DevCardInstance {
  id: string;
  type: DevCardType;
  boughtTurn: number;
  played: boolean;
}

export type HouseStyle = 'classic' | 'cabin' | 'pagoda' | 'igloo' | 'tent';
export type CityStyle = 'castle' | 'skyscraper' | 'cathedral' | 'citadel' | 'pyramid';

export const HOUSE_STYLES: Array<{ id: HouseStyle; label: string }> = [
  { id: 'classic', label: 'Cottage' },
  { id: 'cabin', label: 'Log Cabin' },
  { id: 'pagoda', label: 'Pagoda' },
  { id: 'igloo', label: 'Igloo' },
  { id: 'tent', label: 'Viking Tent' },
];

export const CITY_STYLES: Array<{ id: CityStyle; label: string }> = [
  { id: 'castle', label: 'Castle' },
  { id: 'skyscraper', label: 'Skyscraper' },
  { id: 'cathedral', label: 'Cathedral' },
  { id: 'citadel', label: 'Shogun Keep' },
  { id: 'pyramid', label: 'Pyramid' },
];

export interface PlayerState {
  id: string; // persistent profile ID (Discord ID or browser UUID)
  name: string;
  avatarUrl?: string;
  color: PlayerColor;
  team?: TeamId;
  houseStyle?: HouseStyle;
  cityStyle?: CityStyle;
  forfeited?: boolean;
  isBot: boolean;
  connected: boolean;
  ready?: boolean; // Lobby ready-check state (bots are always ready)
  resources: ResourceMap;
  wildcards: number; // 'Any' (?) wildcard cards — everyone starts with 1!
  devCards: DevCardInstance[];
  knightsPlayed: number;
  settlementsLeft: number;
  citiesLeft: number;
  roadsLeft: number;
  boatsLeft?: number; // Seafarers ships on island maps (15 per player)
  longestRoadLength: number;
  hasLongestRoad: boolean;
  hasLargestArmy: boolean;
  victoryPoints: number;       // public VP
  secretVictoryPoints: number; // hidden VP cards
}

export type GamePhase =
  | 'lobby'
  | 'setup_forward'
  | 'setup_reverse'
  | 'roll'
  | 'discard'
  | 'robber_move'
  | 'robber_steal'
  | 'gold_pick'
  | 'main'
  | 'road_building'
  | 'finished';

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string | null; // null = open to all players
  offering: ResourceMap;
  requesting: ResourceMap;
  offeringAny?: number;   // Colonist.io '?' wildcard cards offered
  requestingAny?: number; // Colonist.io '?' wildcard cards requested
  acceptedBy: string[]; // Colonist.io two-step: players who clicked ✓
  declinedBy: string[]; // players who clicked ✗
  createdAt: number;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  playerId?: string;
  playerName?: string;
  playerColor?: PlayerColor;
  message: string;
  kind: 'system' | 'dice' | 'build' | 'trade' | 'robber' | 'dev' | 'chat' | 'victory';
}

export interface RoomSettings {
  mapId: MapId;
  maxPlayers: number; // 2..8
  vpToWin: number;    // 8..15
  turnTimerSeconds: number; // 0 = unlimited, 60, 90, 120
  friendlyRobber: boolean;  // cannot rob players with <= 2 VP
  balancedDice: boolean;    // shuffled 36-roll deck for fair Colonist-style distribution
  goldTiles?: boolean;      // toggle Gold River hexes ON/OFF (defaults OFF except El Dorado)
  largeMap?: boolean;       // toggle Standard (4-5P) vs Large (6-8P) map size
  teamsEnabled?: boolean;   // toggle Teams Mode (share resources & collaborate to build)
  discardLimit: number;     // default 7 (or 9 for 6-8 players)
}

export interface GameState {
  roomId: string;
  roomCode: string;
  hostId: string;
  discordChannelId?: string;
  groupId: string;   // 'global' or `guild:<discordGuildId>`
  groupName: string; // 'Global' or Discord Server Name
  settings: RoomSettings;
  phase: GamePhase;
  turnNumber: number;
  currentPlayerIndex: number;
  setupStep: 'settlement' | 'road';
  lastPlacedSettlementVertexId: string | null;
  dice: [number, number] | null;
  diceHistory: Record<number, number>;
  totalRolls: number;
  playedDevCardThisTurn: boolean;
  roadBuildingRemaining: number;
  pendingDiscards: Record<string, number>; // playerId -> number of cards to discard
  pendingGoldPicks: Record<string, number>; // playerId -> number of free resources to pick from gold hex
  stealCandidates: string[]; // playerIds eligible to be stolen from
  players: PlayerState[];
  board: BoardState | null;
  previewBoard?: BoardState | null; // Synced lobby map preview shared with all players
  devCardDeckCount: number;
  activeTrades: TradeOffer[];
  logs: LogEntry[];
  winnerId: string | null;
  winnerTeam?: TeamId | null;
  lastRobbery?: {
    id: string;
    thiefId: string;
    thiefName: string;
    victimId: string;
    victimName: string;
    message: string;
  };
  spectatorCount: number;
  turnStartedAt: number;
  turnDeadline?: number; // UTC ms when current turn/phase auto-skips (if turnTimerSeconds > 0)
  createdAt: number;
}

export interface GroupSummary {
  groupId: string;
  groupName: string;
  isDiscord: boolean;
  matchCount: number;
  playerCount: number;
}

export interface LeaderboardEntry {
  playerId: string;
  name: string;
  avatarUrl?: string;
  isDiscord: boolean;
  elo: number;
  gamesPlayed: number;
  wins: number;
  totalVp: number;
  longestRoadAwards: number;
  largestArmyAwards: number;
  lastPlayedAt: number;
}

export interface MatchRecord {
  id: string;
  roomCode: string;
  mapId: MapId;
  winnerId: string;
  winnerName: string;
  playerCount: number;
  turns: number;
  finishedAt: number;
  standings: Array<{
    playerId: string;
    name: string;
    color: PlayerColor;
    vp: number;
    isBot: boolean;
    eloDelta: number;
  }>;
}

export interface RoomSummary {
  roomCode: string;
  hostName: string;
  mapId: MapId;
  playerCount: number;
  maxPlayers: number;
  spectatorCount: number;
  phase: GamePhase;
  hasDiscordChannel: boolean;
}

export const BUILD_COSTS: Record<'road' | 'boat' | 'settlement' | 'city' | 'dev_card', Partial<ResourceMap>> = {
  road: { wood: 1, brick: 1 },
  boat: { wood: 1, sheep: 1 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
  city: { wheat: 2, ore: 3 },
  dev_card: { sheep: 1, wheat: 1, ore: 1 },
};

export function emptyResources(): ResourceMap {
  return { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
}

export function totalResources(r: ResourceMap): number {
  return r.wood + r.brick + r.sheep + r.wheat + r.ore;
}

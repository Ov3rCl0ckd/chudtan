import { calculateLongestRoad, shuffle } from './hex.js';
import {
  BUILD_COSTS,
  BoardState,
  DevCardType,
  GameState,
  HexTile,
  LogEntry,
  PlayerState,
  RESOURCES,
  ResourceMap,
  ResourceType,
  TEAMS,
  TERRAIN_TO_RESOURCE,
  TeamId,
  TradeOffer,
  Vertex,
  emptyResources,
  totalResources,
} from './types.js';

export interface EngineResult {
  ok: boolean;
  error?: string;
}

let logSeq = 1;
export function addLog(
  state: GameState,
  message: string,
  kind: LogEntry['kind'] = 'system',
  player?: PlayerState
) {
  state.logs.push({
    id: `log_${Date.now()}_${logSeq++}`,
    timestamp: Date.now(),
    playerId: player?.id,
    playerName: player?.name,
    playerColor: player?.color,
    message,
    kind,
  });
  if (state.logs.length > 200) {
    state.logs = state.logs.slice(-200);
  }
}

export function createDevCardDeck(playerCount: number): DevCardType[] {
  const deck: DevCardType[] = [
    ...Array(14).fill('knight'),
    ...Array(5).fill('victory_point'),
    ...Array(2).fill('road_building'),
    ...Array(2).fill('year_of_plenty'),
    ...Array(2).fill('monopoly'),
  ];
  // Scale deck for 5-8 players
  if (playerCount >= 5) {
    deck.push(
      ...Array(6).fill('knight'),
      ...Array(2).fill('road_building'),
      ...Array(2).fill('year_of_plenty'),
      ...Array(2).fill('monopoly')
    );
  }
  if (playerCount >= 7) {
    deck.push(
      ...Array(4).fill('knight'),
      'victory_point',
      'road_building',
      'year_of_plenty',
      'monopoly'
    );
  }
  return shuffle(deck);
}

export function getCurrentPlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

export function getPlayer(state: GameState, playerId: string): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

export function hasResources(player: PlayerState, cost: Partial<ResourceMap>): boolean {
  for (const res of RESOURCES) {
    const req = cost[res] || 0;
    if (player.resources[res] < req) return false;
  }
  return true;
}

export function deductResources(player: PlayerState, cost: Partial<ResourceMap>) {
  for (const res of RESOURCES) {
    player.resources[res] -= cost[res] || 0;
  }
}

export function addResources(player: PlayerState, gain: Partial<ResourceMap>) {
  for (const res of RESOURCES) {
    player.resources[res] += gain[res] || 0;
  }
}

export function getTradeRate(board: BoardState, playerId: string, resource: ResourceType): number {
  let best = 4;
  for (const v of Object.values(board.vertices)) {
    if (v.building?.playerId === playerId && v.port) {
      if (v.port === resource) return 2;
      if (v.port === 'any') best = Math.min(best, 3);
    }
  }
  return best;
}

export function boardHasSea(board: BoardState | null): boolean {
  if (!board) return false;
  return Object.values(board.hexes).some((h) => h.terrain === 'sea');
}

export function vertexTouchesLand(board: BoardState, v: Vertex): boolean {
  return v.hexIds.some((hid) => board.hexes[hid] && board.hexes[hid].terrain !== 'sea');
}

export function getTeammates(state: GameState, player: PlayerState): PlayerState[] {
  if (!state.settings.teamsEnabled || !player.team) return [];
  return state.players.filter(
    (p) => p.id !== player.id && !p.forfeited && p.team === player.team
  );
}

export function getAllyIds(state: GameState, playerId: string): Set<string> {
  const ids = new Set<string>([playerId]);
  if (!state.settings.teamsEnabled) return ids;
  const me = state.players.find((p) => p.id === playerId);
  if (!me?.team) return ids;
  for (const p of state.players) {
    if (!p.forfeited && p.team === me.team) ids.add(p.id);
  }
  return ids;
}

export function getTeamCombinedResources(state: GameState, player: PlayerState): ResourceMap {
  const total = { ...player.resources };
  for (const mate of getTeammates(state, player)) {
    for (const r of RESOURCES) {
      total[r] += mate.resources[r];
    }
  }
  return total;
}

export function hasTeamResources(
  state: GameState,
  player: PlayerState,
  cost: Partial<ResourceMap>
): boolean {
  const pool = getTeamCombinedResources(state, player);
  for (const r of RESOURCES) {
    if (pool[r] < (cost[r] || 0)) return false;
  }
  return true;
}

/** Deducts from player first, then borrows any shortfall from teammates in Teams Mode. Returns borrowed summary strings. */
function deductTeamResources(
  state: GameState,
  player: PlayerState,
  cost: Partial<ResourceMap>
): string[] {
  const borrowedNotes: string[] = [];
  const mates = getTeammates(state, player);
  for (const r of RESOURCES) {
    let needed = cost[r] || 0;
    if (needed <= 0) continue;
    const ownUse = Math.min(player.resources[r], needed);
    player.resources[r] -= ownUse;
    needed -= ownUse;
    if (needed > 0) {
      for (const mate of mates) {
        if (needed <= 0) break;
        const take = Math.min(mate.resources[r], needed);
        if (take > 0) {
          mate.resources[r] -= take;
          needed -= take;
          borrowedNotes.push(`${take} ${r} from ${mate.name}`);
        }
      }
    }
  }
  return borrowedNotes;
}

export function getTeamVpTarget(state: GameState, teamId?: TeamId): number {
  if (!state.settings.teamsEnabled || !teamId) return state.settings.vpToWin;
  const members = state.players.filter((p) => !p.forfeited && p.team === teamId);
  const count = Math.max(1, members.length);
  if (count === 1) return state.settings.vpToWin;
  return Math.round(state.settings.vpToWin * (1 + 0.6 * (count - 1)));
}

export function getValidSetupSettlementVertices(board: BoardState): string[] {
  const valid: string[] = [];
  for (const v of Object.values(board.vertices)) {
    if (v.building) continue;
    if (!vertexTouchesLand(board, v)) continue;
    const tooClose = v.adjacentVertexIds.some((adjId) => board.vertices[adjId]?.building !== null);
    if (!tooClose) valid.push(v.id);
  }
  return valid;
}

export function getValidSettlementVertices(
  board: BoardState,
  playerId: string,
  allyIds?: Set<string>
): string[] {
  const allies = allyIds || new Set([playerId]);
  const valid: string[] = [];
  for (const v of Object.values(board.vertices)) {
    if (v.building) continue;
    if (!vertexTouchesLand(board, v)) continue;
    const tooClose = v.adjacentVertexIds.some((adjId) => board.vertices[adjId]?.building !== null);
    if (tooClose) continue;
    const touchesOwnRoadOrBoat = v.adjacentEdgeIds.some(
      (eid) => board.edges[eid]?.roadPlayerId && allies.has(board.edges[eid]!.roadPlayerId!)
    );
    if (touchesOwnRoadOrBoat) valid.push(v.id);
  }
  return valid;
}

export function getValidCityVertices(board: BoardState, playerId: string): string[] {
  return Object.values(board.vertices)
    .filter((v) => v.building?.playerId === playerId && v.building.type === 'settlement')
    .map((v) => v.id);
}

export function getValidRoadEdges(
  board: BoardState,
  playerId: string,
  mustTouchVertexId?: string | null,
  allyIds?: Set<string>
): string[] {
  const allies = allyIds || new Set([playerId]);
  const valid: string[] = [];
  for (const e of Object.values(board.edges)) {
    if (e.roadPlayerId) continue;
    // Land roads can only be placed on edges touching land
    if (e.isLand === false) continue;
    if (mustTouchVertexId) {
      if (e.v1 === mustTouchVertexId || e.v2 === mustTouchVertexId) {
        valid.push(e.id);
      }
      continue;
    }

    const endpoints = [e.v1, e.v2];
    const connected = endpoints.some((vid) => {
      const v = board.vertices[vid];
      if (!v) return false;
      if (v.building && allies.has(v.building.playerId)) return true;
      // Cannot continue through an enemy settlement/city
      if (v.building && !allies.has(v.building.playerId)) return false;
      return v.adjacentEdgeIds.some((adjEid) => {
        const adj = board.edges[adjEid];
        return adj?.roadPlayerId && allies.has(adj.roadPlayerId) && adj.roadType !== 'boat';
      });
    });
    if (connected) valid.push(e.id);
  }
  return valid;
}

export function getValidBoatEdges(
  board: BoardState,
  playerId: string,
  allyIds?: Set<string>
): string[] {
  if (!boardHasSea(board)) return [];
  const allies = allyIds || new Set([playerId]);
  const valid: string[] = [];
  for (const e of Object.values(board.edges)) {
    if (e.roadPlayerId) continue;
    if (!e.isWater) continue;

    const endpoints = [e.v1, e.v2];
    const connected = endpoints.some((vid) => {
      const v = board.vertices[vid];
      if (!v) return false;
      if (v.building && allies.has(v.building.playerId)) return true;
      // Cannot sail through an enemy coastal settlement/city
      if (v.building && !allies.has(v.building.playerId)) return false;
      return v.adjacentEdgeIds.some((adjEid) => {
        const adj = board.edges[adjEid];
        return adj?.roadPlayerId && allies.has(adj.roadPlayerId) && adj.roadType === 'boat';
      });
    });
    if (connected) valid.push(e.id);
  }
  return valid;
}

export function recalculateScoresAndAwards(state: GameState) {
  if (!state.board) return;

  // 1. Longest Road
  let currentHolder = state.players.find((p) => p.hasLongestRoad) || null;
  let maxLen = currentHolder ? calculateLongestRoad(state.board, currentHolder.id) : 0;

  for (const p of state.players) {
    p.longestRoadLength = calculateLongestRoad(state.board, p.id);
  }

  // If current holder dropped below 5, they lose it
  if (currentHolder && currentHolder.longestRoadLength < 5) {
    currentHolder.hasLongestRoad = false;
    currentHolder = null;
    maxLen = 0;
  }

  // Find strictly greater holder >= 5 (or highest >= 5 if nobody holds it)
  let bestCandidate: PlayerState | null = currentHolder;
  let bestLen = currentHolder ? currentHolder.longestRoadLength : 4;

  for (const p of state.players) {
    if (p.longestRoadLength > bestLen) {
      bestLen = p.longestRoadLength;
      bestCandidate = p;
    }
  }

  // Handle tie when nobody currently holds it
  if (!currentHolder && bestCandidate) {
    const tied = state.players.filter((p) => p.longestRoadLength === bestLen);
    if (tied.length > 1) {
      bestCandidate = null;
    }
  }

  for (const p of state.players) {
    const had = p.hasLongestRoad;
    p.hasLongestRoad = bestCandidate?.id === p.id;
    if (!had && p.hasLongestRoad) {
      addLog(state, `${p.name} claimed Longest Road (${p.longestRoadLength})! (+2 VP)`, 'build', p);
    }
  }

  // 2. Largest Army
  let armyHolder = state.players.find((p) => p.hasLargestArmy) || null;
  let bestKnights = armyHolder ? armyHolder.knightsPlayed : 2;
  let newArmyHolder: PlayerState | null = armyHolder;

  for (const p of state.players) {
    if (p.knightsPlayed > bestKnights) {
      bestKnights = p.knightsPlayed;
      newArmyHolder = p;
    }
  }

  for (const p of state.players) {
    const had = p.hasLargestArmy;
    p.hasLargestArmy = newArmyHolder?.id === p.id;
    if (!had && p.hasLargestArmy) {
      addLog(state, `${p.name} claimed Largest Army (${p.knightsPlayed} knights)! (+2 VP)`, 'dev', p);
    }
  }

  // 3. Victory Points
  for (const p of state.players) {
    let publicVp = 0;
    for (const v of Object.values(state.board.vertices)) {
      if (v.building?.playerId === p.id) {
        publicVp += v.building.type === 'city' ? 2 : 1;
      }
    }
    if (p.hasLongestRoad) publicVp += 2;
    if (p.hasLargestArmy) publicVp += 2;

    const secretVp = p.devCards.filter((c) => c.type === 'victory_point').length;
    p.victoryPoints = publicVp;
    p.secretVictoryPoints = secretVp;

    // Official Catan rule: a player (or their team) can only win on their own turn
    const activePlayer = getCurrentPlayer(state);
    if (!state.settings.teamsEnabled) {
      if (
        activePlayer &&
        p.id === activePlayer.id &&
        publicVp + secretVp >= state.settings.vpToWin &&
        state.phase !== 'finished'
      ) {
        state.phase = 'finished';
        state.winnerId = p.id;
        addLog(
          state,
          `🏆 ${p.name} won the game with ${publicVp + secretVp} Victory Points!`,
          'victory',
          p
        );
      }
    }
  }

  // Teams Mode Victory Check: combined team VP reaches team target on active teammate's turn!
  if (state.settings.teamsEnabled && state.phase !== 'finished') {
    const activePlayer = getCurrentPlayer(state);
    if (activePlayer?.team) {
      const teamMembers = state.players.filter(
        (pl) => !pl.forfeited && pl.team === activePlayer.team
      );
      const combinedVp = teamMembers.reduce(
        (acc, pl) => acc + pl.victoryPoints + pl.secretVictoryPoints,
        0
      );
      const targetVp = getTeamVpTarget(state, activePlayer.team);
      if (combinedVp >= targetVp) {
        const teamMeta = TEAMS.find((t) => t.id === activePlayer.team);
        state.phase = 'finished';
        state.winnerId = activePlayer.id;
        state.winnerTeam = activePlayer.team;
        addLog(
          state,
          `🏆 ${teamMeta?.name || `Team ${activePlayer.team}`} (${teamMembers.map((m) => m.name).join(' & ')}) won with ${combinedVp} combined VP!`,
          'victory',
          activePlayer
        );
      }
    }
  }
}

export function placeSetupSettlement(
  state: GameState,
  playerId: string,
  vertexId: string
): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  if (state.phase !== 'setup_forward' && state.phase !== 'setup_reverse') {
    return { ok: false, error: 'Not in setup phase' };
  }
  if (state.setupStep !== 'settlement') {
    return { ok: false, error: 'Place a road next' };
  }
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };

  const valid = getValidSetupSettlementVertices(state.board);
  if (!valid.includes(vertexId)) {
    return { ok: false, error: 'Invalid settlement location (too close to another settlement)' };
  }

  const v = state.board.vertices[vertexId];
  v.building = { playerId, type: 'settlement' };
  current.settlementsLeft -= 1;
  state.lastPlacedSettlementVertexId = vertexId;
  state.setupStep = 'road';

  // On second settlement (setup_reverse), grant starting resources
  if (state.phase === 'setup_reverse') {
    const gained: string[] = [];
    for (const hid of v.hexIds) {
      const tile: HexTile | undefined = state.board.hexes[hid];
      if (!tile) continue;
      const res = TERRAIN_TO_RESOURCE[tile.terrain];
      if (res) {
        current.resources[res] += 1;
        gained.push(res);
      } else if (tile.terrain === 'gold') {
        // Grant wheat/wood/ore based on least held so setup stays fast
        const pick = RESOURCES.reduce((a, b) =>
          current.resources[a] <= current.resources[b] ? a : b
        );
        current.resources[pick] += 1;
        gained.push(`${pick} (gold)`);
      }
    }
    addLog(
      state,
      `${current.name} placed their 2nd settlement${gained.length ? ` and received ${gained.join(', ')}` : ''}.`,
      'build',
      current
    );
  } else {
    addLog(state, `${current.name} placed their 1st settlement.`, 'build', current);
  }

  recalculateScoresAndAwards(state);
  return { ok: true };
}

export function placeSetupRoad(state: GameState, playerId: string, edgeId: string): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  if (state.phase !== 'setup_forward' && state.phase !== 'setup_reverse') {
    return { ok: false, error: 'Not in setup phase' };
  }
  if (state.setupStep !== 'road') return { ok: false, error: 'Place a settlement first' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };

  const valid = getValidRoadEdges(state.board, playerId, state.lastPlacedSettlementVertexId);
  if (!valid.includes(edgeId)) {
    return { ok: false, error: 'Road must connect to your just-placed settlement' };
  }

  state.board.edges[edgeId].roadPlayerId = playerId;
  current.roadsLeft -= 1;
  state.setupStep = 'settlement';
  state.lastPlacedSettlementVertexId = null;

  // Advance snake draft
  if (state.phase === 'setup_forward') {
    if (state.currentPlayerIndex < state.players.length - 1) {
      state.currentPlayerIndex += 1;
    } else {
      state.phase = 'setup_reverse';
    }
  } else {
    if (state.currentPlayerIndex > 0) {
      state.currentPlayerIndex -= 1;
    } else {
      state.phase = 'roll';
      state.turnNumber = 1;
      state.turnStartedAt = Date.now();
      addLog(state, 'Setup complete! Let the game begin!', 'system');
    }
  }

  recalculateScoresAndAwards(state);
  return { ok: true };
}

/** Creates a shuffled 36-card 2d6 deck with exact probability distribution */
export function createBalancedDiceDeck(): Array<[number, number]> {
  const pairs: Array<[number, number]> = [];
  for (let d1 = 1; d1 <= 6; d1++) {
    for (let d2 = 1; d2 <= 6; d2++) {
      pairs.push([d1, d2]);
    }
  }
  return shuffle(pairs);
}

export function rollDice(
  state: GameState,
  playerId: string,
  balancedDeck?: Array<[number, number]>
): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  if (state.phase !== 'roll') return { ok: false, error: 'Cannot roll dice right now' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };

  let d1: number;
  let d2: number;
  if (state.settings.balancedDice && balancedDeck) {
    // Reshuffle when <= 5 cards remain so players cannot card-count the tail
    if (balancedDeck.length <= 5) {
      balancedDeck.splice(0, balancedDeck.length, ...createBalancedDiceDeck());
    }
    const pair = balancedDeck.pop()!;
    d1 = pair[0];
    d2 = pair[1];
  } else {
    d1 = Math.floor(Math.random() * 6) + 1;
    d2 = Math.floor(Math.random() * 6) + 1;
  }
  const sum = d1 + d2;
  state.dice = [d1, d2];
  state.diceHistory[sum] = (state.diceHistory[sum] || 0) + 1;
  state.totalRolls = (state.totalRolls || 0) + 1;

  addLog(state, `${current.name} rolled a ${sum} (${d1} + ${d2}).`, 'dice', current);

  if (sum === 7) {
    // Check who must discard
    const pending: Record<string, number> = {};
    for (const p of state.players) {
      const count = totalResources(p.resources);
      if (count > state.settings.discardLimit) {
        pending[p.id] = Math.floor(count / 2);
      }
    }
    state.pendingDiscards = pending;
    if (Object.keys(pending).length > 0) {
      state.phase = 'discard';
      const names = Object.keys(pending)
        .map((pid) => `${getPlayer(state, pid)?.name} (${pending[pid]})`)
        .join(', ');
      addLog(state, `Robber activated! Waiting for discards: ${names}.`, 'robber');
    } else {
      state.phase = 'robber_move';
      addLog(state, `${current.name} must move the Robber.`, 'robber', current);
    }
    return { ok: true };
  }

  // Distribute resources
  const gainsByPlayer = new Map<string, ResourceMap>();
  const goldPicks: Record<string, number> = {};

  for (const hex of Object.values(state.board.hexes)) {
    if (hex.numberToken !== sum || hex.hasRobber) continue;
    const res = TERRAIN_TO_RESOURCE[hex.terrain];

    for (const v of Object.values(state.board.vertices)) {
      if (!v.building || !v.hexIds.includes(hex.id)) continue;
      const pid = v.building.playerId;
      const owner = getPlayer(state, pid);
      if (!owner || owner.forfeited) continue;
      const amount = v.building.type === 'city' ? 2 : 1;

      if (hex.terrain === 'gold') {
        goldPicks[pid] = (goldPicks[pid] || 0) + amount;
      } else if (res) {
        if (!gainsByPlayer.has(pid)) gainsByPlayer.set(pid, emptyResources());
        gainsByPlayer.get(pid)![res] += amount;
      }
    }
  }

  for (const [pid, gain] of gainsByPlayer.entries()) {
    const p = getPlayer(state, pid);
    if (!p) continue;
    addResources(p, gain);
    const parts = RESOURCES.filter((r) => gain[r] > 0).map((r) => `+${gain[r]} ${r}`);
    if (parts.length > 0) {
      addLog(state, `${p.name} collected ${parts.join(', ')}.`, 'dice', p);
    }
  }

  if (Object.keys(goldPicks).length > 0) {
    state.pendingGoldPicks = goldPicks;
    state.phase = 'gold_pick';
    addLog(state, `Gold hex triggered! Players may pick their bonus resource(s).`, 'dice');
  } else {
    state.phase = 'main';
  }

  return { ok: true };
}

export function discardCards(
  state: GameState,
  playerId: string,
  cards: Partial<ResourceMap>
): EngineResult {
  if (state.phase !== 'discard') return { ok: false, error: 'Not in discard phase' };
  const required = state.pendingDiscards[playerId];
  if (!required) return { ok: false, error: 'You do not need to discard' };

  const player = getPlayer(state, playerId);
  if (!player) return { ok: false, error: 'Player not found' };

  let total = 0;
  for (const r of RESOURCES) {
    const amt = cards[r] || 0;
    if (amt < 0 || amt > player.resources[r]) {
      return { ok: false, error: 'Invalid discard amount' };
    }
    total += amt;
  }
  if (total !== required) {
    return { ok: false, error: `Must discard exactly ${required} cards` };
  }

  deductResources(player, cards);
  delete state.pendingDiscards[playerId];
  addLog(state, `${player.name} discarded ${required} cards.`, 'robber', player);

  if (Object.keys(state.pendingDiscards).length === 0) {
    state.phase = 'robber_move';
    const current = getCurrentPlayer(state);
    addLog(state, `${current.name} must move the Robber.`, 'robber', current);
  }
  return { ok: true };
}

export function pickGoldResources(
  state: GameState,
  playerId: string,
  picks: Partial<ResourceMap>
): EngineResult {
  if (state.phase !== 'gold_pick') return { ok: false, error: 'Not in gold pick phase' };
  const required = state.pendingGoldPicks[playerId];
  if (!required) return { ok: false, error: 'You have no pending gold resources' };

  const player = getPlayer(state, playerId);
  if (!player) return { ok: false, error: 'Player not found' };

  let total = 0;
  for (const r of RESOURCES) {
    const amt = picks[r] || 0;
    if (amt < 0) return { ok: false, error: 'Invalid resource count' };
    total += amt;
  }
  if (total !== required) {
    return { ok: false, error: `Pick exactly ${required} resource(s)` };
  }

  addResources(player, picks);
  delete state.pendingGoldPicks[playerId];
  const parts = RESOURCES.filter((r) => (picks[r] || 0) > 0).map((r) => `+${picks[r]} ${r}`);
  addLog(state, `${player.name} claimed ${parts.join(', ')} from Gold!`, 'dice', player);

  if (Object.keys(state.pendingGoldPicks).length === 0) {
    state.phase = 'main';
  }
  return { ok: true };
}

export function moveRobber(state: GameState, playerId: string, hexId: string): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  if (state.phase !== 'robber_move') return { ok: false, error: 'Not moving robber' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };

  const targetHex = state.board.hexes[hexId];
  if (!targetHex || targetHex.terrain === 'sea') {
    return { ok: false, error: 'Invalid robber hex' };
  }
  if (hexId === state.board.robberHexId) {
    return { ok: false, error: 'Must move the robber to a different hex' };
  }

  // Move robber
  if (state.board.hexes[state.board.robberHexId]) {
    state.board.hexes[state.board.robberHexId].hasRobber = false;
  }
  targetHex.hasRobber = true;
  state.board.robberHexId = hexId;

  // Find eligible steal victims adjacent to this hex
  const adjacentOwners = new Set<string>();
  for (const v of Object.values(state.board.vertices)) {
    if (v.building && v.building.playerId !== playerId && v.hexIds.includes(hexId)) {
      const victim = getPlayer(state, v.building.playerId);
      if (!victim || victim.forfeited) continue;
      if (state.settings.teamsEnabled && current.team && victim.team === current.team) continue;
      if (totalResources(victim.resources) === 0) continue;
      if (state.settings.friendlyRobber && victim.victoryPoints <= 2) continue;
      adjacentOwners.add(victim.id);
    }
  }

  const candidates = Array.from(adjacentOwners);
  addLog(state, `${current.name} moved the Robber.`, 'robber', current);

  if (candidates.length === 0) {
    state.stealCandidates = [];
    state.phase = state.dice ? 'main' : 'roll';
    return { ok: true };
  }

  if (candidates.length === 1) {
    state.stealCandidates = candidates;
    state.phase = 'robber_steal';
    return stealFromPlayer(state, playerId, candidates[0]);
  }

  state.stealCandidates = candidates;
  state.phase = 'robber_steal';
  return { ok: true };
}

function formatRobberyMessage(mapId: GameState['settings']['mapId'], thief: string, victim: string): string {
  const lines: Record<string, string[]> = {
    uk: [
      `🔪 Get cheffed mate! ${thief} ran ${victim}'s pockets!`,
      `🔪 Bruv! ${thief} taxed ${victim} on ends!`,
    ],
    canada: [
      `🍁 Sorry eh! ${thief} cross-checked ${victim} and took a card!`,
      `🍁 Oh yeah bud! ${thief} stole ${victim}'s Timbits!`,
    ],
    usa: [
      `🤠 Hit the road dude, this is private property! ${thief} robbed ${victim}!`,
    ],
    japan: [
      `🥷 Nothing personnel kid — ${thief} shadow-stepped ${victim}!`,
      `🥷 ${thief} struck from the blossoms and robbed ${victim}!`,
    ],
    italy: [
      `🤌 ${thief} made ${victim} an offer they couldn't refuse!`,
      `🤌 Capisce? ${thief} collected protection money from ${victim}!`,
    ],
    archipelago: [
      `🏴‍☠️ Ahoy! ${thief} boarded ${victim} and took their loot!`,
    ],
    desert_oasis: [
      `🏜️ ${thief} ambushed ${victim}'s caravan in the dunes!`,
    ],
    gold_rush: [
      `💰 ${thief} plundered ${victim}'s gold stash!`,
    ],
  };
  const choices = lines[mapId] || [`🦹 Stand and deliver! ${thief} robbed ${victim}!`];
  return choices[Math.floor(Math.random() * choices.length)];
}

export function stealFromPlayer(
  state: GameState,
  playerId: string,
  targetPlayerId: string
): EngineResult {
  if (state.phase !== 'robber_steal') return { ok: false, error: 'Not in steal phase' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (!state.stealCandidates.includes(targetPlayerId)) {
    return { ok: false, error: 'Invalid steal target' };
  }

  const victim = getPlayer(state, targetPlayerId);
  if (!victim) return { ok: false, error: 'Victim not found' };

  const pool: ResourceType[] = [];
  for (const r of RESOURCES) {
    for (let i = 0; i < victim.resources[r]; i++) pool.push(r);
  }
  if (pool.length > 0) {
    const stolen = pool[Math.floor(Math.random() * pool.length)];
    victim.resources[stolen] -= 1;
    current.resources[stolen] += 1;
    const msg = formatRobberyMessage(state.settings.mapId, current.name, victim.name);
    state.lastRobbery = {
      id: `rob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      thiefId: current.id,
      thiefName: current.name,
      victimId: victim.id,
      victimName: victim.name,
      message: msg,
    };
    addLog(state, msg, 'robber', current);
  }

  state.stealCandidates = [];
  state.phase = state.dice ? 'main' : 'roll';
  return { ok: true };
}

export function buildRoad(state: GameState, playerId: string, edgeId: string): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  const isFree = state.phase === 'road_building';
  if (state.phase !== 'main' && !isFree) {
    return { ok: false, error: 'Cannot build road right now' };
  }
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (current.roadsLeft <= 0) return { ok: false, error: 'No roads left' };
  if (!isFree && !hasTeamResources(state, current, BUILD_COSTS.road)) {
    return { ok: false, error: 'Not enough resources for a road' };
  }

  const allies = getAllyIds(state, playerId);
  const valid = getValidRoadEdges(state.board, playerId, null, allies);
  if (!valid.includes(edgeId)) return { ok: false, error: 'Invalid road placement' };

  const borrowed = isFree ? [] : deductTeamResources(state, current, BUILD_COSTS.road);
  state.board.edges[edgeId].roadPlayerId = playerId;
  state.board.edges[edgeId].roadType = 'road';
  current.roadsLeft -= 1;

  const borrowNote = borrowed.length > 0 ? ` (team shared: ${borrowed.join(', ')})` : '';
  addLog(state, `${current.name} built a road${borrowNote}.`, 'build', current);

  if (isFree) {
    state.roadBuildingRemaining -= 1;
    if (
      state.roadBuildingRemaining <= 0 ||
      current.roadsLeft <= 0 ||
      getValidRoadEdges(state.board, playerId, null, allies).length === 0
    ) {
      state.roadBuildingRemaining = 0;
      state.phase = state.dice ? 'main' : 'roll';
    }
  }

  recalculateScoresAndAwards(state);
  return { ok: true };
}

export function buildBoat(state: GameState, playerId: string, edgeId: string): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  if (!boardHasSea(state.board)) {
    return { ok: false, error: 'Boats are only available on island maps with water' };
  }
  if (state.phase !== 'main') {
    return { ok: false, error: 'Cannot build a boat right now' };
  }
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  const boatsLeft = current.boatsLeft ?? 15;
  if (boatsLeft <= 0) return { ok: false, error: 'No boats left' };
  if (!hasTeamResources(state, current, BUILD_COSTS.boat)) {
    return { ok: false, error: 'Not enough resources for a boat (1 Lumber + 1 Wool)' };
  }

  const allies = getAllyIds(state, playerId);
  const valid = getValidBoatEdges(state.board, playerId, allies);
  if (!valid.includes(edgeId)) return { ok: false, error: 'Invalid boat placement (must be on water connected to your coast or boat)' };

  const borrowed = deductTeamResources(state, current, BUILD_COSTS.boat);
  state.board.edges[edgeId].roadPlayerId = playerId;
  state.board.edges[edgeId].roadType = 'boat';
  current.boatsLeft = boatsLeft - 1;

  const borrowNote = borrowed.length > 0 ? ` (team shared: ${borrowed.join(', ')})` : '';
  addLog(state, `⛵ ${current.name} launched a boat${borrowNote}!`, 'build', current);
  recalculateScoresAndAwards(state);
  return { ok: true };
}

export function buildSettlement(state: GameState, playerId: string, vertexId: string): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  if (state.phase !== 'main') return { ok: false, error: 'Cannot build right now' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (current.settlementsLeft <= 0) return { ok: false, error: 'No settlements left' };
  if (!hasTeamResources(state, current, BUILD_COSTS.settlement)) {
    return { ok: false, error: 'Not enough resources for a settlement' };
  }

  const allies = getAllyIds(state, playerId);
  const valid = getValidSettlementVertices(state.board, playerId, allies);
  if (!valid.includes(vertexId)) return { ok: false, error: 'Invalid settlement placement' };

  const borrowed = deductTeamResources(state, current, BUILD_COSTS.settlement);
  state.board.vertices[vertexId].building = { playerId, type: 'settlement' };
  current.settlementsLeft -= 1;

  const borrowNote = borrowed.length > 0 ? ` (team shared: ${borrowed.join(', ')})` : '';
  addLog(state, `${current.name} built a settlement${borrowNote}.`, 'build', current);
  recalculateScoresAndAwards(state);
  return { ok: true };
}

export function buildCity(state: GameState, playerId: string, vertexId: string): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  if (state.phase !== 'main') return { ok: false, error: 'Cannot build right now' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (current.citiesLeft <= 0) return { ok: false, error: 'No cities left' };
  if (!hasTeamResources(state, current, BUILD_COSTS.city)) {
    return { ok: false, error: 'Not enough resources for a city' };
  }

  const v = state.board.vertices[vertexId];
  if (!v || v.building?.playerId !== playerId || v.building.type !== 'settlement') {
    return { ok: false, error: 'Must upgrade one of your settlements' };
  }

  const borrowed = deductTeamResources(state, current, BUILD_COSTS.city);
  v.building.type = 'city';
  current.citiesLeft -= 1;
  current.settlementsLeft += 1;

  const borrowNote = borrowed.length > 0 ? ` (team shared: ${borrowed.join(', ')})` : '';
  addLog(state, `${current.name} upgraded a settlement to a City${borrowNote}!`, 'build', current);
  recalculateScoresAndAwards(state);
  return { ok: true };
}

export function buyDevCard(
  state: GameState,
  playerId: string,
  deck: DevCardType[]
): EngineResult {
  if (state.phase !== 'main') return { ok: false, error: 'Cannot buy dev card right now' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (deck.length === 0) return { ok: false, error: 'Development card deck is empty' };
  if (!hasTeamResources(state, current, BUILD_COSTS.dev_card)) {
    return { ok: false, error: 'Not enough resources for a development card' };
  }

  const borrowed = deductTeamResources(state, current, BUILD_COSTS.dev_card);
  const type = deck.pop()!;
  state.devCardDeckCount = deck.length;
  current.devCards.push({
    id: `dc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type,
    boughtTurn: state.turnNumber,
    played: false,
  });

  const borrowNote = borrowed.length > 0 ? ` (team shared: ${borrowed.join(', ')})` : '';
  addLog(state, `${current.name} bought a Development Card${borrowNote}.`, 'dev', current);
  recalculateScoresAndAwards(state);
  return { ok: true };
}

/** Direct free resource transfer to a teammate in Teams Mode */
export function shareResourcesWithTeammate(
  state: GameState,
  fromPlayerId: string,
  toPlayerId: string,
  cards: Partial<ResourceMap>
): EngineResult {
  if (!state.settings.teamsEnabled) {
    return { ok: false, error: 'Teams mode is not enabled' };
  }
  if (state.phase === 'lobby' || state.phase === 'finished') {
    return { ok: false, error: 'Cannot share resources right now' };
  }
  const from = getPlayer(state, fromPlayerId);
  const to = getPlayer(state, toPlayerId);
  if (!from || !to) return { ok: false, error: 'Player not found' };
  if (from.id === to.id) return { ok: false, error: 'Cannot share with yourself' };
  if (!from.team || from.team !== to.team) {
    return { ok: false, error: 'You can only share resources with your teammate' };
  }
  if (to.forfeited) return { ok: false, error: 'That teammate has forfeited' };

  const clean = emptyResources();
  let count = 0;
  for (const r of RESOURCES) {
    const amt = Math.max(0, Math.floor(cards[r] || 0));
    if (amt > from.resources[r]) {
      return { ok: false, error: `Not enough ${r} to share` };
    }
    clean[r] = amt;
    count += amt;
  }
  if (count === 0) return { ok: false, error: 'Select at least 1 resource to share' };

  deductResources(from, clean);
  addResources(to, clean);

  const parts = RESOURCES.filter((r) => clean[r] > 0).map((r) => `${clean[r]} ${r}`);
  addLog(state, `🤝 ${from.name} shared ${parts.join(', ')} with teammate ${to.name}!`, 'trade', from);
  return { ok: true };
}

export function playDevCard(
  state: GameState,
  playerId: string,
  cardType: Exclude<DevCardType, 'victory_point'>,
  payload?: { resource?: ResourceType; r1?: ResourceType; r2?: ResourceType }
): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  if (state.phase !== 'main' && !(state.phase === 'roll' && cardType === 'knight')) {
    return { ok: false, error: 'Cannot play that development card right now' };
  }
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };
  if (state.playedDevCardThisTurn) {
    return { ok: false, error: 'You already played a development card this turn' };
  }

  const card = current.devCards.find(
    (c) => c.type === cardType && !c.played && c.boughtTurn < state.turnNumber
  );
  if (!card) {
    return { ok: false, error: 'No playable card of that type (cannot play on turn bought)' };
  }

  card.played = true;
  state.playedDevCardThisTurn = true;

  if (cardType === 'knight') {
    current.knightsPlayed += 1;
    addLog(state, `${current.name} played a Knight!`, 'dev', current);
    recalculateScoresAndAwards(state);
    if (!state.winnerId) {
      state.phase = 'robber_move';
    }
    return { ok: true };
  }

  if (cardType === 'road_building') {
    const validRoads = getValidRoadEdges(state.board, playerId);
    const count = Math.min(2, current.roadsLeft);
    if (count === 0 || validRoads.length === 0) {
      card.played = false;
      state.playedDevCardThisTurn = false;
      return { ok: false, error: 'No valid road locations available for Road Building' };
    }
    state.roadBuildingRemaining = count;
    state.phase = 'road_building';
    addLog(state, `${current.name} played Road Building! Place ${count} free roads.`, 'dev', current);
    return { ok: true };
  }

  if (cardType === 'year_of_plenty') {
    const r1 = payload?.r1;
    const r2 = payload?.r2;
    if (!r1 || !r2) return { ok: false, error: 'Choose 2 resources for Year of Plenty' };
    current.resources[r1] += 1;
    current.resources[r2] += 1;
    addLog(state, `${current.name} played Year of Plenty (+1 ${r1}, +1 ${r2}).`, 'dev', current);
    return { ok: true };
  }

  if (cardType === 'monopoly') {
    const res = payload?.resource;
    if (!res) return { ok: false, error: 'Choose a resource for Monopoly' };
    let stolenTotal = 0;
    for (const p of state.players) {
      if (p.id === playerId) continue;
      const amt = p.resources[res];
      if (amt > 0) {
        p.resources[res] = 0;
        current.resources[res] += amt;
        stolenTotal += amt;
      }
    }
    addLog(
      state,
      `${current.name} played Monopoly on ${res} and collected ${stolenTotal}!`,
      'dev',
      current
    );
    return { ok: true };
  }

  return { ok: false, error: 'Unknown dev card' };
}

export function canBankTradeBundle(
  board: BoardState,
  player: PlayerState,
  offering: ResourceMap,
  requesting: ResourceMap
): boolean {
  const reqTotal = totalResources(requesting);
  if (reqTotal <= 0 || totalResources(offering) <= 0) return false;
  if (!hasResources(player, offering)) return false;

  let credits = 0;
  for (const r of RESOURCES) {
    if (offering[r] > 0 && requesting[r] > 0) return false;
    if (offering[r] > 0) {
      const rate = getTradeRate(board, player.id, r);
      if (offering[r] % rate !== 0) return false;
      credits += offering[r] / rate;
    }
  }
  return credits === reqTotal;
}

export function bankTradeBundle(
  state: GameState,
  playerId: string,
  offering: ResourceMap,
  requesting: ResourceMap
): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  if (state.phase !== 'main') return { ok: false, error: 'Can only trade during main phase' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };

  if (!canBankTradeBundle(state.board, current, offering, requesting)) {
    return { ok: false, error: 'Invalid bank/port trade ratio' };
  }

  deductResources(current, offering);
  addResources(current, requesting);

  const offStr = RESOURCES.filter((r) => offering[r] > 0).map((r) => `${offering[r]} ${r}`).join(', ');
  const reqStr = RESOURCES.filter((r) => requesting[r] > 0).map((r) => `${requesting[r]} ${r}`).join(', ');
  addLog(state, `${current.name} traded ${offStr} for ${reqStr} with the Bank.`, 'trade', current);
  return { ok: true };
}

export function bankTrade(
  state: GameState,
  playerId: string,
  give: ResourceType,
  receive: ResourceType
): EngineResult {
  if (!state.board) return { ok: false, error: 'Board not initialized' };
  const rate = getTradeRate(state.board, playerId, give);
  const offering = emptyResources();
  const requesting = emptyResources();
  offering[give] = rate;
  requesting[receive] = 1;
  return bankTradeBundle(state, playerId, offering, requesting);
}

export function createTradeOffer(
  state: GameState,
  playerId: string,
  offering: ResourceMap,
  requesting: ResourceMap,
  toPlayerId: string | null = null,
  offeringAny = 0,
  requestingAny = 0
): EngineResult {
  if (state.phase !== 'main') return { ok: false, error: 'Can only trade during main phase' };
  const current = getCurrentPlayer(state);
  const proposer = getPlayer(state, playerId);
  if (!proposer) return { ok: false, error: 'Player not found' };

  const cleanOffAny = Math.max(0, Math.floor(offeringAny || 0));
  const cleanReqAny = Math.max(0, Math.floor(requestingAny || 0));

  // Colonist.io rule: active player can offer to anyone; non-active player can counter-offer directly to active player
  const isActive = current.id === playerId;
  const targetId = isActive ? toPlayerId : current.id;

  const totalOff = totalResources(offering) + cleanOffAny;
  const totalReq = totalResources(requesting) + cleanReqAny;

  if (totalOff === 0 || totalReq === 0) {
    return { ok: false, error: 'Offer and request must both include at least 1 card' };
  }
  // Official Catan rule: cannot trade a resource for the same resource type (e.g. brick for brick)
  if (RESOURCES.some((r) => offering[r] > 0 && requesting[r] > 0)) {
    return { ok: false, error: 'Cannot offer and request the same resource type' };
  }
  if (!hasResources(proposer, offering) || totalResources(proposer.resources) < totalOff) {
    return { ok: false, error: 'You do not have enough cards to offer' };
  }

  // Keep max 4 active offers to avoid spam
  if (state.activeTrades.length >= 4) {
    state.activeTrades.shift();
  }

  const offer: TradeOffer = {
    id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    fromPlayerId: playerId,
    toPlayerId: targetId,
    offering,
    requesting,
    offeringAny: cleanOffAny || undefined,
    requestingAny: cleanReqAny || undefined,
    acceptedBy: [],
    declinedBy: [],
    createdAt: Date.now(),
  };
  state.activeTrades.push(offer);

  const offParts = RESOURCES.filter((r) => offering[r] > 0).map((r) => `${offering[r]} ${r}`);
  if (cleanOffAny > 0) offParts.push(`${cleanOffAny} any`);
  const reqParts = RESOURCES.filter((r) => requesting[r] > 0).map((r) => `${requesting[r]} ${r}`);
  if (cleanReqAny > 0) reqParts.push(`${cleanReqAny} any`);

  addLog(
    state,
    isActive
      ? `${proposer.name} wants ${reqParts.join(', ')} for ${offParts.join(', ')}.`
      : `${proposer.name} counter-offered ${offParts.join(', ')} for ${reqParts.join(', ')}.`,
    'trade',
    proposer
  );
  return { ok: true };
}

/** Colonist.io Step 1: Responder clicks ✓ to signal they accept the trade */
export function acceptTradeOffer(
  state: GameState,
  accepterId: string,
  tradeId: string
): EngineResult {
  const offer = state.activeTrades.find((t) => t.id === tradeId);
  if (!offer) return { ok: false, error: 'Trade offer no longer active' };

  if (offer.fromPlayerId === accepterId) return { ok: false, error: 'Cannot accept own trade' };
  if (offer.toPlayerId && offer.toPlayerId !== accepterId) {
    return { ok: false, error: 'Trade offer is directed to another player' };
  }
  if ((offer.offeringAny || 0) > 0 || (offer.requestingAny || 0) > 0) {
    return { ok: false, error: 'Use Counter to pick specific card(s) for an Any (?) trade' };
  }

  const to = getPlayer(state, accepterId);
  if (!to) return { ok: false, error: 'Player not found' };
  if (!hasResources(to, offer.requesting)) {
    return { ok: false, error: 'You do not have the requested resources' };
  }

  // If this was a direct counter-offer to the active player, accepting executes immediately!
  if (offer.toPlayerId === accepterId) {
    return confirmTradeOffer(state, offer.fromPlayerId, tradeId, accepterId, true);
  }

  offer.declinedBy = offer.declinedBy.filter((id) => id !== accepterId);
  if (!offer.acceptedBy.includes(accepterId)) {
    offer.acceptedBy.push(accepterId);
  }
  return { ok: true };
}

/** Colonist.io Step 2: Proposer clicks an accepting partner's badge to complete the swap */
export function confirmTradeOffer(
  state: GameState,
  proposerId: string,
  tradeId: string,
  partnerId: string,
  bypassAcceptedCheck = false
): EngineResult {
  const idx = state.activeTrades.findIndex((t) => t.id === tradeId);
  if (idx === -1) return { ok: false, error: 'Trade offer no longer active' };
  const offer = state.activeTrades[idx];

  if (offer.fromPlayerId !== proposerId) {
    return { ok: false, error: 'Only the proposer can confirm this trade' };
  }
  if (!bypassAcceptedCheck && !offer.acceptedBy.includes(partnerId)) {
    return { ok: false, error: 'That player has not accepted the trade' };
  }

  const from = getPlayer(state, offer.fromPlayerId);
  const to = getPlayer(state, partnerId);
  if (!from || !to) return { ok: false, error: 'Player not found' };

  if (!hasResources(from, offer.offering)) {
    state.activeTrades.splice(idx, 1);
    return { ok: false, error: 'Proposer no longer has the offered resources' };
  }
  if (!hasResources(to, offer.requesting)) {
    offer.acceptedBy = offer.acceptedBy.filter((id) => id !== partnerId);
    return { ok: false, error: `${to.name} no longer has the requested resources` };
  }

  deductResources(from, offer.offering);
  addResources(to, offer.offering);
  deductResources(to, offer.requesting);
  addResources(from, offer.requesting);

  state.activeTrades.splice(idx, 1);
  addLog(state, `${from.name} & ${to.name} completed a trade!`, 'trade', from);
  return { ok: true };
}

export function declineTradeOffer(
  state: GameState,
  playerId: string,
  tradeId: string
): EngineResult {
  const offer = state.activeTrades.find((t) => t.id === tradeId);
  if (!offer) return { ok: false, error: 'Trade offer not found' };
  offer.acceptedBy = offer.acceptedBy.filter((id) => id !== playerId);
  if (!offer.declinedBy.includes(playerId)) {
    offer.declinedBy.push(playerId);
  }
  return { ok: true };
}

export function cancelTradeOffer(
  state: GameState,
  playerId: string,
  tradeId: string
): EngineResult {
  const idx = state.activeTrades.findIndex((t) => t.id === tradeId);
  if (idx === -1) return { ok: false, error: 'Trade not found' };
  if (state.activeTrades[idx].fromPlayerId !== playerId) {
    return { ok: false, error: 'Not your trade offer' };
  }
  state.activeTrades.splice(idx, 1);
  return { ok: true };
}

export function convertWildcard(
  state: GameState,
  playerId: string,
  resource: ResourceType
): EngineResult {
  if (state.phase === 'lobby' || state.phase === 'finished') {
    return { ok: false, error: 'Cannot use an Any card right now' };
  }
  const player = getPlayer(state, playerId);
  if (!player) return { ok: false, error: 'Player not found' };
  if ((player.wildcards || 0) <= 0) {
    return { ok: false, error: 'You have no Any (?) cards left' };
  }
  player.wildcards -= 1;
  player.resources[resource] += 1;
  addLog(state, `${player.name} converted an Any (?) card into 1 ${resource}.`, 'system', player);
  return { ok: true };
}

function advanceToNextActivePlayer(state: GameState): void {
  const n = state.players.length;
  for (let i = 1; i <= n; i++) {
    const idx = (state.currentPlayerIndex + i) % n;
    if (!state.players[idx].forfeited) {
      state.currentPlayerIndex = idx;
      return;
    }
  }
}

export function forfeitPlayer(
  state: GameState,
  playerId: string,
  recipientId?: string | null
): EngineResult {
  if (state.phase === 'lobby' || state.phase === 'finished') {
    return { ok: false, error: 'Cannot forfeit right now' };
  }
  const player = getPlayer(state, playerId);
  if (!player) return { ok: false, error: 'Player not found' };
  if (player.forfeited) return { ok: false, error: 'You have already forfeited' };

  const activeOthers = state.players.filter((p) => p.id !== playerId && !p.forfeited);
  if (activeOthers.length === 0) {
    return { ok: false, error: 'No other active players remaining' };
  }

  player.forfeited = true;

  // Cancel any open trades by this player
  state.activeTrades = state.activeTrades.filter((t) => t.fromPlayerId !== playerId);

  // Gather all resources + wildcards to give away
  const totalCards = totalResources(player.resources);
  const totalWild = player.wildcards || 0;
  const target =
    recipientId && recipientId !== 'split'
      ? activeOthers.find((p) => p.id === recipientId) || null
      : null;

  if (target) {
    for (const r of RESOURCES) {
      target.resources[r] += player.resources[r];
      player.resources[r] = 0;
    }
    if (totalWild > 0) {
      target.wildcards = (target.wildcards || 0) + totalWild;
      player.wildcards = 0;
    }
    const cardSummary =
      totalCards + totalWild > 0
        ? ` and gave all ${totalCards + totalWild} card(s) to ${target.name}`
        : '';
    addLog(state, `🏳️ ${player.name} forfeited${cardSummary}!`, 'system', player);
  } else {
    // Split cards round-robin among all remaining active players
    let cursor = 0;
    for (const r of RESOURCES) {
      while (player.resources[r] > 0) {
        activeOthers[cursor % activeOthers.length].resources[r] += 1;
        player.resources[r] -= 1;
        cursor += 1;
      }
    }
    while ((player.wildcards || 0) > 0) {
      const dest = activeOthers[cursor % activeOthers.length];
      dest.wildcards = (dest.wildcards || 0) + 1;
      player.wildcards -= 1;
      cursor += 1;
    }
    const cardSummary =
      totalCards + totalWild > 0
        ? ` and split all ${totalCards + totalWild} card(s) among remaining players`
        : '';
    addLog(state, `🏳️ ${player.name} forfeited${cardSummary}!`, 'system', player);
  }

  // Clear pending discard / gold pick for this player
  if (state.pendingDiscards[playerId]) {
    delete state.pendingDiscards[playerId];
    if (state.phase === 'discard' && Object.keys(state.pendingDiscards).length === 0) {
      state.phase = 'robber_move';
    }
  }
  if (state.pendingGoldPicks[playerId]) {
    delete state.pendingGoldPicks[playerId];
    if (state.phase === 'gold_pick' && Object.keys(state.pendingGoldPicks).length === 0) {
      state.phase = 'main';
    }
  }

  // If only 1 non-forfeited player remains, they win immediately!
  if (activeOthers.length === 1) {
    const winner = activeOthers[0];
    state.winnerId = winner.id;
    state.phase = 'finished';
    addLog(state, `🏆 ${winner.name} wins as the last settler standing!`, 'victory', winner);
    return { ok: true };
  }

  // If it was the forfeiting player's turn, advance immediately to the next active player
  const current = getCurrentPlayer(state);
  if (current && current.id === playerId) {
    state.activeTrades = [];
    state.dice = null;
    state.playedDevCardThisTurn = false;
    state.roadBuildingRemaining = 0;
    state.stealCandidates = [];
    advanceToNextActivePlayer(state);
    state.turnNumber += 1;
    state.phase = 'roll';
    state.turnStartedAt = Date.now();
  }

  recalculateScoresAndAwards(state);
  return { ok: true };
}

export function endTurn(state: GameState, playerId: string): EngineResult {
  if (state.phase !== 'main') return { ok: false, error: 'Cannot end turn right now' };
  const current = getCurrentPlayer(state);
  if (current.id !== playerId) return { ok: false, error: 'Not your turn' };

  state.activeTrades = [];
  state.dice = null;
  state.playedDevCardThisTurn = false;
  advanceToNextActivePlayer(state);
  state.turnNumber += 1;
  state.phase = 'roll';
  state.turnStartedAt = Date.now();
  // Check if the newly active player already has enough VP to win on their turn
  recalculateScoresAndAwards(state);
  return { ok: true };
}

/**
 * Returns a view of GameState tailored to a specific viewer (hiding opponents' secret VP & unplayed dev card types).
 */
export function sanitizeStateForPlayer(state: GameState, viewerId: string): GameState {
  const isFinished = state.phase === 'finished';
  return {
    ...state,
    players: state.players.map((p) => {
      if (p.id === viewerId || isFinished) return p;
      return {
        ...p,
        secretVictoryPoints: 0,
        devCards: p.devCards.map((c) => ({
          ...c,
          type: c.played ? c.type : 'knight', // masked for opponents when unplayed
        })),
      };
    }),
  };
}

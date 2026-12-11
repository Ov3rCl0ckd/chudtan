import {
  BUILD_COSTS,
  DevCardType,
  GameState,
  RESOURCES,
  ResourceMap,
  ResourceType,
  addLog,
  bankTrade,
  buildCity,
  buildRoad,
  buildSettlement,
  buyDevCard,
  convertWildcard,
  discardCards,
  emptyResources,
  endTurn,
  getCurrentPlayer,
  getTradeRate,
  getValidCityVertices,
  getValidRoadEdges,
  getValidSettlementVertices,
  getValidSetupSettlementVertices,
  hasResources,
  moveRobber,
  pickGoldResources,
  placeSetupRoad,
  placeSetupSettlement,
  playDevCard,
  rollDice,
  stealFromPlayer,
  totalResources,
} from '@catan/shared';

const PIP_WEIGHT: Record<number, number> = {
  2: 1,
  3: 2,
  4: 3,
  5: 4,
  6: 5,
  8: 5,
  9: 4,
  10: 3,
  11: 2,
  12: 1,
};

function scoreVertex(state: GameState, vertexId: string): number {
  if (!state.board) return 0;
  const v = state.board.vertices[vertexId];
  let score = 0;
  const seenTerrains = new Set<string>();
  for (const hid of v.hexIds) {
    const h = state.board.hexes[hid];
    if (!h) continue;
    const pips = h.numberToken ? PIP_WEIGHT[h.numberToken] || 0 : 0;
    score += h.terrain === 'gold' ? pips * 1.6 : pips;
    if (h.terrain !== 'desert' && h.terrain !== 'sea') {
      seenTerrains.add(h.terrain);
    }
  }
  score += seenTerrains.size * 1.5; // diversity bonus
  if (v.port) score += 1.2;
  return score;
}

/**
 * Executes ONE action for a bot if any bot currently needs to act (discard, gold pick, or active turn).
 * Returns true if an action was taken.
 */
export function stepBotIfNeeded(
  state: GameState,
  devCardDeck: DevCardType[],
  balancedDiceDeck?: Array<[number, number]>
): boolean {
  if (!state.board || state.phase === 'lobby' || state.phase === 'finished') return false;

  // 1. Check if any bot needs to discard
  if (state.phase === 'discard') {
    for (const [pid, count] of Object.entries(state.pendingDiscards)) {
      const bot = state.players.find((p) => p.id === pid && p.isBot);
      if (!bot) continue;
      const toDiscard = emptyResources();
      let left = count;
      const sortedRes = [...RESOURCES].sort((a, b) => bot.resources[b] - bot.resources[a]);
      while (left > 0) {
        for (const r of sortedRes) {
          if (left <= 0) break;
          if (bot.resources[r] - toDiscard[r] > 0) {
            toDiscard[r] += 1;
            left -= 1;
          }
        }
      }
      discardCards(state, bot.id, toDiscard);
      return true;
    }
    return false;
  }

  // 2. Check if any bot needs to pick gold resources
  if (state.phase === 'gold_pick') {
    for (const [pid, count] of Object.entries(state.pendingGoldPicks)) {
      const bot = state.players.find((p) => p.id === pid && p.isBot);
      if (!bot) continue;
      const picks = emptyResources();
      for (let i = 0; i < count; i++) {
        // Pick the resource the bot has least of
        const least = [...RESOURCES].sort(
          (a, b) => bot.resources[a] + picks[a] - (bot.resources[b] + picks[b])
        )[0];
        picks[least] += 1;
      }
      pickGoldResources(state, bot.id, picks);
      return true;
    }
    return false;
  }

  const current = getCurrentPlayer(state);
  if (!current || !current.isBot) return false;

  // 3. Setup phase
  if (state.phase === 'setup_forward' || state.phase === 'setup_reverse') {
    if (state.setupStep === 'settlement') {
      const valid = getValidSetupSettlementVertices(state.board);
      if (valid.length === 0) return false;
      valid.sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a));
      placeSetupSettlement(state, current.id, valid[0]);
      return true;
    } else {
      const valid = getValidRoadEdges(state.board, current.id, state.lastPlacedSettlementVertexId);
      if (valid.length === 0) return false;
      const chosen = valid[Math.floor(Math.random() * valid.length)];
      placeSetupRoad(state, current.id, chosen);
      return true;
    }
  }

  // 4. Roll phase
  if (state.phase === 'roll') {
    rollDice(state, current.id, balancedDiceDeck);
    return true;
  }

  // 5. Robber move
  if (state.phase === 'robber_move') {
    const landHexes = Object.values(state.board.hexes).filter(
      (h) => h.terrain !== 'sea' && h.id !== state.board!.robberHexId
    );
    // Prefer hex with highest pip count adjacent to opponents and not self
    landHexes.sort((a, b) => {
      const scoreHex = (hid: string) => {
        const h = state.board!.hexes[hid];
        let s = h.numberToken ? PIP_WEIGHT[h.numberToken] || 0 : 0;
        let oppCount = 0;
        let selfCount = 0;
        for (const v of Object.values(state.board!.vertices)) {
          if (v.building && v.hexIds.includes(hid)) {
            if (v.building.playerId === current.id) selfCount += 1;
            else oppCount += 1;
          }
        }
        return oppCount * 10 + s - selfCount * 15;
      };
      return scoreHex(b.id) - scoreHex(a.id);
    });
    if (landHexes.length > 0) {
      moveRobber(state, current.id, landHexes[0].id);
      return true;
    }
    return false;
  }

  // 6. Robber steal
  if (state.phase === 'robber_steal') {
    const target = state.stealCandidates[0];
    if (target) {
      stealFromPlayer(state, current.id, target);
      return true;
    }
    return false;
  }

  // 7. Road building dev card
  if (state.phase === 'road_building') {
    const valid = getValidRoadEdges(state.board, current.id);
    if (valid.length > 0) {
      buildRoad(state, current.id, valid[Math.floor(Math.random() * valid.length)]);
      return true;
    }
    state.roadBuildingRemaining = 0;
    state.phase = 'main';
    return true;
  }

  // 8. Main phase: try city -> settlement -> dev card -> road -> bank trade -> end turn
  if (state.phase === 'main') {
    // Convert starting Any (?) wildcard into the resource the bot needs most
    if ((current.wildcards || 0) > 0) {
      const need = [...RESOURCES].sort((a, b) => current.resources[a] - current.resources[b])[0];
      convertWildcard(state, current.id, need);
      return true;
    }

    // Try upgrading city
    if (current.citiesLeft > 0 && hasResources(current, BUILD_COSTS.city)) {
      const cities = getValidCityVertices(state.board, current.id);
      if (cities.length > 0) {
        cities.sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a));
        buildCity(state, current.id, cities[0]);
        return true;
      }
    }

    // Try building settlement
    if (current.settlementsLeft > 0 && hasResources(current, BUILD_COSTS.settlement)) {
      const spots = getValidSettlementVertices(state.board, current.id);
      if (spots.length > 0) {
        spots.sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a));
        buildSettlement(state, current.id, spots[0]);
        return true;
      }
    }

    // Try playing a playable knight if robber is on own hex or just to build army
    if (!state.playedDevCardThisTurn) {
      const knight = current.devCards.find(
        (c) => c.type === 'knight' && !c.played && c.boughtTurn < state.turnNumber
      );
      if (knight && Math.random() < 0.5) {
        playDevCard(state, current.id, 'knight');
        return true;
      }
    }

    // Try building road if we have room and resources
    if (current.roadsLeft > 0 && hasResources(current, BUILD_COSTS.road)) {
      const validRoads = getValidRoadEdges(state.board, current.id);
      if (validRoads.length > 0 && (current.roadsLeft > 7 || Math.random() < 0.45)) {
        buildRoad(state, current.id, validRoads[Math.floor(Math.random() * validRoads.length)]);
        return true;
      }
    }

    // Try buying dev card
    if (devCardDeck.length > 0 && hasResources(current, BUILD_COSTS.dev_card)) {
      buyDevCard(state, current.id, devCardDeck);
      return true;
    }

    // Try bank trade if holding >= rate of any resource
    if (totalResources(current.resources) >= 4) {
      for (const give of RESOURCES) {
        const rate = getTradeRate(state.board, current.id, give);
        if (current.resources[give] >= rate + 1) {
          const need = [...RESOURCES]
            .filter((r) => r !== give)
            .sort((a, b) => current.resources[a] - current.resources[b])[0];
          bankTrade(state, current.id, give, need);
          return true;
        }
      }
    }

    endTurn(state, current.id);
    return true;
  }

  return false;
}

/**
 * Auto-skips or auto-completes the required action when a player's turn timer expires.
 * Returns true if the game state changed.
 */
export function autoSkipTimeoutAction(
  state: GameState,
  balancedDiceDeck?: Array<[number, number]>
): boolean {
  if (!state.board || state.phase === 'lobby' || state.phase === 'finished') return false;

  // 1. Auto-discard for any players who haven't discarded in time
  if (state.phase === 'discard') {
    let acted = false;
    for (const [pid, count] of Object.entries({ ...state.pendingDiscards })) {
      const p = state.players.find((pl) => pl.id === pid);
      if (!p) continue;
      const toDiscard = emptyResources();
      let left = count;
      const sortedRes = [...RESOURCES].sort((a, b) => p.resources[b] - p.resources[a]);
      while (left > 0) {
        let progressed = false;
        for (const r of sortedRes) {
          if (left <= 0) break;
          if (p.resources[r] - toDiscard[r] > 0) {
            toDiscard[r] += 1;
            left -= 1;
            progressed = true;
          }
        }
        if (!progressed) break;
      }
      addLog(state, `⏱️ ${p.name} timed out — auto-discarded ${count} card(s).`, 'system', p);
      discardCards(state, p.id, toDiscard);
      acted = true;
    }
    return acted;
  }

  // 2. Auto-pick gold resources for any players who timed out
  if (state.phase === 'gold_pick') {
    let acted = false;
    for (const [pid, count] of Object.entries({ ...state.pendingGoldPicks })) {
      const p = state.players.find((pl) => pl.id === pid);
      if (!p) continue;
      const picks = emptyResources();
      for (let i = 0; i < count; i++) {
        picks[RESOURCES[i % RESOURCES.length]] += 1;
      }
      addLog(state, `⏱️ ${p.name} timed out — auto-picked gold resource(s).`, 'system', p);
      pickGoldResources(state, p.id, picks);
      acted = true;
    }
    return acted;
  }

  const current = getCurrentPlayer(state);
  if (!current) return false;

  // 3. Setup placement auto-fill
  if (state.phase === 'setup_forward' || state.phase === 'setup_reverse') {
    if (state.setupStep === 'settlement') {
      const spots = getValidSetupSettlementVertices(state.board);
      if (spots.length > 0) {
        spots.sort((a, b) => scoreVertex(state, b) - scoreVertex(state, a));
        addLog(state, `⏱️ ${current.name} timed out — auto-placed settlement.`, 'system', current);
        placeSetupSettlement(state, current.id, spots[0]);
        return true;
      }
    } else {
      const edges = getValidRoadEdges(state.board, current.id, state.lastPlacedSettlementVertexId);
      if (edges.length > 0) {
        addLog(state, `⏱️ ${current.name} timed out — auto-placed road.`, 'system', current);
        placeSetupRoad(state, current.id, edges[0]);
        return true;
      }
    }
    return false;
  }

  // 4. Roll phase -> auto-roll
  if (state.phase === 'roll') {
    addLog(state, `⏱️ ${current.name} timed out — auto-rolled dice.`, 'system', current);
    rollDice(state, current.id, balancedDiceDeck);
    return true;
  }

  // 5. Robber move -> pick any valid land hex
  if (state.phase === 'robber_move') {
    const landHexes = Object.values(state.board.hexes).filter(
      (h) => h.terrain !== 'sea' && h.id !== state.board!.robberHexId
    );
    if (landHexes.length > 0) {
      addLog(state, `⏱️ ${current.name} timed out — auto-moved robber.`, 'system', current);
      moveRobber(state, current.id, landHexes[0].id);
      return true;
    }
    return false;
  }

  // 6. Robber steal -> pick first valid target
  if (state.phase === 'robber_steal') {
    if (state.stealCandidates.length > 0) {
      addLog(state, `⏱️ ${current.name} timed out — auto-stole a card.`, 'system', current);
      stealFromPlayer(state, current.id, state.stealCandidates[0]);
      return true;
    }
    return false;
  }

  // 7. Road building -> cancel remaining free roads and end turn
  if (state.phase === 'road_building') {
    state.roadBuildingRemaining = 0;
    state.phase = state.dice ? 'main' : 'roll';
    if (state.phase === 'main') {
      addLog(state, `⏱️ ${current.name} timed out — turn auto-skipped.`, 'system', current);
      endTurn(state, current.id);
    }
    return true;
  }

  // 8. Main phase -> auto-end turn
  if (state.phase === 'main') {
    addLog(state, `⏱️ ${current.name} timed out — turn auto-skipped.`, 'system', current);
    endTurn(state, current.id);
    return true;
  }

  return false;
}

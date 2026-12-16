import { buildBoardGraph, RawHexSpec, shuffle } from './hex.js';
import { BoardState, MapDefinition, MapId, PortType, TerrainType } from './types.js';

export const MAP_DEFINITIONS: Record<MapId, MapDefinition> = {
  classic: {
    id: 'classic',
    name: 'Classic Island',
    description: 'The iconic 19-hex Catan island. Tight, fast, and classic.',
    recommendedPlayers: '2–4 Players',
    minPlayers: 2,
    maxPlayers: 4,
    defaultVpToWin: 10,
    badge: '19 Hexes',
    hexCount: 19,
  },
  expanded_6p: {
    id: 'expanded_6p',
    name: 'Expanded Island',
    description: 'Balanced 30-hex island tailored for 4–5 players — bigger than Classic without feeling empty.',
    recommendedPlayers: '3–5 Players',
    minPlayers: 2,
    maxPlayers: 6,
    defaultVpToWin: 10,
    badge: '30 Hexes • 5P',
    hexCount: 30,
  },
  grand_8p: {
    id: 'grand_8p',
    name: 'Grand Continent',
    description: 'Spacious 37-hex continent for longer 4–6 player matches with extra room to expand.',
    recommendedPlayers: '4–6 Players',
    minPlayers: 2,
    maxPlayers: 8,
    defaultVpToWin: 11,
    badge: '37 Hexes • Big',
    hexCount: 37,
  },
  archipelago: {
    id: 'archipelago',
    name: 'Grand Archipelago',
    description: 'Tight 31-hex island chain divided by straits with coastal Gold Rivers.',
    recommendedPlayers: '3–5 Players',
    minPlayers: 2,
    maxPlayers: 6,
    defaultVpToWin: 10,
    badge: '31 Hexes • Islands',
    hexCount: 31,
  },
  gold_rush: {
    id: 'gold_rush',
    name: 'El Dorado (Gold Rush)',
    description: 'Rich 32-hex frontier with 3 Gold River hexes that grant any resource of your choice!',
    recommendedPlayers: '3–5 Players',
    minPlayers: 2,
    maxPlayers: 6,
    defaultVpToWin: 11,
    badge: '32 Hexes • Gold',
    hexCount: 32,
  },
  desert_oasis: {
    id: 'desert_oasis',
    name: 'Desert Oasis',
    description: 'Tactical 37-hex realm with a central Golden Oasis ringed by dunes and fertile highlands.',
    recommendedPlayers: '3–6 Players',
    minPlayers: 2,
    maxPlayers: 6,
    defaultVpToWin: 11,
    badge: '37 Hexes • Tactical',
    hexCount: 37,
  },
  usa: {
    id: 'usa',
    name: 'United States',
    description: 'Compact 30-hex American frontier: Pacific coast, Rockies, Plains, Texas & Florida.',
    recommendedPlayers: '3–5 Players',
    minPlayers: 2,
    maxPlayers: 6,
    defaultVpToWin: 10,
    badge: 'Country • 30 Hexes',
    hexCount: 30,
  },
  japan: {
    id: 'japan',
    name: 'Japan Archipelago',
    description: 'Tight 27-hex curving island chain of Hokkaido, Honshu & Kyushu with coastal gold.',
    recommendedPlayers: '3–5 Players',
    minPlayers: 2,
    maxPlayers: 6,
    defaultVpToWin: 10,
    badge: 'Country • 27 Hexes',
    hexCount: 27,
  },
  italy: {
    id: 'italy',
    name: 'Italy & Mediterranean',
    description: 'Compact 28-hex Italian boot from the Alps to Sicily & Sardinia across the sea.',
    recommendedPlayers: '3–5 Players',
    minPlayers: 2,
    maxPlayers: 6,
    defaultVpToWin: 10,
    badge: 'Country • 28 Hexes',
    hexCount: 28,
  },
  uk: {
    id: 'uk',
    name: 'United Kingdom & Ireland',
    description: 'Tight 28-hex Great Britain & Ireland separated by the Irish Sea — fast & competitive.',
    recommendedPlayers: '3–5 Players',
    minPlayers: 2,
    maxPlayers: 6,
    defaultVpToWin: 10,
    badge: 'Country • 28 Hexes',
    hexCount: 28,
  },
  canada: {
    id: 'canada',
    name: 'Canada',
    description:
      'True-to-map Canada — Ellesmere & Baffin Arctic, Yukon/BC, Prairies, Hudson Bay, Southern Ontario, Quebec, Labrador & Maritimes.',
    recommendedPlayers: '3–6 Players',
    minPlayers: 2,
    maxPlayers: 6,
    defaultVpToWin: 10,
    badge: 'Country • 42 Hexes',
    hexCount: 42,
  },
};

export const MAP_LIST: MapDefinition[] = Object.values(MAP_DEFINITIONS);

/** Convert odd-r offset (col, row) to pointy-top axial (q, r) */
function offsetToAxial(col: number, row: number): { q: number; r: number } {
  const q = col - Math.floor((row - (row & 1)) / 2);
  return { q, r: row };
}

/**
 * Parses an ASCII grid of terrain codes into axial hexes.
 * Codes: . = empty (ocean outside map), ~ = sea tile, F = forest, H = hills,
 * P = pasture, W = fields (wheat), M = mountains, D = desert, G = gold, X = random balanced terrain
 */
function parseAsciiMap(rows: string[]): Array<{ q: number; r: number; terrain: TerrainType }> {
  const raw: Array<{ q: number; r: number; code: string }> = [];
  const halfR = Math.floor(rows.length / 2);

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const tokens = rows[rowIdx].trim().split(/\s+/);
    const halfC = Math.floor(tokens.length / 2);
    for (let colIdx = 0; colIdx < tokens.length; colIdx++) {
      const code = tokens[colIdx];
      if (!code || code === '.') continue;
      const { q, r } = offsetToAxial(colIdx - halfC, rowIdx - halfR);
      raw.push({ q, r, code });
    }
  }

  const randomCount = raw.filter((c) => c.code === 'X').length;
  const randomPool = buildTerrainPool(randomCount, { deserts: 0, golds: 0 });
  let rIdx = 0;

  const codeToTerrain: Record<string, TerrainType> = {
    '~': 'sea',
    F: 'forest',
    H: 'hills',
    P: 'pasture',
    W: 'fields',
    M: 'mountains',
    D: 'desert',
    G: 'gold',
  };

  const landTerrains: TerrainType[] = [];
  for (const cell of raw) {
    if (cell.code === '~') continue;
    landTerrains.push(
      cell.code === 'X' ? randomPool[rIdx++] : codeToTerrain[cell.code] || 'pasture'
    );
  }
  // Shuffle all land terrains across the country silhouette so every match is randomized!
  const shuffledLand = shuffle(landTerrains);
  let lIdx = 0;

  return raw.map((cell) => ({
    q: cell.q,
    r: cell.r,
    terrain: cell.code === '~' ? 'sea' : shuffledLand[lIdx++],
  }));
}

/** Generate all axial coordinates within hex radius R (R=2 -> 19, R=3 -> 37, R=4 -> 61) */
function hexRingCoords(radius: number): Array<{ q: number; r: number }> {
  const coords: Array<{ q: number; r: number }> = [];
  for (let q = -radius; q <= radius; q++) {
    const r1 = Math.max(-radius, -q - radius);
    const r2 = Math.min(radius, -q + radius);
    for (let r = r1; r <= r2; r++) {
      coords.push({ q, r });
    }
  }
  return coords;
}

/** Official 5-6 player Catan oval (30 hexes: rows of 3-4-5-6-5-4-3) */
function expanded30Coords(): Array<{ q: number; r: number }> {
  const rows: Array<{ r: number; qMin: number; qMax: number }> = [
    { r: -3, qMin: 1, qMax: 3 },
    { r: -2, qMin: 0, qMax: 3 },
    { r: -1, qMin: -1, qMax: 3 },
    { r: 0, qMin: -2, qMax: 3 },
    { r: 1, qMin: -2, qMax: 2 },
    { r: 2, qMin: -2, qMax: 1 },
    { r: 3, qMin: -2, qMax: 0 },
  ];
  const coords: Array<{ q: number; r: number }> = [];
  for (const row of rows) {
    for (let q = row.qMin; q <= row.qMax; q++) {
      coords.push({ q, r: row.r });
    }
  }
  return coords; // 30 hexes
}

function goldRush32Coords(): Array<{ q: number; r: number }> {
  const all = hexRingCoords(3); // 37
  // Trim 5 outer corners for a tight 32-hex frontier
  const cut = new Set(['3,0', '-3,0', '0,3', '0,-3', '3,-3']);
  return all.filter((c) => !cut.has(`${c.q},${c.r}`));
}

function buildTerrainPool(
  count: number,
  options: { deserts: number; golds: number }
): TerrainType[] {
  const pool: TerrainType[] = [];
  for (let i = 0; i < options.deserts; i++) pool.push('desert');
  for (let i = 0; i < options.golds; i++) pool.push('gold');

  const remaining = Math.max(0, count - pool.length);
  const cycle: TerrainType[] = [
    'forest',
    'pasture',
    'fields',
    'hills',
    'mountains',
    'forest',
    'pasture',
    'fields',
    'hills',
    'mountains',
    'forest',
    'fields',
    'pasture',
  ];
  for (let i = 0; i < remaining; i++) {
    pool.push(cycle[i % cycle.length]);
  }
  return shuffle(pool);
}

function buildTokenPool(count: number): number[] {
  const baseDistribution = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  const pool: number[] = [];
  let idx = 0;
  while (pool.length < count) {
    pool.push(baseDistribution[idx % baseDistribution.length]);
    idx++;
  }
  return pool;
}

const AXIAL_DIRS = [
  { q: 1, r: 0 },
  { q: -1, r: 0 },
  { q: 0, r: 1 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
  { q: -1, r: 1 },
];

function assignNumberTokens(
  coords: Array<{ q: number; r: number; terrain: TerrainType }>,
  tokens?: number[]
): RawHexSpec[] {
  const numberedIndices: number[] = [];
  coords.forEach((c, idx) => {
    if (c.terrain !== 'desert' && c.terrain !== 'sea') {
      numberedIndices.push(idx);
    }
  });

  const pool = tokens ? [...tokens] : buildTokenPool(numberedIndices.length);
  const extraCycle = [4, 5, 9, 10, 3, 11, 6, 8, 2, 12];
  let extraIdx = 0;
  while (pool.length < numberedIndices.length) {
    pool.push(extraCycle[extraIdx % extraCycle.length]);
    extraIdx++;
  }
  pool.length = numberedIndices.length;

  let bestAssignment: number[] = shuffle(pool);
  let bestConflicts = Infinity;

  for (let attempt = 0; attempt < 60; attempt++) {
    const candidate = shuffle(pool);
    const tokenByCoord = new Map<string, number>();
    numberedIndices.forEach((coordIdx, i) => {
      const c = coords[coordIdx];
      tokenByCoord.set(`${c.q},${c.r}`, candidate[i]);
    });

    let conflicts = 0;
    for (const coordIdx of numberedIndices) {
      const c = coords[coordIdx];
      const tok = tokenByCoord.get(`${c.q},${c.r}`);
      if (tok === 6 || tok === 8) {
        for (const d of AXIAL_DIRS) {
          const nTok = tokenByCoord.get(`${c.q + d.q},${c.r + d.r}`);
          if (nTok === 6 || nTok === 8) conflicts++;
        }
      }
    }

    if (conflicts < bestConflicts) {
      bestConflicts = conflicts;
      bestAssignment = candidate;
      if (conflicts === 0) break;
    }
  }

  const result: RawHexSpec[] = coords.map((c) => ({
    q: c.q,
    r: c.r,
    terrain: c.terrain,
    numberToken: null,
  }));

  numberedIndices.forEach((coordIdx, i) => {
    result[coordIdx].numberToken = bestAssignment[i];
  });

  return result;
}

const MED_PORTS: PortType[] = [
  'any', 'any', 'any', 'any', 'any', 'any',
  'wood', 'brick', 'sheep', 'wheat', 'ore',
];

const BIG_PORTS: PortType[] = [
  'any', 'any', 'any', 'any', 'any', 'any',
  'wood', 'wood', 'brick', 'sheep', 'wheat', 'ore',
];

const LARGE_PORTS: PortType[] = [
  'any', 'any', 'any', 'any', 'any', 'any', 'any',
  'wood', 'wood', 'brick', 'brick', 'sheep', 'sheep', 'wheat', 'wheat', 'ore', 'ore',
];

function largeWideContinentCoords(): Array<{ q: number; r: number }> {
  const all = hexRingCoords(4); // 61
  const trimmed = all.filter(
    (c) =>
      !(Math.abs(c.q) === 4 && Math.abs(c.r) === 0) &&
      !(c.q === 0 && Math.abs(c.r) === 4) &&
      !(c.q === 4 && c.r === -4) &&
      !(c.q === -4 && c.r === 4) &&
      !(c.q === 3 && c.r === 1)
  );
  return trimmed.slice(0, 54);
}

export function generateBoard(
  mapId: MapId,
  options?: { goldTiles?: boolean; largeMap?: boolean }
): BoardState {
  const board = generateRawBoard(mapId, Boolean(options?.largeMap));
  const goldMode = options?.goldTiles;

  if (goldMode === false) {
    // Strip all Gold River tiles and replace with balanced normal resource terrains
    const normalPool: TerrainType[] = shuffle(['forest', 'hills', 'pasture', 'fields', 'mountains']);
    let idx = 0;
    for (const hex of Object.values(board.hexes)) {
      if (hex.terrain === 'gold') {
        hex.terrain = normalPool[idx % normalPool.length];
        idx++;
      }
    }
  } else if (goldMode === true) {
    const existingGold = Object.values(board.hexes).filter((h) => h.terrain === 'gold');
    if (existingGold.length === 0) {
      const candidates = shuffle(
        Object.values(board.hexes).filter(
          (h) => h.terrain !== 'sea' && h.terrain !== 'desert' && h.numberToken !== null
        )
      );
      const count = candidates.length >= 28 ? 2 : 1;
      for (let i = 0; i < Math.min(count, candidates.length); i++) {
        candidates[i].terrain = 'gold';
      }
    }
  }

  return board;
}

function generateRawBoard(mapId: MapId, large = false): BoardState {
  switch (mapId) {
    case 'classic': {
      if (large) {
        const coords = expanded30Coords(); // 30 hexes (Large Classic)
        const terrains = buildTerrainPool(coords.length, { deserts: 2, golds: 0 });
        const specs = assignNumberTokens(coords.map((c, i) => ({ ...c, terrain: terrains[i] })));
        return buildBoardGraph(mapId, specs, shuffle(MED_PORTS));
      }
      const coords = hexRingCoords(2); // 19
      const terrains: TerrainType[] = shuffle([
        'forest', 'forest', 'forest', 'forest',
        'pasture', 'pasture', 'pasture', 'pasture',
        'fields', 'fields', 'fields', 'fields',
        'hills', 'hills', 'hills',
        'mountains', 'mountains', 'mountains',
        'desert',
      ]);
      const ports: PortType[] = shuffle([
        'any', 'any', 'any', 'any',
        'wood', 'brick', 'sheep', 'wheat', 'ore',
      ]);
      const specs = assignNumberTokens(coords.map((c, i) => ({ ...c, terrain: terrains[i] })));
      return buildBoardGraph(mapId, specs, ports);
    }

    case 'expanded_6p': {
      const coords = large ? hexRingCoords(3) : expanded30Coords(); // 37 vs 30
      const terrains = buildTerrainPool(coords.length, { deserts: 2, golds: 0 });
      const specs = assignNumberTokens(coords.map((c, i) => ({ ...c, terrain: terrains[i] })));
      return buildBoardGraph(mapId, specs, shuffle(large ? BIG_PORTS : MED_PORTS));
    }

    case 'grand_8p': {
      const coords = hexRingCoords(large ? 4 : 3); // 61 vs 37
      const terrains = buildTerrainPool(coords.length, { deserts: large ? 3 : 2, golds: large ? 2 : 1 });
      const specs = assignNumberTokens(coords.map((c, i) => ({ ...c, terrain: terrains[i] })));
      return buildBoardGraph(mapId, specs, shuffle(large ? LARGE_PORTS : BIG_PORTS));
    }

    case 'archipelago': {
      const all = hexRingCoords(large ? 4 : 3);
      const seaSet = large
        ? new Set(['0,0', '1,-1', '-1,1', '2,-2', '-2,2', '0,-2', '0,2', '1,1', '-1,-1'])
        : new Set(['0,0', '1,-1', '-1,1', '0,-2', '0,2', '-1,-1']);
      const landCount = all.length - seaSet.size;
      const terrainsPool = buildTerrainPool(landCount, { deserts: large ? 2 : 1, golds: large ? 4 : 2 });
      let tIdx = 0;
      const typed = all.map((c) => {
        if (seaSet.has(`${c.q},${c.r}`)) return { ...c, terrain: 'sea' as TerrainType };
        return { ...c, terrain: terrainsPool[tIdx++] };
      });
      const specs = assignNumberTokens(typed);
      return buildBoardGraph(mapId, specs, shuffle(large ? LARGE_PORTS : MED_PORTS));
    }

    case 'gold_rush': {
      const coords = large ? largeWideContinentCoords() : goldRush32Coords(); // 54 vs 32
      const terrains = buildTerrainPool(coords.length, { deserts: 1, golds: large ? 5 : 3 });
      const specs = assignNumberTokens(coords.map((c, i) => ({ ...c, terrain: terrains[i] })));
      return buildBoardGraph(mapId, specs, shuffle(large ? LARGE_PORTS : MED_PORTS));
    }

    case 'desert_oasis': {
      const coords = hexRingCoords(large ? 4 : 3); // 61 vs 37
      const outerCoords = coords.filter((c) => {
        const dist = Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(-c.q - c.r));
        return dist >= 2;
      });
      const outerPool = buildTerrainPool(outerCoords.length, { deserts: 0, golds: large ? 2 : 1 });
      let oIdx = 0;
      const typed = coords.map((c) => {
        const dist = Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(-c.q - c.r));
        if (dist === 0) return { ...c, terrain: 'gold' as TerrainType };
        if (dist === 1) {
          if ((c.q === 1 && c.r === 0) || (c.q === -1 && c.r === 0)) {
            return { ...c, terrain: 'fields' as TerrainType };
          }
          return { ...c, terrain: 'desert' as TerrainType };
        }
        return { ...c, terrain: outerPool[oIdx++ % outerPool.length] };
      });
      const specs = assignNumberTokens(typed);
      return buildBoardGraph(mapId, specs, shuffle(large ? LARGE_PORTS : BIG_PORTS));
    }

    case 'usa': {
      const typed = parseAsciiMap(
        large
          ? [
              '. F F M P W W F ~ F F',
              '. F M M W W W P F F F',
              '. G M H W W P F H F .',
              '. F D H H P W F P F .',
              '. . D D H P H P ~ F .',
              '. . . . H P . . . G .',
            ]
          : [
              '. F M P W W ~ F',
              '. F M W W P F F',
              '. G M H W P F .',
              '. . D H P W F .',
              '. . . H P . G .',
            ]
      );
      const specs = assignNumberTokens(typed);
      return buildBoardGraph(mapId, specs, shuffle(large ? LARGE_PORTS : MED_PORTS));
    }

    case 'japan': {
      const typed = parseAsciiMap(
        large
          ? [
              '. . . . . . . F M F .',
              '. . . . . . . P W P .',
              '. . . . . . ~ F M . .',
              '. . . . . . F M H . .',
              '. . . . . F M G W . .',
              '. . . . H M W F P . .',
              '. . . F W P H ~ . . .',
              '. . G H P ~ F P . . .',
              '. F M W ~ . . . . . .',
              '. P H F . . . . . . .',
            ]
          : [
              '. . . . . F M F',
              '. . . . . P W .',
              '. . . . F M H .',
              '. . . F M G W .',
              '. . H M W F . .',
              '. F W P H . . .',
              '. G H P ~ F . .',
              'F M W . . . . .',
            ]
      );
      const specs = assignNumberTokens(typed);
      return buildBoardGraph(mapId, specs, shuffle(large ? LARGE_PORTS : MED_PORTS));
    }

    case 'italy': {
      const typed = parseAsciiMap(
        large
          ? [
              '. . M M M M M . . .',
              '. F P W W W P F . .',
              '. . H W P H F . . .',
              '. . . F H W P . . .',
              '. ~ . . H M P . . .',
              '. P H ~ . W H F . .',
              '. F M ~ . . P H G .',
              '. . ~ ~ . . . W M .',
              '. . . G W H ~ H . .',
              '. . . . P F . . . .',
            ]
          : [
              '. . M M M M . .',
              '. F P W W P F .',
              '. . H W P H . .',
              '. . . F H W . .',
              '. P ~ . H M P .',
              '. F ~ . . W H .',
              '. . ~ . . . G M',
              '. . . G W H . .',
            ]
      );
      const specs = assignNumberTokens(typed);
      return buildBoardGraph(mapId, specs, shuffle(large ? LARGE_PORTS : MED_PORTS));
    }

    case 'uk': {
      const typed = parseAsciiMap(
        large
          ? [
              '. . . . . M P M . .',
              '. . . . M P F M . .',
              '. . . . P H F P . .',
              '. F P ~ . M H W . .',
              'P W P ~ ~ F W P . .',
              'F G P ~ H M W P F .',
              '. P H ~ H P W W G .',
              '. . . . . F W P H .',
              '. . . . F P H . . .',
            ]
          : [
              '. . . . M P M .',
              '. . . . P F M .',
              '. F P ~ M H W .',
              'P W P ~ F W P .',
              'F G P ~ H W P F',
              '. P H ~ . W W G',
              '. . . . F P H .',
            ]
      );
      const specs = assignNumberTokens(typed);
      return buildBoardGraph(mapId, specs, shuffle(large ? LARGE_PORTS : MED_PORTS));
    }

    case 'canada': {
      // True-to-map Canada silhouette matched directly to Canada's real borders:
      // Alert/Ellesmere peak (top), Victoria & Baffin Arctic fan, Yukon/BC west coast,
      // gentle Prairie curve, deep Hudson Bay (~), Southern Ontario dipping to Windsor,
      // Quebec & Labrador wrapping east, Gulf of St. Lawrence (~), Newfoundland & Nova Scotia!
      // Uses 'X' for balanced Wood/Brick/Wool/Grain/Ore distribution + Desert (D) & Gold (G)!
      const typed = parseAsciiMap(
        large
          ? [
              '. . . . . . . . X . . . . . .',
              '. . . . . . X X X . . . . . .',
              '. . . . X X . X X X . . . . .',
              '. . X X X X X X . X X . . . .',
              '. X X X X D X ~ ~ ~ ~ . . . .',
              '. X X X X X X ~ ~ ~ X X . . .',
              '. G X X X X X ~ ~ X X X X . .',
              '. X X X X X X X X X G ~ X X .',
              '. . . . . . . X X X ~ X . . .',
              '. . . . . . . . X . . . . . .',
            ]
          : [
              '. . . . . . . X . . . . .',
              '. . . . . X X X . . . . .',
              '. . . X X . X X X . . . .',
              '. . X X X X X . X X . . .',
              '. X X X D X ~ ~ ~ . . . .',
              '. X X X X X ~ ~ X X . . .',
              '. G X X X X ~ X X X X . .',
              '. . X X X X X X X ~ X . .',
              '. . . . . . . X X . X . .',
            ]
      );
      const specs = assignNumberTokens(typed);
      const canadaPorts: PortType[] = large
        ? [
            'any', 'any', 'any', 'any', 'any', 'any', 'any',
            'wood', 'wood', 'wood',
            'brick', 'brick', 'brick',
            'sheep', 'sheep', 'sheep',
            'wheat', 'wheat', 'wheat',
            'ore', 'ore', 'ore',
          ]
        : [
            'any', 'any', 'any', 'any', 'any', 'any',
            'wood', 'wood',
            'brick', 'brick',
            'sheep', 'sheep',
            'wheat', 'wheat',
            'ore', 'ore',
          ];
      return buildBoardGraph(mapId, specs, shuffle(canadaPorts));
    }
  }
}

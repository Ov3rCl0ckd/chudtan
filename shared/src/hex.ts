import {
  BoardState,
  Edge,
  HexTile,
  MapId,
  PortType,
  PortVisual,
  TerrainType,
  Vertex,
} from './types.js';

export const HEX_SIZE = 62; // pixel radius of pointy-top hex

/** Pointy-top axial (q, r) to pixel (x, y) */
export function axialToPixel(q: number, r: number, size = HEX_SIZE): { x: number; y: number } {
  const x = size * Math.sqrt(3) * (q + r / 2);
  const y = size * (3 / 2) * r;
  return { x, y };
}

/** 6 corner coordinates of a pointy-top hex */
export function hexCorners(cx: number, cy: number, size = HEX_SIZE): Array<{ x: number; y: number }> {
  const corners: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 6; i++) {
    const angleDeg = 60 * i - 30;
    const angleRad = (Math.PI / 180) * angleDeg;
    corners.push({
      x: cx + size * Math.cos(angleRad),
      y: cy + size * Math.sin(angleRad),
    });
  }
  return corners;
}

/** Quantize vertex coordinates to canonical integer key so shared corners always match exactly */
function vertexKey(x: number, y: number): string {
  const rx = Math.round(x * 10);
  const ry = Math.round(y * 10);
  return `v_${rx}_${ry}`;
}

function edgeKey(v1: string, v2: string): string {
  return v1 < v2 ? `e_${v1}__${v2}` : `e_${v2}__${v1}`;
}

export interface RawHexSpec {
  q: number;
  r: number;
  terrain: TerrainType;
  numberToken: number | null;
}

/**
 * Builds the full graph of hexes, canonical vertices, edges, and coastal ports.
 * Sea hexes are rendered as water tiles; settlements/roads can only be placed on vertices/edges
 * touching at least one land hex (or coastal water bridge in archipelago if we allow sea edges,
 * here we keep land-touching vertices/edges + sea-bridge vertices when adjacent to land).
 */
export function buildBoardGraph(
  mapId: MapId,
  specs: RawHexSpec[],
  portTypes: PortType[]
): BoardState {
  const hexes: Record<string, HexTile> = {};
  const vertices: Record<string, Vertex> = {};
  const edges: Record<string, Edge> = {};

  let robberHexId = '';

  for (const spec of specs) {
    const id = `${spec.q},${spec.r}`;
    const isDesert = spec.terrain === 'desert';
    if (isDesert && !robberHexId) {
      robberHexId = id;
    }
    hexes[id] = {
      id,
      q: spec.q,
      r: spec.r,
      terrain: spec.terrain,
      numberToken: spec.numberToken,
      hasRobber: false,
    };
  }

  // Fallback robber hex if map has no desert
  if (!robberHexId) {
    const firstLand = Object.values(hexes).find((h) => h.terrain !== 'sea');
    robberHexId = firstLand ? firstLand.id : Object.keys(hexes)[0];
  }
  if (hexes[robberHexId]) {
    hexes[robberHexId].hasRobber = true;
  }

  // Create vertices and edges for all land hexes (non-sea)
  const landHexes = Object.values(hexes).filter((h) => h.terrain !== 'sea');
  const seaHexes = Object.values(hexes).filter((h) => h.terrain === 'sea');

  const addHexToGraph = (hex: HexTile, isSea: boolean) => {
    const { x: cx, y: cy } = axialToPixel(hex.q, hex.r);
    const corners = hexCorners(cx, cy);
    const cornerIds: string[] = [];

    for (const c of corners) {
      const vid = vertexKey(c.x, c.y);
      cornerIds.push(vid);
      if (!vertices[vid]) {
        vertices[vid] = {
          id: vid,
          x: Math.round(c.x * 100) / 100,
          y: Math.round(c.y * 100) / 100,
          hexIds: [],
          adjacentVertexIds: [],
          adjacentEdgeIds: [],
          port: null,
          building: null,
        };
      }
      if (!vertices[vid].hexIds.includes(hex.id)) {
        vertices[vid].hexIds.push(hex.id);
      }
    }

    for (let i = 0; i < 6; i++) {
      const v1 = cornerIds[i];
      const v2 = cornerIds[(i + 1) % 6];
      const eid = edgeKey(v1, v2);
      if (!edges[eid]) {
        const vert1 = vertices[v1];
        const vert2 = vertices[v2];
        edges[eid] = {
          id: eid,
          v1,
          v2,
          x1: vert1.x,
          y1: vert1.y,
          x2: vert2.x,
          y2: vert2.y,
          hexIds: [],
          roadPlayerId: null,
          isLand: !isSea,
          isWater: isSea,
        };
      } else {
        if (isSea) edges[eid].isWater = true;
        else edges[eid].isLand = true;
      }
      if (!edges[eid].hexIds.includes(hex.id)) {
        edges[eid].hexIds.push(hex.id);
      }
      if (!vertices[v1].adjacentVertexIds.includes(v2)) {
        vertices[v1].adjacentVertexIds.push(v2);
      }
      if (!vertices[v2].adjacentVertexIds.includes(v1)) {
        vertices[v2].adjacentVertexIds.push(v1);
      }
      if (!vertices[v1].adjacentEdgeIds.includes(eid)) {
        vertices[v1].adjacentEdgeIds.push(eid);
      }
      if (!vertices[v2].adjacentEdgeIds.includes(eid)) {
        vertices[v2].adjacentEdgeIds.push(eid);
      }
    }
  };

  for (const hex of landHexes) addHexToGraph(hex, false);
  // On island maps (with sea hexes), include sea hex edges & vertices so players can sail Boats across water!
  for (const hex of seaHexes) addHexToGraph(hex, true);

  // On island maps (with sea hexes), coastal perimeter edges are also water-accessible for sailing Boats
  if (seaHexes.length > 0) {
    for (const e of Object.values(edges)) {
      const landCount = e.hexIds.filter((hid) => hexes[hid]?.terrain !== 'sea').length;
      if (landCount <= 1) e.isWater = true;
    }
  }

  // Place ports evenly around coastal land edges (edges touching exactly 1 land hex)
  const coastalEdges = Object.values(edges).filter(
    (e) => e.isLand && e.hexIds.filter((hid) => hexes[hid]?.terrain !== 'sea').length === 1
  );

  // Compute centroid of all land hexes to sort coastal edges angularly around the perimeter
  let sumX = 0;
  let sumY = 0;
  for (const h of landHexes) {
    const p = axialToPixel(h.q, h.r);
    sumX += p.x;
    sumY += p.y;
  }
  const centerX = sumX / Math.max(1, landHexes.length);
  const centerY = sumY / Math.max(1, landHexes.length);

  coastalEdges.sort((a, b) => {
    const ax = (a.x1 + a.x2) / 2 - centerX;
    const ay = (a.y1 + a.y2) / 2 - centerY;
    const bx = (b.x1 + b.x2) / 2 - centerX;
    const by = (b.y1 + b.y2) / 2 - centerY;
    return Math.atan2(ay, ax) - Math.atan2(by, bx);
  });

  const ports: PortVisual[] = [];
  const usedVertices = new Set<string>();
  const landCenters = landHexes.map((h) => axialToPixel(h.q, h.r));
  const numPorts = Math.min(portTypes.length, Math.floor(coastalEdges.length / 2));

  const getPortPosition = (edge: Edge) => {
    const landHid = edge.hexIds.find((hid) => hexes[hid]?.terrain !== 'sea') || edge.hexIds[0];
    const ownerHex = hexes[landHid];
    const hexCenter = axialToPixel(ownerHex.q, ownerHex.r);
    const midX = (edge.x1 + edge.x2) / 2;
    const midY = (edge.y1 + edge.y2) / 2;
    const dx = midX - hexCenter.x;
    const dy = midY - hexCenter.y;
    const dist = Math.hypot(dx, dy) || 1;
    return {
      px: midX + (dx / dist) * 46,
      py: midY + (dy / dist) * 46,
    };
  };

  if (numPorts > 0) {
    const step = coastalEdges.length / numPorts;
    for (let i = 0; i < numPorts; i++) {
      const idx = Math.floor(i * step) % coastalEdges.length;
      let chosen: Edge | null = null;
      let chosenPos = { px: 0, py: 0 };

      for (let attempt = 0; attempt < coastalEdges.length; attempt++) {
        const cand = coastalEdges[(idx + attempt) % coastalEdges.length];
        if (usedVertices.has(cand.v1) || usedVertices.has(cand.v2)) continue;

        const { px, py } = getPortPosition(cand);
        // Never overlap another port's harbor sign (harbor box is ~60x58px at 1.48x scale)
        const overlapsPort = ports.some((p) => Math.hypot(p.x - px, p.y - py) < 78);
        if (overlapsPort) continue;

        // Never place a port sign on top of an adjacent land hex across a narrow strait
        const overlapsLand = landCenters.some((c) => Math.hypot(c.x - px, c.y - py) < HEX_SIZE * 0.92);
        if (overlapsLand) continue;

        chosen = cand;
        chosenPos = { px, py };
        break;
      }
      if (!chosen) continue;

      const pType = portTypes[i];
      usedVertices.add(chosen.v1);
      usedVertices.add(chosen.v2);
      vertices[chosen.v1].port = pType;
      vertices[chosen.v2].port = pType;

      ports.push({
        id: `port_${i}`,
        type: pType,
        v1: chosen.v1,
        v2: chosen.v2,
        x: Math.round(chosenPos.px * 100) / 100,
        y: Math.round(chosenPos.py * 100) / 100,
        vx1: chosen.x1,
        vy1: chosen.y1,
        vx2: chosen.x2,
        vy2: chosen.y2,
      });
    }
  }

  return {
    mapId,
    hexes,
    vertices,
    edges,
    ports,
    robberHexId,
  };
}

/**
 * Computes the longest continuous road length for a player via DFS.
 * Opponent settlements/cities break road continuity at that vertex.
 */
export function calculateLongestRoad(board: BoardState, playerId: string): number {
  const playerEdges = Object.values(board.edges).filter((e) => e.roadPlayerId === playerId);
  if (playerEdges.length === 0) return 0;

  // Build adjacency list of vertices -> player edges
  const adj = new Map<string, Edge[]>();
  for (const e of playerEdges) {
    if (!adj.has(e.v1)) adj.set(e.v1, []);
    if (!adj.has(e.v2)) adj.set(e.v2, []);
    adj.get(e.v1)!.push(e);
    adj.get(e.v2)!.push(e);
  }

  let best = 0;

  function dfs(currentVertexId: string, visitedEdges: Set<string>, length: number) {
    if (length > best) best = length;

    // If this vertex has an opponent building and we already traversed into it, we cannot pass through
    if (length > 0) {
      const v = board.vertices[currentVertexId];
      if (v.building && v.building.playerId !== playerId) {
        return;
      }
    }

    const nextEdges = adj.get(currentVertexId) || [];
    for (const edge of nextEdges) {
      if (visitedEdges.has(edge.id)) continue;
      const nextV = edge.v1 === currentVertexId ? edge.v2 : edge.v1;
      visitedEdges.add(edge.id);
      dfs(nextV, visitedEdges, length + 1);
      visitedEdges.delete(edge.id);
    }
  }

  for (const startV of adj.keys()) {
    dfs(startV, new Set<string>(), 0);
  }

  return best;
}

/** Fisher-Yates shuffle */
export function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

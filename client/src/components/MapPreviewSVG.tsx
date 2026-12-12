import React, { useMemo } from 'react';
import {
  HEX_SIZE,
  MAP_DEFINITIONS,
  MapId,
  TerrainType,
  axialToPixel,
  generateBoard,
  hexCorners,
} from '@catan/shared';
import { getMapTheme } from '../lib/mapThemes';

interface MapPreviewSVGProps {
  mapId: MapId;
  seed?: number;
  largeMap?: boolean;
  goldTiles?: boolean;
  className?: string;
}

const MINI_TERRAIN_FILL: Record<TerrainType, string> = {
  forest: '#227a3e',
  hills: '#cf5c2b',
  pasture: '#89cc45',
  fields: '#e6b235',
  mountains: '#778899',
  desert: '#dfc38d',
  gold: '#facc15',
  sea: '#1f88b8',
};

export const MapPreviewSVG: React.FC<MapPreviewSVGProps> = ({
  mapId,
  seed = 0,
  largeMap = false,
  goldTiles,
  className = 'w-full h-52',
}) => {
  const board = useMemo(() => {
    void seed;
    return generateBoard(mapId, { largeMap, goldTiles });
  }, [mapId, seed, largeMap, goldTiles]);

  const bounds = useMemo(() => {
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const hex of Object.values(board.hexes)) {
      const { x, y } = axialToPixel(hex.q, hex.r, HEX_SIZE);
      minX = Math.min(minX, x - HEX_SIZE - 26);
      maxX = Math.max(maxX, x + HEX_SIZE + 26);
      minY = Math.min(minY, y - HEX_SIZE - 26);
      maxY = Math.max(maxY, y + HEX_SIZE + 26);
    }
    return { minX, minY, width: maxX - minX, height: maxY - minY };
  }, [board]);

  const landHexes = Object.values(board.hexes).filter((h) => h.terrain !== 'sea');
  const def = MAP_DEFINITIONS[mapId];
  const theme = getMapTheme(mapId);

  return (
    <div
      className={`pixel-panel-sm relative overflow-hidden border-2 ${className}`}
      style={{ background: theme.oceanBg, borderColor: theme.borderColor }}
    >
      <svg
        className="w-full h-full"
        viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
        preserveAspectRatio="xMidYMid meet"
        shapeRendering="crispEdges"
      >
        {/* Shallows & Sand Shoreline */}
        {landHexes.map((hex) => {
          const { x: cx, y: cy } = axialToPixel(hex.q, hex.r, HEX_SIZE);
          const pts = hexCorners(cx, cy, HEX_SIZE + 14)
            .map((c) => `${c.x},${c.y}`)
            .join(' ');
          return <polygon key={`sh_${hex.id}`} points={pts} fill="#a5f3fc" opacity={0.28} />;
        })}
        {landHexes.map((hex) => {
          const { x: cx, y: cy } = axialToPixel(hex.q, hex.r, HEX_SIZE);
          const pts = hexCorners(cx, cy, HEX_SIZE + 6)
            .map((c) => `${c.x},${c.y}`)
            .join(' ');
          return <polygon key={`sd_${hex.id}`} points={pts} fill="#ebd5a7" />;
        })}

        {/* Hexes */}
        {Object.values(board.hexes).map((hex) => {
          const { x: cx, y: cy } = axialToPixel(hex.q, hex.r, HEX_SIZE);
          const pts = hexCorners(cx, cy, HEX_SIZE - 2)
            .map((c) => `${c.x},${c.y}`)
            .join(' ');
          return (
            <g key={hex.id}>
              <polygon
                points={pts}
                fill={
                  mapId === 'japan' && hex.terrain === 'forest'
                    ? '#f472b6'
                    : MINI_TERRAIN_FILL[hex.terrain]
                }
                stroke={hex.terrain === 'sea' ? '#166d98' : '#f1dfb9'}
                strokeWidth={3}
              />
              {hex.terrain === 'gold' && (
                <circle cx={cx} cy={cy} r={14} fill="#fef08a" stroke="#a16207" strokeWidth={2} />
              )}
              {hex.numberToken && hex.terrain !== 'gold' && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={11}
                  fill={hex.numberToken === 6 || hex.numberToken === 8 ? '#dc2626' : '#fbf3dc'}
                  opacity={0.9}
                />
              )}
            </g>
          );
        })}

        {/* Port squares */}
        {board.ports.map((p) => (
          <rect
            key={p.id}
            x={p.x - 9}
            y={p.y - 9}
            width={18}
            height={18}
            fill="#261c15"
            stroke="#fbbf24"
            strokeWidth={3}
          />
        ))}
      </svg>

      {/* Bottom caption badge */}
      <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between pointer-events-none">
        <span
          className="px-2.5 py-1 rounded-lg backdrop-blur text-xs font-black border flex items-center gap-1.5"
          style={{
            backgroundColor: theme.panelBg,
            borderColor: theme.borderColor,
            color: theme.accentHex,
          }}
        >
          <span>{theme.flag}</span>
          <span>{def.name}</span>
          <span className="text-[10px] font-semibold opacity-75">• {theme.subtitle}</span>
        </span>
        <span
          className="px-2.5 py-1 rounded-lg backdrop-blur text-[11px] font-bold text-amber-100 border"
          style={{ backgroundColor: theme.panelBg, borderColor: theme.borderColor }}
        >
          {landHexes.length} Land Hexes • {board.ports.length} Ports
        </span>
      </div>
    </div>
  );
};

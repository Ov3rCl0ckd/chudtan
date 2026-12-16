import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DrawStroke,
  GameState,
  HEX_SIZE,
  PLAYER_COLOR_HEX,
  PortType,
  TerrainType,
  axialToPixel,
  getAllyIds,
  getValidBoatEdges,
  getValidCityVertices,
  getValidRoadEdges,
  getValidSettlementVertices,
  getValidSetupSettlementVertices,
  hexCorners,
} from '@catan/shared';
import { NUMBER_PIPS } from '../lib/uiHelpers';
import { getMapTheme } from '../lib/mapThemes';
import { CityPieceSVG, HousePieceSVG } from './BuildingPieceSVG';

export type BuildMode = 'none' | 'road' | 'boat' | 'settlement' | 'city';

interface BoardSVGProps {
  state: GameState;
  myPlayerId: string;
  buildMode: BuildMode;
  optimisticBuilding?: { vertexId: string; type: 'settlement' | 'city'; playerId: string } | null;
  optimisticRoad?: { edgeId: string; playerId: string; roadType?: 'road' | 'boat' } | null;
  drawStrokes?: DrawStroke[];
  penMode?: boolean;
  penColor?: string;
  onTogglePen?: () => void;
  onDrawStroke?: (stroke: { id: string; color: string; points: Array<{ x: number; y: number }> }) => void;
  onClearDrawings?: () => void;
  onVertexClick: (vertexId: string) => void;
  onEdgeClick: (edgeId: string) => void;
  onHexClick: (hexId: string) => void;
}

/** 16-bit retro flat palette per terrain */
const PIXEL_TERRAIN: Record<TerrainType, { base: string; shade: string; edge: string }> = {
  forest:    { base: '#247338', shade: '#195428', edge: '#d9c496' },
  hills:     { base: '#c45427', shade: '#943a16', edge: '#d9c496' },
  pasture:   { base: '#7fc241', shade: '#60992c', edge: '#d9c496' },
  fields:    { base: '#e5b232', shade: '#bd8a18', edge: '#d9c496' },
  mountains: { base: '#6e7f91', shade: '#4c5a69', edge: '#d9c496' },
  desert:    { base: '#dfc48c', shade: '#bda066', edge: '#d9c496' },
  gold:      { base: '#f0b818', shade: '#c48908', edge: '#fef08a' },
  sea:       { base: '#1e81b0', shade: '#15628a', edge: '#15628a' },
};

const PORT_PALETTE: Record<PortType, { sail: string; trim: string; label: string }> = {
  any:   { sail: '#fef3c7', trim: '#d97706', label: '3:1' },
  wood:  { sail: '#bbf7d0', trim: '#15803d', label: '2:1' },
  brick: { sail: '#fed7aa', trim: '#c2410c', label: '2:1' },
  sheep: { sail: '#ecfccb', trim: '#4d7c0f', label: '2:1' },
  wheat: { sail: '#fef08a', trim: '#b45309', label: '2:1' },
  ore:   { sail: '#e2e8f0', trim: '#475569', label: '2:1' },
};

/** Crisp 16-bit pixel-art PNG emblem inside harbor port sign */
function renderPixelPortEmblem(type: PortType) {
  if (type === 'any') {
    return (
      <text
        x="0"
        y="1"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#92400e"
        fontSize="11"
        fontWeight="900"
        fontFamily="'Press Start 2P', monospace"
      >
        ?
      </text>
    );
  }
  return (
    <image
      href={`/assets/icons/${type}.png`}
      x="-8"
      y="-8"
      width="16"
      height="16"
      preserveAspectRatio="xMidYMid meet"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

/** Authentic 16-bit Pixel Art Terrain Sprites (pure blocky <rect> art, crispEdges) */
function renderPixelTerrainArt(terrain: TerrainType, cx: number, cy: number, hasToken: boolean) {
  const yOff = hasToken ? -20 : -2;
  switch (terrain) {
    case 'forest':
      return (
        <g transform={`translate(${cx}, ${cy + yOff})`} shapeRendering="crispEdges">
          {/* Pixel ground dither dots */}
          <rect x="-26" y="10" width="4" height="2" fill="#14532d" />
          <rect x="20" y="8" width="4" height="2" fill="#14532d" />
          {/* Left Pine */}
          <g transform="translate(-20, -2)">
            <rect x="4" y="-8" width="4" height="4" fill="#22c55e" />
            <rect x="0" y="-4" width="12" height="4" fill="#15803d" />
            <rect x="-4" y="0" width="20" height="5" fill="#14532d" />
            <rect x="3" y="5" width="6" height="5" fill="#5c3a21" />
          </g>
          {/* Right Pine */}
          <g transform="translate(10, 0)">
            <rect x="4" y="-8" width="4" height="4" fill="#4ade80" />
            <rect x="0" y="-4" width="12" height="4" fill="#16a34a" />
            <rect x="-4" y="0" width="20" height="5" fill="#14532d" />
            <rect x="3" y="5" width="6" height="5" fill="#5c3a21" />
          </g>
          {/* Center Tall Pine */}
          <g transform="translate(-6, -12)">
            <rect x="4" y="-6" width="4" height="4" fill="#4ade80" />
            <rect x="0" y="-2" width="12" height="4" fill="#22c55e" />
            <rect x="-4" y="2" width="20" height="5" fill="#15803d" />
            <rect x="-6" y="7" width="24" height="5" fill="#14532d" />
            <rect x="3" y="12" width="6" height="6" fill="#78350f" />
          </g>
        </g>
      );

    case 'hills':
      return (
        <g transform={`translate(${cx}, ${cy + yOff})`} shapeRendering="crispEdges">
          {/* Stepped pixel mesas */}
          <rect x="-28" y="4" width="56" height="8" fill="#9a3412" />
          <rect x="-24" y="-2" width="22" height="6" fill="#ea580c" />
          <rect x="-20" y="-6" width="14" height="4" fill="#fb923c" />
          <rect x="0" y="-6" width="24" height="10" fill="#c2410c" />
          <rect x="4" y="-12" width="16" height="6" fill="#ea580c" />
          <rect x="8" y="-15" width="8" height="3" fill="#fdba74" />
          {/* Little pixel bricks */}
          <rect x="-10" y="4" width="8" height="4" fill="#fdba74" />
          <rect x="0" y="4" width="8" height="4" fill="#fed7aa" />
          <rect x="-5" y="0" width="8" height="4" fill="#fb923c" />
        </g>
      );

    case 'pasture':
      return (
        <g transform={`translate(${cx}, ${cy + yOff})`} shapeRendering="crispEdges">
          {/* Grass tufts */}
          <rect x="-24" y="8" width="4" height="3" fill="#4d7c0f" />
          <rect x="18" y="6" width="4" height="3" fill="#4d7c0f" />
          <rect x="-2" y="-10" width="4" height="3" fill="#bef264" />
          {/* Sheep 1 */}
          <g transform="translate(-22, -4)">
            <rect x="4" y="-4" width="14" height="10" fill="#ffffff" />
            <rect x="6" y="-6" width="10" height="2" fill="#ffffff" />
            <rect x="4" y="4" width="14" height="2" fill="#cbd5e1" />
            <rect x="0" y="-1" width="5" height="6" fill="#334155" />
            <rect x="1" y="0" width="2" height="2" fill="#ffffff" />
            <rect x="5" y="6" width="3" height="4" fill="#1e293b" />
            <rect x="13" y="6" width="3" height="4" fill="#1e293b" />
          </g>
          {/* Sheep 2 */}
          <g transform="translate(6, -10)">
            <rect x="2" y="-2" width="12" height="8" fill="#f8fafc" />
            <rect x="14" y="0" width="4" height="5" fill="#334155" />
            <rect x="3" y="6" width="2" height="3" fill="#1e293b" />
            <rect x="10" y="6" width="2" height="3" fill="#1e293b" />
          </g>
        </g>
      );

    case 'fields':
      return (
        <g transform={`translate(${cx}, ${cy + yOff})`} shapeRendering="crispEdges">
          {/* Rows of blocky pixel wheat stalks */}
          {[-20, -10, 0, 10, 20].map((xPos, i) => (
            <g key={i} transform={`translate(${xPos}, ${i % 2 === 0 ? -4 : 0})`}>
              <rect x="-1" y="-8" width="2" height="20" fill="#92400e" />
              <rect x="-4" y="-10" width="8" height="4" fill="#fef08a" />
              <rect x="-5" y="-4" width="10" height="4" fill="#fde047" />
              <rect x="-4" y="2" width="8" height="4" fill="#facc15" />
            </g>
          ))}
        </g>
      );

    case 'mountains':
      return (
        <g transform={`translate(${cx}, ${cy + yOff})`} shapeRendering="crispEdges">
          {/* Stepped pixel mountain peaks */}
          {/* Left peak */}
          <rect x="-28" y="4" width="24" height="8" fill="#334155" />
          <rect x="-24" y="-2" width="16" height="6" fill="#475569" />
          <rect x="-20" y="-8" width="8" height="6" fill="#e2e8f0" />
          <rect x="-18" y="-11" width="4" height="3" fill="#ffffff" />
          {/* Main right peak */}
          <rect x="-8" y="2" width="36" height="10" fill="#475569" />
          <rect x="-2" y="-4" width="24" height="6" fill="#64748b" />
          <rect x="2" y="-10" width="16" height="6" fill="#94a3b8" />
          <rect x="5" y="-15" width="10" height="5" fill="#f1f5f9" />
          <rect x="8" y="-19" width="4" height="4" fill="#ffffff" />
        </g>
      );

    case 'desert':
      return (
        <g transform={`translate(${cx}, ${cy + yOff})`} shapeRendering="crispEdges">
          {/* Stepped sand dunes */}
          <rect x="-28" y="8" width="24" height="4" fill="#c2a36b" />
          <rect x="4" y="10" width="24" height="4" fill="#c2a36b" />
          <rect x="-18" y="-8" width="10" height="3" fill="#edd5a4" />
          {/* Pixel Saguaro Cactus */}
          <rect x="-3" y="-12" width="6" height="24" fill="#3f6212" />
          <rect x="-1" y="-12" width="2" height="24" fill="#65a30d" />
          <rect x="-13" y="-4" width="10" height="5" fill="#3f6212" />
          <rect x="-13" y="-10" width="5" height="8" fill="#4d7c0f" />
          <rect x="3" y="-6" width="10" height="5" fill="#3f6212" />
          <rect x="8" y="-13" width="5" height="9" fill="#4d7c0f" />
        </g>
      );

    case 'gold':
      return (
        <g transform={`translate(${cx}, ${cy + yOff})`} shapeRendering="crispEdges">
          {/* Pixel blue river band */}
          <rect x="-28" y="4" width="20" height="5" fill="#38bdf8" />
          <rect x="-12" y="0" width="24" height="5" fill="#7dd3fc" />
          <rect x="8" y="4" width="20" height="5" fill="#38bdf8" />
          {/* Pixel gold nuggets */}
          <rect x="-14" y="-12" width="12" height="8" fill="#fef08a" />
          <rect x="-12" y="-14" width="8" height="2" fill="#ffffff" />
          <rect x="-14" y="-6" width="12" height="2" fill="#ca8a04" />
          <rect x="6" y="-10" width="10" height="7" fill="#fde047" />
          <rect x="8" y="-12" width="6" height="2" fill="#fef08a" />
          {/* Pixel cross sparkles */}
          <rect x="-22" y="-10" width="2" height="6" fill="#ffffff" />
          <rect x="-24" y="-8" width="6" height="2" fill="#ffffff" />
          <rect x="20" y="-16" width="2" height="6" fill="#ffffff" />
          <rect x="18" y="-14" width="6" height="2" fill="#ffffff" />
        </g>
      );

    case 'sea':
      return (
        <g transform={`translate(${cx}, ${cy})`} shapeRendering="crispEdges" opacity={0.6}>
          <rect x="-18" y="-8" width="12" height="3" fill="#bae6fd" />
          <rect x="-6" y="-5" width="12" height="3" fill="#7dd3fc" />
          <rect x="6" y="-8" width="12" height="3" fill="#bae6fd" />
          <rect x="-12" y="6" width="12" height="3" fill="#7dd3fc" />
          <rect x="0" y="9" width="12" height="3" fill="#bae6fd" />
        </g>
      );
  }
}

function renderThemedRobber(mapId: string) {
  switch (mapId) {
    case 'uk':
      // UK Roadman: Full black Nike Tech Fleece tracksuit, bally/hood, tiny white swoosh & pixel knife!
      return (
        <g>
          <rect x="-12" y="15" width="24" height="5" fill="#000000" opacity={0.5} />
          {/* Tracksuit legs & trainers */}
          <rect x="-8" y="8" width="6" height="8" fill="#18181b" />
          <rect x="2" y="8" width="6" height="8" fill="#18181b" />
          <rect x="-9" y="14" width="7" height="3" fill="#f8fafc" />
          <rect x="2" y="14" width="7" height="3" fill="#f8fafc" />
          {/* Tech Fleece jacket + grey chest seam + white Nike swoosh */}
          <rect x="-11" y="-4" width="22" height="13" fill="#09090b" />
          <rect x="-10" y="-3" width="20" height="4" fill="#27272a" />
          <rect x="-10" y="1" width="20" height="1.5" fill="#52525b" />
          {/* Tiny white swoosh on chest */}
          <rect x="3" y="-1" width="5" height="1.5" fill="#ffffff" />
          <rect x="2" y="-2" width="2" height="1.5" fill="#ffffff" />
          {/* Hood + black bally (ski mask) + eyes */}
          <rect x="-8" y="-16" width="16" height="12" fill="#18181b" />
          <rect x="-6" y="-13" width="12" height="8" fill="#09090b" />
          <rect x="-4" y="-10" width="8" height="3" fill="#f5d0a9" />
          <rect x="-3" y="-9.5" width="2" height="2" fill="#09090b" />
          <rect x="1" y="-9.5" width="2" height="2" fill="#09090b" />
          {/* Pixel knife / shank in right hand */}
          <rect x="10" y="1" width="4" height="4" fill="#44403c" />
          <rect x="14" y="-1" width="8" height="3" fill="#e2e8f0" />
          <rect x="20" y="0" width="3" height="2" fill="#ffffff" />
        </g>
      );

    case 'usa':
      // Wild West Cowboy Outlaw: cowboy hat, red bandana, brown duster & pixel revolver!
      return (
        <g>
          <rect x="-12" y="15" width="24" height="5" fill="#000000" opacity={0.5} />
          {/* Brown duster coat & leather boots */}
          <rect x="-10" y="-2" width="20" height="16" fill="#78350f" />
          <rect x="-7" y="-2" width="14" height="14" fill="#92400e" />
          <rect x="-3" y="4" width="6" height="3" fill="#fbbf24" />
          {/* Face + red outlaw bandana */}
          <rect x="-6" y="-12" width="12" height="10" fill="#fde68a" />
          <rect x="-7" y="-7" width="14" height="6" fill="#dc2626" />
          <rect x="-4" y="-10.5" width="2.5" height="2" fill="#1c1917" />
          <rect x="1.5" y="-10.5" width="2.5" height="2" fill="#1c1917" />
          {/* Wide Cowboy Hat */}
          <rect x="-13" y="-15" width="26" height="3.5" fill="#451a03" />
          <rect x="-8" y="-21" width="16" height="7" fill="#78350f" />
          <rect x="-8" y="-16" width="16" height="2" fill="#dc2626" />
          {/* Pixel Revolver */}
          <rect x="10" y="1" width="3" height="5" fill="#451a03" />
          <rect x="10" y="-1" width="10" height="3" fill="#94a3b8" />
          <rect x="12" y="-1" width="3" height="2" fill="#475569" />
        </g>
      );

    case 'japan':
      // Shadow Shinobi Ninja: black shinobi suit, crimson headband & katana!
      return (
        <g>
          <rect x="-12" y="15" width="24" height="5" fill="#000000" opacity={0.5} />
          {/* Katana blade & hilt across back */}
          <rect x="6" y="-20" width="3" height="10" fill="#e2e8f0" />
          <rect x="9" y="-22" width="3" height="6" fill="#f8fafc" />
          <rect x="4" y="-12" width="6" height="2.5" fill="#fbbf24" />
          {/* Shinobi tunic & red sash */}
          <rect x="-10" y="-2" width="20" height="16" fill="#0f172a" />
          <rect x="-10" y="4" width="20" height="3" fill="#dc2626" />
          {/* Ninja cowl + red headband + sharp eyes */}
          <rect x="-7" y="-15" width="14" height="13" fill="#09090b" />
          <rect x="-8" y="-14" width="16" height="3" fill="#ef4444" />
          <rect x="-12" y="-13" width="4" height="2" fill="#ef4444" />
          <rect x="-5" y="-10" width="10" height="3.5" fill="#fde68a" />
          <rect x="-3.5" y="-9.5" width="2.5" height="2" fill="#09090b" />
          <rect x="1" y="-9.5" width="2.5" height="2" fill="#09090b" />
        </g>
      );

    case 'italy':
      // 1920s Mafia Don: pinstripe suit, fedora, red rose & Tommy gun!
      return (
        <g>
          <rect x="-12" y="15" width="24" height="5" fill="#000000" opacity={0.5} />
          {/* Pinstripe suit + white shirt/tie + red lapel rose */}
          <rect x="-10" y="-2" width="20" height="16" fill="#1e293b" />
          <rect x="-7" y="-2" width="1.5" height="16" fill="#475569" />
          <rect x="5.5" y="-2" width="1.5" height="16" fill="#475569" />
          <rect x="-2" y="-2" width="4" height="8" fill="#f8fafc" />
          <rect x="-1" y="-1" width="2" height="7" fill="#0f172a" />
          <rect x="3" y="0" width="3" height="3" fill="#ef4444" />
          {/* Face + sunglasses */}
          <rect x="-6" y="-12" width="12" height="10" fill="#fde68a" />
          <rect x="-5" y="-10" width="4.5" height="3" fill="#09090b" />
          <rect x="0.5" y="-10" width="4.5" height="3" fill="#09090b" />
          {/* Fedora */}
          <rect x="-11" y="-14" width="22" height="3" fill="#0f172a" />
          <rect x="-7" y="-20" width="14" height="6" fill="#1e293b" />
          <rect x="-7" y="-15.5" width="14" height="2" fill="#f8fafc" />
          {/* Tommy Gun with drum mag */}
          <rect x="9" y="2" width="12" height="3" fill="#334155" />
          <rect x="13" y="4" width="5" height="5" fill="#1e293b" />
          <rect x="7" y="3" width="4" height="3" fill="#78350f" />
        </g>
      );

    case 'archipelago':
      // Pirate Captain: tricorn hat with skull, red coat, eyepatch & cutlass!
      return (
        <g>
          <rect x="-12" y="15" width="24" height="5" fill="#000000" opacity={0.5} />
          <rect x="-10" y="-2" width="20" height="16" fill="#991b1b" />
          <rect x="-10" y="5" width="20" height="3" fill="#1c1917" />
          <rect x="-2" y="5" width="4" height="3" fill="#fbbf24" />
          <rect x="-6" y="-12" width="12" height="10" fill="#fde68a" />
          <rect x="-5" y="-10" width="4" height="3" fill="#09090b" />
          <rect x="1" y="-9.5" width="2.5" height="2" fill="#09090b" />
          {/* Tricorn Pirate Hat */}
          <rect x="-12" y="-16" width="24" height="5" fill="#0c0a09" />
          <rect x="-8" y="-20" width="16" height="5" fill="#1c1917" />
          <rect x="-2" y="-18" width="4" height="3" fill="#f8fafc" />
          {/* Cutlass */}
          <rect x="10" y="0" width="3" height="5" fill="#fbbf24" />
          <rect x="12" y="-6" width="3" height="8" fill="#e2e8f0" />
        </g>
      );

    case 'desert_oasis':
      // Desert Sand Raider: turban, desert veil & curved scimitar!
      return (
        <g>
          <rect x="-12" y="15" width="24" height="5" fill="#000000" opacity={0.5} />
          <rect x="-10" y="-2" width="20" height="16" fill="#b45309" />
          <rect x="-8" y="0" width="16" height="12" fill="#d97706" />
          <rect x="-6" y="-12" width="12" height="10" fill="#f5d0a9" />
          <rect x="-7" y="-7" width="14" height="5" fill="#fef3c7" />
          <rect x="-3.5" y="-10" width="2.5" height="2" fill="#09090b" />
          <rect x="1" y="-10" width="2.5" height="2" fill="#09090b" />
          {/* Turban + gold jewel */}
          <rect x="-9" y="-19" width="18" height="8" fill="#fef9c3" />
          <rect x="-2" y="-17" width="4" height="4" fill="#dc2626" />
          {/* Scimitar */}
          <rect x="10" y="1" width="3" height="4" fill="#78350f" />
          <rect x="12" y="-5" width="4" height="7" fill="#fcd34d" />
        </g>
      );

    case 'gold_rush':
      // El Dorado Treasure Bandit: gold conquistador helm + loot sack!
      return (
        <g>
          <rect x="-12" y="15" width="24" height="5" fill="#000000" opacity={0.5} />
          <rect x="-10" y="-2" width="20" height="16" fill="#334155" />
          <rect x="-7" y="0" width="14" height="10" fill="#64748b" />
          <rect x="-6" y="-12" width="12" height="10" fill="#fde68a" />
          <rect x="-4" y="-10" width="2.5" height="2" fill="#09090b" />
          <rect x="1.5" y="-10" width="2.5" height="2" fill="#09090b" />
          {/* Gold Conquistador Helm + red plume */}
          <rect x="-11" y="-15" width="22" height="3" fill="#eab308" />
          <rect x="-7" y="-20" width="14" height="6" fill="#facc15" />
          <rect x="-2" y="-23" width="5" height="4" fill="#ef4444" />
          {/* Gold loot sack */}
          <rect x="9" y="2" width="9" height="11" fill="#ca8a04" />
          <rect x="11" y="4" width="5" height="5" fill="#fde047" />
        </g>
      );

    case 'canada':
      // Canadian Lumberjack Mountie: red flannel jacket, brown Mountie hat, gold buckle & pixel hockey stick!
      return (
        <g>
          <rect x="-12" y="15" width="24" height="5" fill="#000000" opacity={0.5} />
          {/* Red flannel Mountie tunic + plaid stripes + belt */}
          <rect x="-10" y="-2" width="20" height="16" fill="#dc2626" />
          <rect x="-10" y="1" width="20" height="2" fill="#7f1d1d" />
          <rect x="-5" y="-2" width="2" height="14" fill="#7f1d1d" />
          <rect x="3" y="-2" width="2" height="14" fill="#7f1d1d" />
          <rect x="-10" y="6" width="20" height="2.5" fill="#1c1917" />
          <rect x="-2" y="6" width="4" height="2.5" fill="#fbbf24" />
          {/* Face + bushy beard */}
          <rect x="-6" y="-12" width="12" height="10" fill="#fde68a" />
          <rect x="-6" y="-6" width="12" height="4" fill="#78350f" />
          <rect x="-3.5" y="-10" width="2.5" height="2" fill="#09090b" />
          <rect x="1" y="-10" width="2.5" height="2" fill="#09090b" />
          {/* Mountie wide brim hat */}
          <rect x="-13" y="-14" width="26" height="3" fill="#78350f" />
          <rect x="-7" y="-20" width="14" height="7" fill="#92400e" />
          <rect x="-7" y="-15" width="14" height="2" fill="#dc2626" />
          {/* Pixel Hockey Stick */}
          <rect x="10" y="-10" width="2.5" height="24" fill="#d97706" />
          <rect x="10" y="12" width="9" height="3" fill="#1c1917" />
        </g>
      );

    default:
      // Classic Medieval Hooded Bandit
      return (
        <g>
          <rect x="-12" y="14" width="24" height="5" fill="#000000" opacity={0.5} />
          <rect x="-10" y="-2" width="20" height="16" fill="#1c1917" />
          <rect x="-8" y="-4" width="16" height="4" fill="#292524" />
          <rect x="-7" y="-15" width="14" height="11" fill="#0c0a09" />
          <rect x="-4" y="-11" width="3" height="3" fill="#ef4444" />
          <rect x="2" y="-11" width="3" height="3" fill="#ef4444" />
          <rect x="-7" y="-16" width="14" height="2" fill="#e7e5e4" />
        </g>
      );
  }
}

export const BoardSVG: React.FC<BoardSVGProps> = ({
  state,
  myPlayerId,
  buildMode,
  optimisticBuilding = null,
  optimisticRoad = null,
  drawStrokes = [],
  penMode = false,
  penColor = '#fde047',
  onTogglePen,
  onDrawStroke,
  onClearDrawings,
  onVertexClick,
  onEdgeClick,
  onHexClick,
}) => {
  const board = state.board;
  const hexCount = board ? Object.keys(board.hexes).length : 19;
  const defaultZoom = hexCount >= 50 ? 1.05 : hexCount >= 30 ? 0.96 : 0.98;

  const [zoom, setZoom] = useState(defaultZoom);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredBuildingVertexId, setHoveredBuildingVertexId] = useState<string | null>(null);
  const [hoveredRoadEdgeId, setHoveredRoadEdgeId] = useState<string | null>(null);
  const [rollBurst, setRollBurst] = useState<{ id: number; sum: number } | null>(null);
  const [activeStroke, setActiveStroke] = useState<Array<{ x: number; y: number }> | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const boardGroupRef = useRef<SVGGElement | null>(null);
  const prevRollsRef = useRef(state.totalRolls || 0);
  const dragging = useRef(false);
  const lastPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    setZoom(defaultZoom);
    setPan({ x: 0, y: 0 });
  }, [board?.mapId, defaultZoom]);

  // One-shot golden hex flash + floating resource card pop-up on each dice roll (never blinks continuously)
  useEffect(() => {
    const rolls = state.totalRolls || 0;
    if (rolls > prevRollsRef.current && state.dice) {
      prevRollsRef.current = rolls;
      const sum = state.dice[0] + state.dice[1];
      if (sum !== 7) {
        const id = Date.now();
        setRollBurst({ id, sum });
        const t = setTimeout(() => {
          setRollBurst((cur) => (cur?.id === id ? null : cur));
        }, 1400);
        return () => clearTimeout(t);
      }
    } else if (rolls === 0) {
      prevRollsRef.current = 0;
    }
  }, [state.totalRolls, state.dice]);

  const playerMap = useMemo(
    () => new Map(state.players.map((p) => [p.id, p])),
    [state.players]
  );

  const currentPlayer = state.players[state.currentPlayerIndex];
  const isMyTurn = currentPlayer?.id === myPlayerId;

  const bounds = useMemo(() => {
    if (!board) return { minX: -320, minY: -320, width: 640, height: 640 };
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const hex of Object.values(board.hexes)) {
      const { x, y } = axialToPixel(hex.q, hex.r, HEX_SIZE);
      minX = Math.min(minX, x - HEX_SIZE - 66);
      maxX = Math.max(maxX, x + HEX_SIZE + 66);
      minY = Math.min(minY, y - HEX_SIZE - 66);
      maxY = Math.max(maxY, y + HEX_SIZE + 66);
    }
    return {
      minX,
      minY,
      width: maxX - minX,
      height: maxY - minY,
    };
  }, [board]);

  const allyIds = useMemo(() => getAllyIds(state, myPlayerId), [state, myPlayerId]);

  const validVertices = useMemo(() => {
    if (!board || !isMyTurn) return new Set<string>();
    if (
      (state.phase === 'setup_forward' || state.phase === 'setup_reverse') &&
      state.setupStep === 'settlement'
    ) {
      return new Set(getValidSetupSettlementVertices(board));
    }
    if (state.phase === 'main' && buildMode === 'settlement') {
      return new Set(getValidSettlementVertices(board, myPlayerId, allyIds));
    }
    if (state.phase === 'main' && buildMode === 'city') {
      return new Set(getValidCityVertices(board, myPlayerId));
    }
    return new Set<string>();
  }, [board, isMyTurn, state.phase, state.setupStep, buildMode, myPlayerId, allyIds]);

  const validEdges = useMemo(() => {
    if (!board || !isMyTurn) return new Set<string>();
    if (
      (state.phase === 'setup_forward' || state.phase === 'setup_reverse') &&
      state.setupStep === 'road'
    ) {
      return new Set(getValidRoadEdges(board, myPlayerId, state.lastPlacedSettlementVertexId));
    }
    if (state.phase === 'road_building') {
      return new Set(getValidRoadEdges(board, myPlayerId, null, allyIds));
    }
    if (state.phase === 'main' && buildMode === 'road') {
      return new Set(getValidRoadEdges(board, myPlayerId, null, allyIds));
    }
    if (state.phase === 'main' && buildMode === 'boat') {
      return new Set(getValidBoatEdges(board, myPlayerId, allyIds));
    }
    return new Set<string>();
  }, [
    board,
    isMyTurn,
    state.phase,
    state.setupStep,
    state.lastPlacedSettlementVertexId,
    buildMode,
    myPlayerId,
    allyIds,
  ]);

  const canMoveRobber = isMyTurn && state.phase === 'robber_move';

  if (!board) return null;

  const toBoardPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    const grp = boardGroupRef.current;
    if (!svg || !grp) return null;
    const ctm = grp.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const local = pt.matrixTransform(ctm.inverse());
    return { x: local.x, y: local.y };
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.min(2.8, Math.max(0.7, z - e.deltaY * 0.0012)));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (penMode) {
      if ((e.target as HTMLElement).closest('button')) return;
      const pt = toBoardPoint(e.clientX, e.clientY);
      if (pt) setActiveStroke([pt]);
      return;
    }
    if ((e.target as HTMLElement).dataset?.interactive === 'true') return;
    dragging.current = true;
    lastPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (penMode && activeStroke) {
      const pt = toBoardPoint(e.clientX, e.clientY);
      if (pt) {
        const last = activeStroke[activeStroke.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 4) {
          setActiveStroke((cur) => (cur && cur.length < 180 ? [...cur, pt] : cur));
        }
      }
      return;
    }
    if (!dragging.current) return;
    const dx = e.clientX - lastPos.current.x;
    const dy = e.clientY - lastPos.current.y;
    lastPos.current = { x: e.clientX, y: e.clientY };
    setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
  };

  const handleMouseUp = () => {
    if (penMode && activeStroke) {
      if (activeStroke.length >= 2 && onDrawStroke) {
        onDrawStroke({
          id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          color: penColor,
          points: activeStroke,
        });
      }
      setActiveStroke(null);
    }
    dragging.current = false;
  };

  const rolledSum = state.dice ? state.dice[0] + state.dice[1] : null;
  const landHexes = Object.values(board.hexes).filter((h) => h.terrain !== 'sea');
  const theme = getMapTheme(state.settings.mapId);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{ background: theme.oceanBg }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      {/* Pixel Zoom Controls (Top-Left) */}
      <div
        className="pixel-panel-sm absolute top-3 left-3 z-20 flex items-center gap-1 border-2 p-1"
        style={{ backgroundColor: theme.panelBg, borderColor: theme.borderColor }}
      >
        <button
          onClick={() => setZoom((z) => Math.min(2.8, z + 0.2))}
          className="w-7 h-7 flex items-center justify-center text-sm font-black text-amber-100 hover:bg-white/10 cursor-pointer"
          title="Zoom In"
        >
          +
        </button>
        <button
          onClick={() => {
            setZoom(defaultZoom);
            setPan({ x: 0, y: 0 });
          }}
          className="px-2 h-7 text-xs font-bold hover:bg-white/10 cursor-pointer"
          style={{ color: theme.accentHex }}
          title="Reset View"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          onClick={() => setZoom((z) => Math.max(0.7, z - 0.2))}
          className="w-7 h-7 flex items-center justify-center text-sm font-black text-amber-100 hover:bg-white/10 cursor-pointer"
          title="Zoom Out"
        >
          −
        </button>
      </div>

      {/* Recenter Camera + Pointer Pen Controls (Bottom-Right) */}
      <div
        className="pixel-panel-sm absolute bottom-3 right-3 z-20 flex items-center gap-1 border-2 p-1"
        style={{ backgroundColor: theme.panelBg, borderColor: penMode ? '#fbbf24' : theme.borderColor }}
      >
        <button
          onClick={() => {
            setZoom(defaultZoom);
            setPan({ x: 0, y: 0 });
          }}
          className="px-2.5 h-8 text-xs font-bold text-amber-100 hover:bg-white/10 cursor-pointer flex items-center gap-1"
          title="Recenter camera on the map"
        >
          ⌖ Recenter
        </button>
        {onTogglePen && (
          <>
            <div className="w-[2px] h-5 bg-white/15 mx-0.5" />
            <button
              onClick={onTogglePen}
              className={`px-2.5 h-8 text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
                penMode
                  ? 'bg-amber-400 border-amber-200 text-[#111318]'
                  : 'bg-transparent border-transparent text-amber-100 hover:bg-white/10'
              }`}
              title="Toggle Pointer Pen to draw on the board for everyone!"
            >
              ✏️ {penMode ? 'Drawing' : 'Pen'}
            </button>
            {drawStrokes.length > 0 && onClearDrawings && (
              <button
                onClick={onClearDrawings}
                className="px-2 h-8 text-xs font-bold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                title="Clear all drawings on the board"
              >
                Clear
              </button>
            )}
          </>
        )}
      </div>

      <svg
        ref={svgRef}
        className={`w-full h-full ${penMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        viewBox={`${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          {/* Pixelated 16-bit PNG Tile Patterns (objectBoundingBox fills each hex cleanly!) */}
          {(
            [
              'forest',
              'forest_japan',
              'forest_canada',
              'hills',
              'pasture',
              'pasture_canada',
              'fields',
              'mountains',
              'mountains_canada',
              'desert',
              'gold',
            ] as const
          ).map((t) => (
              <pattern
                key={`pat_${t}`}
                id={`tile-png-${t}`}
                patternUnits="objectBoundingBox"
                patternContentUnits="objectBoundingBox"
                width="1"
                height="1"
              >
                <image
                  href={`/assets/tiles/${t}.png`}
                  x="0"
                  y="0"
                  width="1"
                  height="1"
                  preserveAspectRatio="xMidYMid slice"
                  style={{ imageRendering: 'pixelated' }}
                />
              </pattern>
            )
          )}

          {/* Classic 16-bit RPG Stepped Pixel Ocean Tile Pattern */}
          <pattern id="pixelOcean" width="64" height="48" patternUnits="userSpaceOnUse">
            <rect x="4" y="10" width="12" height="3" fill={theme.waveStroke} />
            <rect x="16" y="13" width="10" height="3" fill={theme.waveStroke} />
            <rect x="26" y="10" width="10" height="3" fill={theme.waveStroke} />
            <rect x="34" y="32" width="12" height="3" fill={theme.waveStroke} />
            <rect x="46" y="35" width="10" height="3" fill={theme.waveStroke} />
            <rect x="56" y="32" width="8" height="3" fill={theme.waveStroke} />
          </pattern>

          {/* Hard Pixel Drop Shadow (no blur!) */}
          <filter id="pixelShadow" x="-15%" y="-15%" width="140%" height="140%">
            <feOffset dx="3" dy="3" in="SourceAlpha" result="off" />
            <feFlood floodColor="#000000" floodOpacity="0.55" result="color" />
            <feComposite in="color" in2="off" operator="in" result="shadow" />
            <feMerge>
              <feMergeNode in="shadow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Repeating 16-bit Pixel Ocean Waves */}
        <rect
          x={bounds.minX - 2000}
          y={bounds.minY - 2000}
          width={bounds.width + 4000}
          height={bounds.height + 4000}
          fill="url(#pixelOcean)"
        />

        <g ref={boardGroupRef} transform={`translate(${pan.x / zoom}, ${pan.y / zoom}) scale(${zoom})`}>
          {/* 0. Stepped 16-bit Reef, Surf Foam & Sand Shoreline */}
          <g shapeRendering="crispEdges">
            {landHexes.map((hex) => {
              const { x: cx, y: cy } = axialToPixel(hex.q, hex.r, HEX_SIZE);
              const pts = hexCorners(cx, cy, HEX_SIZE + 20)
                .map((c) => `${c.x},${c.y}`)
                .join(' ');
              return <polygon key={`reef_${hex.id}`} points={pts} fill="#67e8f9" opacity={0.25} />;
            })}
            {landHexes.map((hex) => {
              const { x: cx, y: cy } = axialToPixel(hex.q, hex.r, HEX_SIZE);
              const pts = hexCorners(cx, cy, HEX_SIZE + 11)
                .map((c) => `${c.x},${c.y}`)
                .join(' ');
              return <polygon key={`foam_${hex.id}`} points={pts} fill="#e0f7fa" opacity={0.5} />;
            })}
            {landHexes.map((hex) => {
              const { x: cx, y: cy } = axialToPixel(hex.q, hex.r, HEX_SIZE);
              const pts = hexCorners(cx, cy, HEX_SIZE + 6)
                .map((c) => `${c.x},${c.y}`)
                .join(' ');
              return <polygon key={`sand_${hex.id}`} points={pts} fill="#e6cd98" />;
            })}
          </g>

          {/* 1. 16-Bit Pixel Harbor Sailboats & Wooden Piers */}
          {board.ports.map((port) => {
            const pTheme = PORT_PALETTE[port.type];
            return (
              <g key={port.id} filter="url(#pixelShadow)" shapeRendering="crispEdges">
                <line
                  x1={port.x}
                  y1={port.y}
                  x2={port.vx1}
                  y2={port.vy1}
                  stroke="#451a03"
                  strokeWidth={8}
                />
                <line
                  x1={port.x}
                  y1={port.y}
                  x2={port.vx1}
                  y2={port.vy1}
                  stroke="#a16c3e"
                  strokeWidth={4}
                />
                <line
                  x1={port.x}
                  y1={port.y}
                  x2={port.vx2}
                  y2={port.vy2}
                  stroke="#451a03"
                  strokeWidth={8}
                />
                <line
                  x1={port.x}
                  y1={port.y}
                  x2={port.vx2}
                  y2={port.vy2}
                  stroke="#a16c3e"
                  strokeWidth={4}
                />

                {/* Big, Unmistakable 16-Bit Pixel Harbor Sign & Pier */}
                <g transform={`translate(${port.x}, ${port.y}) scale(1.48)`}>
                  {/* Crisp wooden harbor platform */}
                  <rect x="-20" y="-19" width="40" height="39" fill="#0c0a09" />
                  <rect x="-18" y="-17" width="36" height="35" fill="#78350f" />
                  <rect x="-16" y="-15" width="32" height="21" fill="#fffbeb" stroke={pTheme.trim} strokeWidth="2.2" />
                  {/* Big Pixel Resource Sprite */}
                  <g transform="translate(0, -4.5) scale(1.25)">{renderPixelPortEmblem(port.type)}</g>
                  {/* Bold Ratio Banner */}
                  <rect x="-18" y="6" width="36" height="13" fill="#0c0a09" />
                  <rect x="-16" y="7.5" width="32" height="10" fill={pTheme.trim} />
                  <text
                    x="0"
                    y="12.5"
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#ffffff"
                    fontSize="11.5"
                    fontWeight="700"
                    fontFamily="'Chakra Petch', system-ui, sans-serif"
                  >
                    {pTheme.label}
                  </text>
                </g>
              </g>
            );
          })}

          {/* 2. Hex Tiles with 16-Bit Pixel Sprites */}
          {Object.values(board.hexes).map((hex) => {
            const { x: cx, y: cy } = axialToPixel(hex.q, hex.r, HEX_SIZE);
            const corners = hexCorners(cx, cy, HEX_SIZE - 1);
            const points = corners.map((c) => `${c.x},${c.y}`).join(' ');
            const pal = PIXEL_TERRAIN[hex.terrain];
            const isRobberTarget =
              canMoveRobber && hex.terrain !== 'sea' && hex.id !== board.robberHexId;
            const isHot = hex.numberToken === 6 || hex.numberToken === 8;
            const isRolled =
              rolledSum !== null && hex.numberToken === rolledSum && !hex.hasRobber;

            return (
              <g
                key={hex.id}
                data-interactive={isRobberTarget ? 'true' : undefined}
                onClick={() => isRobberTarget && onHexClick(hex.id)}
                className={isRobberTarget ? 'cursor-pointer' : ''}
              >
                <polygon
                  points={points}
                  fill={
                    hex.terrain === 'sea'
                      ? pal.base
                      : board.mapId === 'japan' && hex.terrain === 'forest'
                      ? 'url(#tile-png-forest_japan)'
                      : board.mapId === 'canada' && hex.terrain === 'forest'
                      ? 'url(#tile-png-forest_canada)'
                      : board.mapId === 'canada' && hex.terrain === 'mountains'
                      ? 'url(#tile-png-mountains_canada)'
                      : board.mapId === 'canada' && hex.terrain === 'pasture'
                      ? 'url(#tile-png-pasture_canada)'
                      : `url(#tile-png-${hex.terrain})`
                  }
                  stroke={
                    isRobberTarget
                      ? '#ff2a6d'
                      : board.mapId === 'japan' && hex.terrain === 'forest'
                      ? '#db2777'
                      : board.mapId === 'canada' && hex.terrain === 'forest'
                      ? '#b91c1c'
                      : board.mapId === 'canada' && hex.terrain === 'mountains'
                      ? '#38bdf8'
                      : pal.edge
                  }
                  strokeWidth={isRobberTarget ? 4.5 : 3}
                  shapeRendering="crispEdges"
                  className={isRobberTarget ? 'hover:brightness-125' : ''}
                />
                {/* Inner stepped shadow trim */}
                {hex.terrain !== 'sea' && (
                  <polygon
                    points={hexCorners(cx, cy, HEX_SIZE - 5)
                      .map((c) => `${c.x},${c.y}`)
                      .join(' ')}
                    fill="none"
                    stroke="rgba(0,0,0,0.28)"
                    strokeWidth={2}
                    shapeRendering="crispEdges"
                  />
                )}

                {/* One-shot 1.3s Golden Roll Highlight (never loops/blinks) */}
                {rollBurst && hex.numberToken === rollBurst.sum && !hex.hasRobber && (
                  <polygon
                    key={`glow_${rollBurst.id}_${hex.id}`}
                    points={points}
                    fill="rgba(253, 224, 71, 0.18)"
                    stroke="#fde047"
                    strokeWidth={6}
                    shapeRendering="crispEdges"
                    className="anim-hex-roll-glow"
                    style={{ pointerEvents: 'none' }}
                  />
                )}

                {/* Sea wave pixels (only for sea tiles; land tiles use real pixelated PNGs!) */}
                {hex.terrain === 'sea' && (
                  <g style={{ pointerEvents: 'none' }}>
                    {renderPixelTerrainArt(hex.terrain, cx, cy, false)}
                  </g>
                )}

                {/* 16-Bit Square-Beveled Parchment Number Token */}
                {hex.numberToken !== null && (
                  <g
                    transform={`translate(${cx}, ${cy + 8})`}
                    filter="url(#pixelShadow)"
                    shapeRendering="crispEdges"
                    style={{ pointerEvents: 'none' }}
                  >
                    <rect
                      x="-22"
                      y="-20"
                      width="44"
                      height="40"
                      fill={isRolled ? '#fef08a' : '#fffaf0'}
                      stroke={isHot ? '#dc2626' : '#3f2a1d'}
                      strokeWidth="3.5"
                    />
                    <rect x="-19" y="-17" width="38" height="3" fill="#ffffff" opacity={0.7} />
                    <text
                      x="0"
                      y="-3"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={isHot ? '#dc2626' : '#09090b'}
                      fontSize="23"
                      fontWeight="700"
                      fontFamily="'Chakra Petch', system-ui, sans-serif"
                    >
                      {hex.numberToken}
                    </text>
                    {/* Crisp Square Pixel Pips */}
                    {Array.from({ length: NUMBER_PIPS[hex.numberToken] || 1 }).map((_, idx, arr) => {
                      const totalW = arr.length * 6 - 2;
                      const startX = -totalW / 2;
                      return (
                        <rect
                          key={idx}
                          x={startX + idx * 6}
                          y={11}
                          width="4"
                          height="4"
                          fill={isHot ? '#dc2626' : '#44403c'}
                        />
                      );
                    })}
                  </g>
                )}

                {/* 16-Bit Map-Themed Pixel Robber */}
                {hex.hasRobber && (
                  <g
                    transform={`translate(${cx + 24}, ${cy + 12})`}
                    filter="url(#pixelShadow)"
                    shapeRendering="crispEdges"
                  >
                    {renderThemedRobber(board.mapId)}
                  </g>
                )}
              </g>
            );
          })}

          {/* 3. Edges (3-Pass Seamless Roads so corners connect 100% cleanly + Valid Targets) */}
          {(() => {
            const allOwned = Object.values(board.edges)
              .map((e) =>
                !e.roadPlayerId && optimisticRoad?.edgeId === e.id
                  ? { ...e, roadPlayerId: optimisticRoad.playerId, roadType: optimisticRoad.roadType || 'road' }
                  : e
              )
              .filter((e) => e.roadPlayerId);
            const ownedEdges = allOwned.filter((e) => e.roadType !== 'boat');
            const ownedBoats = allOwned.filter((e) => e.roadType === 'boat');
            const targetEdges = Object.values(board.edges).filter(
              (e) =>
                !e.roadPlayerId &&
                optimisticRoad?.edgeId !== e.id &&
                validEdges.has(e.id)
            );
            return (
              <g>
                {/* Pass 1: Offset road shadows */}
                {ownedEdges.map((edge) => (
                  <line
                    key={`rsh_${edge.id}`}
                    x1={edge.x1 + 3}
                    y1={edge.y1 + 3}
                    x2={edge.x2 + 3}
                    y2={edge.y2 + 3}
                    stroke="#000000"
                    strokeOpacity={0.42}
                    strokeWidth={14}
                    strokeLinecap="round"
                  />
                ))}
                {/* Pass 2: Seamless black outer road casings */}
                {ownedEdges.map((edge) => (
                  <line
                    key={`rbg_${edge.id}`}
                    x1={edge.x1}
                    y1={edge.y1}
                    x2={edge.x2}
                    y2={edge.y2}
                    stroke="#0c0a09"
                    strokeWidth={14}
                    strokeLinecap="round"
                  />
                ))}
                {/* Pass 3: Seamless colored road fills (drawn on top so joints merge smoothly!) */}
                {ownedEdges.map((edge) => {
                  const owner = playerMap.get(edge.roadPlayerId!);
                  if (!owner) return null;
                  const colors = PLAYER_COLOR_HEX[owner.color];
                  return (
                    <g
                      key={`rfg_${edge.id}`}
                      onMouseEnter={() => setHoveredRoadEdgeId(edge.id)}
                      onMouseLeave={() =>
                        setHoveredRoadEdgeId((cur) => (cur === edge.id ? null : cur))
                      }
                      className="cursor-default"
                    >
                      <line
                        x1={edge.x1}
                        y1={edge.y1}
                        x2={edge.x2}
                        y2={edge.y2}
                        stroke="transparent"
                        strokeWidth={18}
                      />
                      <line
                        x1={edge.x1}
                        y1={edge.y1}
                        x2={edge.x2}
                        y2={edge.y2}
                        stroke={colors.fill}
                        strokeWidth={8}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
                {/* Pass 4: Seafarers 16-Bit Pixel Sailboats on Water Edges */}
                {ownedBoats.map((edge) => {
                  const owner = playerMap.get(edge.roadPlayerId!);
                  if (!owner) return null;
                  const colors = PLAYER_COLOR_HEX[owner.color];
                  const mx = (edge.x1 + edge.x2) / 2;
                  const my = (edge.y1 + edge.y2) / 2;
                  return (
                    <g
                      key={`boat_${edge.id}`}
                      onMouseEnter={() => setHoveredRoadEdgeId(edge.id)}
                      onMouseLeave={() =>
                        setHoveredRoadEdgeId((cur) => (cur === edge.id ? null : cur))
                      }
                      className="cursor-default"
                    >
                      {/* Dashed sea wake line along edge */}
                      <line
                        x1={edge.x1}
                        y1={edge.y1}
                        x2={edge.x2}
                        y2={edge.y2}
                        stroke="#bae6fd"
                        strokeOpacity={0.75}
                        strokeWidth={4}
                        strokeDasharray="6 6"
                        strokeLinecap="round"
                      />
                      {/* Pixel Sailboat centered on edge */}
                      <g transform={`translate(${mx}, ${my})`} shapeRendering="crispEdges" filter="url(#pixelShadow)">
                        {/* White water ripple */}
                        <rect x="-15" y="7" width="30" height="3" fill="#e0f2fe" opacity={0.85} />
                        {/* Hull outline */}
                        <rect x="-14" y="0" width="28" height="8" fill="#0c0a09" />
                        <rect x="-11" y="5" width="22" height="4" fill="#0c0a09" />
                        {/* Wooden Hull */}
                        <rect x="-12" y="1" width="24" height="5" fill="#92400e" />
                        <rect x="-9" y="5" width="18" height="3" fill="#78350f" />
                        <rect x="-11" y="1" width="22" height="2" fill="#d97706" />
                        {/* Mast */}
                        <rect x="-1" y="-17" width="3" height="19" fill="#0c0a09" />
                        <rect x="0" y="-16" width="1" height="17" fill="#fde68a" />
                        {/* Billowing Player-Colored Sail */}
                        <rect x="-11" y="-15" width="11" height="13" fill="#0c0a09" />
                        <rect x="-9" y="-13" width="8" height="10" fill={colors.fill} />
                        <rect x="-7" y="-11" width="4" height="6" fill="#ffffff" opacity={0.35} />
                        {/* Pennant flag */}
                        <rect x="2" y="-16" width="7" height="4" fill={colors.fill} />
                      </g>
                    </g>
                  );
                })}
                {/* Valid Road / Boat Placement Targets */}
                {targetEdges.map((edge) => (
                  <g
                    key={edge.id}
                    data-interactive="true"
                    onClick={() => onEdgeClick(edge.id)}
                    className="cursor-pointer group"
                  >
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke="transparent"
                      strokeWidth={28}
                    />
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke="#7df9ff"
                      strokeWidth={22}
                      strokeLinecap="round"
                      className="opacity-0 group-hover:opacity-65 transition-opacity duration-100"
                    />
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke="#0c0a09"
                      strokeWidth={14}
                      strokeLinecap="round"
                    />
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke="#00f5ff"
                      strokeWidth={8}
                      strokeLinecap="round"
                      className="transition-all duration-100 group-hover:stroke-white group-hover:stroke-[10]"
                    />
                  </g>
                ))}
              </g>
            );
          })()}

          {/* 4. Vertices (16-Bit Pixel Houses, Pixel Castles & Targets) */}
          {Object.values(board.vertices).map((vertex) => {
            const isOptimisticHere = optimisticBuilding?.vertexId === vertex.id;
            const building = isOptimisticHere
              ? { playerId: optimisticBuilding.playerId, type: optimisticBuilding.type }
              : vertex.building;
            const isValid = !isOptimisticHere && validVertices.has(vertex.id);
            const owner = building ? playerMap.get(building.playerId) : null;
            if (!owner && !isValid) return null;

            return (
              <g
                key={vertex.id}
                data-interactive={isValid ? 'true' : undefined}
                onClick={() => isValid && onVertexClick(vertex.id)}
                onMouseEnter={() => building && setHoveredBuildingVertexId(vertex.id)}
                onMouseLeave={() =>
                  building &&
                  setHoveredBuildingVertexId((cur) => (cur === vertex.id ? null : cur))
                }
                className={isValid ? 'cursor-pointer' : building ? 'cursor-default' : ''}
                shapeRendering="crispEdges"
              >
                {/* 16-Bit Pixel Settlement House (Custom Player Style!) */}
                {owner && building?.type === 'settlement' && (
                  <g transform={`translate(${vertex.x}, ${vertex.y})`} filter="url(#pixelShadow)">
                    <HousePieceSVG color={owner.color} style={owner.houseStyle} />
                  </g>
                )}

                {/* 16-Bit Pixel City (Custom Player Style!) */}
                {owner && building?.type === 'city' && (
                  <g transform={`translate(${vertex.x}, ${vertex.y})`} filter="url(#pixelShadow)">
                    <CityPieceSVG color={owner.color} style={owner.cityStyle} />
                  </g>
                )}

                {/* Valid Empty Settlement Target (High-Contrast Neon Cyan + Black Pixel Frame) */}
                {isValid && !building && (
                  <g transform={`translate(${vertex.x}, ${vertex.y})`} className="group">
                    <rect
                      x="-15"
                      y="-15"
                      width="30"
                      height="30"
                      fill="#0c0a09"
                      opacity={0.75}
                    />
                    <rect
                      x="-12"
                      y="-12"
                      width="24"
                      height="24"
                      fill="rgba(0, 245, 255, 0.45)"
                      stroke="#00f5ff"
                      strokeWidth="3.5"
                      className="group-hover:fill-[#00f5ff] group-hover:stroke-white"
                    />
                    <rect x="-4" y="-4" width="8" height="8" fill="#ffffff" />
                  </g>
                )}

                {/* Valid City Upgrade Target */}
                {isValid && building?.type === 'settlement' && (
                  <g>
                    <rect
                      x={vertex.x - 21}
                      y={vertex.y - 21}
                      width="42"
                      height="42"
                      fill="none"
                      stroke="#0c0a09"
                      strokeWidth="7"
                    />
                    <rect
                      x={vertex.x - 20}
                      y={vertex.y - 20}
                      width="40"
                      height="40"
                      fill="rgba(0, 245, 255, 0.2)"
                      stroke="#00f5ff"
                      strokeWidth="3.5"
                      strokeDasharray="7 4"
                    />
                  </g>
                )}
              </g>
            );
          })}
          {/* 5. Hover Tooltip for Settlement / City / Road Owner */}
          {(hoveredBuildingVertexId || hoveredRoadEdgeId) && (() => {
            let x = 0;
            let y = 0;
            let ownerId: string | null = null;
            let label = '';

            if (hoveredBuildingVertexId) {
              const v = board.vertices[hoveredBuildingVertexId];
              if (!v?.building) return null;
              ownerId = v.building.playerId;
              const owner = playerMap.get(ownerId);
              if (!owner) return null;
              label = `${owner.name}${v.building.type === 'city' ? ' (City)' : ''}`;
              x = v.x;
              y = v.y + (v.building.type === 'city' ? -44 : -38);
            } else if (hoveredRoadEdgeId) {
              const e = board.edges[hoveredRoadEdgeId];
              if (!e?.roadPlayerId) return null;
              ownerId = e.roadPlayerId;
              const owner = playerMap.get(ownerId);
              if (!owner) return null;
              label = `${owner.name}'s Road`;
              x = (e.x1 + e.x2) / 2;
              y = (e.y1 + e.y2) / 2 - 26;
            }

            const owner = ownerId ? playerMap.get(ownerId) : null;
            if (!owner) return null;
            const boxW = Math.max(80, label.length * 8.2 + 28);
            return (
              <g
                transform={`translate(${x}, ${y})`}
                style={{ pointerEvents: 'none' }}
                shapeRendering="crispEdges"
              >
                <rect
                  x={-boxW / 2 + 2}
                  y={-12 + 2}
                  width={boxW}
                  height={24}
                  fill="#000000"
                  opacity={0.55}
                />
                <rect
                  x={-boxW / 2}
                  y={-12}
                  width={boxW}
                  height={24}
                  fill="#1a130e"
                  stroke="#fbbf24"
                  strokeWidth="2"
                />
                <rect
                  x={-boxW / 2 + 6}
                  y={-5}
                  width={10}
                  height={10}
                  fill={PLAYER_COLOR_HEX[owner.color].fill}
                  stroke="#ffffff"
                  strokeWidth="1.5"
                />
                <text
                  x={-boxW / 2 + 22}
                  y={1}
                  textAnchor="start"
                  dominantBaseline="central"
                  fill="#fef3c7"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="'Chakra Petch', sans-serif"
                >
                  {label}
                </text>
              </g>
            );
          })()}
          {/* 6. One-Shot Flying Resource Cards popping off producing hexes on Dice Roll */}
          {rollBurst &&
            Object.values(board.hexes)
              .filter(
                (h) =>
                  h.numberToken === rollBurst.sum &&
                  !h.hasRobber &&
                  h.terrain !== 'sea' &&
                  h.terrain !== 'desert'
              )
              .map((h) => {
                const { x: hx, y: hy } = axialToPixel(h.q, h.r, HEX_SIZE);
                const terrainIcon: Partial<Record<TerrainType, { png?: string; bg: string; border: string }>> = {
                  forest: { png: '/assets/icons/wood.png', bg: '#e6f5ea', border: '#166534' },
                  hills: { png: '/assets/icons/brick.png', bg: '#fbe7de', border: '#9a3412' },
                  pasture: { png: '/assets/icons/sheep.png', bg: '#effbe3', border: '#3f6212' },
                  fields: { png: '/assets/icons/wheat.png', bg: '#fef5d9', border: '#a16207' },
                  mountains: { png: '/assets/icons/ore.png', bg: '#e9ecf2', border: '#334155' },
                  gold: { bg: '#fef3c7', border: '#d97706' },
                };
                const card = terrainIcon[h.terrain];
                if (!card) return null;
                return (
                  <g
                    key={`fly_${rollBurst.id}_${h.id}`}
                    transform={`translate(${hx}, ${hy - 18})`}
                    style={{ pointerEvents: 'none' }}
                  >
                    <g className="anim-hex-resource-fly" filter="url(#pixelShadow)" shapeRendering="crispEdges">
                      {/* Bright golden outer glow */}
                      <rect x="-23" y="-28" width="46" height="56" fill="#fde047" opacity={0.9} />
                      <rect x="-21" y="-26" width="42" height="52" fill="#0c0a09" />
                      <rect
                        x="-19"
                        y="-24"
                        width="38"
                        height="48"
                        fill={card.bg}
                        stroke={card.border}
                        strokeWidth="3"
                      />
                      {card.png ? (
                        <image
                          href={card.png}
                          x="-15"
                          y="-16"
                          width="30"
                          height="30"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <text
                          x="0"
                          y="-1"
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#b45309"
                          fontSize="24"
                          fontWeight="700"
                          fontFamily="'Chakra Petch', sans-serif"
                        >
                          ?
                        </text>
                      )}
                      {/* Crisp +1 banner at bottom of flying card */}
                      <rect x="-15" y="13" width="30" height="11" fill={card.border} />
                      <text
                        x="0"
                        y="18.5"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#ffffff"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="'Chakra Petch', sans-serif"
                      >
                        +RES
                      </text>
                    </g>
                  </g>
                );
              })}

          {/* 7. Live Multiplayer Pointer Pen Drawings */}
          <g style={{ pointerEvents: 'none' }}>
            {drawStrokes.map((st) => {
              const pts = st.points.map((p) => `${p.x},${p.y}`).join(' ');
              return (
                <g key={st.id} style={{ animation: 'penFadeOut 3.5s ease-out forwards' }}>
                  <polyline
                    points={pts}
                    fill="none"
                    stroke="#09090b"
                    strokeWidth={8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.75}
                  />
                  <polyline
                    points={pts}
                    fill="none"
                    stroke={st.color}
                    strokeWidth={4.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}
            {activeStroke && activeStroke.length >= 2 && (
              <g>
                <polyline
                  points={activeStroke.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke="#09090b"
                  strokeWidth={8}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.75}
                />
                <polyline
                  points={activeStroke.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke={penColor}
                  strokeWidth={4.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}
          </g>
        </g>
      </svg>
    </div>
  );
};

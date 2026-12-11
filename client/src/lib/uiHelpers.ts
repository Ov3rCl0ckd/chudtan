import { PortType, ResourceType, TerrainType } from '@catan/shared';

export const RESOURCE_META: Record<
  ResourceType,
  { label: string; emoji: string; cardBg: string; border: string; accent: string }
> = {
  wood: {
    label: 'Lumber',
    emoji: '🌲',
    cardBg: 'from-emerald-800 to-emerald-950',
    border: 'border-emerald-500/60',
    accent: '#10b981',
  },
  brick: {
    label: 'Brick',
    emoji: '🧱',
    cardBg: 'from-orange-800 to-red-950',
    border: 'border-orange-500/60',
    accent: '#f97316',
  },
  sheep: {
    label: 'Wool',
    emoji: '🐑',
    cardBg: 'from-lime-700 to-green-950',
    border: 'border-lime-400/60',
    accent: '#84cc16',
  },
  wheat: {
    label: 'Grain',
    emoji: '🌾',
    cardBg: 'from-amber-600 to-yellow-900',
    border: 'border-amber-400/60',
    accent: '#f59e0b',
  },
  ore: {
    label: 'Ore',
    emoji: '⛰️',
    cardBg: 'from-slate-600 to-slate-900',
    border: 'border-slate-400/60',
    accent: '#94a3b8',
  },
};

export const TERRAIN_STYLE: Record<
  TerrainType,
  { fill: string; stroke: string; emoji: string; label: string }
> = {
  forest:    { fill: '#1e6b3a', stroke: '#134726', emoji: '🌲', label: 'Forest' },
  hills:     { fill: '#b8532a', stroke: '#7c3316', emoji: '🧱', label: 'Hills' },
  pasture:   { fill: '#7cb342', stroke: '#4e7923', emoji: '🐑', label: 'Pasture' },
  fields:    { fill: '#e0a938', stroke: '#9f7216', emoji: '🌾', label: 'Fields' },
  mountains: { fill: '#6c7a89', stroke: '#45505c', emoji: '⛰️', label: 'Mountains' },
  desert:    { fill: '#d8be88', stroke: '#a88f59', emoji: '🏜️', label: 'Desert' },
  gold:      { fill: '#eab308', stroke: '#a16207', emoji: '🪙', label: 'Gold River' },
  sea:       { fill: '#155e75', stroke: '#0e7490', emoji: '🌊', label: 'Sea' },
};

export const PORT_LABEL: Record<PortType, { ratio: string; emoji: string }> = {
  any:   { ratio: '3:1', emoji: '⚓' },
  wood:  { ratio: '2:1', emoji: '🌲' },
  brick: { ratio: '2:1', emoji: '🧱' },
  sheep: { ratio: '2:1', emoji: '🐑' },
  wheat: { ratio: '2:1', emoji: '🌾' },
  ore:   { ratio: '2:1', emoji: '⛰️' },
};

export const NUMBER_PIPS: Record<number, number> = {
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

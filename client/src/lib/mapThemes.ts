import { MapId } from '@catan/shared';

export interface MapTheme {
  flag: string;
  subtitle: string;
  /** Ocean background radial gradient for BoardSVG */
  oceanBg: string;
  /** Wave stroke color */
  waveStroke: string;
  /** Outer shell background */
  shellBg: string;
  /** Floating dock / HUD surface */
  panelBg: string;
  /** Sidebar background */
  sidebarBg: string;
  /** Elevated card inside sidebar / dock */
  cardBg: string;
  /** Accent border color (hex or rgba) */
  borderColor: string;
  /** Primary accent hex (text/icons/highlights) */
  accentHex: string;
  /** Active turn banner gradient CSS */
  turnBannerBg: string;
  turnBannerText: string;
}

const DEFAULT_THEME: MapTheme = {
  flag: '🏝️',
  subtitle: 'Obsidian & Gold',
  oceanBg: 'radial-gradient(circle at 50% 45%, #3db4dc 0%, #2490be 48%, #176d99 85%, #11557a 100%)',
  waveStroke: 'rgba(255,255,255,0.14)',
  shellBg: '#12151c',
  panelBg: 'rgba(24, 28, 38, 0.95)',
  sidebarBg: '#161a24',
  cardBg: '#202634',
  borderColor: '#d99a2b',
  accentHex: '#fbbf24',
  turnBannerBg: 'linear-gradient(90deg, #fbbf24 0%, #f59e0b 100%)',
  turnBannerText: '#111318',
};

export const MAP_THEMES: Record<MapId, MapTheme> = {
  classic: DEFAULT_THEME,
  expanded_6p: DEFAULT_THEME,
  grand_8p: DEFAULT_THEME,
  archipelago: {
    ...DEFAULT_THEME,
    flag: '⛵',
    subtitle: 'Tropical Reef',
    oceanBg: 'radial-gradient(circle at 50% 45%, #2dd4bf 0%, #0ea5e9 48%, #0369a1 85%, #0c4a6e 100%)',
    borderColor: '#2dd4bf',
    accentHex: '#5eead4',
  },
  gold_rush: {
    ...DEFAULT_THEME,
    flag: '🪙',
    subtitle: 'El Dorado Gold',
    borderColor: '#facc15',
    accentHex: '#fde047',
  },
  desert_oasis: {
    ...DEFAULT_THEME,
    flag: '🏜️',
    subtitle: 'Golden Oasis',
    shellBg: '#15171e',
    panelBg: 'rgba(26, 29, 38, 0.95)',
    sidebarBg: '#181b24',
    cardBg: '#232836',
    borderColor: '#f59e0b',
    accentHex: '#fcd34d',
  },
  usa: {
    flag: '🇺🇸',
    subtitle: 'Frontier Americana',
    oceanBg: 'radial-gradient(circle at 50% 45%, #3b9ec9 0%, #2173a3 50%, #154e75 88%, #0f3959 100%)',
    waveStroke: 'rgba(255,255,255,0.13)',
    shellBg: '#14161f',
    panelBg: 'rgba(24, 27, 38, 0.95)',
    sidebarBg: '#171a25',
    cardBg: '#222636',
    borderColor: '#ef4444',
    accentHex: '#fbbf24',
    turnBannerBg: 'linear-gradient(90deg, #dc2626 0%, #b91c1c 60%, #f59e0b 100%)',
    turnBannerText: '#ffffff',
  },
  japan: {
    flag: '🇯🇵',
    subtitle: 'Sakura & Obsidian',
    oceanBg: 'radial-gradient(circle at 50% 45%, #3898b5 0%, #1d6b87 50%, #134a63 88%, #0d364a 100%)',
    waveStroke: 'rgba(253, 230, 243, 0.16)',
    shellBg: '#16141d',
    panelBg: 'rgba(26, 23, 34, 0.95)',
    sidebarBg: '#191622',
    cardBg: '#242031',
    borderColor: '#f472b6',
    accentHex: '#f9a8d4',
    turnBannerBg: 'linear-gradient(90deg, #f472b6 0%, #e11d48 100%)',
    turnBannerText: '#ffffff',
  },
  italy: {
    flag: '🇮🇹',
    subtitle: 'Tuscan Emerald',
    oceanBg: 'radial-gradient(circle at 50% 45%, #38c6d9 0%, #1698b8 48%, #0e6f8c 85%, #0a526b 100%)',
    waveStroke: 'rgba(254, 249, 195, 0.16)',
    shellBg: '#131919',
    panelBg: 'rgba(22, 30, 29, 0.95)',
    sidebarBg: '#161f1e',
    cardBg: '#202d2b',
    borderColor: '#84cc16',
    accentHex: '#bef264',
    turnBannerBg: 'linear-gradient(90deg, #65a30d 0%, #eab308 100%)',
    turnBannerText: '#111318',
  },
  uk: {
    flag: '🇬🇧',
    subtitle: 'Royal Slate',
    oceanBg: 'radial-gradient(circle at 50% 45%, #2f8ba3 0%, #1c657c 50%, #134759 86%, #0c3140 100%)',
    waveStroke: 'rgba(226, 232, 240, 0.14)',
    shellBg: '#12181c',
    panelBg: 'rgba(21, 29, 34, 0.95)',
    sidebarBg: '#151e24',
    cardBg: '#1f2b33',
    borderColor: '#eab308',
    accentHex: '#fde047',
    turnBannerBg: 'linear-gradient(90deg, #16a34a 0%, #ca8a04 100%)',
    turnBannerText: '#ffffff',
  },
  canada: {
    flag: '🇨🇦',
    subtitle: 'Maple & Frost',
    oceanBg: 'radial-gradient(circle at 50% 45%, #38a3cc 0%, #1d6f96 50%, #134b6b 88%, #0d354d 100%)',
    waveStroke: 'rgba(255, 255, 255, 0.2)',
    shellBg: '#161318',
    panelBg: 'rgba(26, 20, 25, 0.95)',
    sidebarBg: '#19141a',
    cardBg: '#261e26',
    borderColor: '#ef4444',
    accentHex: '#fca5a5',
    turnBannerBg: 'linear-gradient(90deg, #dc2626 0%, #ef4444 65%, #f8fafc 100%)',
    turnBannerText: '#ffffff',
  },
};

export function getMapTheme(mapId: MapId): MapTheme {
  return MAP_THEMES[mapId] || DEFAULT_THEME;
}

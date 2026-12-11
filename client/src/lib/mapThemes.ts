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
  subtitle: 'Walnut & Gold',
  oceanBg: 'radial-gradient(circle at 50% 45%, #3db4dc 0%, #2490be 48%, #176d99 85%, #11557a 100%)',
  waveStroke: 'rgba(255,255,255,0.14)',
  shellBg: '#17120e',
  panelBg: 'rgba(28, 21, 16, 0.92)',
  sidebarBg: '#1b1410',
  cardBg: '#261d16',
  borderColor: 'rgba(217, 119, 6, 0.42)',
  accentHex: '#fbbf24',
  turnBannerBg: 'linear-gradient(90deg, #fbbf24 0%, #f59e0b 100%)',
  turnBannerText: '#1c140d',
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
  },
  gold_rush: {
    ...DEFAULT_THEME,
    flag: '🪙',
    subtitle: 'El Dorado Gold',
    borderColor: 'rgba(250, 204, 21, 0.55)',
    accentHex: '#fde047',
  },
  desert_oasis: {
    ...DEFAULT_THEME,
    flag: '🏜️',
    subtitle: 'Sahara Sands',
    panelBg: 'rgba(38, 26, 17, 0.92)',
    sidebarBg: '#231810',
    cardBg: '#322216',
    borderColor: 'rgba(245, 158, 11, 0.48)',
  },
  usa: {
    flag: '🇺🇸',
    subtitle: 'Frontier Americana',
    oceanBg: 'radial-gradient(circle at 50% 45%, #3b9ec9 0%, #2173a3 50%, #154e75 88%, #0f3959 100%)',
    waveStroke: 'rgba(255,255,255,0.13)',
    shellBg: '#1a1212',
    panelBg: 'rgba(33, 21, 19, 0.93)',
    sidebarBg: '#1e1413',
    cardBg: '#2c1d1b',
    borderColor: 'rgba(220, 38, 38, 0.5)',
    accentHex: '#f59e0b',
    turnBannerBg: 'linear-gradient(90deg, #dc2626 0%, #b91c1c 55%, #f59e0b 100%)',
    turnBannerText: '#fffbeb',
  },
  japan: {
    flag: '🇯🇵',
    subtitle: 'Sakura & Lacquer',
    oceanBg: 'radial-gradient(circle at 50% 45%, #3898b5 0%, #1d6b87 50%, #134a63 88%, #0d364a 100%)',
    waveStroke: 'rgba(253, 230, 243, 0.16)',
    shellBg: '#1a1216',
    panelBg: 'rgba(30, 20, 25, 0.93)',
    sidebarBg: '#1d1318',
    cardBg: '#2b1c23',
    borderColor: 'rgba(244, 114, 182, 0.5)',
    accentHex: '#f9a8d4',
    turnBannerBg: 'linear-gradient(90deg, #f472b6 0%, #e11d48 100%)',
    turnBannerText: '#fff1f2',
  },
  italy: {
    flag: '🇮🇹',
    subtitle: 'Tuscan Mediterranean',
    oceanBg: 'radial-gradient(circle at 50% 45%, #38c6d9 0%, #1698b8 48%, #0e6f8c 85%, #0a526b 100%)',
    waveStroke: 'rgba(254, 249, 195, 0.16)',
    shellBg: '#1b1611',
    panelBg: 'rgba(33, 27, 20, 0.93)',
    sidebarBg: '#201912',
    cardBg: '#2e241a',
    borderColor: 'rgba(132, 204, 22, 0.5)',
    accentHex: '#bef264',
    turnBannerBg: 'linear-gradient(90deg, #65a30d 0%, #d97706 100%)',
    turnBannerText: '#fefce8',
  },
  uk: {
    flag: '🇬🇧',
    subtitle: 'Royal Highlands',
    oceanBg: 'radial-gradient(circle at 50% 45%, #2f8ba3 0%, #1c657c 50%, #134759 86%, #0c3140 100%)',
    waveStroke: 'rgba(226, 232, 240, 0.14)',
    shellBg: '#101815',
    panelBg: 'rgba(18, 29, 24, 0.93)',
    sidebarBg: '#131f1a',
    cardBg: '#1c2e26',
    borderColor: 'rgba(234, 179, 8, 0.5)',
    accentHex: '#fde047',
    turnBannerBg: 'linear-gradient(90deg, #15803d 0%, #ca8a04 100%)',
    turnBannerText: '#fefce8',
  },
};

export function getMapTheme(mapId: MapId): MapTheme {
  return MAP_THEMES[mapId] || DEFAULT_THEME;
}

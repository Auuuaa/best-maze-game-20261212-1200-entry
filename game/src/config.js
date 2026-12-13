// config.js — every constant the lantern keeper's maze is tuned by:
// canvas layout, the five depths and their palettes, difficulties, key colours.

export const VIEW = {
  width: 1280,
  height: 800,
  tile: 36,
  mazeX: 24,
  mazeY: 84,
  mazeW: 900,
  mazeH: 648,
  sideX: 944,
  sideW: 312,
  topH: 68,
  bottomY: 744,
};

export const FINAL_DEPTH = 5;

// v2 mechanics tuning: warp-gate pairs, the Lantern Eclipse darkness event,
// gem combo chains and the Archivist boss who guards the final depth.
export const WARP = { pairsByDepth: [1, 1, 1, 2, 2], cooldown: 1.6, radius: 0.42 };
export const ECLIPSE = { firstAt: 38, every: 52, warnFor: 3.2, lastsFor: 9, gemMul: 2 };
export const COMBO = { window: 6, maxMul: 5 };
export const MEDALS = [
  { id: 'first-light', icon: '☀', label: 'First Light', hint: 'Open your first door' },
  { id: 'gem-chain', icon: '◆', label: 'Gem Chain ×3', hint: 'Chain 3 star-gems in a row' },
  { id: 'warp-walker', icon: '◎', label: 'Warp Walker', hint: 'Step through a warp gate' },
  { id: 'eclipse', icon: '☾', label: 'Eclipse Survivor', hint: 'Outlast a Lantern Eclipse' },
  { id: 'archivist', icon: '♛', label: 'Archivist Bane', hint: 'Stun the Archivist boss' },
  { id: 'untouchable', icon: '♥', label: 'Untouchable', hint: 'Finish a depth uncaught' },
];

export const DIFFICULTIES = {
  calm: {
    key: 'calm', label: 'CALM', blurb: 'Fewer wraiths, five hearts',
    hearts: 5, sentryBonus: -1, sizeBonus: -2, sentrySpeed: 0.86, scoreMul: 1,
  },
  standard: {
    key: 'standard', label: 'STANDARD', blurb: 'The archive as intended',
    hearts: 4, sentryBonus: 0, sizeBonus: 0, sentrySpeed: 1, scoreMul: 1.5,
  },
  perilous: {
    key: 'perilous', label: 'PERILOUS', blurb: 'Fast wraiths, three hearts, double score',
    hearts: 3, sentryBonus: 2, sizeBonus: 4, sentrySpeed: 1.16, scoreMul: 2,
  },
};

// Each depth is a different wing of the Moss Archive: bigger, darker, more
// doors and more sentries, with its own palette so progress is visible.
export const DEPTHS = [
  {
    name: 'The Fern Reading Room', w: 29, h: 21, doors: 1, sentries: 2, gems: 10, exitWalk: 74,
    palette: {
      wall: '#17573a', wallTop: '#2e9e68', wallEdge: '#052e16', floor: '#f3e5bb',
      floorAlt: '#e7d29b', fog: '#07131f', accent: '#ffd166', glow: '#7bf1d3',
    },
  },
  {
    name: 'The Drowned Stacks', w: 35, h: 25, doors: 2, sentries: 3, gems: 12, exitWalk: 96,
    palette: {
      wall: '#274067', wallTop: '#3d639b', wallEdge: '#12233d', floor: '#d9cfb4',
      floorAlt: '#cabd9c', fog: '#060f1e', accent: '#ffd166', glow: '#8fd3ff',
    },
  },
  {
    name: 'The Violet Conservatory', w: 41, h: 29, doors: 2, sentries: 4, gems: 14, exitWalk: 118,
    palette: {
      wall: '#3d2a5e', wallTop: '#5d4390', wallEdge: '#1d1236', floor: '#e0d2b8',
      floorAlt: '#d2c09e', fog: '#0a0618', accent: '#ffb3d9', glow: '#c4a6ff',
    },
  },
  {
    name: 'The Ember Vault', w: 47, h: 33, doors: 3, sentries: 5, gems: 16, exitWalk: 140,
    palette: {
      wall: '#5e2f22', wallTop: '#8a4a30', wallEdge: '#2c140c', floor: '#e6d3ac',
      floorAlt: '#d8c08f', fog: '#140806', accent: '#ffb347', glow: '#ff9d6b',
    },
  },
  {
    name: 'The Heart of the Archive', w: 53, h: 37, doors: 3, sentries: 7, gems: 18, exitWalk: 164,
    palette: {
      wall: '#173d33', wallTop: '#256b52', wallEdge: '#081f19', floor: '#e8dcba',
      floorAlt: '#dac99e', fog: '#04120d', accent: '#ffe066', glow: '#a7f3c9',
    },
  },
];

export const KEY_COLORS = [
  { id: 'amber', label: 'Amber', main: '#ffb703', dark: '#9a6a00', light: '#ffe29a' },
  { id: 'rose', label: 'Rose', main: '#ef476f', dark: '#8f1d3f', light: '#ffc2d4' },
  { id: 'violet', label: 'Violet', main: '#9b5de5', dark: '#55248f', light: '#ddc7ff' },
];

export const TOOLS = {
  dash: { label: 'DASH', key: 'SHIFT', hint: 'burst' },
  flare: { label: 'FLARE', key: 'F', cooldown: 12, hint: 'reveal + stun' },
  freeze: { label: 'FROST BELL', key: 'Q', cooldown: 20, hint: 'freeze wraiths' },
  mark: { label: 'MARK', key: 'E', hint: 'breadcrumb' },
};

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const whole = Math.floor(s % 60);
  const tenth = Math.floor((s * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
}

export function formatScore(score) {
  return Math.round(score).toLocaleString('en-US');
}

// Every tuning number for Kampung Cup in one place. The world is a fixed 1280x800 logical
// field; the renderer scales it to the window, so no rule below depends on screen size.

export const VIEW = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch rectangle inside the view: stands and aprons surround it. */
export const PITCH = {
  x: 90,
  y: 118,
  width: 1100,
  height: 600,
  goalWidth: 132,
  goalDepth: 26,
  boxWidth: 150,
  boxHeight: 264,
  smallBoxWidth: 56,
  smallBoxHeight: 140,
  centreRadius: 76,
  cornerRadius: 14,
};

/** Match length in seconds of play: the clock on the scoreboard counts up to this. */
export const MATCH_SECONDS = 120;

/** Seconds the kickoff countdown (3-2-1) and a goal celebration hold play. */
export const COUNTDOWN_SECONDS = 1.8;
export const CELEBRATION_SECONDS = 2.6;

export const PLAYER = {
  radius: 13,
  walkSpeed: 168,
  sprintSpeed: 262,
  staminaMax: 100,
  staminaDrainPerSecond: 34,
  staminaRegenPerSecond: 17,
  tiredSpeedScale: 0.72,
  reach: 17,
};

export const BALL = {
  radius: 8,
  frictionPerSecond: 0.55,
  passSpeed: 430,
  dribbleOffset: 19,
  looseSpeed: 60,
};

export const SHOOT = {
  minPower: 330,
  maxPower: 780,
  chargeSeconds: 0.85,
  arcHeight: 46,
};

export const TEAMS = [
  { name: 'MERAH FC', short: 'MER', shirt: '#d8342c', shorts: '#f5f2ea', socks: '#d8342c', skin: '#8a5a34', hair: '#201409' },
  { name: 'BIRU FC', short: 'BIR', shirt: '#2456c8', shorts: '#f2c230', socks: '#2456c8', skin: '#c98d54', hair: '#0d0d12' },
];

export const KEEPER = { shirt: '#f2c230', shorts: '#22242a', socks: '#22242a', skin: '#6e4525', hair: '#101010' };

export const PALETTE = {
  backdrop: '#10160f',
  apron: '#2e7d32',
  grassA: '#419845',
  grassB: '#2e8434',
  line: '#f4f6ee',
  standA: '#5d4037',
  standB: '#6d4c41',
  roof: '#37474f',
  banner: '#f2c230',
  panel: '#141a12',
  panelEdge: '#f2c230',
  text: '#f5f2ea',
  muted: '#b9c4ae',
  stamina: '#7ed957',
  staminaLow: '#e5534b',
  charge: '#ffb02e',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

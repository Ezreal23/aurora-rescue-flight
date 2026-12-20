// Aurora Rescue — every tuning number, place and colour in one file.
// World axes: +x east, +y up, +z south. Heading (yaw) 0 is north (-z) and grows clockwise,
// the way a compass reads, so heading degrees on the HUD are just yaw in degrees.

export const VIEW = { width: 1280, height: 720, focal: 900, far: 4600 };

export const START = { x: 0, y: 185, z: 980, yaw: 0, pitch: 0.02, speed: 62, throttle: 0.62 };

/** The three aurora rings of mission 1, threaded in order, each facing the route. */
export const RINGS = [
  { x: 0, y: 195, z: 330, radius: 46, yaw: 0 },
  { x: -260, y: 235, z: -190, radius: 44, yaw: -0.42 },
  { x: 210, y: 265, z: -700, radius: 44, yaw: 0.55 },
];

/** Mission 2: the stranded fishing boat west of the main island, flare lit. */
export const BOAT = { x: -560, y: 0, z: -1150, yaw: 0.7, dropRadius: 95 };

/** Mission 3: the snow-island runway, a north-south strip on a flattened plateau. */
export const RUNWAY = { x: 250, z: -1780, length: 760, width: 64, elevation: 16, heading: 0 };

export const LIGHTHOUSE = { x: 690, z: -760, height: 92 };

export const PLANE = {
  minSpeed: 0, maxSpeed: 118, stallSpeed: 34, cruiseSpeed: 66,
  maxBank: 1.05, maxPitch: 0.62, turnRate: 0.62, pitchRate: 0.85,
  fuelSeconds: 420, ceiling: 720,
};

export const SCORE = { ring: 300, ringCentre: 150, dropPerfect: 900, dropGood: 550, dropNear: 250, landing: 800 };

export const PALETTE = {
  skyTop: '#04101f', skyMid: '#0a2742', horizon: '#17506b',
  auroraGreen: '#4dffb8', auroraTeal: '#22e6d8', auroraViolet: '#9a6bff',
  seaDeep: '#07273d', seaShallow: '#0e4a63', foam: '#cfeef2',
  sand: '#8a7f63', forest: '#122f28', forestLit: '#1c4a3a', rock: '#46536a', snow: '#e8f2f8',
  hull: '#e4572e', hullDark: '#b23c1c', cream: '#f6ead2', canopy: '#9fd8e8',
  hud: '#b8ffd9', hudDim: 'rgba(150,230,200,0.55)', amber: '#ffc857', red: '#ff5a5a',
  panel: 'rgba(6,22,36,0.72)', panelEdge: 'rgba(120,255,205,0.35)',
  text: '#eef7f2', muted: '#9fc4b8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'aurora-rescue.best';

// The arctic archipelago: a deterministic height field (islands, snow peaks, a flattened
// runway plateau) plus every fixed prop scattered on it — pines, lit cabins, buoys, stars.
// Nothing here is random at run time; a small seeded generator lays the props out once,
// the same on every load, so screenshots and landings are reproducible.
import { LIGHTHOUSE, RUNWAY } from './config.js';

/** Island bumps: centre, height, spread. The sea is y=0; below that is seabed. */
export const ISLANDS = [
  { x: -120, z: -520, h: 96, r: 465 },   // main island, cabins on its shore
  { x: -1020, z: -1050, h: 78, r: 325 }, // west island behind the boat
  { x: 880, z: -420, h: 88, r: 355 },    // east island
  { x: 250, z: -1780, h: 44, r: 455 },   // runway island
  { x: -720, z: 980, h: 64, r: 350 },    // behind the start
  { x: 840, z: 800, h: 58, r: 315 },
  { x: -900, z: -2950, h: 178, r: 720 }, // far snow peaks on the horizon
  { x: 1000, z: -3150, h: 198, r: 780 },
  { x: 60, z: -3500, h: 152, r: 700 },
  { x: LIGHTHOUSE.x, z: LIGHTHOUSE.z, h: 34, r: 130 }, // lighthouse rock
  { x: -420, z: 260, h: 40, r: 260 },    // islets along the ring route
  { x: 520, z: 120, h: 36, r: 230 },
];

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Ground height at a world point. Negative is under the sea. */
export function terrainHeight(x, z) {
  let h = -26;
  for (const isle of ISLANDS) {
    const dx = x - isle.x, dz = z - isle.z;
    h += isle.h * Math.exp(-(dx * dx + dz * dz) / (isle.r * isle.r));
  }
  // Rocky detail so coasts and ridges are not billiard-smooth.
  h += 7 * Math.sin(x * 0.011 + z * 0.017) * Math.cos(z * 0.013 - x * 0.006);
  h += 3.5 * Math.sin(x * 0.045) * Math.sin(z * 0.039);
  // Flatten the runway plateau: blend to runway elevation inside its rectangle.
  const rx = Math.abs(x - RUNWAY.x), rz = Math.abs(z - RUNWAY.z);
  const inside = smooth(150, 60, rx) * smooth(RUNWAY.length / 2 + 190, RUNWAY.length / 2 + 40, rz);
  return h * (1 - inside) + RUNWAY.elevation * inside;
}

/** Deterministic 0..1 hash of a pair of integers, for texture jitter. */
export function hash2(a, b) {
  let n = (a * 374761393 + b * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

/** Seeded generator for prop placement. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

function scatter(count, seed, accept) {
  const rnd = seeded(seed);
  const out = [];
  for (let i = 0; i < count * 14 && out.length < count; i++) {
    const isle = ISLANDS[Math.floor(rnd() * 8)]; // only the near, landable islands
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * isle.r * 1.15;
    const x = isle.x + Math.cos(a) * d, z = isle.z + Math.sin(a) * d;
    const h = terrainHeight(x, z);
    if (accept(x, z, h)) out.push({ x, z, y: h, s: 0.75 + rnd() * 0.7, r: rnd() });
  }
  return out;
}

/** Snow-dusted pines on the forested slopes, kept off the runway. */
export const TREES = scatter(420, 1234567, (x, z, h) =>
  h > 9 && h < 78 && !(Math.abs(x - RUNWAY.x) < 120 && Math.abs(z - RUNWAY.z) < RUNWAY.length / 2 + 90));

/** Shore cabins with warm windows; a village cluster on the main island. */
export const CABINS = [
  ...scatter(16, 7654321, (x, z, h) => h > 4 && h < 34),
  { x: -330, z: -180, y: 0, s: 1.15, r: 0.2 }, { x: -285, z: -225, y: 0, s: 1, r: 0.55 },
  { x: -375, z: -240, y: 0, s: 0.9, r: 0.8 }, { x: -310, z: -120, y: 0, s: 1.05, r: 0.35 },
].map((c) => ({ ...c, y: terrainHeight(c.x, c.z) }));

/** Channel buoys blinking a path between the islands. */
export const BUOYS = [];
for (let i = 0; i < 9; i++) {
  BUOYS.push({ x: -140 + Math.sin(i * 1.15) * 210, z: 620 - i * 260, phase: i * 0.9 });
}

/** Stars as fixed directions (azimuth, elevation, brightness). */
export const STARS = (() => {
  const rnd = seeded(20261220);
  return Array.from({ length: 340 }, () => ({
    az: rnd() * Math.PI * 2, el: 0.06 + Math.pow(rnd(), 1.6) * 1.25, b: 0.35 + rnd() * 0.65,
  }));
})();

/** Low cloud banks drifting over the water. */
export const CLOUDS = (() => {
  const rnd = seeded(987654);
  return Array.from({ length: 26 }, () => ({
    x: (rnd() - 0.5) * 5200, y: 430 + rnd() * 240, z: -rnd() * 4200 + 900, s: 110 + rnd() * 190,
  }));
})();

/** Wave sparkle points on the sea surface. */
export const SPARKLES = (() => {
  const rnd = seeded(555111);
  return Array.from({ length: 260 }, () => ({ x: (rnd() - 0.5) * 4200, z: 1100 - rnd() * 4600, p: rnd() * 6.28 }));
})();

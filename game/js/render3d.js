// Hand-rolled 3D on a 2D canvas: a perspective camera behind (or inside) the seaplane,
// a height-field archipelago drawn as fogged polygon strips, and every prop — lighthouse,
// cabins, pines, the stranded boat, glowing rings, the snow runway — projected and
// painter-sorted. No library, no textures: colour, light and shape do the work.
import { BOAT, LIGHTHOUSE, PALETTE, RINGS, RUNWAY, VIEW } from './config.js';
import { headingVectors } from './flight.js';
import { BUOYS, CABINS, CLOUDS, SPARKLES, STARS, TREES, hash2, terrainHeight } from './world.js';

const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const C = Object.fromEntries(Object.entries(PALETTE).filter(([, v]) => v.startsWith('#')).map(([k, v]) => [k, hex(v)]));

/** Camera basis for chase or cockpit view, banked a little with the plane. */
export function createCamera(plane, mode, w, h) {
  const { fx, fz, rx, rz } = headingVectors(plane.yaw);
  const cockpit = mode === 'cockpit';
  const back = cockpit ? -7 : 62, up = cockpit ? 4.6 : 21;
  const cam = {
    x: plane.x - fx * back, y: plane.y + up, z: plane.z - fz * back,
    yaw: plane.yaw, cx: w / 2, cy: h * (cockpit ? 0.46 : 0.44),
    focal: VIEW.focal * (h / VIEW.height), w, h,
  };
  const pitch = plane.pitch * (cockpit ? 0.92 : 0.55) - (cockpit ? 0.015 : 0.075);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  cam.fwd = [fx * cp, sp, fz * cp];
  cam.right = [rx, 0, rz];
  cam.up = [
    cam.right[1] * cam.fwd[2] - cam.right[2] * cam.fwd[1],
    cam.right[2] * cam.fwd[0] - cam.right[0] * cam.fwd[2],
    cam.right[0] * cam.fwd[1] - cam.right[1] * cam.fwd[0],
  ];
  // Roll the whole frame a fraction of the plane's bank for feel.
  const roll = plane.roll * (cockpit ? 0.85 : 0.38), cr = Math.cos(roll), sr = Math.sin(roll);
  const r = cam.right.slice(), u = cam.up.slice();
  for (let i = 0; i < 3; i++) {
    cam.right[i] = r[i] * cr + u[i] * sr;
    cam.up[i] = u[i] * cr - r[i] * sr;
  }
  return cam;
}

/** Project a world point; null when behind the camera. scale = pixels per world unit. */
export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const depth = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (depth < 2) return null;
  const sx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  const sy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  return { x: cam.cx + (sx / depth) * cam.focal, y: cam.cy - (sy / depth) * cam.focal, depth, scale: cam.focal / depth };
}

function projectDirection(cam, az, el) {
  const d = [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];
  const depth = d[0] * cam.fwd[0] + d[1] * cam.fwd[1] + d[2] * cam.fwd[2];
  if (depth < 0.12) return null;
  const sx = d[0] * cam.right[0] + d[1] * cam.right[1] + d[2] * cam.right[2];
  const sy = d[0] * cam.up[0] + d[1] * cam.up[1] + d[2] * cam.up[2];
  return { x: cam.cx + (sx / depth) * cam.focal, y: cam.cy - (sy / depth) * cam.focal };
}

// ---------- sky, aurora, moon ----------

function drawSky(ctx, cam, w, h, t) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.42, PALETTE.skyMid);
  g.addColorStop(0.62, PALETTE.horizon);
  g.addColorStop(0.66, '#0d3d57');
  g.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  for (const star of STARS) {
    const p = projectDirection(cam, star.az, star.el);
    if (!p || p.x < 0 || p.x > w || p.y < 0 || p.y > h * 0.66) continue;
    const tw = 0.72 + 0.28 * Math.sin(t * 2.1 + star.az * 40);
    ctx.fillStyle = `rgba(230,245,255,${(star.b * tw * 0.9).toFixed(3)})`;
    const s = star.b > 0.86 ? 2.2 : 1.3;
    ctx.fillRect(p.x, p.y, s, s);
  }

  // Moon, north-east and high, with a cold halo.
  const moon = projectDirection(cam, 0.62, 0.58);
  if (moon) {
    const halo = ctx.createRadialGradient(moon.x, moon.y, 8, moon.x, moon.y, 130);
    halo.addColorStop(0, 'rgba(210,235,255,0.5)');
    halo.addColorStop(1, 'rgba(210,235,255,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(moon.x - 130, moon.y - 130, 260, 260);
    ctx.fillStyle = '#eef6fb';
    ctx.beginPath(); ctx.arc(moon.x, moon.y, 27, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(170,195,215,0.55)';
    for (const [ox, oy, r] of [[-9, -6, 6], [8, 9, 4.5], [11, -11, 3.4], [-4, 13, 3]]) {
      ctx.beginPath(); ctx.arc(moon.x + ox, moon.y + oy, r, 0, 6.29); ctx.fill();
    }
  }

  drawAurora(ctx, cam, w, h, t);
}

/** Three drifting aurora curtains with vertical rays, anchored to the northern sky. */
function drawAurora(ctx, cam, w, h, t) {
  const pan = -cam.yaw * w * 0.55;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bands = [
    { base: 0.10, amp: 46, thick: 150, col: '77,255,184', a: 0.34, speed: 0.11, phase: 0 },
    { base: 0.20, amp: 58, thick: 190, col: '34,230,216', a: 0.24, speed: 0.07, phase: 2.1 },
    { base: 0.045, amp: 34, thick: 110, col: '154,107,255', a: 0.20, speed: 0.15, phase: 4.4 },
  ];
  for (const band of bands) {
    const topAt = (x) => h * band.base
      + Math.sin((x + pan) * 0.0035 + t * band.speed + band.phase) * band.amp
      + Math.sin((x + pan) * 0.011 - t * band.speed * 1.7) * band.amp * 0.32;
    const grad = ctx.createLinearGradient(0, h * band.base - band.amp, 0, h * band.base + band.thick);
    grad.addColorStop(0, `rgba(${band.col},0)`);
    grad.addColorStop(0.25, `rgba(${band.col},${band.a})`);
    grad.addColorStop(1, `rgba(${band.col},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-40, topAt(-40));
    for (let x = -40; x <= w + 40; x += 32) ctx.lineTo(x, topAt(x));
    for (let x = w + 40; x >= -40; x -= 32) ctx.lineTo(x, topAt(x) + band.thick * (0.75 + 0.25 * Math.sin(x * 0.006 + t * 0.2)));
    ctx.closePath();
    ctx.fill();
    // Vertical rays shimmering inside the curtain.
    ctx.lineWidth = 5;
    for (let x = 0; x < w; x += 14) {
      const ray = 0.5 + 0.5 * Math.sin((x + pan) * 0.045 + t * 0.6 + band.phase * 3);
      if (ray < 0.45) continue;
      ctx.strokeStyle = `rgba(${band.col},${(band.a * 0.5 * ray).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x, topAt(x) + 8);
      ctx.lineTo(x + 10, topAt(x) + band.thick * 0.82);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------- terrain and sea ----------

function terrainColour(hAvg, hMin, hMax, cellHash, dist, x, z) {
  let col;
  if (hMax < 1.2) {                       // open water, a touch lighter over the shallows
    col = mix(C.seaDeep, C.seaShallow, Math.min(1, Math.max(0, (hAvg + 24) / 26)) * 0.42);
  } else if (hAvg < 3.2) col = mix(C.sand, C.foam, 0.18 + cellHash * 0.22);   // shore foam line
  else if (hAvg < 11) col = mix(C.sand, C.forest, 0.55 + cellHash * 0.18);    // beach scrub
  else if (hAvg < 86) col = mix(C.forest, C.forestLit, 0.22 + cellHash * 0.42); // spruce slopes
  else if (hAvg < 128) col = mix(C.rock, C.snow, (hAvg - 86) / 84 + cellHash * 0.1);
  else col = mix(C.snow, [168, 198, 226], cellHash * 0.28);                  // snowfields
  if (hMax - hMin > 26 && hAvg >= 11) col = mix(col, C.rock, 0.4);            // crags
  // Snowfield around the runway plateau, cleared strip aside.
  if (hAvg > 2 && Math.abs(x - RUNWAY.x) < 330 && Math.abs(z - RUNWAY.z) < RUNWAY.length / 2 + 300) {
    col = mix(col, C.snow, 0.72);
  }
  const fog = 1 - Math.exp(-dist / 2700);
  return css(mix(col, C.horizon, fog * 0.82));
}

function drawTerrain(ctx, cam, w, h) {
  const { fx, fz, rx, rz } = headingVectors(cam.yaw);
  const distances = [];
  for (let d = 26; d < VIEW.far; d *= 1.088) distances.push(d);
  const fracs = [];
  for (let f = -1.0; f <= 1.001; f += 0.1) fracs.push(f);

  const rows = distances.map((d) => fracs.map((f) => {
    const lat = f * d * 0.98;
    const x = cam.x + fx * d + rx * lat;
    const z = cam.z + fz * d + rz * lat;
    const ground = terrainHeight(x, z);
    const p = project(cam, x, Math.max(ground, -1.5), z);
    return { p, ground, x, z };
  }));

  for (let i = rows.length - 2; i >= 0; i--) {
    const near = rows[i], far = rows[i + 1], d = distances[i];
    for (let j = 0; j < fracs.length - 1; j++) {
      const a = near[j], b = near[j + 1], c = far[j + 1], e = far[j];
      if (!a.p || !b.p || !c.p || !e.p) continue;
      if (Math.max(a.p.x, b.p.x, c.p.x, e.p.x) < -80 || Math.min(a.p.x, b.p.x, c.p.x, e.p.x) > w + 80) continue;
      const hs = [a.ground, b.ground, c.ground, e.ground];
      const hAvg = (hs[0] + hs[1] + hs[2] + hs[3]) / 4;
      ctx.fillStyle = terrainColour(hAvg, Math.min(...hs), Math.max(...hs),
        hash2(Math.round(a.x / 55), Math.round(a.z / 55)), d, a.x, a.z);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// ---------- props ----------

function glowDot(ctx, x, y, rIn, colour, alpha = 0.85) {
  const r = Math.min(58, Math.max(2, rIn));
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, colour.replace('A', String(alpha)));
  g.addColorStop(1, colour.replace('A', '0'));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
}

function drawTree(ctx, p, tree) {
  const s = p.scale * tree.s;
  const height = 19 * s, width = 6.4 * s;
  if (height < 2.5) return;
  ctx.fillStyle = '#2a1d14';
  ctx.fillRect(p.x - s * 0.5, p.y - height * 0.14, s, height * 0.14);
  for (let tier = 0; tier < 3; tier++) {
    const ty = p.y - height * (0.1 + tier * 0.27);
    const tw = width * (1 - tier * 0.26);
    ctx.fillStyle = tier === 2 ? '#1d4a3a' : '#14362b';
    ctx.beginPath();
    ctx.moveTo(p.x - tw, ty); ctx.lineTo(p.x + tw, ty); ctx.lineTo(p.x, ty - height * 0.42);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(232,242,248,0.9)';
  ctx.beginPath();
  ctx.moveTo(p.x - width * 0.2, p.y - height * 0.86); ctx.lineTo(p.x + width * 0.2, p.y - height * 0.86);
  ctx.lineTo(p.x, p.y - height * 1.02); ctx.closePath(); ctx.fill();
}

function drawCabin(ctx, p, cabin, t) {
  const s = p.scale * cabin.s;
  const bw = 24 * s, bh = 13 * s;
  if (bw < 4) { glowDot(ctx, p.x, p.y - 3 * s, 9 * s + 3, 'rgba(255,190,90,A)', 0.5); return; }
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
  ctx.fillStyle = '#33220f';
  ctx.beginPath();
  ctx.moveTo(p.x - bw * 0.62, p.y - bh); ctx.lineTo(p.x + bw * 0.62, p.y - bh); ctx.lineTo(p.x, p.y - bh * 1.75);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(232,242,248,0.95)';
  ctx.lineWidth = Math.max(1, 1.6 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - bw * 0.62, p.y - bh); ctx.lineTo(p.x, p.y - bh * 1.75); ctx.lineTo(p.x + bw * 0.62, p.y - bh);
  ctx.stroke();
  // Warm windows — the village is awake, waiting for the rescue plane.
  ctx.fillStyle = '#ffbe5a';
  const flicker = 0.85 + 0.15 * Math.sin(t * 3 + cabin.r * 20);
  ctx.globalAlpha = flicker;
  ctx.fillRect(p.x - bw * 0.34, p.y - bh * 0.68, bw * 0.18, bh * 0.34);
  ctx.fillRect(p.x + bw * 0.16, p.y - bh * 0.68, bw * 0.18, bh * 0.34);
  ctx.globalAlpha = 1;
  glowDot(ctx, p.x, p.y - bh * 0.5, bw * 1.15, 'rgba(255,180,80,A)', 0.20);
}

function drawLighthouse(ctx, cam, t) {
  const baseY = terrainHeight(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const base = project(cam, LIGHTHOUSE.x, baseY, LIGHTHOUSE.z);
  const top = project(cam, LIGHTHOUSE.x, baseY + LIGHTHOUSE.height, LIGHTHOUSE.z);
  if (!base || !top) return;
  const wBase = 13 * base.scale, wTop = 8.5 * top.scale;
  // Rotating beam sweeping the water.
  const beamAz = t * 0.45;
  const beamEnd = project(cam,
    LIGHTHOUSE.x + Math.sin(beamAz) * 780, 2, LIGHTHOUSE.z - Math.cos(beamAz) * 780);
  if (beamEnd && beamEnd.depth > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(top.x, top.y, beamEnd.x, beamEnd.y);
    g.addColorStop(0, 'rgba(255,240,190,0.4)');
    g.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(beamEnd.x - 46 * beamEnd.scale, beamEnd.y);
    ctx.lineTo(beamEnd.x + 46 * beamEnd.scale, beamEnd.y);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (let band = 0; band < 5; band++) {
    const f0 = band / 5, f1 = (band + 1) / 5;
    const y0 = base.y + (top.y - base.y) * f0, y1 = base.y + (top.y - base.y) * f1;
    const wa = wBase + (wTop - wBase) * f0, wb = wBase + (wTop - wBase) * f1;
    ctx.fillStyle = band % 2 ? '#d8433a' : '#f2ede2';
    ctx.beginPath();
    ctx.moveTo(base.x - wa, y0); ctx.lineTo(base.x + wa, y0);
    ctx.lineTo(base.x + wb, y1); ctx.lineTo(base.x - wb, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#22303e';
  ctx.fillRect(top.x - wTop * 1.25, top.y - 7 * top.scale, wTop * 2.5, 7 * top.scale);
  glowDot(ctx, top.x, top.y - 4 * top.scale, 60 * top.scale + 12, 'rgba(255,240,190,A)', 0.9);
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath(); ctx.arc(top.x, top.y - 4 * top.scale, Math.max(2, 4.5 * top.scale), 0, 6.29); ctx.fill();
}

function drawBoat(ctx, cam, t, showTarget) {
  const bob = Math.sin(t * 1.3) * 0.8;
  const p = project(cam, BOAT.x, bob, BOAT.z);
  if (!p) return;
  if (showTarget) {
    // Amber drop ring on the water around the boat.
    ctx.strokeStyle = 'rgba(255,200,87,0.9)';
    ctx.lineWidth = Math.max(1.5, 1.1 * p.scale);
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -t * 26;
    for (const r of [BOAT.dropRadius, BOAT.dropRadius * 0.45]) {
      ctx.beginPath();
      for (let i = 0; i <= 44; i++) {
        const a = (i / 44) * Math.PI * 2;
        const q = project(cam, BOAT.x + Math.cos(a) * r, 0.6, BOAT.z + Math.sin(a) * r);
        if (!q) continue;
        if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  const s = p.scale;
  // Hull, wheelhouse, mast — a small fishing boat, listing, flare burning.
  ctx.fillStyle = '#7a2d20';
  ctx.beginPath();
  ctx.moveTo(p.x - 34 * s, p.y - 7 * s); ctx.lineTo(p.x + 38 * s, p.y - 7 * s);
  ctx.lineTo(p.x + 27 * s, p.y + 3 * s); ctx.lineTo(p.x - 24 * s, p.y + 3 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e0cc';
  ctx.fillRect(p.x - 16 * s, p.y - 19 * s, 24 * s, 12 * s);
  ctx.fillStyle = '#ffbe5a';
  ctx.fillRect(p.x - 12 * s, p.y - 16 * s, 6 * s, 5 * s);
  ctx.fillRect(p.x - 2 * s, p.y - 16 * s, 6 * s, 5 * s);
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = Math.max(1, 1.4 * s);
  ctx.beginPath(); ctx.moveTo(p.x + 16 * s, p.y - 7 * s); ctx.lineTo(p.x + 16 * s, p.y - 42 * s); ctx.stroke();
  // Distress flare: red glow, sparks, and its reflection.
  const flareY = p.y - 46 * s;
  glowDot(ctx, p.x + 16 * s, flareY, 90 * s + 16, 'rgba(255,70,50,A)', 0.75);
  ctx.fillStyle = '#ffd9c9';
  ctx.beginPath(); ctx.arc(p.x + 16 * s, flareY, Math.max(1.6, 3 * s), 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,90,60,0.30)';
  ctx.beginPath(); ctx.ellipse(p.x + 16 * s, p.y + 9 * s, 26 * s, 4.5 * s, 0, 0, 6.29); ctx.fill();
}

function drawRing(ctx, cam, ring, state, t, index) {
  const { rx, rz } = headingVectors(ring.yaw);
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const p = project(cam,
      ring.x + rx * Math.cos(a) * ring.radius,
      ring.y + Math.sin(a) * ring.radius,
      ring.z + rz * Math.cos(a) * ring.radius);
    if (!p) return;
    pts.push(p);
  }
  const centre = project(cam, ring.x, ring.y, ring.z);
  const pulse = state === 'active' ? 0.82 + 0.18 * Math.sin(t * 4.2) : 1;
  const colour = state === 'done' ? 'rgba(90,255,160,' : state === 'active' ? 'rgba(77,255,184,' : 'rgba(120,200,230,';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.shadowColor = colour + '0.9)';
  ctx.shadowBlur = state === 'active' ? 22 : 8;
  const ringAlpha = state === 'active' ? 0.92 * pulse : state === 'done' ? 0.5 : 0.34;
  ctx.strokeStyle = colour + ringAlpha + ')';
  ctx.lineWidth = Math.min(30, Math.max(2.5, 3.4 * centre.scale));
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.min(7, Math.max(1, 0.8 * centre.scale));
  ctx.stroke();
  // Orbiting guide diamonds show the way through.
  for (let k = 0; k < 4; k++) {
    const a = t * 0.9 + k * Math.PI / 2 + index;
    const p = project(cam, ring.x + rx * Math.cos(a) * ring.radius,
      ring.y + Math.sin(a) * ring.radius, ring.z + rz * Math.cos(a) * ring.radius);
    if (!p) continue;
    const d = Math.max(3, 4.6 * p.scale);
    ctx.fillStyle = colour + '0.95)';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - d); ctx.lineTo(p.x + d * 0.62, p.y); ctx.lineTo(p.x, p.y + d); ctx.lineTo(p.x - d * 0.62, p.y);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawRunway(ctx, cam, t) {
  const hw = RUNWAY.width / 2, hl = RUNWAY.length / 2, y = RUNWAY.elevation + 0.4;
  const corner = (dx, dz) => project(cam, RUNWAY.x + dx, y, RUNWAY.z + dz);
  const c = [corner(-hw, hl), corner(hw, hl), corner(hw, -hl), corner(-hw, -hl)];
  if (c.some((p) => !p)) return;
  ctx.fillStyle = '#26313d';
  ctx.beginPath();
  c.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath(); ctx.fill();
  // Snow-cleared edges and centreline dashes.
  ctx.strokeStyle = 'rgba(240,248,252,0.95)';
  for (const side of [-1, 1]) {
    const a = corner(side * (hw - 2), hl), b = corner(side * (hw - 2), -hl);
    ctx.lineWidth = Math.max(1, 0.9 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,230,160,0.95)';
  for (let dz = hl - 26; dz > -hl + 20; dz -= 52) {
    const a = corner(0, dz), b = corner(0, dz - 26);
    ctx.lineWidth = Math.max(1, 1.5 * a.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Threshold bars at the near (south) end.
  ctx.fillStyle = 'rgba(245,250,252,0.95)';
  for (let i = -2; i <= 2; i++) {
    const a = corner(i * 11 - 3, hl - 8), b = corner(i * 11 + 3, hl - 8);
    const d = corner(i * 11 + 3, hl - 46), e = corner(i * 11 - 3, hl - 46);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(d.x, d.y); ctx.lineTo(e.x, e.y);
    ctx.closePath(); ctx.fill();
  }
  // Edge lights and green threshold lamps, lit for the night arrival.
  for (let dz = -hl; dz <= hl; dz += 63) {
    for (const side of [-1, 1]) {
      const p = corner(side * (hw + 5), dz);
      if (!p) continue;
      glowDot(ctx, p.x, p.y, Math.min(15, 5 * p.scale + 3), 'rgba(255,200,110,A)', 0.75);
      ctx.fillStyle = '#ffe2ae';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.2, 0.85 * p.scale), 0, 6.29); ctx.fill();
    }
  }
  for (let i = -2; i <= 2; i++) {
    const p = corner(i * 13, hl + 6);
    if (!p) continue;
    glowDot(ctx, p.x, p.y, Math.min(17, 6 * p.scale + 3), 'rgba(80,255,150,A)', 0.9);
    ctx.fillStyle = '#c9ffe0';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, p.scale), 0, 6.29); ctx.fill();
  }
  void t;
}

function drawCrate(ctx, cam, crate) {
  const p = project(cam, crate.x, crate.y, crate.z);
  if (!p) return;
  const s = p.scale;
  // Parachute canopy, lines, and the supply crate swinging beneath.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 17 * s, 15 * s, 7 * s, 0, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f6ead2';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y - 17 * s, 7 * s, 7 * s, 0, Math.PI, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(240,240,230,0.9)';
  ctx.lineWidth = Math.max(1, 0.5 * s);
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(p.x + side * 14 * s, p.y - 16 * s); ctx.lineTo(p.x + side * 3 * s, p.y - 3 * s); ctx.stroke();
  }
  ctx.fillStyle = '#8a6a3c';
  ctx.fillRect(p.x - 5 * s, p.y - 3 * s, 10 * s, 9 * s);
  ctx.strokeStyle = '#5d4525';
  ctx.strokeRect(p.x - 5 * s, p.y - 3 * s, 10 * s, 9 * s);
  glowDot(ctx, p.x, p.y, 22 * s + 5, 'rgba(255,220,140,A)', 0.55);
}

/** Draw the whole world for one frame. `game` carries plane, mission and effects state. */
export function drawScene(ctx, game, w, h) {
  const cam = game.cam;
  const t = game.t;
  drawSky(ctx, cam, w, h, t);
  drawTerrain(ctx, cam, w, h);

  // Moon-glitter sparkles on the water.
  ctx.fillStyle = 'rgba(190,230,245,0.5)';
  for (const sp of SPARKLES) {
    if (terrainHeight(sp.x, sp.z) > 0) continue;
    const p = project(cam, sp.x, 0.4, sp.z);
    if (!p || p.depth > 2400 || p.x < 0 || p.x > w) continue;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + sp.p));
    ctx.globalAlpha = tw * Math.max(0, 1 - p.depth / 2400);
    ctx.fillRect(p.x, p.y, Math.max(1, 5 * p.scale), 1.4);
  }
  ctx.globalAlpha = 1;

  // Painter-sorted props.
  const drawables = [];
  const add = (x, y, z, fn) => {
    const p = project(cam, x, y, z);
    if (p && p.depth < 4300 && p.x > -260 && p.x < w + 260 && p.y > -320 && p.y < h + 160) {
      drawables.push({ depth: p.depth, fn: () => fn(p) });
    }
  };
  for (const tree of TREES) add(tree.x, tree.y, tree.z, (p) => drawTree(ctx, p, tree));
  for (const cabin of CABINS) add(cabin.x, cabin.y, cabin.z, (p) => drawCabin(ctx, p, cabin, t));
  for (const buoy of BUOYS) {
    add(buoy.x, 0, buoy.z, (p) => {
      ctx.fillStyle = '#c23b2e';
      ctx.beginPath();
      ctx.moveTo(p.x - 4 * p.scale, p.y); ctx.lineTo(p.x + 4 * p.scale, p.y); ctx.lineTo(p.x, p.y - 11 * p.scale);
      ctx.closePath(); ctx.fill();
      if (Math.sin(t * 2.4 + buoy.phase) > 0.25) glowDot(ctx, p.x, p.y - 12 * p.scale, 16 * p.scale + 4, 'rgba(255,120,90,A)', 0.85);
    });
  }
  for (const cloud of CLOUDS) {
    add(cloud.x, cloud.y, cloud.z, (p) => {
      ctx.fillStyle = 'rgba(150,190,220,0.075)';
      for (const [ox, oy, r] of [[0, 0, 1], [-0.55, 0.12, 0.7], [0.55, 0.1, 0.75], [0.1, -0.22, 0.62]]) {
        ctx.beginPath();
        ctx.ellipse(p.x + ox * cloud.s * p.scale, p.y + oy * cloud.s * p.scale * 0.4,
          cloud.s * r * p.scale, cloud.s * r * 0.30 * p.scale, 0, 0, 6.29);
        ctx.fill();
      }
    });
  }
  add(RUNWAY.x, RUNWAY.elevation, RUNWAY.z, () => drawRunway(ctx, cam, t));
  add(LIGHTHOUSE.x, 40, LIGHTHOUSE.z, () => drawLighthouse(ctx, cam, t));
  add(BOAT.x, 8, BOAT.z, () => drawBoat(ctx, cam, t, game.mission === 1));
  RINGS.forEach((ring, i) => {
    const state = i < game.ringIndex ? 'done' : i === game.ringIndex && game.mission === 0 ? 'active' : 'next';
    add(ring.x, ring.y, ring.z, () => drawRing(ctx, cam, ring, state, t, i));
  });
  if (game.crate && game.crate.active) add(game.crate.x, game.crate.y, game.crate.z, () => drawCrate(ctx, cam, game.crate));

  drawables.sort((a, b) => b.depth - a.depth);
  for (const d of drawables) d.fn();

  // Particles: splash spray, flare sparks, snow kicked off the runway.
  for (const pt of game.particles) {
    const p = project(cam, pt.x, pt.y, pt.z);
    if (!p) continue;
    ctx.globalAlpha = Math.min(1, pt.life);
    ctx.fillStyle = pt.colour;
    const s = Math.max(1.2, pt.size * p.scale);
    ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Gentle snowfall near the camera sells the arctic night.
  ctx.fillStyle = 'rgba(240,248,255,0.55)';
  for (let i = 0; i < 70; i++) {
    const sx = (hash2(i, 7) * w + t * (14 + hash2(i, 8) * 22)) % w;
    const sy = (hash2(i, 9) * h + t * (26 + hash2(i, 10) * 40)) % h;
    ctx.globalAlpha = 0.16 + hash2(i, 11) * 0.4;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
}

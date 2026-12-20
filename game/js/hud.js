// Heads-up display and screens: compass ribbon, speed and altitude tapes, mission
// card, minimap with the archipelago and target, fuel/damage/throttle bars, target
// diamond with range, warnings, plus the title and debrief panels.
import { BOAT, FONT, LIGHTHOUSE, PALETTE, RINGS, RUNWAY } from './config.js';
import { headingDegrees, heightAboveGround } from './flight.js';
import { project } from './render3d.js';
import { ISLANDS } from './world.js';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, label, value01, colour, warn = false) {
  ctx.font = `700 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fillRect(x, y, w, 9);
  ctx.fillStyle = warn ? PALETTE.red : colour;
  ctx.fillRect(x, y, w * Math.min(1, Math.max(0, value01)), 9);
  ctx.strokeStyle = 'rgba(200,240,225,0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, 9);
}

function compassRibbon(ctx, w, plane) {
  const cw = 430, x0 = w / 2 - cw / 2, y = 16;
  panel(ctx, x0, y, cw, 44, 10);
  const hdg = headingDegrees(plane);
  ctx.save();
  ctx.beginPath(); ctx.rect(x0 + 4, y + 2, cw - 8, 40); ctx.clip();
  ctx.textAlign = 'center';
  for (let abs = Math.floor((hdg - 62) / 5) * 5; abs <= hdg + 62; abs += 5) {
    const deg = ((abs % 360) + 360) % 360;
    const d = abs - hdg;
    const x = w / 2 + d * 3.4;
    const major = deg % 30 === 0;
    ctx.strokeStyle = major ? PALETTE.hud : PALETTE.hudDim;
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, y + (major ? 16 : 23)); ctx.stroke();
    if (major) {
      const names = { 0: 'N', 30: '03', 60: '06', 90: 'E', 120: '12', 150: '15', 180: 'S', 210: '21', 240: '24', 270: 'W', 300: '30', 330: '33' };
      ctx.font = `800 16px ${FONT}`;
      ctx.fillStyle = deg === 0 ? PALETTE.amber : PALETTE.text;
      ctx.fillText(names[deg], x, y + 15);
    }
  }
  ctx.restore();
  // Centre lubber line and digital heading.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, y + 44); ctx.lineTo(w / 2 + 8, y + 44); ctx.lineTo(w / 2, y + 32);
  ctx.closePath(); ctx.fill();
  ctx.font = `800 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, w / 2, y + 66);
}

function tape(ctx, x, y, h, value, label, unit, step, format, colour) {
  panel(ctx, x, y, 86, h, 10);
  const cy = y + h / 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 2, y + 26, 82, h - 52); ctx.clip();
  ctx.textAlign = 'right';
  const base = Math.round(value / step) * step;
  for (let v = base - step * 6; v <= base + step * 6; v += step) {
    const yy = cy - (v - value) * (h / (step * 7));
    ctx.strokeStyle = PALETTE.hudDim;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x + 62, yy); ctx.lineTo(x + 80, yy); ctx.stroke();
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(format(v), x + 58, yy + 4);
  }
  ctx.restore();
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(label, x + 43, y + 17);
  // Current value window.
  ctx.fillStyle = 'rgba(10,40,34,0.95)';
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + 8, cy - 17); ctx.lineTo(x + 66, cy - 17); ctx.lineTo(x + 80, cy);
  ctx.lineTo(x + 66, cy + 17); ctx.lineTo(x + 8, cy + 17);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText(format(value), x + 38, cy + 7);
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(unit, x + 43, y + h - 9);
}

function minimap(ctx, game, x, y, size) {
  panel(ctx, x, y, size, size, 12);
  const scale = size / 4600;
  const toMap = (wx, wz) => [x + size / 2 + wx * scale, y + size * 0.62 + wz * scale];
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y + 3, size - 6, size - 6); ctx.clip();
  ctx.fillStyle = 'rgba(10,52,80,0.85)';
  ctx.fillRect(x, y, size, size);
  ISLANDS.forEach((isle, idx) => {
    const [mx, my] = toMap(isle.x, isle.z);
    const r = isle.r * scale * (isle.h > 40 ? 0.86 : 0.62);
    ctx.fillStyle = isle.h > 150 ? '#b9d2e4' : '#1f5240';
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const wobble = 0.78 + 0.34 * Math.abs(Math.sin(a * 2.3 + idx * 1.7)) * Math.abs(Math.cos(a * 1.3 + idx));
      const px = mx + Math.cos(a) * r * wobble, py = my + Math.sin(a) * r * 0.84 * wobble;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(207,238,242,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
  // Runway tick, lighthouse dot, boat cross.
  const [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(rx, ry - 13); ctx.lineTo(rx, ry + 13); ctx.stroke();
  const [lx, ly] = toMap(LIGHTHOUSE.x, LIGHTHOUSE.z);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(lx, ly, 3.4, 0, 6.29); ctx.fill();
  const [bx, by] = toMap(BOAT.x, BOAT.z);
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - 5, by - 5); ctx.lineTo(bx + 5, by + 5);
  ctx.moveTo(bx + 5, by - 5); ctx.lineTo(bx - 5, by + 5);
  ctx.stroke();
  // Rings: done green, active pulsing, upcoming faint.
  RINGS.forEach((ring, i) => {
    const [mx, my] = toMap(ring.x, ring.z);
    ctx.strokeStyle = i < game.ringIndex ? '#5affa0' : i === game.ringIndex ? PALETTE.auroraGreen : 'rgba(140,210,235,0.6)';
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(mx, my, i === game.ringIndex ? 6 + Math.sin(game.t * 5) * 1.6 : 5, 0, 6.29); ctx.stroke();
  });
  // Target line and the plane arrow.
  const target = game.target;
  const [px, py] = toMap(game.plane.x, game.plane.z);
  if (target) {
    const [tx, ty] = toMap(target.x, target.z);
    ctx.strokeStyle = 'rgba(255,200,87,0.65)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.plane.yaw);
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = PALETTE.hull;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(6.5, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-6.5, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.font = `800 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText('N · ARCHIPELAGO', x + 10, y + 18);
}

const MISSION_TEXT = [
  (g) => [`MISSION 1 · AURORA RINGS`, `Thread ring ${Math.min(3, g.ringIndex + 1)} of 3 — follow the green diamond`],
  () => [`MISSION 2 · SUPPLY DROP`, `Line up over the boat's flare, press SPACE to drop the crate`],
  () => [`MISSION 3 · NIGHT LANDING`, `Land on the snow runway: slow, flat, sink under 500 ft/min`],
  () => [`RESCUE COMPLETE`, `The boat crew is safe. Press R to fly it again`],
];

/** The full in-flight HUD. */
export function drawHud(ctx, game, w, h) {
  const plane = game.plane;
  const cockpit = game.cameraMode === 'cockpit';
  compassRibbon(ctx, w, plane);
  if (!cockpit) {
    tape(ctx, 18, h * 0.30, 250, plane.speed * 1.94, 'AIRSPEED', 'knots', 20,
      (v) => String(Math.max(0, Math.round(v))), PALETTE.auroraGreen);
    tape(ctx, w - 104, h * 0.30, 250, plane.y * 3.28, 'ALTITUDE', 'feet', 200,
      (v) => String(Math.max(0, Math.round(v))), PALETTE.amber);
  }

  // Mission card, top-left.
  panel(ctx, 18, 16, 372, 76);
  const [title, sub] = MISSION_TEXT[Math.min(3, game.mission)](game);
  ctx.textAlign = 'left';
  ctx.font = `800 17px ${FONT}`;
  ctx.fillStyle = PALETTE.auroraGreen;
  ctx.fillText(title, 34, 44);
  ctx.font = `500 14.5px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(sub, 34, 68);
  // Progress pips.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < game.mission ? '#5affa0' : i === game.mission ? PALETTE.amber : 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(342 + i * 17, 38, 5.5, 0, 6.29); ctx.fill();
  }

  // Score and clock, top-right.
  panel(ctx, w - 238, 16, 220, 76);
  ctx.textAlign = 'right';
  ctx.font = `800 26px ${FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText(game.score.toLocaleString('en-US'), w - 36, 50);
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  const mm = String(Math.floor(game.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(game.time % 60)).padStart(2, '0');
  ctx.fillText(`SCORE   ·   ${mm}:${ss}   ·   BEST ${game.best.toLocaleString('en-US')}`, w - 36, 74);

  if (!cockpit) {
    minimap(ctx, game, 18, h - 196, 178);

    // Engine bars, bottom-right.
    panel(ctx, w - 252, h - 150, 234, 132);
    bar(ctx, w - 232, h - 112, 194, 'THROTTLE', plane.throttle, PALETTE.amber);
    bar(ctx, w - 232, h - 78, 194, 'FUEL', plane.fuel, PALETTE.auroraTeal, plane.fuel < 0.18);
    bar(ctx, w - 232, h - 44, 194, 'HULL', 1 - plane.damage, '#7dffb0', plane.damage > 0.45);
  }

  // Centre reticle and flight-path marker.
  const cx = w / 2, cy = h * 0.44;
  ctx.strokeStyle = 'rgba(184,255,217,0.8)';
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 6.29); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 21, cy);
  ctx.moveTo(cx + 21, cy); ctx.lineTo(cx + 30, cy);
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 21);
  ctx.stroke();
  const fpmY = cy - plane.pitch * 130;
  ctx.strokeStyle = PALETTE.amber;
  ctx.beginPath(); ctx.arc(cx, fpmY, 7, 0, 6.29); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 19, fpmY); ctx.lineTo(cx - 8, fpmY);
  ctx.moveTo(cx + 8, fpmY); ctx.lineTo(cx + 19, fpmY);
  ctx.stroke();

  // Target diamond with range, clamped to the screen edge when off-view.
  if (game.target) {
    const p = project(game.cam, game.target.x, game.target.y, game.target.z);
    const dist = Math.hypot(game.target.x - plane.x, game.target.z - plane.z);
    let tx = p ? p.x : cx, ty = p ? p.y : 90;
    tx = Math.min(w - 70, Math.max(70, tx));
    ty = Math.min(h - 90, Math.max(96, ty));
    const pulse = 13 + Math.sin(game.t * 5) * 2.4;
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(tx, ty - pulse); ctx.lineTo(tx + pulse * 0.72, ty);
    ctx.lineTo(tx, ty + pulse); ctx.lineTo(tx - pulse * 0.72, ty);
    ctx.closePath(); ctx.stroke();
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText(`${game.target.label} ${(dist / 1000).toFixed(2)} km`, tx, ty - pulse - 9);
  }

  // Vertical speed and height above ground, small readouts by the tapes.
  if (!cockpit) {
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = plane.vy < -8 ? PALETTE.red : PALETTE.hud;
  ctx.fillText(`V/S ${plane.vy >= 0 ? '+' : ''}${Math.round(plane.vy * 197)} ft/min`, w - 196, h * 0.30 + 282);
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`AGL ${Math.round(heightAboveGround(plane) * 3.28)} ft`, 18, h * 0.30 + 282);
  }

  // Warnings, centre-top under the compass.
  const warnings = [];
  if (plane.stall) warnings.push(['STALL — nose down, add power', PALETTE.red]);
  if (plane.engineOut) warnings.push(['ENGINE OUT — glide to water or runway', PALETTE.red]);
  else if (plane.fuel < 0.15) warnings.push(['LOW FUEL', PALETTE.amber]);
  if (plane.damage > 0.55) warnings.push(['HULL DAMAGE CRITICAL', PALETTE.red]);
  warnings.forEach(([text, colour], i) => {
    if (Math.sin(game.t * 7) < -0.55 && i === 0) return;
    ctx.font = `800 19px ${FONT}`;
    ctx.textAlign = 'center';
    const tw = ctx.measureText(text).width + 36;
    panel(ctx, cx - tw / 2, 92 + i * 42, tw, 34, 8);
    ctx.fillStyle = colour;
    ctx.fillText(text, cx, 115 + i * 42);
  });

  // Transient message (ring cleared, crate away, touchdown grade...).
  if (game.message && game.messageT > 0) {
    ctx.globalAlpha = Math.min(1, game.messageT);
    ctx.font = `800 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(77,255,184,0.8)';
    ctx.shadowBlur = 18;
    ctx.fillText(game.message, cx, h * 0.24);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // Controls reminder, bottom-centre, fading after the first half minute.
  if (game.time < 34 && game.screen === 'play') {
    ctx.globalAlpha = game.time > 28 ? (34 - game.time) / 6 : 0.92;
    ctx.font = `600 14.5px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('Mouse / ←→↑↓ steer · W/S throttle · SPACE drop crate · C cockpit · P pause', cx, h - 18);
    ctx.globalAlpha = 1;
  }
}

/** Title screen over the live scene. */
export function drawTitle(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(3,12,24,0.42)';
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  ctx.textAlign = 'center';
  ctx.font = `800 ${Math.round(h * 0.085)}px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(77,255,184,0.85)';
  ctx.shadowBlur = 30;
  ctx.fillText('AURORA RESCUE', cx, h * 0.20);
  ctx.shadowBlur = 0;
  ctx.font = `600 ${Math.round(h * 0.028)}px ${FONT}`;
  ctx.fillStyle = PALETTE.hud;
  ctx.fillText('A night seaplane rescue under the northern lights', cx, h * 0.265);

  const bw = 640, bx = cx - bw / 2, by = h * 0.32;
  panel(ctx, bx, by, bw, 252, 16);
  ctx.textAlign = 'left';
  const lines = [
    ['1  AURORA RINGS', 'Thread the three glowing rings over the islands.'],
    ['2  SUPPLY DROP', 'A fishing boat is stranded, flare burning. Drop the crate close.'],
    ['3  NIGHT LANDING', 'Bring her home to the snow-island runway, gently.'],
  ];
  lines.forEach(([head, body], i) => {
    ctx.font = `800 19px ${FONT}`;
    ctx.fillStyle = PALETTE.auroraGreen;
    ctx.fillText(head, bx + 36, by + 48 + i * 56);
    ctx.font = `500 16.5px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(body, bx + 36, by + 73 + i * 56);
  });
  ctx.font = `600 15.5px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Mouse or ← → ↑ ↓ steer · W / S throttle · SPACE drop · C cockpit · M sound', bx + 36, by + 228);

  panel(ctx, cx - 262, by + 282, 524, 46, 23);
  const pulse = 0.75 + 0.25 * Math.sin(game.t * 3.4);
  ctx.globalAlpha = pulse;
  ctx.font = `800 25px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText('PRESS ENTER OR CLICK TO FLY', cx, by + 312);
  ctx.globalAlpha = 1;
  if (game.best > 0) {
    ctx.font = `600 16px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best rescue score: ${game.best.toLocaleString('en-US')}`, cx, by + 346);
  }
}

/** End-of-flight debrief: rescue complete, or the hull gave up. */
export function drawDebrief(ctx, game, w, h) {
  ctx.fillStyle = 'rgba(3,12,24,0.5)';
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2, bw = 600, bx = cx - bw / 2, by = h * 0.24;
  panel(ctx, bx, by, bw, 330, 16);
  ctx.textAlign = 'center';
  ctx.font = `800 40px ${FONT}`;
  ctx.fillStyle = game.won ? PALETTE.auroraGreen : PALETTE.red;
  ctx.fillText(game.won ? 'RESCUE COMPLETE' : 'FLIGHT OVER', cx, by + 64);
  ctx.font = `500 17px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(game.debriefLine || '', cx, by + 98);

  const rows = [
    ['Aurora rings', `${game.ringsDone} / 3`, game.ringScore],
    ['Supply drop', game.dropLabel || 'not attempted', game.dropScore],
    ['Landing', game.landingLabel || 'not attempted', game.landingScore],
    ['Fuel & hull bonus', `${Math.round(game.plane.fuel * 100)}% fuel · ${Math.round((1 - game.plane.damage) * 100)}% hull`, game.bonusScore],
  ];
  rows.forEach(([label, detail, pts], i) => {
    const y = by + 146 + i * 40;
    ctx.textAlign = 'left';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, bx + 44, y);
    ctx.font = `500 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(detail, bx + 230, y);
    ctx.textAlign = 'right';
    ctx.font = `800 17px ${FONT}`;
    ctx.fillStyle = PALETTE.amber;
    ctx.fillText(String(pts), bx + bw - 44, y);
  });
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.beginPath(); ctx.moveTo(bx + 44, by + 292); ctx.lineTo(bx + bw - 44, by + 292); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = `800 21px ${FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText('TOTAL', bx + 44, by + 322);
  ctx.textAlign = 'right';
  ctx.fillText(game.score.toLocaleString('en-US'), bx + bw - 44, by + 322);
  ctx.textAlign = 'center';
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = PALETTE.amber;
  ctx.fillText('PRESS R TO FLY AGAIN', cx, by + 386);
}

export function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(3,12,24,0.45)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText('PAUSED', w / 2, h * 0.46);
  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Press P to keep flying', w / 2, h * 0.46 + 42);
}

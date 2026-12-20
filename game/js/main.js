// Aurora Rescue — game flow. Three missions in one night flight: thread the aurora
// rings, drop supplies to the stranded boat by its flare, then land on the snow
// runway. This file owns state and rules; flight.js flies, render3d.js draws the
// world, aircraft.js draws the plane, hud.js draws instruments and screens.
import { drawChasePlane, drawCockpit } from './aircraft.js';
import { createAudio } from './audio.js';
import { BEST_KEY, BOAT, RINGS, RUNWAY, SCORE } from './config.js';
import { createPlane, headingVectors, stepFlight } from './flight.js';
import { drawDebrief, drawHud, drawPaused, drawTitle } from './hud.js';
import { createInput } from './input.js';
import { createCamera, drawScene } from './render3d.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();

const game = {
  screen: 'title', // title | play | pause | debrief
  plane: createPlane(),
  cam: null, cameraMode: 'chase',
  mission: 0, ringIndex: 0, ringsDone: 0,
  score: 0, best: 0, time: 0, t: 0,
  ringScore: 0, dropScore: 0, landingScore: 0, bonusScore: 0,
  dropLabel: '', landingLabel: '', debriefLine: '', won: false,
  supplies: 3, crate: null, particles: [],
  message: '', messageT: 0, target: null,
  prevPos: null, endTimer: -1, warnCooldown: 0, frozen: false,
};
try { game.best = Number(localStorage.getItem(BEST_KEY)) || 0; } catch { game.best = 0; }

function say(text, seconds = 3.2) {
  game.message = text;
  game.messageT = seconds;
  status.textContent = text;
}

function resetFlight() {
  game.plane = createPlane();
  game.mission = 0;
  game.ringIndex = 0;
  game.ringsDone = 0;
  game.score = 0;
  game.time = 0;
  game.ringScore = 0; game.dropScore = 0; game.landingScore = 0; game.bonusScore = 0;
  game.dropLabel = ''; game.landingLabel = ''; game.debriefLine = '';
  game.won = false;
  game.supplies = 3;
  game.crate = null;
  game.particles = [];
  game.endTimer = -1;
  game.prevPos = null;
  updateTarget();
}

function updateTarget() {
  if (game.mission === 0 && game.ringIndex < RINGS.length) {
    const r = RINGS[game.ringIndex];
    game.target = { x: r.x, y: r.y, z: r.z, label: `RING ${game.ringIndex + 1}` };
  } else if (game.mission === 1) {
    game.target = { x: BOAT.x, y: 14, z: BOAT.z, label: 'BOAT' };
  } else if (game.mission === 2) {
    game.target = { x: RUNWAY.x, y: RUNWAY.elevation + 6, z: RUNWAY.z + RUNWAY.length / 2, label: 'RUNWAY' };
  } else game.target = null;
}

function burst(x, y, z, count, colour, speed, life = 1.1, size = 1.6, gravity = -9) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, up = Math.random();
    game.particles.push({
      x, y, z,
      vx: Math.cos(a) * speed * (1 - up * 0.6), vy: up * speed, vz: Math.sin(a) * speed * (1 - up * 0.6),
      life: life * (0.55 + Math.random() * 0.7), colour, size: size * (0.6 + Math.random()),
      gravity,
    });
  }
  if (game.particles.length > 700) game.particles.splice(0, game.particles.length - 700);
}

function checkRingCrossing() {
  if (game.mission !== 0 || game.ringIndex >= RINGS.length || !game.prevPos) return;
  const ring = RINGS[game.ringIndex];
  const { fx, fz, rx, rz } = headingVectors(ring.yaw);
  const signed = (p) => (p.x - ring.x) * fx + (p.z - ring.z) * fz;
  const before = signed(game.prevPos), now = signed(game.plane);
  if (before === 0 || Math.sign(before) === Math.sign(now)) return;
  // Where the flight path pierced the ring's plane: radial offset from centre.
  const f = Math.abs(before) / (Math.abs(before) + Math.abs(now));
  const px = game.prevPos.x + (game.plane.x - game.prevPos.x) * f;
  const py = game.prevPos.y + (game.plane.y - game.prevPos.y) * f;
  const pz = game.prevPos.z + (game.plane.z - game.prevPos.z) * f;
  const radial = Math.hypot((px - ring.x) * rx + (pz - ring.z) * rz, py - ring.y);
  if (radial <= ring.radius) {
    const centreBonus = Math.round(SCORE.ringCentre * Math.max(0, 1 - radial / ring.radius));
    const pts = SCORE.ring + centreBonus;
    game.score += pts;
    game.ringScore += pts;
    game.ringsDone += 1;
    game.ringIndex += 1;
    burst(ring.x, ring.y, ring.z, 42, '#4dffb8', 17, 1.3, 1.9, -3);
    audio.ringChime();
    if (game.ringIndex >= RINGS.length) {
      game.mission = 1;
      say('All rings clear! Find the boat flare to the west — SPACE drops the crate', 4.5);
    } else {
      say(centreBonus > 100 ? `Dead centre! +${pts}` : `Ring ${game.ringsDone} clear  +${pts}`);
    }
    updateTarget();
  } else if (radial <= ring.radius * 1.7) {
    say('So close — through the middle of the ring!', 2.4);
  }
}

function dropCrate() {
  if (game.mission !== 1) { say('Save the crate for the boat — finish the rings first', 2.4); return; }
  if (game.crate && game.crate.active) return;
  if (game.supplies <= 0) { say('No crates left — head for the runway', 2.6); return; }
  const plane = game.plane;
  const { fx, fz } = headingVectors(plane.yaw);
  game.supplies -= 1;
  game.crate = {
    active: true, x: plane.x, y: plane.y - 5, z: plane.z,
    vx: fx * plane.speed * 0.92, vy: plane.vy - 2, vz: fz * plane.speed * 0.92,
    sway: Math.random() * 6.28,
  };
  audio.dropWhistle();
  say('Crate away!', 2);
}

function stepCrate(dt) {
  const crate = game.crate;
  if (!crate || !crate.active) return;
  crate.sway += dt * 1.6;
  // Parachute: horizontal speed washes off, descent settles to a gentle sink.
  crate.vx *= Math.max(0, 1 - dt * 0.55);
  crate.vz *= Math.max(0, 1 - dt * 0.55);
  crate.vy += (-8.5 - crate.vy) * Math.min(1, dt * 1.5);
  crate.x += (crate.vx + Math.sin(crate.sway) * 2.2) * dt;
  crate.z += (crate.vz + Math.cos(crate.sway * 0.8) * 2.2) * dt;
  crate.y += crate.vy * dt;
  if (crate.y <= 1.2) {
    crate.active = false;
    crate.y = 1.2;
    const dist = Math.hypot(crate.x - BOAT.x, crate.z - BOAT.z);
    burst(crate.x, 2, crate.z, 46, '#cfeef2', 13, 1.2, 1.8, -16);
    audio.splash();
    let pts = 0, label = '';
    if (dist <= 48) { pts = SCORE.dropPerfect; label = `alongside the boat (${Math.round(dist)} m)`; }
    else if (dist <= BOAT.dropRadius) { pts = SCORE.dropGood; label = `in the drop ring (${Math.round(dist)} m)`; }
    else if (dist <= BOAT.dropRadius * 1.9) { pts = SCORE.dropNear; label = `near miss (${Math.round(dist)} m)`; }
    if (pts > 0) {
      game.score += pts;
      game.dropScore = pts;
      game.dropLabel = label;
      game.mission = 2;
      say(`Supplies delivered ${label}  +${pts} — now land on the snow runway`, 4.5);
      updateTarget();
    } else if (game.supplies > 0) {
      say(`Splash ${Math.round(dist)} m out — ${game.supplies} crate${game.supplies > 1 ? 's' : ''} left, come round again`, 3.6);
    } else {
      game.dropLabel = `missed (${Math.round(dist)} m)`;
      game.mission = 2;
      say('Last crate missed. Bring her home to the runway anyway', 4);
      updateTarget();
    }
  }
}

function finishFlight(won, line) {
  game.won = won;
  game.debriefLine = line;
  if (won) {
    game.bonusScore = Math.round(game.plane.fuel * 400 + (1 - game.plane.damage) * 400);
    game.score += game.bonusScore;
    audio.fanfare();
  }
  if (game.score > game.best) {
    game.best = game.score;
    try { localStorage.setItem(BEST_KEY, String(game.best)); } catch { /* private mode */ }
  }
  game.screen = 'debrief';
}

function handleTouchdown() {
  const td = game.plane.touchdown;
  if (!td) return;
  audio.thud();
  burst(game.plane.x, game.plane.y - 2, game.plane.z, 30, td.water ? '#cfeef2' : '#e8f2f8', 11, 0.9, 1.7, -13);
  const sinkFpm = Math.round(td.sink * 197);
  if (game.plane.crashed) {
    say('The hull gave way...', 3);
    game.endTimer = 1.4;
    return;
  }
  if (game.mission === 2 && td.onRunway) {
    const centreline = Math.abs(game.plane.x - RUNWAY.x);
    let pts = SCORE.landing - Math.max(0, sinkFpm - 260) - Math.round(centreline * 4);
    if (td.speed > 62) pts -= Math.round((td.speed - 62) * 6);
    game.landingScore = Math.max(120, pts);
    game.landingLabel = sinkFpm < 260 ? `greaser, ${sinkFpm} ft/min`
      : sinkFpm < 520 ? `firm, ${sinkFpm} ft/min` : `hard, ${sinkFpm} ft/min`;
    say(`Touchdown — ${game.landingLabel}. Roll to a stop`, 3.6);
  } else if (td.water) {
    say('On the water. Full throttle and pull up to fly again', 3.4);
  } else if (game.mission < 2) {
    say('Down on the island — full throttle and pull up to take off', 3.4);
  } else {
    say('That is not the runway — take off and line up on the lights', 3.4);
  }
}

function stepGame(dt) {
  const plane = game.plane;
  game.prevPos = { x: plane.x, y: plane.y, z: plane.z };
  const events = stepFlight(plane, input.flightControls(), dt);
  game.time += dt;
  if (events.stallStart) audio.warning();
  if (plane.stall) {
    game.warnCooldown -= dt;
    if (game.warnCooldown <= 0) { audio.warning(); game.warnCooldown = 0.85; }
  }
  if (events.touchdown) handleTouchdown();
  checkRingCrossing();
  stepCrate(dt);

  // Flare sparks over the boat while the drop mission is live.
  if (game.mission === 1 && Math.random() < 0.55) {
    burst(BOAT.x + 12, 46, BOAT.z, 1, '#ff7a55', 3.5, 0.8, 1.5, -5);
  }
  // Spray off the floats while planing on water.
  if (plane.grounded && plane.speed > 18 && Math.random() < 0.8) {
    burst(plane.x, plane.y - 2, plane.z, 2, '#dff4fa', 7, 0.6, 1.5, -12);
  }

  if (game.endTimer > 0) {
    game.endTimer -= dt;
    if (game.endTimer <= 0) finishFlight(false, 'The seaplane is down, but the village boats are already coming.');
  } else if (game.mission === 2 && plane.grounded && game.landingScore > 0 && plane.speed < 9) {
    game.score += game.landingScore;
    game.mission = 3;
    updateTarget();
    finishFlight(true, 'Crate delivered, runway made, engine ticking as she cools in the snow.');
  } else if (plane.grounded && plane.speed < 2 && plane.engineOut) {
    finishFlight(false, 'Out of fuel and stopped short — a cold wait for the rescue boat.');
  }
  audio.update(plane.throttle, plane.speed, game.screen === 'play' && !plane.crashed);
}

function stepParticles(dt) {
  for (const pt of game.particles) {
    pt.life -= dt;
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y = Math.max(0.4, pt.y + pt.vy * dt);
    pt.z += pt.vz * dt;
  }
  game.particles = game.particles.filter((pt) => pt.life > 0);
}

function handleKeys() {
  for (const code of input.takePressed()) {
    if (game.screen === 'title' && (code === 'Enter' || code === 'Space' || code === 'Drop')) {
      audio.start();
      resetFlight();
      game.screen = 'play';
      say('Thread the three aurora rings — mouse or arrows steer, W/S throttle', 4.2);
    } else if (game.screen === 'play') {
      if (code === 'Space' || code === 'Drop') dropCrate();
      else if (code === 'KeyC') {
        game.cameraMode = game.cameraMode === 'chase' ? 'cockpit' : 'chase';
        say(game.cameraMode === 'cockpit' ? 'Cockpit view' : 'Chase view', 1.6);
      } else if (code === 'KeyP' || code === 'Escape') game.screen = 'pause';
      else if (code === 'KeyM') say(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.6);
      else if (code === 'KeyR') { resetFlight(); say('Fresh flight — ring 1 ahead', 2.6); }
    } else if (game.screen === 'pause' && (code === 'KeyP' || code === 'Escape' || code === 'Enter')) {
      game.screen = 'play';
    } else if (game.screen === 'debrief' && (code === 'KeyR' || code === 'Enter')) {
      audio.start();
      resetFlight();
      game.screen = 'play';
    }
  }
}

/** Screenshot scenes (?shot=rings|drop|cockpit|title): staged, frozen, reproducible. */
function stageShot(name) {
  resetFlight();
  game.frozen = true;
  game.t = 14.2;
  const plane = game.plane;
  if (name === 'drop') {
    game.mission = 1;
    game.ringIndex = 3;
    game.ringsDone = 3;
    game.score = 1150;
    game.ringScore = 1150;
    game.time = 97;
    game.supplies = 2;
    Object.assign(plane, { x: -196, y: 208, z: -492, pitch: -0.03, roll: -0.14, speed: 55, throttle: 0.48, fuel: 0.82 });
    // Aim a little right of the boat so she and the crate sit clear of the fuselage.
    plane.yaw = Math.atan2(BOAT.x - plane.x, -(BOAT.z - plane.z)) + 0.36;
    if (plane.yaw < 0) plane.yaw += Math.PI * 2;
    game.crate = { active: true, x: -428, y: 108, z: -884, vx: -16, vy: -8, vz: -28, sway: 1.2 };
    say('Crate away — drifting to the flare', 9);
  } else if (name === 'cockpit') {
    game.mission = 2;
    game.ringIndex = 3;
    game.ringsDone = 3;
    game.score = 1900;
    game.ringScore = 1150;
    game.dropScore = 750;
    game.time = 168;
    game.cameraMode = 'cockpit';
    Object.assign(plane, { x: RUNWAY.x - 14, y: 104, z: -1020, yaw: 0.03, pitch: -0.055, roll: 0.05, speed: 47, throttle: 0.36, fuel: 0.64, vy: -2.1 });
    say('Final approach — runway lights ahead', 9);
  } else if (name === 'title') {
    game.screen = 'title';
    Object.assign(plane, { x: -60, y: 208, z: 700, yaw: 0.10, pitch: 0.03, roll: 0.22, speed: 64, throttle: 0.62 });
    return;
  } else {
    game.time = 14;
    Object.assign(plane, { x: -196, y: 214, z: 872, yaw: 0.33, pitch: 0.03, roll: -0.20, speed: 68, throttle: 0.66, fuel: 0.94 });
    say('Ring 1 ahead — centre it for the bonus', 9);
  }
  game.screen = 'play';
  updateTarget();
}

function resize() {
  const dpr = Math.min(1.6, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  canvas.dataset.dpr = String(dpr);
}
addEventListener('resize', resize);
resize();

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);
else updateTarget();

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const dpr = Number(canvas.dataset.dpr || 1);
  const w = canvas.width / dpr, h = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (!game.frozen) {
    game.t += dt;
    handleKeys();
    if (game.screen === 'play') stepGame(dt);
    else if (game.screen === 'title') {
      // Scenic autopilot behind the title: gentle S-turns over the bay.
      stepFlight(game.plane, { bank: Math.sin(game.t * 0.32) * 0.42, pitch: Math.sin(game.t * 0.21) * 0.16, throttle: 0 }, dt);
      if (game.plane.z < -1500 || game.plane.y < 90) Object.assign(game.plane, createPlane(), { y: 205 });
    }
    if (game.screen !== 'pause') stepParticles(dt);
    if (game.messageT > 0) game.messageT -= dt;
  }

  game.cam = createCamera(game.plane, game.cameraMode, w, h);
  drawScene(ctx, game, w, h);
  if (game.cameraMode === 'cockpit' && game.screen !== 'title') drawCockpit(ctx, w, h, game.plane, game.t);
  else drawChasePlane(ctx, w, h, game.plane, game.t);

  if (game.screen === 'title') drawTitle(ctx, game, w, h);
  else {
    drawHud(ctx, game, w, h);
    if (game.screen === 'pause') drawPaused(ctx, w, h);
    if (game.screen === 'debrief') drawDebrief(ctx, game, w, h);
  }
}
requestAnimationFrame(frame);

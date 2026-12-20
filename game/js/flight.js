// Seaplane flight model: throttle drives speed, bank turns the nose, pitch trades speed
// for height. Fly too slowly nose-high and the wing stalls; run the tank dry and the
// engine quits; hit the ground or water hard and the hull takes damage. Gentle enough
// to learn in a minute, strict enough that the landing still has to be flown.
import { PLANE, RUNWAY, START } from './config.js';
import { terrainHeight } from './world.js';

export function createPlane() {
  return {
    x: START.x, y: START.y, z: START.z, yaw: START.yaw, pitch: START.pitch, roll: 0,
    speed: START.speed, throttle: START.throttle, vy: 0,
    fuel: 1, damage: 0, stall: false, engineOut: false, grounded: false, crashed: false,
    touchdown: null, // { sink, speed, onRunway } the moment the floats meet ground/water
  };
}

/** Forward and right unit vectors on the ground plane for a heading. */
export function headingVectors(yaw) {
  return { fx: Math.sin(yaw), fz: -Math.cos(yaw), rx: Math.cos(yaw), rz: Math.sin(yaw) };
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Advance the plane one step. `input` is { bank, pitch, throttle } each in -1..1
 * (throttle nudges the lever). Returns event flags for sound and messages.
 */
export function stepFlight(plane, input, dt) {
  const events = { stallStart: false, touchdown: false, scrape: false };
  if (plane.crashed) return events;

  // Throttle lever and fuel.
  plane.throttle = clamp(plane.throttle + input.throttle * dt * 0.55, 0, 1);
  if (plane.fuel > 0) plane.fuel = Math.max(0, plane.fuel - dt / PLANE.fuelSeconds * (0.35 + plane.throttle));
  plane.engineOut = plane.fuel <= 0;
  const thrust = plane.engineOut ? 0 : plane.throttle;

  // Controls: bank and pitch ease toward what the pilot asks for.
  const targetRoll = clamp(input.bank, -1, 1) * PLANE.maxBank;
  plane.roll += clamp(targetRoll - plane.roll, -dt * 2.6, dt * 2.6);
  const targetPitch = clamp(input.pitch, -1, 1) * PLANE.maxPitch;
  plane.pitch += clamp(targetPitch - plane.pitch, -dt * PLANE.pitchRate, dt * PLANE.pitchRate);

  // Speed: thrust pushes toward a throttle-set target, climbing bleeds it, diving feeds it.
  const targetSpeed = 16 + thrust * (PLANE.maxSpeed - 16);
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.45);
  plane.speed = clamp(plane.speed - Math.sin(plane.pitch) * dt * 26, 0, PLANE.maxSpeed + 18);

  // Stall: slow and nose-high, lift goes, nose drops, sink builds until speed returns.
  const wasStalled = plane.stall;
  plane.stall = plane.speed < PLANE.stallSpeed && plane.pitch > 0.0 && !plane.grounded;
  if (plane.stall && !wasStalled) events.stallStart = true;
  if (plane.stall) plane.pitch = Math.max(-0.42, plane.pitch - dt * 0.9);

  // Turn from bank, stronger with speed; heading wraps like a compass.
  const turn = Math.sin(plane.roll) * PLANE.turnRate * clamp(plane.speed / PLANE.cruiseSpeed, 0.25, 1.25);
  plane.yaw = (plane.yaw + turn * dt) % (Math.PI * 2);
  if (plane.yaw < 0) plane.yaw += Math.PI * 2;

  // Move: horizontal along heading, vertical from pitch and lift. Ground effect
  // cushions the last metres, so a flared arrival settles instead of dropping in.
  const { fx, fz } = headingVectors(plane.yaw);
  const aglNow = plane.y - Math.max(0, terrainHeight(plane.x, plane.z));
  let lift = plane.stall ? -10.5 : Math.sin(plane.pitch) * plane.speed * 0.92;
  if (aglNow < 13) lift = Math.max(lift, plane.stall ? -(1.6 + aglNow * 0.55) : -(1.1 + aglNow * 0.5));
  plane.vy += (lift - plane.vy) * Math.min(1, dt * 3.2);
  plane.x += fx * plane.speed * dt;
  plane.z += fz * plane.speed * dt;
  plane.y = Math.min(PLANE.ceiling, plane.y + plane.vy * dt);

  // Ground and water contact.
  const ground = Math.max(0, terrainHeight(plane.x, plane.z));
  const floorY = ground + 3.2; // floats under the hull
  if (plane.y <= floorY + 0.6) {
    const sink = -plane.vy;
    const onRunway = Math.abs(plane.x - RUNWAY.x) < RUNWAY.width / 2 + 6 &&
      Math.abs(plane.z - RUNWAY.z) < RUNWAY.length / 2;
    if (!plane.grounded) {
      plane.touchdown = { sink, speed: plane.speed, onRunway, water: ground <= 0.5 };
      events.touchdown = true;
      if (sink > 9 || plane.speed > 88) { plane.damage = Math.min(1, plane.damage + 0.55); events.scrape = true; }
      else if (sink > 5.5) { plane.damage = Math.min(1, plane.damage + 0.22); events.scrape = true; }
      if (plane.damage >= 1 || sink > 17) plane.crashed = true;
    }
    plane.y = floorY;
    plane.vy = 0;
    plane.grounded = true;
    plane.pitch += (0 - plane.pitch) * Math.min(1, dt * 4);
    plane.roll += (0 - plane.roll) * Math.min(1, dt * 4);
    // Rolling/sliding friction; full throttle and a pull can lift off again.
    plane.speed = Math.max(0, plane.speed - dt * (thrust > 0.75 ? 4 : 17));
    if (plane.speed > PLANE.stallSpeed + 9 && input.pitch > 0.35 && thrust > 0.7) {
      plane.grounded = false;
      plane.y = floorY + 1.5;
      plane.vy = 6;
    }
  } else if (plane.y > floorY + 2) {
    plane.grounded = false;
  }
  return events;
}

/** Altitude above the surface below, for the HUD and landing judgement. */
export function heightAboveGround(plane) {
  return Math.max(0, plane.y - Math.max(0, terrainHeight(plane.x, plane.z)));
}

/** Compass heading in degrees, 0 north. */
export function headingDegrees(plane) {
  return Math.round((plane.yaw * 180 / Math.PI) % 360);
}

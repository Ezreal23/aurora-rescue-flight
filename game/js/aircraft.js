// The rescue seaplane herself, drawn as vector shapes: from behind in chase view
// (high wing, twin floats, lit navigation lamps, blinking beacon, spray when she
// touches water) and from the pilot's seat in cockpit view (windscreen frame,
// glowing instrument panel, moving yoke and throttle quadrant).
import { FONT, PALETTE } from './config.js';
import { headingDegrees } from './flight.js';

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Chase view: the plane low-centre, banking and pitching with the flight model. */
export function drawChasePlane(ctx, w, h, plane, t) {
  const cx = w / 2, cy = h * 0.665 + Math.sin(t * 2.2) * 2.5 - plane.pitch * 26;
  const s = h / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(s, s);

  // Soft shadow-glow under the hull so she sits in the scene, not on it.
  ctx.fillStyle = 'rgba(0,10,20,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 96, 210, 26, 0, 0, 6.29); ctx.fill();

  // Tailplane and fin, behind the wing.
  ctx.fillStyle = PALETTE.hullDark;
  ctx.beginPath();
  ctx.moveTo(-118, 34); ctx.lineTo(118, 34); ctx.lineTo(96, 52); ctx.lineTo(-96, 52);
  ctx.closePath(); ctx.fill();

  // Fuselage: a tapered hull seen from astern, cream top, rescue-orange belly.
  const hullGrad = ctx.createLinearGradient(0, -58, 0, 74);
  hullGrad.addColorStop(0, '#fdf3dd');
  hullGrad.addColorStop(0.45, PALETTE.cream);
  hullGrad.addColorStop(0.72, PALETTE.hull);
  hullGrad.addColorStop(1, PALETTE.hullDark);
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(0, -64);
  ctx.bezierCurveTo(40, -58, 52, -18, 50, 22);
  ctx.bezierCurveTo(48, 58, 30, 78, 0, 80);
  ctx.bezierCurveTo(-30, 78, -48, 58, -50, 22);
  ctx.bezierCurveTo(-52, -18, -40, -58, 0, -64);
  ctx.closePath(); ctx.fill();

  // Canopy glass with an aurora glint, and cabin windows down each side.
  const glass = ctx.createLinearGradient(-30, -62, 30, -18);
  glass.addColorStop(0, '#c9f2ff');
  glass.addColorStop(0.5, '#5fb6d9');
  glass.addColorStop(1, '#2b6d8f');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -62);
  ctx.bezierCurveTo(30, -58, 40, -38, 38, -16);
  ctx.lineTo(-38, -16);
  ctx.bezierCurveTo(-40, -38, -30, -58, 0, -62);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(77,255,184,0.5)';
  ctx.beginPath();
  ctx.moveTo(-26, -54); ctx.quadraticCurveTo(0, -44, 24, -56); ctx.quadraticCurveTo(0, -36, -20, -42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    rounded(ctx, side * 43 - 5, -6 + i * 17, 10, 11, 3);
    ctx.fill();
  }

  // Tail fin over the rear hull, rescue cross on it.
  ctx.fillStyle = PALETTE.hull;
  ctx.beginPath();
  ctx.moveTo(-10, 50); ctx.lineTo(10, 50); ctx.lineTo(7, -4); ctx.quadraticCurveTo(0, -14, -7, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-3, 8, 6, 18);
  ctx.fillRect(-9, 14, 18, 6);

  // High wing with cream tips and orange stripes; slight dihedral.
  for (const side of [-1, 1]) {
    const wingGrad = ctx.createLinearGradient(0, -34, 0, 6);
    wingGrad.addColorStop(0, '#fbf0d8');
    wingGrad.addColorStop(1, '#d9c49c');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(side * 26, -34);
    ctx.lineTo(side * 252, -58);
    ctx.quadraticCurveTo(side * 268, -58, side * 266, -42);
    ctx.lineTo(side * 262, -22);
    ctx.lineTo(side * 30, -2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.hull;
    ctx.beginPath();
    ctx.moveTo(side * 196, -50); ctx.lineTo(side * 252, -58); ctx.lineTo(side * 262, -22); ctx.lineTo(side * 202, -16);
    ctx.closePath(); ctx.fill();
    // Aileron hinge line.
    ctx.strokeStyle = 'rgba(90,70,40,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(side * 90, -16); ctx.lineTo(side * 258, -34); ctx.stroke();
  }

  // Wing struts down to the floats.
  ctx.strokeStyle = '#7c4a26';
  ctx.lineWidth = 6;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 120, -22); ctx.lineTo(side * 74, 74); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 44, 30); ctx.lineTo(side * 74, 74); ctx.stroke();
  }

  // Twin floats with step and spray rails.
  for (const side of [-1, 1]) {
    const fx = side * 76;
    const floatGrad = ctx.createLinearGradient(0, 66, 0, 112);
    floatGrad.addColorStop(0, PALETTE.cream);
    floatGrad.addColorStop(0.55, PALETTE.hull);
    floatGrad.addColorStop(1, PALETTE.hullDark);
    ctx.fillStyle = floatGrad;
    ctx.beginPath();
    ctx.moveTo(fx - 17, 70);
    ctx.quadraticCurveTo(fx, 60, fx + 17, 70);
    ctx.lineTo(fx + 14, 104);
    ctx.quadraticCurveTo(fx, 114, fx - 14, 104);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(fx - 14, 82, 28, 4);
  }

  // Registration on the hull, rescue cross on the fin.
  ctx.fillStyle = '#5d3a1a';
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('AR-7', 0, 68);

  // Navigation lamps: red port, green starboard, white tail, red beacon strobe.
  const lamp = (x, y, colour, r) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 4.2);
    g.addColorStop(0, colour);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 4.2, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 6.29); ctx.fill();
  };
  lamp(-264, -40, 'rgba(255,60,50,0.95)', 6);
  lamp(264, -40, 'rgba(60,255,130,0.95)', 6);
  lamp(0, 76, 'rgba(255,250,230,0.9)', 5);
  if (Math.sin(t * 5.2) > 0.55) lamp(0, -12, 'rgba(255,70,60,1)', 6);

  // Exhaust shimmer and, at speed, wingtip vapour trails.
  if (plane.speed > 78 && !plane.grounded) {
    ctx.strokeStyle = 'rgba(220,245,255,0.35)';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 264, -38);
      ctx.quadraticCurveTo(side * 300, -6, side * 330, 66);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function gauge(ctx, x, y, r, label, value01, text, colour = '#b8ffd9') {
  ctx.fillStyle = '#0b1c2c';
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,200,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? '#dff5ea' : 'rgba(180,220,205,0.55)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.min(1, Math.max(0, value01)) * Math.PI * 1.5;
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82); ctx.stroke();
  ctx.fillStyle = '#e8f7ef';
  ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.29); ctx.fill();
  ctx.font = `600 ${Math.max(9, r * 0.24)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc4b8';
  ctx.fillText(label, x, y + r * 0.40);
  ctx.font = `700 ${Math.max(12, r * 0.4)}px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(text, x, y + r * 0.80);
}

/** Cockpit view: windscreen pillars, lit panel, six gauges, yoke and throttle. */
export function drawCockpit(ctx, w, h, plane, t) {
  const s = h / 720;
  ctx.save();
  ctx.scale(s, s);
  const W = w / s, H = 720;

  // Windscreen frame and centre post.
  ctx.fillStyle = '#14242f';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(W * 0.075, 0); ctx.lineTo(W * 0.20, H * 0.64); ctx.lineTo(0, H * 0.80);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(W, 0); ctx.lineTo(W * 0.925, 0); ctx.lineTo(W * 0.80, H * 0.64); ctx.lineTo(W, H * 0.80);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, W, 34);
  ctx.fillRect(W / 2 - 7, 0, 14, H * 0.60);
  // Glass reflections of the aurora.
  ctx.fillStyle = 'rgba(77,255,184,0.07)';
  ctx.beginPath();
  ctx.moveTo(W * 0.34, 40); ctx.lineTo(W * 0.52, 40); ctx.lineTo(W * 0.40, H * 0.58); ctx.lineTo(W * 0.30, H * 0.58);
  ctx.closePath(); ctx.fill();

  // Glareshield and panel.
  const panelY = H * 0.635;
  const panelGrad = ctx.createLinearGradient(0, panelY, 0, H);
  panelGrad.addColorStop(0, '#1d3342');
  panelGrad.addColorStop(0.14, '#12242f');
  panelGrad.addColorStop(1, '#08141d');
  ctx.fillStyle = panelGrad;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, panelY + 66);
  ctx.quadraticCurveTo(W * 0.24, panelY - 14, W * 0.5, panelY - 6);
  ctx.quadraticCurveTo(W * 0.76, panelY - 14, W, panelY + 66);
  ctx.lineTo(W, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(120,255,205,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Attitude indicator: sky/ground ball rolling and pitching with the plane.
  const ax = W * 0.5, ay = panelY + 92, ar = 62;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, 6.29); ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-plane.roll);
  ctx.translate(0, plane.pitch * 90);
  ctx.fillStyle = '#2e7fb8';
  ctx.fillRect(-ar * 1.6, -ar * 1.8, ar * 3.2, ar * 1.8);
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(-ar * 1.6, 0, ar * 3.2, ar * 1.8);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-ar * 1.6, 0); ctx.lineTo(ar * 1.6, 0); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(140,220,200,0.6)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, 6.29); ctx.stroke();
  ctx.strokeStyle = '#ffc857';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(ax - 42, ay); ctx.lineTo(ax - 14, ay); ctx.lineTo(ax, ay + 9); ctx.lineTo(ax + 14, ay); ctx.lineTo(ax + 42, ay);
  ctx.stroke();

  gauge(ctx, W * 0.5 - 178, panelY + 92, 58, 'AIRSPEED kt', plane.speed / 130, String(Math.round(plane.speed * 1.94)));
  gauge(ctx, W * 0.5 + 178, panelY + 92, 58, 'ALTITUDE ft', plane.y / 760, String(Math.round(plane.y * 3.28)));
  gauge(ctx, W * 0.5 - 316, panelY + 104, 48, 'HEADING', headingDegrees(plane) / 360, `${headingDegrees(plane)}°`);
  gauge(ctx, W * 0.5 + 316, panelY + 104, 48, 'VERT SPEED', 0.5 + plane.vy / 60, `${plane.vy >= 0 ? '+' : ''}${Math.round(plane.vy * 197)}`);
  gauge(ctx, W * 0.5 - 178, panelY + 222, 42, 'FUEL', plane.fuel, `${Math.round(plane.fuel * 100)}%`,
    plane.fuel < 0.18 ? '#ff5a5a' : '#b8ffd9');
  gauge(ctx, W * 0.5 + 178, panelY + 222, 42, 'THROTTLE', plane.throttle, `${Math.round(plane.throttle * 100)}%`, '#ffc857');

  // Warning lamps.
  const lampOn = (x, label, on, colour) => {
    ctx.fillStyle = on ? colour : 'rgba(70,90,100,0.7)';
    rounded(ctx, x - 44, panelY + 168, 88, 26, 5);
    ctx.fill();
    ctx.fillStyle = on ? '#10181f' : '#8aa5ad';
    ctx.font = `800 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x, panelY + 186);
  };
  lampOn(W * 0.5, 'STALL', plane.stall && Math.sin(t * 9) > -0.2, '#ff5a5a');
  lampOn(W * 0.5 - 316, 'GEAR·FLOAT', plane.grounded, '#7dffb0');
  lampOn(W * 0.5 + 316, 'ENGINE', plane.engineOut, '#ffc857');

  // Yoke, turning with bank; throttle quadrant at the right.
  ctx.save();
  ctx.translate(W * 0.5, H + 46);
  ctx.rotate(plane.roll * 0.85);
  ctx.strokeStyle = '#0a141c';
  ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -96); ctx.stroke();
  ctx.strokeStyle = '#22384a';
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(-96, -128);
  ctx.quadraticCurveTo(-96, -92, -34, -96);
  ctx.lineTo(34, -96);
  ctx.quadraticCurveTo(96, -92, 96, -128);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hull;
  ctx.beginPath(); ctx.arc(0, -96, 17, 0, 6.29); ctx.fill();
  ctx.restore();

  const qx = W - 128, qy = panelY + 150;
  ctx.fillStyle = '#0b1c2c';
  rounded(ctx, qx - 34, qy - 66, 68, 140, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,200,0.45)';
  ctx.stroke();
  ctx.strokeStyle = '#cfe8dc';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(qx, qy + 52);
  ctx.lineTo(qx, qy + 52 - plane.throttle * 104);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hull;
  ctx.beginPath(); ctx.arc(qx, qy + 52 - plane.throttle * 104, 15, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#9fc4b8';
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('THR', qx, qy + 92);
  ctx.restore();
}

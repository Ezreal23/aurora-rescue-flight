// Keyboard and mouse controls. Arrow keys / A,D bank and pitch, W,S work the throttle,
// the mouse steers by where it sits from screen centre, the wheel trims throttle, and
// Space or a click drops the supply crate. One-shot keys queue up for the game loop.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = [];
  const mouse = { x: 0, y: 0, active: false, wheel: 0 };

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.push(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('mouseleave', () => { mouse.active = false; mouse.x = 0; mouse.y = 0; });
  canvas.addEventListener('mousedown', () => pressed.push('Drop'));
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); mouse.wheel += Math.sign(e.deltaY); }, { passive: false });

  const held = (...codes) => codes.some((c) => keys.has(c));
  const dead = (v, zone) => (Math.abs(v) < zone ? 0 : (v - Math.sign(v) * zone) / (1 - zone));

  return {
    /** Continuous flight controls for this frame: bank, pitch, throttle nudge, each -1..1. */
    flightControls() {
      let bank = (held('ArrowRight', 'KeyD') ? 1 : 0) - (held('ArrowLeft', 'KeyA') ? 1 : 0);
      let pitch = (held('ArrowUp') ? 1 : 0) - (held('ArrowDown') ? 1 : 0);
      if (mouse.active && bank === 0) bank = dead(mouse.x, 0.08) * 1.15;
      if (mouse.active && pitch === 0) pitch = -dead(mouse.y, 0.08) * 1.1;
      let throttle = (held('KeyW', 'ShiftLeft', 'ShiftRight') ? 1 : 0) - (held('KeyS', 'ControlLeft') ? 1 : 0);
      if (mouse.wheel !== 0) { throttle += -mouse.wheel * 2.2; mouse.wheel = 0; }
      const clamp = (v) => Math.min(1, Math.max(-1, v));
      return { bank: clamp(bank), pitch: clamp(pitch), throttle: clamp(throttle) };
    },
    /** Drain the one-shot key queue (Enter, Space, KeyC, KeyP, KeyR, KeyM, Drop...). */
    takePressed() {
      const out = pressed.slice();
      pressed.length = 0;
      return out;
    },
  };
}

// Procedural sound, no audio files: a low engine putter whose pitch follows the
// throttle, wind that rises with airspeed, and small chimes for rings, the drop
// splash and warnings. Starts on the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, windGain = null, muted = false;

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);

    // Engine: sawtooth through a low-pass, pitch set every frame from throttle.
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 62;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();

    // Wind: looping filtered noise.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 700;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    wind.connect(windFilter).connect(windGain).connect(master);
    wind.start();
    ctx._master = master;
    ctx._noise = buffer;
  }

  function tone(freq, seconds, type = 'sine', gain = 0.16, slideTo = null) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(g).connect(ctx._master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  function noiseBurst(seconds, freq, gain) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = ctx._noise;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    src.connect(f).connect(g).connect(ctx._master);
    src.start(t, Math.random());
    src.stop(t + seconds + 0.02);
  }

  return {
    start,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; if (windGain) windGain.gain.value = 0; return muted; },
    /** Per-frame engine and wind levels from throttle and airspeed. */
    update(throttle, speed, flying) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(48 + throttle * 74, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.05 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.11, speed / 900) : 0, t, 0.15);
    },
    ringChime() { tone(880, 0.35, 'sine', 0.14); tone(1318, 0.5, 'sine', 0.1); },
    dropWhistle() { tone(1400, 1.1, 'sine', 0.05, 420); },
    splash() { noiseBurst(0.7, 900, 0.22); },
    thud() { noiseBurst(0.35, 220, 0.3); tone(72, 0.4, 'sine', 0.2, 44); },
    warning() { tone(1180, 0.14, 'square', 0.045); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.55, 'triangle', 0.13), i * 140)); },
  };
}

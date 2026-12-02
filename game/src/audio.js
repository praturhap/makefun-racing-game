// All sound is synthesised live with WebAudio: a gear-shifting engine note, tyre squeal from
// filtered noise, wall thumps, countdown beeps, a lap jingle and a quiet sunset arpeggio.
// Nothing is loaded from disk. The context starts on the first key press or click (browser rule).
import { clamp } from './mathx.js';

const MASTER_VOLUME = 0.55;

export function createSound() {
  let ctx = null;
  let master = null;
  let engine = null;
  let skid = null;
  let muted = false;
  let musicOn = false;
  let nextNote = 0;
  let step = 0;

  function noiseBuffer(c) {
    const buffer = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 1;
    for (let i = 0; i < data.length; i += 1) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 2147483647) * 2 - 1;
    }
    return buffer;
  }

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_VOLUME;
    master.connect(ctx.destination);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const engGain = ctx.createGain();
    engGain.gain.value = 0;
    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    const sub = ctx.createOscillator();
    sub.type = 'square';
    const subGain = ctx.createGain();
    subGain.gain.value = 0.4;
    saw.connect(lp);
    sub.connect(subGain);
    subGain.connect(lp);
    lp.connect(engGain);
    engGain.connect(master);
    saw.start();
    sub.start();
    engine = { saw, sub, lp, gain: engGain };

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 1.4;
    const skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    src.connect(bp);
    bp.connect(skidGain);
    skidGain.connect(master);
    src.start();
    skid = { gain: skidGain, bp };
    nextNote = ctx.currentTime + 0.1;
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noiseBurst(dur, freq, vol) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** A tiny minor-pentatonic arpeggio over a bass pulse, scheduled a little ahead each frame. */
  function scheduleMusic() {
    if (!ctx || !musicOn || muted) return;
    const scale = [220, 261.6, 329.6, 392, 440, 523.3, 392, 329.6];
    const bass = [110, 110, 87.3, 98];
    while (nextNote < ctx.currentTime + 0.25) {
      const when = nextNote - ctx.currentTime;
      tone(scale[step % scale.length], 0.22, 'triangle', 0.035, when);
      if (step % 4 === 0) tone(bass[Math.floor(step / 4) % bass.length], 0.5, 'sine', 0.07, when);
      step += 1;
      nextNote += 0.19;
    }
  }

  return {
    ensure,
    setMusic(on) {
      musicOn = on;
      if (on && ctx) nextNote = ctx.currentTime + 0.1;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : MASTER_VOLUME;
      return muted;
    },
    /** Continuous sounds, called every frame with the player's state. */
    update(car, active) {
      if (!ctx || !engine) return;
      const t = ctx.currentTime;
      const ratio = clamp(car.speed / car.model.top, 0, 1.1);
      const gears = 5;
      const g = Math.min(gears - 1, Math.floor(ratio * gears));
      const within = ratio * gears - g;
      const rpm = 0.25 + within * 0.75;
      const freq = 52 + rpm * 120 + g * 14;
      engine.saw.frequency.setTargetAtTime(freq, t, 0.04);
      engine.sub.frequency.setTargetAtTime(freq / 2, t, 0.04);
      engine.lp.frequency.setTargetAtTime(500 + rpm * 1500 + car.throttle * 600, t, 0.05);
      engine.gain.gain.setTargetAtTime(active ? 0.07 + car.throttle * 0.07 + ratio * 0.03 : 0, t, 0.08);
      const sliding = active ? clamp(car.drift * 1 + (car.surface === 'sand' ? 0.35 : 0), 0, 1) : 0;
      skid.gain.gain.setTargetAtTime(sliding * 0.16, t, 0.04);
      skid.bp.frequency.setTargetAtTime(car.surface === 'sand' ? 700 : 1700 + car.slip * 3, t, 0.08);
      scheduleMusic();
    },
    beep(go) {
      tone(go ? 880 : 440, go ? 0.5 : 0.18, 'square', 0.12);
    },
    checkpoint(best) {
      tone(660, 0.12, 'square', 0.1);
      tone(880, 0.12, 'square', 0.1, 0.1);
      if (best) tone(1320, 0.3, 'square', 0.1, 0.2);
    },
    thump(power) {
      noiseBurst(0.22, 420, 0.25 * power + 0.1);
      tone(70, 0.18, 'sine', 0.3 * power);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.14, i * 0.14));
    },
  };
}

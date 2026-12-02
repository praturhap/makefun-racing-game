// Short-lived visual bits: dust and tyre smoke behind drifting cars, sparks off the wall and
// confetti at the flag. World particles live in track coordinates, confetti in screen space.
import { clamp } from './mathx.js';

// Caps keep a long drift or a pile-up from slowing the frame rate.
const MAX_WORLD = 700;
const MAX_CONFETTI = 260;
const CONFETTI_COLORS = ['#ff3b30', '#ffd23f', '#19c3ff', '#2ee59d', '#c45bff', '#ffffff', '#ff8a00'];

export function makeParticles(rng) {
  const world = [];
  const confetti = [];

  function emit(kind, x, y, vx, vy, life, size, color) {
    if (world.length >= MAX_WORLD) world.shift();
    world.push({ kind, x, y, vx, vy, life, max: life, size, color });
  }

  return {
    world,
    confetti,

    /** Tyre smoke / sand spray under a sliding or off-road car. */
    dust(x, y, vx, vy, sandy, amount) {
      const count = Math.ceil(amount);
      for (let k = 0; k < count; k += 1) {
        const life = 0.45 + rng() * 0.4;
        emit('dust', x + (rng() - 0.5) * 10, y + (rng() - 0.5) * 10, vx * 0.15 + (rng() - 0.5) * 60, vy * 0.15 + (rng() - 0.5) * 60, life, 6 + rng() * 7, sandy ? '#e2c27d' : '#f4f1ee');
      }
    },

    /** Orange sparks thrown out when a car scrapes the tyre wall. */
    sparks(x, y, nx, ny, power) {
      const count = Math.ceil(6 + power * 10);
      for (let k = 0; k < count; k += 1) {
        const speed = 120 + rng() * 260 * power;
        const spread = (rng() - 0.5) * 2.2;
        const dx = -nx * Math.cos(spread) + ny * Math.sin(spread);
        const dy = -ny * Math.cos(spread) - nx * Math.sin(spread);
        emit('spark', x, y, dx * speed, dy * speed, 0.25 + rng() * 0.25, 2 + rng() * 2, rng() < 0.5 ? '#ffd23f' : '#ff7a1a');
      }
    },

    /** A burst of flag confetti raining from the top of the screen. */
    burst(width, count) {
      for (let k = 0; k < count && confetti.length < MAX_CONFETTI; k += 1) {
        confetti.push({
          x: rng() * width,
          y: -20 - rng() * 400,
          vx: (rng() - 0.5) * 90,
          vy: 120 + rng() * 220,
          spin: rng() * 6.28,
          spinSpeed: (rng() - 0.5) * 12,
          w: 6 + rng() * 8,
          h: 4 + rng() * 6,
          color: CONFETTI_COLORS[Math.floor(rng() * CONFETTI_COLORS.length)],
          sway: rng() * 6.28,
        });
      }
    },

    step(dt, screenHeight) {
      for (let i = world.length - 1; i >= 0; i -= 1) {
        const p = world[i];
        p.life -= dt;
        if (p.life <= 0) {
          world.splice(i, 1);
          continue;
        }
        const drag = p.kind === 'spark' ? 1.5 : 3.2;
        p.vx -= p.vx * drag * dt;
        p.vy -= p.vy * drag * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'dust') p.size += 14 * dt;
      }
      for (let i = confetti.length - 1; i >= 0; i -= 1) {
        const c = confetti[i];
        c.sway += dt * 3;
        c.x += (c.vx + Math.sin(c.sway) * 60) * dt;
        c.y += c.vy * dt;
        c.spin += c.spinSpeed * dt;
        if (c.y > screenHeight + 30) confetti.splice(i, 1);
      }
    },

    /** Opacity 0..1 of a world particle. */
    alpha(p) {
      return clamp(p.life / p.max, 0, 1);
    },
  };
}

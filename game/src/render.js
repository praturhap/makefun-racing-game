// Scene renderer: camera that leads the player's car, the painted world, particles, cars, and the
// speed effects (rushing wind streaks, zoom-out, vignette) that make speed visible on screen.
import { WORLD } from './config.js';
import { clamp } from './mathx.js';
import { drawCar } from './carArt.js';

export function makeCamera() {
  return { x: 0, y: 0, zoom: 1, ready: false };
}

/** Ease the camera toward a point ahead of the player; `snap` jumps there at once. */
export function updateCamera(cam, car, viewH, dt, snap) {
  const ratio = clamp(car.speed / 600, 0, 1);
  const tx = car.x + car.vx * 0.5;
  const ty = car.y + car.vy * 0.5;
  const tz = (viewH / 800) * (1 - 0.17 * ratio);
  if (snap || !cam.ready) {
    cam.x = tx;
    cam.y = ty;
    cam.zoom = tz;
    cam.ready = true;
    return;
  }
  const k = 1 - Math.exp(-dt * 4.5);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  cam.zoom += (tz - cam.zoom) * (1 - Math.exp(-dt * 2));
}

function drawParticles(ctx, particles) {
  for (const p of particles.world) {
    const a = particles.alpha(p);
    ctx.globalAlpha = p.kind === 'spark' ? a : a * 0.45;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Wind streaks only appear above ~220 units/s so slow corners stay calm and readable.
/** Streaks aligned with the car's motion, whizzing past the screen: the faster, the longer. */
function drawSpeedLines(ctx, W, H, car, time) {
  const ratio = clamp((car.speed - 220) / 380, 0, 1);
  if (ratio <= 0) return;
  const dir = Math.atan2(car.vy, car.vx);
  const dx = Math.cos(dir);
  const dy = Math.sin(dir);
  const span = Math.hypot(W, H);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i += 1) {
    const h1 = Math.sin(i * 12.9898) * 43758.5453;
    const h2 = Math.sin(i * 78.233) * 12345.6789;
    const u = h1 - Math.floor(h1);
    const v = h2 - Math.floor(h2);
    const along = (((time * (0.9 + u) * 1.4 + v) % 1) + 1) % 1;
    const px = W / 2 + (u - 0.5) * W * 1.1 - dx * (along - 0.5) * span;
    const py = H / 2 + (v - 0.5) * H * 1.1 - dy * (along - 0.5) * span;
    const len = 50 + ratio * 150;
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + ratio * 0.17})`;
    ctx.lineWidth = 2 + u * 2.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - dx * len, py - dy * len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVignette(ctx, W, H, ratio) {
  const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.0);
  g.addColorStop(0, 'rgba(20,10,40,0)');
  g.addColorStop(1, `rgba(20,10,40,${0.35 + ratio * 0.2})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

/** Pulsing marker over the player's car so it never gets lost in the pack. */
function drawPlayerMarker(ctx, car, time) {
  const bob = Math.sin(time * 6) * 2;
  ctx.save();
  ctx.translate(car.x, car.y - 38 + bob);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(10,10,30,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-9, -6);
  ctx.lineTo(9, -6);
  ctx.lineTo(0, 7);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, W, H, view) {
  const { race, cam, world, time } = view;
  const player = race.player;
  const shakeX = Math.sin(time * 90) * race.shake * 7;
  const shakeY = Math.cos(time * 77) * race.shake * 7;
  const half = { w: W / 2 / cam.zoom, h: H / 2 / cam.zoom };
  const cx = clamp(cam.x, half.w, WORLD.width - half.w);
  const cy = clamp(cam.y, half.h, WORLD.height - half.h);

  ctx.save();
  ctx.setTransform(cam.zoom, 0, 0, cam.zoom, W / 2 - cx * cam.zoom + shakeX, H / 2 - cy * cam.zoom + shakeY);
  ctx.fillStyle = '#1e6b45';
  ctx.fillRect(-50, -50, WORLD.width + 100, WORLD.height + 100);
  ctx.drawImage(world.canvas, 0, 0);

  // Draw the back of the pack first so the front runners and the player sit on top.
  const order = [...race.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0) || a.y - b.y);
  drawParticles(ctx, race.particles);
  for (const car of order) {
    drawCar(ctx, car, car.x, car.y, car.a, 1, { braking: car.braking > 0.3 && car.speed > 20 });
  }
  if (view.showMarker !== false) drawPlayerMarker(ctx, player, time);
  ctx.restore();

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const ratio = clamp(player.speed / 600, 0, 1);
  drawSpeedLines(ctx, W, H, player, time);
  drawVignette(ctx, W, H, ratio);
}

// Full-screen overlays: the title / car-select menu and the post-race results card.
// Each draw function returns the clickable rectangles it drew so the mouse handler in main.js can
// hit-test them without knowing any layout.
import { CAR_MODELS, GAME_NAME, LAPS, PLAYER_CHOICES, TRACK_NAME } from './config.js';
import { formatTime } from './mathx.js';
import { drawCar } from './carArt.js';
import { panel, text } from './hud.js';

function button(ctx, label, x, y, w, h, hot, color) {
  ctx.fillStyle = hot ? '#ffffff' : color;
  ctx.shadowColor = color;
  ctx.shadowBlur = hot ? 24 : 10;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  text(ctx, label, x + w / 2, y + h / 2 + 10, 28, hot ? '#1a1030' : '#1a1030', 'center', '900');
  return { x, y, w, h };
}

function statBar(ctx, label, value, x, y, w, color) {
  text(ctx, label, x, y + 10, 13, '#b7b2ee', 'left', '700');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x + 62, y, w, 10);
  ctx.fillStyle = color;
  ctx.fillRect(x + 62, y, w * value, 10);
}

/** Title screen with three selectable cars. Returns { cards: [rect], start: rect }. */
export function drawMenu(ctx, W, H, menu, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(40,12,70,0.86)');
  g.addColorStop(0.55, 'rgba(120,40,80,0.62)');
  g.addColorStop(1, 'rgba(255,120,50,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Setting sun behind the title.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(W / 2, 170, 92, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,40,80,0.9)';
  for (let k = 0; k < 4; k += 1) ctx.fillRect(W / 2 - 100, 134 + k * 11, 200, 3 + k);

  text(ctx, GAME_NAME, W / 2 + 4, 208, 92, 'rgba(0,0,0,0.45)', 'center', '900');
  text(ctx, GAME_NAME, W / 2, 204, 92, '#fff5e1', 'center', '900');
  text(ctx, `${TRACK_NAME}  ·  ${LAPS} LAPS  ·  6 CARS`, W / 2, 246, 22, '#ffd9a8', 'center', '700');

  const cards = [];
  const cw = 210;
  const ch = 200;
  const gap = 26;
  const x0 = W / 2 - (cw * 3 + gap * 2) / 2;
  PLAYER_CHOICES.forEach((index, k) => {
    const model = CAR_MODELS[index];
    const x = x0 + k * (cw + gap);
    const y = 282;
    const selected = menu.sel === k;
    ctx.fillStyle = selected ? 'rgba(255,255,255,0.22)' : 'rgba(12,10,34,0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, cw, ch, 16);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = model.color;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    drawCar(ctx, { model }, x + cw / 2, y + 44, -0.2 + Math.sin(time * 1.5 + k) * 0.05, 1.7, { noShadow: true });
    text(ctx, model.name, x + cw / 2, y + 116, 26, '#ffffff', 'center', '900');
    statBar(ctx, 'SPEED', (model.top - 500) / 130, x + 18, y + 132, 110, '#ff6a3d');
    statBar(ctx, 'GRIP', (model.grip - 900) / 480, x + 18, y + 152, 110, '#2ee59d');
    statBar(ctx, 'LAUNCH', (model.accel - 450) / 250, x + 18, y + 172, 110, '#19c3ff');
    cards.push({ x, y, w: cw, h: ch });
  });

  const start = button(ctx, 'START RACE', W / 2 - 150, 508, 300, 64, menu.hover === 'start', '#ffb300');
  text(ctx, 'ENTER / CLICK to race  ·  ← → pick a car', W / 2, 604, 18, '#ffe9cc', 'center', '700');
  text(ctx, 'W/↑ gas  ·  S/↓ brake  ·  A D steer  ·  SPACE handbrake drift  ·  R restart  ·  M mute', W / 2, 632, 16, '#d8c8ff', 'center', '600');
  text(ctx, 'Brake early: corners punish late braking.', W / 2, 660, 16, '#ffd23f', 'center', '700');
  return { cards, start };
}

/** Results card shown after the player crosses the line. Returns { again, menu } rects. */
export function drawResults(ctx, W, H, race, hover) {
  ctx.fillStyle = 'rgba(10,6,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  const w = 560;
  const h = 520;
  const x = W / 2 - w / 2;
  const y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, '#ffb300');
  const p = race.player;
  const standings = race.standings();
  const place = standings.indexOf(p) + 1;
  const headline = place === 1 ? 'VICTORY!' : place <= 3 ? 'PODIUM!' : 'FINISHED';
  text(ctx, headline, W / 2, y + 66, 58, place === 1 ? '#ffd23f' : '#ffffff', 'center', '900');
  text(ctx, `P${place} of ${race.cars.length}`, W / 2, y + 108, 30, '#ffcf6b', 'center');
  standings.forEach((car, i) => {
    const ry = y + 150 + i * 32;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 24, ry - 22, w - 48, 30);
    }
    text(ctx, String(i + 1), x + 50, ry, 20, '#c9c4ff', 'center');
    ctx.fillStyle = car.model.color;
    ctx.beginPath();
    ctx.roundRect(x + 74, ry - 15, 18, 18, 5);
    ctx.fill();
    text(ctx, car.model.name, x + 104, ry, 20, '#ffffff');
    text(ctx, car.finished ? formatTime(car.finishTime) : 'racing…', x + w - 40, ry, 20, car.finished ? '#ffffff' : '#9d98d8', 'right', '700');
  });
  text(ctx, `TOTAL ${formatTime(p.finishTime)}`, x + 40, y + 372, 24, '#ffffff');
  text(ctx, `BEST LAP ${formatTime(p.bestLap)}`, x + w - 40, y + 372, 24, '#ffd23f', 'right');
  const again = button(ctx, 'RACE AGAIN (R)', x + 40, y + h - 98, 230, 58, hover === 'again', '#ffb300');
  const menu = button(ctx, 'MENU (ESC)', x + w - 270, y + h - 98, 230, 58, hover === 'menu', '#19c3ff');
  return { again, menu };
}

/** Confetti pieces, drawn in screen space over everything. */
export function drawConfetti(ctx, particles) {
  for (const c of particles.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.spin);
    ctx.scale(1, Math.cos(c.spin * 1.7));
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }
}

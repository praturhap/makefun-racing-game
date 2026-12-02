// In-race heads-up display, drawn in a logical 720-pixel-tall space: lap and position, standings
// tower, minimap, speedometer, lap times and the 3-2-1-GO start lights. Everything hugs the
// screen corners so the road in the middle stays clear.
import { KMH_PER_UNIT, LAPS } from './config.js';
import { clamp, formatTime } from './mathx.js';

const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export function text(ctx, str, x, y, size, color, align = 'left', weight = '800') {
  ctx.font = `italic ${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function panel(ctx, x, y, w, h, accent) {
  ctx.fillStyle = 'rgba(12,10,34,0.74)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  if (accent) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(x, y + 8, 5, h - 16, 3);
    ctx.fill();
  }
}

function ordinal(n) {
  return n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH';
}

/** Banner shown from the moment the player takes the flag until the results card appears. */
function drawFinishBanner(ctx, race, W) {
  const p = race.player;
  const place = race.standings().indexOf(p) + 1;
  const w = 520;
  const x = W / 2 - w / 2;
  ctx.fillStyle = 'rgba(12,10,34,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, 84, w, 128, 18);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(x + 20, 92, w - 40, 5);
  text(ctx, 'CHEQUERED FLAG!', W / 2, 156, 56, '#ffffff', 'center', '900');
  text(ctx, `${place}${ordinal(place)} PLACE  ·  ${formatTime(p.finishTime)}`, W / 2, 192, 26, '#ffd23f', 'center');
}

function drawLapAndPosition(ctx, race) {
  const p = race.player;
  const lap = clamp(p.laps + 1, 1, LAPS);
  panel(ctx, 16, 16, 232, 112, '#ffb300');
  text(ctx, 'LAP', 34, 46, 18, '#ffcf6b');
  text(ctx, `${lap}/${LAPS}`, 84, 50, 40, '#ffffff');
  text(ctx, 'POS', 34, 100, 18, '#ffcf6b');
  text(ctx, `${p.place}`, 84, 108, 56, p.place === 1 ? '#ffd23f' : '#ffffff');
  text(ctx, `/${race.cars.length}`, 124, 106, 28, '#c9c4ff');
}

function drawStandings(ctx, race) {
  const rows = race.standings();
  const leader = rows[0];
  panel(ctx, 16, 138, 232, 14 + rows.length * 26, null);
  rows.forEach((car, i) => {
    const y = 160 + i * 26;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(22, y - 17, 220, 24);
    }
    text(ctx, String(i + 1), 40, y, 16, '#c9c4ff', 'center');
    ctx.fillStyle = car.model.color;
    ctx.beginPath();
    ctx.roundRect(54, y - 12, 14, 14, 4);
    ctx.fill();
    text(ctx, car.model.name, 76, y, 16, car.isPlayer ? '#ffffff' : '#e4e0ff');
    const gap = car === leader ? '' : car.finished ? '' : `+${((leader.dist - car.dist) / 230).toFixed(1)}s`;
    text(ctx, i === 0 ? 'LEADER' : gap, 234, y, 14, '#9d98d8', 'right', '700');
  });
}

function drawMinimap(ctx, race, mini, W) {
  const w = 252;
  const h = 188;
  const x0 = W - w - 16;
  const y0 = 16;
  panel(ctx, x0, y0, w, h, null);
  ctx.save();
  ctx.translate(x0, y0);
  ctx.lineJoin = 'round';
  const { pts, scale, ox, oy } = mini;
  const trace = () => {
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(ox + px * scale, oy + py * scale) : ctx.lineTo(ox + px * scale, oy + py * scale)));
    ctx.closePath();
  };
  trace();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 12;
  ctx.stroke();
  trace();
  ctx.strokeStyle = '#ffe3a6';
  ctx.lineWidth = 7;
  ctx.stroke();
  trace();
  ctx.strokeStyle = '#ff6a3d';
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Start line tick.
  const [sx, sy] = pts[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + sx * scale - 2, oy + sy * scale - 9, 4, 18);
  for (const car of race.cars) {
    const px = ox + (car.x - mini.minX) * scale;
    const py = oy + (car.y - mini.minY) * scale;
    ctx.fillStyle = car.model.color;
    ctx.strokeStyle = '#0c0a22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, car.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawSpeedometer(ctx, race, W, H) {
  const p = race.player;
  const kmh = Math.round(p.speed * KMH_PER_UNIT);
  const ratio = clamp(p.speed / 620, 0, 1);
  const w = 262;
  const h = 112;
  const x0 = W - w - 16;
  const y0 = H - h - 16;
  panel(ctx, x0, y0, w, h, '#19c3ff');
  text(ctx, String(kmh), x0 + 170, y0 + 66, 62, '#ffffff', 'right');
  text(ctx, 'KM/H', x0 + 180, y0 + 66, 22, '#8fe4ff');
  // Segmented rev bar, green to red.
  const segs = 22;
  for (let i = 0; i < segs; i += 1) {
    const on = i / segs < ratio;
    const hue = 140 - (i / segs) * 140;
    ctx.fillStyle = on ? `hsl(${hue},95%,55%)` : 'rgba(255,255,255,0.12)';
    ctx.fillRect(x0 + 22 + i * 10.4, y0 + 82, 8, 16);
  }
}

function drawLapTimes(ctx, race, H) {
  const p = race.player;
  const last = p.lapTimes.length ? p.lapTimes[p.lapTimes.length - 1] : null;
  const current = p.laps >= 0 ? race.time - p.lapStart : 0;
  const w = 232;
  const h = 112;
  const y0 = H - h - 16;
  panel(ctx, 16, y0, w, h, '#2ee59d');
  text(ctx, 'TIME', 34, y0 + 32, 16, '#9bf0cd');
  text(ctx, formatTime(Math.max(0, current)), 232, y0 + 32, 22, '#ffffff', 'right');
  text(ctx, 'LAST', 34, y0 + 63, 16, '#9bf0cd');
  text(ctx, formatTime(last), 232, y0 + 63, 22, '#ffffff', 'right');
  text(ctx, 'BEST', 34, y0 + 94, 16, '#ffd23f');
  text(ctx, formatTime(p.bestLap), 232, y0 + 94, 22, '#ffd23f', 'right');
}

function drawStartLights(ctx, race, W, H) {
  const label = race.countdownLabel();
  if (label === null) return;
  const cx = W / 2;
  const cy = 112;
  ctx.fillStyle = 'rgba(12,10,34,0.8)';
  ctx.beginPath();
  ctx.roundRect(cx - 130, 16, 260, 196, 18);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const lit = label === 0 ? true : 3 - label >= i;
    ctx.fillStyle = label === 0 ? '#2ee59d' : lit ? '#ff2a2a' : '#3a2230';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = lit ? 22 : 0;
    ctx.beginPath();
    ctx.arc(cx - 66 + i * 66, 56, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  text(ctx, label === 0 ? 'GO!' : String(label), cx, cy + 82, 96, label === 0 ? '#7dffc4' : '#ffffff', 'center', '900');
  text(ctx, label === 0 ? 'FLOOR IT' : 'GET READY', cx, cy + 98 + 0, 17, label === 0 ? '#7dffc4' : '#ffd0d0', 'center');
}

function drawToast(ctx, toast, W) {
  if (!toast || toast.life <= 0) return;
  const a = clamp(toast.life / 0.5, 0, 1);
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(12,10,34,0.8)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 190, 196, 380, 62, 14);
  ctx.fill();
  text(ctx, toast.title, W / 2, 226, 26, toast.color, 'center');
  text(ctx, toast.sub, W / 2, 249, 16, '#d8d4ff', 'center', '700');
  ctx.globalAlpha = 1;
}

/** Build the minimap geometry once for a track. */
export function makeMinimap(track) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < track.n; i += 1) {
    minX = Math.min(minX, track.x[i]);
    maxX = Math.max(maxX, track.x[i]);
    minY = Math.min(minY, track.y[i]);
    maxY = Math.max(maxY, track.y[i]);
  }
  const scale = Math.min((252 - 44) / (maxX - minX), (188 - 40) / (maxY - minY));
  const ox = (252 - (maxX - minX) * scale) / 2;
  const oy = (188 - (maxY - minY) * scale) / 2;
  const pts = [];
  for (let i = 0; i < track.n; i += 6) pts.push([track.x[i] - minX, track.y[i] - minY]);
  return { pts, scale, ox, oy, minX, minY };
}

/** Draw the whole HUD. `W` is the logical width at 720 logical pixels tall. */
export function drawHud(ctx, race, mini, toast, W, H) {
  drawLapAndPosition(ctx, race);
  drawStandings(ctx, race);
  drawMinimap(ctx, race, mini, W);
  drawSpeedometer(ctx, race, W, H);
  drawLapTimes(ctx, race, H);
  drawStartLights(ctx, race, W, H);
  if (race.state === 'finished') drawFinishBanner(ctx, race, W);
  else drawToast(ctx, toast, W);
  if (race.time > -1 && race.time < 6) {
    ctx.globalAlpha = clamp(6 - race.time, 0, 1) * 0.9;
    text(ctx, 'W/↑ GAS   S/↓ BRAKE   A D / ← → STEER   SPACE DRIFT   R RESTART   M MUTE', W / 2, H - 18, 15, '#ffffff', 'center', '700');
    ctx.globalAlpha = 1;
  }
}

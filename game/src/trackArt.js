// Paints the whole coastal circuit once into an offscreen canvas: grass, beach and sea, sand
// run-off, red-white kerbs, asphalt, the chequered start line, tyre walls and roadside scenery.
// Per-frame drawing then just blits a window of this canvas. Tyre marks are stamped back onto it.
import { KERB_HALF, ROAD_HALF, WALL_HALF, WORLD } from './config.js';
import { makeRng } from './mathx.js';

const SHORE_Y = 2020;

function loopPath(ctx, track, offset) {
  const { n, x, y, nx, ny } = track;
  ctx.beginPath();
  for (let i = 0; i <= n; i += 1) {
    const k = i % n;
    const px = x[k] + nx[k] * offset;
    const py = y[k] + ny[k] * offset;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function strokeLoop(ctx, track, offset, width, color, dash) {
  loopPath(ctx, track, offset);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.setLineDash(dash || []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function paintGround(ctx, rng) {
  const { width, height } = WORLD;
  const g = ctx.createLinearGradient(0, 0, width, height);
  g.addColorStop(0, '#2c8a4f');
  g.addColorStop(1, '#23744a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  // Soft mottling so the ground reads as moving when the camera flies over it.
  for (let i = 0; i < 900; i += 1) {
    const x = rng() * width;
    const y = rng() * SHORE_Y;
    const r = 30 + rng() * 120;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(160,230,110,0.07)' : 'rgba(10,70,60,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mown stripes, diagonal, very faint.
  ctx.save();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#ffffff';
  for (let x = -height; x < width; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 60, 0);
    ctx.lineTo(x + 60 + height, height);
    ctx.lineTo(x + height, height);
    ctx.fill();
  }
  ctx.restore();
}

function paintSea(ctx, rng) {
  const { width, height } = WORLD;
  const shore = (x) => SHORE_Y + Math.sin(x / 170) * 16 + Math.sin(x / 61) * 5;
  // Beach strip
  ctx.fillStyle = '#f0d49a';
  ctx.beginPath();
  ctx.moveTo(0, shore(0) - 60);
  for (let x = 0; x <= width; x += 20) ctx.lineTo(x, shore(x) - 52 + Math.sin(x / 90) * 10);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();
  // Water
  const w = ctx.createLinearGradient(0, SHORE_Y, 0, height);
  w.addColorStop(0, '#2aa6c9');
  w.addColorStop(0.35, '#1767b3');
  w.addColorStop(1, '#10357a');
  ctx.fillStyle = w;
  ctx.beginPath();
  ctx.moveTo(0, shore(0));
  for (let x = 0; x <= width; x += 10) ctx.lineTo(x, shore(x));
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();
  // Foam line and sun glitter.
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 10) {
    if (x === 0) ctx.moveTo(x, shore(x));
    else ctx.lineTo(x, shore(x));
  }
  ctx.stroke();
  for (let i = 0; i < 160; i += 1) {
    const x = rng() * width;
    const y = SHORE_Y + 30 + rng() * (height - SHORE_Y - 30);
    const len = 20 + rng() * 60;
    ctx.strokeStyle = rng() < 0.4 ? 'rgba(255,200,120,0.55)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + Math.sin(x) * 3);
    ctx.stroke();
  }
}

function paintStartLine(ctx, track) {
  const i = 0;
  ctx.save();
  ctx.translate(track.x[i], track.y[i]);
  ctx.rotate(track.ang[i]);
  const cell = 14;
  const cols = Math.floor((ROAD_HALF * 2) / cell);
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111118';
      ctx.fillRect(-cell * 1.5 + r * cell, -ROAD_HALF + c * cell + (ROAD_HALF * 2 - cols * cell) / 2, cell, cell);
    }
  }
  // Gantry: shadow, banner bar and two pillars straddling the road.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-60 + 10, -WALL_HALF + 8, 12, WALL_HALF * 2);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(-60, -WALL_HALF, 12, WALL_HALF * 2);
  ctx.fillStyle = '#d6322b';
  for (let k = 0; k < WALL_HALF * 2; k += 24) ctx.fillRect(-60, -WALL_HALF + k, 12, 12);
  ctx.fillStyle = '#1c1c28';
  ctx.fillRect(-66, -WALL_HALF - 12, 24, 24);
  ctx.fillRect(-66, WALL_HALF - 12, 24, 24);
  ctx.restore();
}

function paintGrandstand(ctx, track) {
  // A striped grandstand on the infield side of the start straight (left of travel is -y here).
  const i = track.indexAt(330);
  const side = -1;
  const cx = track.x[i] + track.nx[i] * side * (WALL_HALF + 70);
  const cy = track.y[i] + track.ny[i] * side * (WALL_HALF + 70);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(track.ang[i]);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-230 + 10, -34 + 12, 460, 68);
  const rows = ['#e9edf5', '#c4cbe0', '#e9edf5', '#c4cbe0'];
  rows.forEach((c, r) => {
    ctx.fillStyle = c;
    ctx.fillRect(-230, -34 + r * 17, 460, 17);
  });
  const palette = ['#ff3b30', '#ffd23f', '#19c3ff', '#2ee59d', '#c45bff', '#ff8a00'];
  const rng = makeRng(77);
  for (let k = 0; k < 130; k += 1) {
    ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
    ctx.beginPath();
    ctx.arc(-220 + rng() * 440, -26 + rng() * 52, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#d6322b';
  ctx.fillRect(-230, 34, 460, 10);
  ctx.restore();
}

function paintPalm(ctx, x, y, rng) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 14, y + 16, 34, 14, 0.4, 0, Math.PI * 2);
  ctx.fill();
  const leaves = 8;
  const base = rng() * 6.28;
  for (let k = 0; k < leaves; k += 1) {
    const a = base + (k / leaves) * Math.PI * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = k % 2 ? '#1c6b35' : '#2a8c41';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(22, -12, 46, 0);
    ctx.quadraticCurveTo(22, 12, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#6b4a2b';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
}

function paintParasol(ctx, x, y, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x + 8, y + 10, 26, 18, 0.4, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 8; k += 1) {
    ctx.fillStyle = k % 2 ? color : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, 24, (k / 8) * Math.PI * 2, ((k + 1) / 8) * Math.PI * 2);
    ctx.fill();
  }
}

function paintScenery(ctx, track, rng) {
  const keepOut = WALL_HALF + 44;
  const farEnough = (x, y) => Math.abs(track.nearest(x, y).off) > keepOut;
  const parasolColors = ['#ff3b30', '#19c3ff', '#ffd23f', '#c45bff'];
  for (let tries = 0, placed = 0; tries < 2600 && placed < 190; tries += 1) {
    const x = 40 + rng() * (WORLD.width - 80);
    const y = 40 + rng() * (WORLD.height - 80);
    if (y > SHORE_Y - 30) continue;
    if (!farEnough(x, y)) continue;
    const roll = rng();
    if (roll < 0.55) paintPalm(ctx, x, y, rng);
    else if (roll < 0.8) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(x + 6, y + 8, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e7a3e';
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#36a355';
      ctx.beginPath();
      ctx.arc(x - 5, y - 5, 9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(x + 7, y + 8, 22, 15, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a8f9c';
      ctx.beginPath();
      ctx.ellipse(x, y, 22, 15, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b9bfcc';
      ctx.beginPath();
      ctx.ellipse(x - 5, y - 4, 10, 6, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    placed += 1;
  }
  // Beach parasols along the shore, clear of the south wall.
  for (let k = 0; k < 26; k += 1) {
    const x = 120 + k * 118 + rng() * 40;
    const y = SHORE_Y - 22 + rng() * 10;
    if (Math.abs(track.nearest(x, y).off) > keepOut) paintParasol(ctx, x, y, parasolColors[k % parasolColors.length]);
  }
}

function paintSunset(ctx) {
  const { width, height } = WORLD;
  const g = ctx.createLinearGradient(0, 0, width, height);
  g.addColorStop(0, 'rgba(255,150,70,0.20)');
  g.addColorStop(0.55, 'rgba(255,90,120,0.07)');
  g.addColorStop(1, 'rgba(90,50,170,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}

/** Build the finished world canvas. */
export function paintWorld(track) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const ctx = canvas.getContext('2d');
  const rng = makeRng(2026);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';

  paintGround(ctx, rng);
  paintSea(ctx, rng);
  paintGrandstand(ctx, track);
  paintScenery(ctx, track, rng);

  // Sand run-off, tyre wall shadow, kerbs, asphalt.
  strokeLoop(ctx, track, 0, WALL_HALF * 2 + 14, 'rgba(0,0,0,0.22)');
  strokeLoop(ctx, track, 0, WALL_HALF * 2, '#e9cd8e');
  strokeLoop(ctx, track, 0, WALL_HALF * 2 - 30, '#dcbf7e');
  for (const side of [-1, 1]) {
    const off = side * (ROAD_HALF + (KERB_HALF - ROAD_HALF) / 2);
    strokeLoop(ctx, track, off, KERB_HALF - ROAD_HALF, '#ffffff');
    strokeLoop(ctx, track, off, KERB_HALF - ROAD_HALF, '#d6322b', [18, 18]);
  }
  strokeLoop(ctx, track, 0, ROAD_HALF * 2, '#363a46');
  strokeLoop(ctx, track, 0, ROAD_HALF * 2 - 14, '#3f4452');
  for (const side of [-1, 1]) strokeLoop(ctx, track, side * (ROAD_HALF - 5), 3, 'rgba(255,255,255,0.8)');
  strokeLoop(ctx, track, 0, 3, 'rgba(255,255,255,0.28)', [22, 30]);
  paintStartLine(ctx, track);
  for (const side of [-1, 1]) {
    strokeLoop(ctx, track, side * WALL_HALF, 9, '#f4f6ff');
    strokeLoop(ctx, track, side * WALL_HALF, 9, '#1c4fd6', [26, 26]);
  }
  paintSunset(ctx);
  return { canvas, ctx };
}

/** Stamp a short tyre mark segment onto the painted world. */
export function stampSkid(world, x0, y0, x1, y1, alpha) {
  const ctx = world.ctx;
  ctx.strokeStyle = `rgba(12,12,18,${alpha})`;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

// Entry point: owns the canvas, the fixed-step loop and the screen flow (menu -> countdown ->
// race -> results -> restart). Physics, AI, drawing and sound live in their own modules.
import { CAR_MODELS, LAPS, PLAYER_CHOICES, SIM_DT } from './config.js';
import { buildTrack } from './track.js';
import { paintWorld, stampSkid } from './trackArt.js';
import { createRace } from './race.js';
import { makeCamera, updateCamera, drawScene } from './render.js';
import { drawHud, makeMinimap } from './hud.js';
import { drawConfetti, drawMenu, drawResults } from './screens.js';
import { installKeyboard, readDriving } from './input.js';
import { createSound } from './audio.js';
import { formatTime } from './mathx.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const track = buildTrack();
const world = paintWorld(track);
const mini = makeMinimap(track);
const sound = createSound();

const app = {
  screen: 'menu',
  menu: { sel: 0, hover: null },
  race: null,
  cam: makeCamera(),
  toast: null,
  hits: null,
  resultsHover: null,
  time: 0,
  lastLabel: null,
  seedCounter: 1,
};

function newRace(seed, modelIndex, auto) {
  return createRace(track, { seed, playerModel: modelIndex, autoPlayer: auto });
}

/** A silent attract-mode race behind the menu: the player's car is driven by the AI. */
function startDemo() {
  app.race = newRace(app.seedCounter++, PLAYER_CHOICES[app.menu.sel], true);
  app.race.time = 0;
  app.race.state = 'racing';
  app.cam.ready = false;
}

function startRace() {
  sound.ensure();
  sound.setMusic(true);
  app.race = newRace(((Date.now() / 1000) | 0) % 9973, PLAYER_CHOICES[app.menu.sel], false);
  app.screen = 'race';
  app.toast = null;
  app.lastLabel = null;
  app.cam.ready = false;
}

/** Leave tyre marks on the asphalt where a car is locked up or sliding. */
function stampSkids(race) {
  for (const car of race.cars) {
    const marking = (car.drift > 0.45 || (car.braking > 0.8 && car.speed > 260)) && car.surface !== 'sand';
    if (!marking) {
      car.rear = null;
      continue;
    }
    const cos = Math.cos(car.a);
    const sin = Math.sin(car.a);
    const left = [car.x - cos * 17 - sin * 11, car.y - sin * 17 + cos * 11];
    const right = [car.x - cos * 17 + sin * 11, car.y - sin * 17 - cos * 11];
    if (car.rear) {
      stampSkid(world, car.rear[0][0], car.rear[0][1], left[0], left[1], 0.3);
      stampSkid(world, car.rear[1][0], car.rear[1][1], right[0], right[1], 0.3);
    }
    car.rear = [left, right];
  }
}

function handleEvents(race) {
  for (const e of race.events) {
    if (e.type === 'lap') {
      const n = Math.min(race.player.laps, LAPS);
      app.toast = {
        title: e.best ? `LAP ${n} · NEW BEST!` : `LAP ${n} DONE`,
        sub: formatTime(e.lap),
        color: e.best ? '#ffd23f' : '#ffffff',
        life: 2.4,
      };
      sound.checkpoint(e.best);
      statusEl.textContent = `Lap ${n} of ${LAPS}: ${formatTime(e.lap)}`;
    } else if (e.type === 'finish') {
      race.particles.burst(1280, 220);
      sound.fanfare();
      statusEl.textContent = 'Finished the race';
    } else if (e.type === 'wall') sound.thump(e.power);
    else if (e.type === 'bump') sound.thump(e.power * 0.6);
  }
}

function simStep() {
  const race = app.race;
  const input = app.screen === 'menu' ? null : readDriving();
  race.step(SIM_DT, input);
  stampSkids(race);
  if (app.screen === 'menu') {
    if (race.player.finished) startDemo();
    return;
  }
  handleEvents(race);
  const label = race.countdownLabel();
  if (label !== app.lastLabel) {
    if (label !== null) sound.beep(label === 0);
    app.lastLabel = label;
  }
  if (app.screen === 'race' && race.state === 'finished' && race.time >= race.resultsAt) app.screen = 'results';
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(320, Math.floor(window.innerWidth * dpr));
  canvas.height = Math.max(240, Math.floor(window.innerHeight * dpr));
}

function render(frameDt, snap) {
  const W = canvas.width;
  const H = canvas.height;
  const race = app.race;
  updateCamera(app.cam, race.player, H, frameDt, snap);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawScene(ctx, W, H, { race, cam: app.cam, world, time: app.time, showMarker: app.screen !== 'menu' });
  const u = H / 720;
  const LW = W / u;
  ctx.setTransform(u, 0, 0, u, 0, 0);
  if (app.screen === 'menu') {
    app.hits = drawMenu(ctx, LW, 720, app.menu, app.time);
  } else {
    drawHud(ctx, race, mini, app.toast, LW, 720);
    drawConfetti(ctx, race.particles);
    if (app.screen === 'results') app.hits = drawResults(ctx, LW, 720, race, app.resultsHover);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

function pointerToLogical(e) {
  const rect = canvas.getBoundingClientRect();
  const lx = ((e.clientX - rect.left) / rect.width) * (canvas.width / (canvas.height / 720));
  const ly = ((e.clientY - rect.top) / rect.height) * 720;
  return [lx, ly];
}

const inside = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

function onPointerMove(e) {
  if (!app.hits) return;
  const [x, y] = pointerToLogical(e);
  if (app.screen === 'menu') {
    app.menu.hover = inside(app.hits.start, x, y) ? 'start' : null;
    app.hits.cards.forEach((card, k) => { if (inside(card, x, y)) app.menu.sel = k; });
  } else if (app.screen === 'results') {
    app.resultsHover = inside(app.hits.again, x, y) ? 'again' : inside(app.hits.menu, x, y) ? 'menu' : null;
  }
  canvas.style.cursor = app.menu.hover === 'start' || app.resultsHover ? 'pointer' : 'default';
}

function onPointerDown(e) {
  sound.ensure();
  if (!app.hits) return;
  const [x, y] = pointerToLogical(e);
  if (app.screen === 'menu') {
    if (inside(app.hits.start, x, y)) startRace();
    app.hits.cards.forEach((card, k) => { if (inside(card, x, y)) app.menu.sel = k; });
  } else if (app.screen === 'results') {
    if (inside(app.hits.again, x, y)) startRace();
    else if (inside(app.hits.menu, x, y)) goMenu();
  }
}

function goMenu() {
  app.screen = 'menu';
  app.hits = null;
  startDemo();
}

function onKey(code) {
  sound.ensure();
  if (code === 'KeyM') sound.toggleMute();
  if (app.screen === 'menu') {
    if (code === 'ArrowLeft' || code === 'KeyA') app.menu.sel = (app.menu.sel + PLAYER_CHOICES.length - 1) % PLAYER_CHOICES.length;
    if (code === 'ArrowRight' || code === 'KeyD') app.menu.sel = (app.menu.sel + 1) % PLAYER_CHOICES.length;
    if (code === 'Enter' || code === 'Space') startRace();
    return;
  }
  if (code === 'KeyR' || (app.screen === 'results' && code === 'Enter')) startRace();
  if (code === 'Escape') goMenu();
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  acc += dt;
  app.time += dt;
  while (acc >= SIM_DT) {
    simStep();
    acc -= SIM_DT;
  }
  if (app.toast) app.toast.life -= dt;
  sound.update(app.race.player, app.screen !== 'menu');
  render(dt, false);
  requestAnimationFrame(frame);
}

resize();
window.addEventListener('resize', resize);

if (shotName) {
  // Screenshot mode: stage the scene, draw one frame, flag readiness for the capture script.
  const seed = Number(params.get('seed')) || 1;
  const host = { newRace, afterStep: stampSkids, handleEvents };
  if (params.has('at')) host.at = Number(params.get('at'));
  if (params.has('after')) host.after = Number(params.get('after'));
  const staged = stageShot(shotName, seed, host);
  app.race = staged.race;
  app.screen = staged.screen;
  app.time = 3.1;
  render(0, true);
  if (staged.screen === 'results') render(0, true);
  window.__shotReady = true;
} else {
  installKeyboard(onKey);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  startDemo();
  requestAnimationFrame(frame);
}

statusEl.textContent = `Senja Circuit: ${CAR_MODELS.length} cars, ${LAPS} laps. Press Enter to race.`;

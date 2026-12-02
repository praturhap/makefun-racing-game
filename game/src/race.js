// The race itself: grid, countdown, laps, car-to-car contact, rubber banding and standings.
// `Race.step` advances everything by one fixed tick and records events (lap done, scrape, flag)
// for the sound and effects layers to react to. Nothing here touches the screen.
import { CAR_MODELS, COUNTDOWN_SECONDS, GRID_SLOT_FOR_PLAYER, LAPS, RUBBER } from './config.js';
import { CAR_RADIUS, makeCar, stepCar } from './car.js';
import { driveInput, makeDriver } from './ai.js';
import { clamp, makeRng } from './mathx.js';
import { makeParticles } from './particles.js';

const RIVAL_SKILL = [1.0, 0.97, 0.94, 0.91, 0.88];

/** Models the rivals drive: every model except the player's. */
function rivalModels(playerModel) {
  return CAR_MODELS.map((m, i) => i).filter((i) => i !== playerModel);
}

export function createRace(track, { seed = 1, playerModel = 0, autoPlayer = false } = {}) {
  const rng = makeRng(seed * 7919 + 13);
  const particles = makeParticles(makeRng(seed * 104729 + 5));
  const cars = [];
  const drivers = [];
  const rivals = rivalModels(playerModel);
  let rivalCursor = 0;
  for (let slot = 0; slot < CAR_MODELS.length; slot += 1) {
    const isPlayer = slot === GRID_SLOT_FOR_PLAYER;
    const model = CAR_MODELS[isPlayer ? playerModel : rivals[rivalCursor++]];
    const car = makeCar(model, slot, isPlayer);
    // Staggered two-wide grid behind the line (sample 0 sits on the start/finish line).
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const back = 70 + row * 66 + (side > 0 ? 28 : 0);
    const idx = track.indexAt(track.length - back);
    car.x = track.x[idx] + track.nx[idx] * side * 34;
    car.y = track.y[idx] + track.ny[idx] * side * 34;
    car.a = track.ang[idx];
    car.hint = idx;
    car.s = idx * track.step;
    car.dist = -back;
    car.laps = -1;
    cars.push(car);
    drivers.push(makeDriver(track, car, rng, isPlayer ? 1.0 : RIVAL_SKILL[slot - (slot > GRID_SLOT_FOR_PLAYER ? 1 : 0)]));
  }
  const player = cars[GRID_SLOT_FOR_PLAYER];

  const race = {
    track,
    cars,
    player,
    particles,
    drivers,
    autoPlayer,
    state: 'countdown',
    time: -COUNTDOWN_SECONDS,
    events: [],
    finishOrder: [],
    resultsAt: null,
    shake: 0,

    /** Countdown number to show (3, 2, 1), 0 for GO (first second of the race), else null. */
    countdownLabel() {
      if (race.time < 0) return Math.ceil(-race.time);
      if (race.time < 0.9) return 0;
      return null;
    },

    standings() {
      return [...cars].sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.dist - a.dist;
      });
    },

    /** Store each car's current race position (1 = leading) on the car itself. */
    refreshPlaces() {
      const order = race.standings();
      cars.forEach((c) => { c.place = order.indexOf(c) + 1; });
    },

    step(dt, playerInput) {
      race.events.length = 0;
      race.time += dt;
      if (race.state === 'countdown' && race.time >= 0) {
        race.state = 'racing';
        race.events.push({ type: 'go' });
      }
      const racing = race.state !== 'countdown';
      race.refreshPlaces();
      applyRubberBanding(cars, player);

      for (let i = 0; i < cars.length; i += 1) {
        const car = cars[i];
        let input = { throttle: 0, brake: car.speed > 3 ? 0.6 : 0, steer: 0, handbrake: false };
        if (racing) {
          const humanDrives = car.isPlayer && !autoPlayer && !car.finished;
          if (humanDrives) input = playerInput;
          else if (race.time > drivers[i].delay) input = driveInput(track, car, drivers[i], race.time);
          if (car.finished) input = { ...input, throttle: input.throttle * 0.55 };
        }
        const prevS = car.s;
        const ev = stepCar(car, input, dt, track);
        trackLaps(race, car, prevS);
        if (ev.wall > 0 && car.isPlayer) race.events.push({ type: 'wall', power: ev.wall });
        if (ev.wall > 0) {
          const q = track.nearest(car.x, car.y, car.hint);
          const sign = q.off > 0 ? 1 : -1;
          particles.sparks(car.x, car.y, track.nx[q.i] * sign, track.ny[q.i] * sign, ev.wall);
          if (car.isPlayer) race.shake = Math.max(race.shake, ev.wall);
        }
        emitTrail(particles, car, ev);
      }
      resolveContacts(cars, race);
      particles.step(dt, 720);
      race.shake = Math.max(0, race.shake - dt * 2.5);

      if (race.state === 'racing' && player.finished) {
        race.state = 'finished';
        race.resultsAt = race.time + 2.2;
      }
    },
  };
  race.refreshPlaces();
  return race;
}

/** Update lap counters from the car's progress along the loop and detect finish-line crossings. */
function trackLaps(race, car, prevS) {
  const L = race.track.length;
  let delta = car.s - prevS;
  if (delta > L / 2) delta -= L;
  if (delta < -L / 2) delta += L;
  car.dist += delta;
  const laps = Math.floor(car.dist / L);
  if (laps > car.laps) {
    car.laps = laps;
    if (laps === 0) {
      car.lapStart = race.time;
    } else if (!car.finished) {
      const lap = race.time - car.lapStart;
      car.lapTimes.push(lap);
      car.lapStart = race.time;
      if (car.bestLap === null || lap < car.bestLap) car.bestLap = lap;
      if (car.isPlayer) race.events.push({ type: 'lap', lap, best: lap === car.bestLap });
      if (laps >= LAPS) {
        car.finished = true;
        car.finishTime = race.time;
        race.finishOrder.push(car);
        if (car.isPlayer) race.events.push({ type: 'finish' });
      }
    }
  }
}

/** Dust when sliding or running over sand; smoke is heavier the harder the slide. */
function emitTrail(particles, car, ev) {
  const sandy = car.surface === 'sand';
  if (car.speed < 60) return;
  if (car.drift > 0.2 || (sandy && car.speed > 100) || ev.skid) {
    const back = -16;
    const bx = car.x + Math.cos(car.a) * back;
    const by = car.y + Math.sin(car.a) * back;
    const amount = sandy ? 0.6 : car.drift * 1.2 + (ev.skid ? 0.3 : 0);
    if (amount > 0) particles.dust(bx, by, car.vx, car.vy, sandy, amount);
  }
}

/** Keep the field close: the leader eases off a touch, cars far behind the player catch up. */
function applyRubberBanding(cars, player) {
  for (const car of cars) {
    if (car.isPlayer) {
      car.pace = 1;
      continue;
    }
    const gap = car.dist - player.dist;
    if (gap > 0) car.pace = 1 - clamp(gap / RUBBER.range, 0, 1) * RUBBER.slow;
    else car.pace = 1 + clamp(-gap / RUBBER.range, 0, 1) * RUBBER.tow;
  }
}

/** Soft circle-vs-circle shoving so cars bump and trade a little speed instead of overlapping. */
function resolveContacts(cars, race) {
  const min = CAR_RADIUS * 2;
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const j2 = -rel * 0.55;
        a.vx -= nx * j2;
        a.vy -= ny * j2;
        b.vx += nx * j2;
        b.vy += ny * j2;
        if ((a.isPlayer || b.isPlayer) && -rel > 40) race.events.push({ type: 'bump', power: clamp(-rel / 200, 0.1, 1) });
      }
    }
  }
}

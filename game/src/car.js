// One car's physics: an arcade model in world space. Velocity is split into a forward part and a
// sideways part each step; tyres can only cancel as much sideways speed as their grip allows, so
// a car that enters a corner too fast slides wide (drift) instead of turning, and lifting early
// is rewarded. The track edge, kerb, sand and wall change grip and drag.
import { KERB_HALF, ROAD_HALF, WALL_HALF } from './config.js';
import { approach, clamp } from './mathx.js';

/** Contact radius used for car-to-car shoving (the body is about 56 long, 30 wide). */
export const CAR_RADIUS = 19;

export function makeCar(model, slotIndex, isPlayer) {
  return {
    model,
    slot: slotIndex,
    isPlayer,
    x: 0, y: 0, a: 0, vx: 0, vy: 0,
    steer: 0,
    speed: 0,
    slip: 0,
    drift: 0,
    surface: 'road',
    off: 0,
    hint: -1,
    s: 0,
    dist: 0,
    laps: -1,
    lapStart: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    pace: 1,
    throttle: 0,
    braking: 0,
    wallHit: 0,
    bump: 0,
    rear: null,
    place: 1,
  };
}

/** Surface under the car from its distance off the centreline. */
function surfaceFor(off) {
  const d = Math.abs(off);
  if (d <= ROAD_HALF) return 'road';
  if (d <= KERB_HALF) return 'kerb';
  return 'sand';
}

const SURFACE = {
  road: { grip: 1, drag: 0.18, cap: 1 },
  kerb: { grip: 0.92, drag: 0.35, cap: 0.97 },
  sand: { grip: 0.5, drag: 1.5, cap: 0.55 },
};

/** Advance one car by `dt`. Returns events the caller can turn into sound and sparks. */
export function stepCar(car, input, dt, track) {
  const cos = Math.cos(car.a);
  const sin = Math.sin(car.a);
  let vf = car.vx * cos + car.vy * sin;
  let vl = -car.vx * sin + car.vy * cos;
  const m = car.model;
  const surf = SURFACE[car.surface];
  const top = m.top * car.pace * surf.cap;

  // Engine and brakes act along the car's nose.
  car.throttle = input.throttle;
  car.braking = input.brake;
  if (input.throttle > 0 && vf < top) vf += m.accel * input.throttle * (1 - Math.max(0, vf) / (m.top * 1.12)) * dt;
  if (input.brake > 0) {
    if (vf > 5) vf = Math.max(0, vf - m.brake * input.brake * dt);
    else vf -= m.accel * 0.5 * input.brake * dt;
  }
  vf = clamp(vf, -140, 1000);
  if (vf > top) vf = approach(vf, top, 600 * dt);
  vf -= vf * (surf.drag + (input.throttle > 0 ? 0 : 0.28)) * dt;

  // Steering turns the nose; the tighter the speed, the tighter the radius it can reach.
  car.steer = approach(car.steer, input.steer, (Math.abs(input.steer) > 0.01 ? 7 : 11) * dt);
  const radius = m.turn + Math.abs(vf) * 0.3;
  let yaw = (car.steer * vf) / radius;
  if (input.handbrake) yaw *= 1.3;
  car.a += yaw * dt;

  // Tyres cancel sideways velocity, but only up to the grip limit.
  const cos2 = Math.cos(car.a);
  const sin2 = Math.sin(car.a);
  // Re-express velocity in the new heading so a turning nose drags the slide angle with it.
  const wx = cos * vf - sin * vl;
  const wy = sin * vf + cos * vl;
  vf = wx * cos2 + wy * sin2;
  vl = -wx * sin2 + wy * cos2;
  let grip = m.grip * surf.grip;
  if (input.handbrake) grip *= 0.42;
  if (input.brake > 0.4 && vf > 100) grip *= 0.88;
  const cancel = clamp(-vl, -grip * dt, grip * dt);
  vl += cancel;
  car.slip = Math.abs(vl);
  car.drift = clamp((car.slip - 55) / 110, 0, 1);
  vf -= vf * car.drift * 0.35 * dt;

  car.vx = cos2 * vf - sin2 * vl;
  car.vy = sin2 * vf + cos2 * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);

  const events = { wall: 0, skid: car.drift > 0.45 || (input.brake > 0.8 && vf > 250) };

  // Where are we on the circuit? Drives surface, lap counting and the wall.
  const q = track.nearest(car.x, car.y, car.hint);
  car.hint = q.i;
  car.wallHit = Math.max(0, car.wallHit - dt * 3);
  if (Math.abs(q.off) > WALL_HALF - CAR_RADIUS * 0.6) {
    const sign = q.off > 0 ? 1 : -1;
    const limit = WALL_HALF - CAR_RADIUS * 0.6;
    car.x = track.x[q.i] + track.nx[q.i] * sign * limit;
    car.y = track.y[q.i] + track.ny[q.i] * sign * limit;
    const into = (car.vx * track.nx[q.i] + car.vy * track.ny[q.i]) * sign;
    if (into > 0) {
      // Kill the part of the velocity that points into the wall and scrub speed on the scrape.
      car.vx -= track.nx[q.i] * sign * into * 1.35;
      car.vy -= track.ny[q.i] * sign * into * 1.35;
      car.vx *= 0.82;
      car.vy *= 0.82;
      events.wall = clamp(into / 250, 0.1, 1);
      car.wallHit = 1;
    } else {
      car.vx *= 1 - 1.6 * dt;
      car.vy *= 1 - 1.6 * dt;
    }
  }
  car.surface = surfaceFor(q.off);
  car.off = q.off;
  car.s = q.s;
  return events;
}

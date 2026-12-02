// Computer drivers. Each one follows the centreline (shifted into its own lane), steering at a
// point a little way ahead, and brakes for corners using a speed plan precomputed from the
// track's curvature and the car's own grip, so rivals brake early instead of ploughing wide.
import { clamp, wrapAngle } from './mathx.js';

/**
 * Per-sample speed limit for one car model (units/s): the corner speed grip and turning radius
 * allow, then a backward pass so the plan slows down early enough to brake for each corner.
 */
export function planSpeeds(track, model, skill) {
  const n = track.n;
  const limit = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const k = Math.abs(track.kappa[i]);
    const r = 1 / Math.max(k, 1e-5);
    const byGrip = Math.sqrt(model.grip * 0.8 * skill * r);
    const byTurn = Math.max(70, (r - model.turn * 0.9) / 0.3);
    limit[i] = Math.min(model.top, byGrip, byTurn);
  }
  const brake = model.brake * 0.62 * skill;
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = n * 2 - 1; i >= 0; i -= 1) {
      const a = i % n;
      const b = (i + 1) % n;
      const reachable = Math.sqrt(limit[b] * limit[b] + 2 * brake * track.step);
      if (reachable < limit[a]) limit[a] = reachable;
    }
  }
  return limit;
}

export function makeDriver(track, car, rng, skillBase) {
  const skill = skillBase * (0.96 + rng() * 0.06);
  return {
    plan: planSpeeds(track, car.model, skill),
    lane: (rng() - 0.5) * 70,
    skill,
    delay: 0.05 + rng() * 0.25,
    wobble: rng() * 6.28,
  };
}

/** Steering / throttle / brake for this tick, in the same shape the keyboard produces. */
export function driveInput(track, car, driver, time) {
  const i = car.hint < 0 ? track.nearest(car.x, car.y).i : car.hint;
  const look = 55 + car.speed * 0.26;
  const ahead = (i + Math.round(look / track.step)) % track.n;
  const lane = driver.lane * (1 - Math.min(1, Math.abs(track.kappa[ahead]) * 380)) + Math.sin(time * 0.6 + driver.wobble) * 8;
  const tx = track.x[ahead] + track.nx[ahead] * lane;
  const ty = track.y[ahead] + track.ny[ahead] * lane;
  const err = wrapAngle(Math.atan2(ty - car.y, tx - car.x) - car.a);
  const steer = clamp(err * 2.4, -1, 1);

  const planAt = (i + Math.round((car.speed * 0.12) / track.step)) % track.n;
  const want = driver.plan[planAt] * car.pace;
  const over = car.speed - want;
  return {
    throttle: over < 0 ? 1 : 0,
    brake: over > 6 ? clamp(over / 45, 0, 1) : 0,
    steer,
    handbrake: false,
  };
}

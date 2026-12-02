// Deterministic screenshot scenes behind ?shot=start|play|finish&seed=N. Each scene plays the real
// race rules forward from a fresh grid with a scripted pilot standing in for the player, so the
// same seed always renders the same frame: the grid at the lights, a hard drifting corner
// mid-race, and the flag with confetti and the results card.
import { GRID_SLOT_FOR_PLAYER, SIM_DT } from './config.js';
import { driveInput } from './ai.js';

const PLAY_SECONDS = 22.6;
// A short handbrake flick just before the play frame throws the car sideways so smoke and tyre
// marks show. Offsets are seconds before the captured moment.
const FLICK_BEFORE = { from: 0.9, to: 0.2 };

/** The pilot's input this tick: the AI racing line, plus the scripted flick in the play scene. */
function pilotInput(race, name, at) {
  const base = driveInput(race.track, race.player, race.drivers[GRID_SLOT_FOR_PLAYER], race.time);
  if (name === 'play' && race.time > at - FLICK_BEFORE.from && race.time < at - FLICK_BEFORE.to) {
    return { ...base, steer: 1, handbrake: true, throttle: 1, brake: 0 };
  }
  return base;
}

function advance(race, host, seconds, name) {
  const steps = Math.round(seconds / SIM_DT);
  for (let i = 0; i < steps; i += 1) {
    race.step(SIM_DT, pilotInput(race, name, host.at ?? PLAY_SECONDS));
    host.afterStep(race);
    host.handleEvents(race);
  }
}

/** Build the staged scene. Returns { race, screen } for main.js to draw once. */
export function stageShot(name, seed, host) {
  const race = host.newRace(seed, 0, false);
  if (name === 'start') {
    race.time = -1.5;
    return { race, screen: 'race' };
  }
  if (name === 'play') {
    advance(race, host, host.at ?? PLAY_SECONDS, name);
    return { race, screen: 'race' };
  }
  if (name === 'results') {
    runToFinish(race, host, name);
    advance(race, host, 2.3, name);
    return { race, screen: 'results' };
  }
  // finish: the moment just after the player takes the flag, confetti raining over the line.
  runToFinish(race, host, name);
  advance(race, host, host.after ?? 0.6, name);
  return { race, screen: 'race' };
}

function runToFinish(race, host, name) {
  let elapsed = 0;
  while (race.state !== 'finished' && elapsed < 160) {
    advance(race, host, 0.25, name);
    elapsed += 0.25;
  }
}

// Keyboard state. `readDriving` turns held keys into the throttle / brake / steer / handbrake
// numbers the car physics wants; one-shot keys (Enter, R, M, Esc) go to listeners.
const held = new Set();
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);

/** Listen for keys; `onPress(code)` fires once per physical press (auto-repeat is ignored). */
export function installKeyboard(onPress) {
  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) onPress(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
}

export function readDriving() {
  const left = held.has('ArrowLeft') || held.has('KeyA');
  const right = held.has('ArrowRight') || held.has('KeyD');
  return {
    throttle: held.has('ArrowUp') || held.has('KeyW') ? 1 : 0,
    brake: held.has('ArrowDown') || held.has('KeyS') ? 1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    handbrake: held.has('Space'),
  };
}

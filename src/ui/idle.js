// Knows when nobody has touched the controls for a while, so the display can fade.

const IDLE_MS = 4000;

/** Pure: `touch(now)` on any sign of life, then `check(now, held)` tells whether to fade. `held` keeps the display. */
export function createIdleClock(afterMs = IDLE_MS) {
  let last = -Infinity;
  return {
    touch(now) { last = now; },
    check(now, held) {
      if (held || last === -Infinity) last = now;
      return now - last >= afterMs;
    },
  };
}

/** Watches the page. `wake` is called at once on any input. */
export function watchInput(wake) {
  const keys = new Set();
  let pressed = false;
  let [x, y] = [NaN, NaN];
  const on = (name, act) => addEventListener(name, (event) => { act(event); wake(); }, { capture: true, passive: true });
  on('keydown', ({ code }) => keys.add(code));
  on('keyup', ({ code, key }) => (key === 'Meta' ? keys.clear() : keys.delete(code))); // a Mac hides the end of keys held with Command
  on('pointerdown', () => { pressed = true; });
  for (const name of ['pointerup', 'pointercancel']) on(name, () => { pressed = false; });
  for (const name of ['wheel', 'touchstart']) on(name, () => {});
  addEventListener('blur', () => { keys.clear(); pressed = false; });
  // Browsers report a move when the page changes under a pointer that is still.
  addEventListener('pointermove', (event) => {
    if (event.clientX === x && event.clientY === y) return;
    [x, y] = [event.clientX, event.clientY];
    wake();
  }, { capture: true, passive: true });
  return {
    /** Is a key or button held down? */
    get isHeld() { return pressed || keys.size > 0; },
  };
}

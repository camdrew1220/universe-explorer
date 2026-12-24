// Frame clock. `frame.time` is real seconds since the app opened and `frame.dt`
// is the real step, never clamped, so speeds stay exact even after a slow frame
// or a hidden tab. Collision is swept, so long steps are safe.

import { isDue } from './frame-limit.js';

/** @param limit asked before each frame: how many a second to draw at most */
export function createLoop(step, limit = () => Infinity) {
  const frame = { index: 0, time: 0, dt: 0 };
  let last = null;
  let request = 0;

  function advance(dt) {
    frame.index += 1;
    frame.dt = dt;
    frame.time += dt;
    const began = performance.now();
    step(frame);
    loop.codeMs = performance.now() - began;
  }
  function tick(now) {
    request = requestAnimationFrame(tick);
    if (last !== null && !loop.unlimited && !isDue(now - last, limit())) return;
    const dt = last === null ? 0 : Math.max(0, (now - last) / 1000);
    last = now;
    advance(dt);
  }
  const loop = {
    frame,
    /** How long the last frame's own work took on the page, for ?bench. */
    codeMs: 0,
    /** Ignore every limit, for ?bench. */
    unlimited: false,
    start() {
      if (request) return;
      last = null;
      request = requestAnimationFrame(tick);
    },
    stop() {
      cancelAnimationFrame(request);
      request = 0;
    },
    /** Advance by hand while stopped. Used by the automated checks. */
    step: advance,
  };
  return loop;
}

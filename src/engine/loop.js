// Frame clock. `frame.time` is real seconds since the app opened and `frame.dt`
// is the real step, never clamped, so speeds stay exact even after a slow frame
// or a hidden tab. Collision is swept, so long steps are safe.

export function createLoop(step) {
  const frame = { index: 0, time: 0, dt: 0 };
  let last = null;
  let request = 0;

  function advance(dt) {
    frame.index += 1;
    frame.dt = dt;
    frame.time += dt;
    step(frame);
  }
  function tick(now) {
    request = requestAnimationFrame(tick);
    const dt = last === null ? 0 : Math.max(0, (now - last) / 1000);
    last = now;
    advance(dt);
  }
  return {
    frame,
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
}

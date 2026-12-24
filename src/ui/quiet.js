// At the edge of everything we can see there are no words: the whole display fades away. It comes
// back at the first movement of the mouse or press of a key, and leaves again when nothing moves.

const STILL_SECONDS = 6;
const FROM = 0.5; // how far `hush` has risen when the display starts to go

/** Should the display be dark? Pure. @param hush from ctx.universe.ending, @param stillSeconds since the last movement, @param busy a panel is open */
export const isHushed = (hush, stillSeconds, busy) => hush > FROM && stillSeconds > STILL_SECONDS && !busy;

export function createQuiet(ctx, root) {
  let movedAt = -Infinity;
  let hushed = false;
  const at = { x: null, y: null };
  const wake = () => {
    movedAt = performance.now();
    if (hushed) show(false);
  };
  function show(on) {
    hushed = on;
    root.classList.toggle('is-hushed', on);
    root.classList.toggle('is-woken', !on);
  }
  // Browsers also report a move when something fades away under a mouse that is standing still.
  addEventListener('pointermove', ({ screenX: x, screenY: y }) => {
    if (x !== at.x || y !== at.y) wake();
    Object.assign(at, { x, y });
  }, true);
  for (const sign of ['pointerdown', 'keydown', 'wheel']) addEventListener(sign, wake, { capture: true, passive: true });

  return {
    get isHushed() { return hushed; },
    update(busy) {
      const ending = ctx.universe?.ending;
      const wanted = isHushed(ending?.hush ?? ending?.calm ?? 0, (performance.now() - movedAt) / 1000, busy);
      if (wanted !== hushed) show(wanted);
    },
  };
}

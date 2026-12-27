// The first moments of Chapter 1. I open my eyes in the dark of the shell, and see once from outside
// where I am: in a small pod like those of the Dark Moon's garden, held in the roots of a dead ship
// that carried me. Then I am inside again and may push. No words say it. Pure data, in meters.

import { mix, smooth } from './math.js';

/** Seconds: my eyes close, open outside, close again and open inside. */
const OUT = Object.freeze({ from: 4.4, till: 12.6, blink: 0.45 });
/** From when I may push. */
export const AWAKE = OUT.till + 0.6;

const NEAR = Object.freeze({ eye: [-46, 14, -50], look: [0, 6, 0] });
const FAR = Object.freeze({ eye: [-430, 40, -330], look: [30, 40, 130] });

/** @returns {{ outside: null|{ eye, look, fov }, closed: number }} `closed` 1 is a dark picture */
export function wakingAt(seconds, still = false) {
  const { from, till, blink } = OUT;
  const lid = (at) => 1 - Math.min(1, Math.abs(seconds - at) / blink);
  const closed = smooth(0, 0.8, Math.max(lid(from), lid(till)));
  if (seconds < from || seconds >= till) return { outside: null, closed };
  // It leaves slowly, and rests on the whole of it.
  const share = still ? 1 : smooth(from + 1.2, till - 1.6, seconds);
  const back = share * share * (3 - 2 * share) * 0.5 + share * share * 0.5;
  const at = (one, other) => ({ x: mix(one[0], other[0], back), y: mix(one[1], other[1], back), z: mix(one[2], other[2], back) });
  return { outside: { eye: at(NEAR.eye, FAR.eye), look: at(NEAR.look, FAR.look), fov: 50 }, closed };
}

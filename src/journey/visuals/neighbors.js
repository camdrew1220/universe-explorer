// The galaxies the ship comes to rest among, at the edge of everything we can see. Pure.
//
// Nothing about them is unusual, and that is the point: a loose group on a thread, much like the one
// the Milky Way belongs to, with a few large galaxies, more small ones and many dwarfs, at the sizes
// and distances such groups have. The large ones are placed by hand, so that there is something to
// look at whichever way the ship drifts. Only the way home is left open: nothing stands in front of it.

import { luck } from '../../universe/catalog.js';

export const KIND = Object.freeze({ spiral: 0, barred: 1, round: 2, ragged: 3 });
const DEG = Math.PI / 180;

/**
 * `turn` degrees to the right of the way the ship arrives, `lift` degrees up, `mpc` away, `kly` its radius in
 * thousands of light-years, `open` how open its disk is seen (1 from above, 0 from the side), `lean` how it is turned
 * on the sky in degrees, `red` 0 young to 1 old.
 */
const LARGE = [
  { turn: 11, lift: 5, mpc: 0.27, kly: 124, kind: 'spiral', open: 0.72, lean: 24, red: 0.22, glow: 1 },
  { turn: 19.5, lift: -1.2, mpc: 0.60, kly: 40, kind: 'round', open: 0.8, lean: 60, red: 0.8, glow: 0.9 }, // its companion
  { turn: -27, lift: 13, mpc: 0.95, kly: 118, kind: 'spiral', open: 0.09, lean: -31, red: 0.45, glow: 1 },
  { turn: 41, lift: -13, mpc: 1.25, kly: 105, kind: 'barred', open: 0.86, lean: 80, red: 0.3, glow: 0.9 },
  { turn: 62, lift: 9, mpc: 0.62, kly: 118, kind: 'spiral', open: 0.38, lean: -58, red: 0.15, glow: 1 },
  { turn: 93, lift: -4, mpc: 1.05, kly: 185, kind: 'round', open: 0.75, lean: 12, red: 0.95, glow: 1 },
  { turn: 121, lift: 12, mpc: 0.8, kly: 96, kind: 'barred', open: 0.55, lean: 40, red: 0.35, glow: 0.95 },
  { turn: -66, lift: -8, mpc: 0.7, kly: 130, kind: 'spiral', open: 0.58, lean: 5, red: 0.28, glow: 1 },
  { turn: -72.5, lift: -11.5, mpc: 0.74, kly: 62, kind: 'spiral', open: 0.3, lean: 70, red: 0.1, glow: 0.9 },
  { turn: -98, lift: 10, mpc: 1.4, kly: 150, kind: 'round', open: 0.65, lean: -20, red: 0.85, glow: 1 },
  { turn: -127, lift: -3, mpc: 0.66, kly: 92, kind: 'spiral', open: 0.16, lean: 35, red: 0.4, glow: 1 },
  { turn: 30, lift: 52, mpc: 0.7, kly: 100, kind: 'spiral', open: 0.95, lean: 0, red: 0.2, glow: 1 },
  { turn: -110, lift: 58, mpc: 1.0, kly: 90, kind: 'barred', open: 0.7, lean: 50, red: 0.3, glow: 1 },
  { turn: 80, lift: -50, mpc: 0.85, kly: 110, kind: 'spiral', open: 0.5, lean: 110, red: 0.3, glow: 1 },
  { turn: -40, lift: -48, mpc: 0.9, kly: 120, kind: 'round', open: 0.8, lean: 30, red: 0.9, glow: 1 },
];
const SMALL = 90;
const DWARFS = 260;
const HOME_CLEAR = 24; // degrees around the way home
const NEAREST_MPC = 0.5;

const bell = (i, seed) => luck(i, seed) + luck(i, seed + 1) + luck(i, seed + 2) + luck(i, seed + 3) - 2; // about -2 to 2, mostly near 0

/**
 * In axes of its own: x to the right of the arriving ship, y up, z back toward home. Megaparsecs.
 * @returns {{x, y, z, radius, kind, open, lean, red, glow, luck}[]}
 */
export function neighbors() {
  const all = LARGE.map((one, i) => {
    const [turn, lift] = [one.turn * DEG, one.lift * DEG];
    return {
      x: Math.sin(turn) * Math.cos(lift) * one.mpc, y: Math.sin(lift) * one.mpc, z: -Math.cos(turn) * Math.cos(lift) * one.mpc,
      radius: one.kly / 3261.56, kind: KIND[one.kind], open: one.open, lean: one.lean * DEG, red: one.red, glow: one.glow, luck: luck(i, 71),
    };
  });
  for (let i = 0; all.length < LARGE.length + SMALL + DWARFS; i++) {
    const isDwarf = all.length >= LARGE.length + SMALL;
    // Strung out along the thread, which runs from the lower left behind the ship to the upper right ahead.
    const along = bell(i, 80) * 3.6;
    const spread = isDwarf ? 1.3 : 1.6;
    const [a, b, c] = [bell(i, 84) * spread, bell(i, 88) * spread * 0.8, bell(i, 92) * spread];
    const [x, y, z] = [along * 0.74 + a, along * 0.26 + b, -along * 0.62 + c];
    const mpc = Math.hypot(x, y, z);
    if (mpc < NEAREST_MPC || Math.acos(z / mpc) < HOME_CLEAR * DEG) continue;
    const size = luck(i, 96);
    const chance = luck(i, 97);
    all.push({
      x, y, z,
      radius: (isDwarf ? 5 + 11 * size * size : 24 + 58 * size ** 1.6) / 3261.56,
      kind: isDwarf ? (chance < 0.55 ? KIND.round : KIND.ragged) : chance < 0.45 ? KIND.spiral : chance < 0.7 ? KIND.barred : chance < 0.9 ? KIND.round : KIND.ragged,
      open: 0.1 + 0.9 * luck(i, 98), lean: luck(i, 99) * 2 * Math.PI,
      red: isDwarf ? 0.1 + 0.6 * luck(i, 100) : chance >= 0.7 && chance < 0.9 ? 0.75 + 0.25 * luck(i, 100) : 0.08 + 0.45 * luck(i, 100),
      glow: isDwarf ? 0.16 + 0.2 * luck(i, 101) : 0.55 + 0.35 * luck(i, 101), luck: luck(i, 102),
    });
  }
  return all;
}

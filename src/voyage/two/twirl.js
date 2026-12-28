// How The Two Together fly: around each other, like two birds. Pure. The strong one sweeps wide and steady. The
// small one is quick: it keeps to the other side of the turn, falls behind, and then darts past and rolls over for joy.

import { cross, normalize, sub, vec } from '../../core/vec3.js';
import { mix, smooth } from '../rules/math.js';

const DEGREES = 180 / Math.PI;

/**
 * Where one of them is, measured from the middle of the two in radii of their turn: to the `side`, `up` and `along` the way.
 * @param which 0 the strong one, 1 the small one @param angle how far they have gone around each other, in radians
 * @param cycle how often the small one has fallen behind and caught up, 0.5 is far behind
 */
export function twirl(which, angle, cycle) {
  if (!which) {
    const a = angle + 0.25 * Math.sin(angle * 0.5);
    return { side: Math.cos(a), up: 0.8 * Math.sin(a), along: 0.4 * Math.sin(angle * 0.5), bank: -34 * Math.cos(a) };
  }
  const x = cycle - Math.floor(cycle);
  const dart = smooth(0.56, 0.78, x);
  const a = angle + Math.PI + 0.3 * Math.sin(angle * 1.4);
  const wide = 0.86 + 0.14 * Math.sin(angle * 2.3);
  return {
    side: wide * Math.cos(a), up: wide * (0.9 * Math.sin(a) + 0.16 * Math.sin(angle * 3.1)), along: -1.6 * smooth(0, 0.52, x) + 3 * dart - 1.4 * smooth(0.8, 1, x),
    bank: -48 * Math.cos(a) + 360 * dart, // a roll as it darts past
  };
}

/** The same in the world. @param way where the two fly @param flies 1 in full flight; at 0 they circle on the spot */
export function twirled(which, { angle, cycle, wide, middle, way, flies = 1 }) {
  const { side, up, along, bank } = twirl(which, angle, cycle);
  const right = normalize(Math.abs(way.y) > 0.98 ? vec(1, 0, 0) : vec(way.z, 0, -way.x));
  const above = cross(way, right);
  // On the spot the turn lies flat; in flight it stands across the way.
  const [u, w] = [mix(0.18, 1, flies) * up, mix(-1, 0, flies) * up + mix(0.15, 1, flies) * along];
  const at = (axis) => middle[axis] + wide * (right[axis] * side + above[axis] * u + way[axis] * w);
  return { x: at('x'), y: at('y'), z: at('z'), bank: bank * mix(0.5, 1, flies) };
}

/** The way a ship faces when it moves like this: `turn` and `lean` as in rules/echoes.js. */
export function facingOf(from, to) {
  const d = sub(to, from);
  const flat = Math.hypot(d.x, d.z);
  return { turn: Math.atan2(d.x, d.z) * DEGREES, lean: Math.atan2(d.y, Math.max(1e-6, flat)) * DEGREES };
}

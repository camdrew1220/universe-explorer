// Which way each body faces. The returned quaternion turns body axes into
// ecliptic axes. Body axes match a Three.js SphereGeometry with a standard map
// (longitude -180 to 180, left to right): local +Y is north, local +X is
// longitude 0, and local -Z is 90 degrees east.

import { DEG } from './units.js';
import { centuriesSinceJ2000 } from './time.js';
import { planeAxes } from './ephemeris.js';
import { addScaled, cross, dot, normalize, quatFromBasis, scale, sub } from './vec3.js';

const fromNorthAndPrime = (north, prime) => quatFromBasis(prime, north, cross(prime, north));

/** Spin from the IAU model. Spins in real time while the app runs. */
export function spinOrientation(spin, days) {
  const t = centuriesSinceJ2000(days);
  const axes = planeAxes(spin.ra + spin.raRate * t, spin.dec + spin.decRate * t);
  const w = ((spin.w0 + spin.rate * days) % 360) * DEG;
  return fromNorthAndPrime(axes.z, addScaled(scale(axes.x, Math.cos(w)), axes.y, Math.sin(w)));
}

/** A locked moon keeps longitude 0 toward its planet. `normal` is its orbit's pole. */
export function lockedOrientation(position, parentPosition, normal, rightHandedPole = false) {
  // IAU north is the pole on the north side of the solar system's plane.
  const north = !rightHandedPole && normal.z < 0 ? scale(normal, -1) : normal;
  const toParent = sub(parentPosition, position);
  const prime = normalize(addScaled(toParent, north, -dot(toParent, north)));
  return fromNorthAndPrime(north, prime);
}

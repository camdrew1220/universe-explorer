// The axes of a photograph of the sky, in the app's own axes. Pure math.

import { directionFromRaDec, equatorialToEcliptic } from '../../core/frames.js';
import { add, cross, normalize, scale } from '../../core/vec3.js';

const POLE = equatorialToEcliptic({ x: 0, y: 0, z: 1 });
const rad = Math.PI / 180;

/** @returns {[right, up, toEarth]} @param upDegrees what is up in the picture, from north through east */
export function axesToward(toEarth, upDegrees = 0) {
  const west = normalize(cross(POLE, toEarth));
  const north = cross(toEarth, west);
  const up = add(scale(north, Math.cos(upDegrees * rad)), scale(west, -Math.sin(upDegrees * rad)));
  return [cross(up, toEarth), up, toEarth];
}

export const axesAt = (ra, dec, upDegrees) => axesToward(scale(directionFromRaDec(ra, dec), -1), upDegrees);

/** A point given in such axes. */
export const along = ([X, Y, Z], [x, y, z]) => add(add(scale(X, x), scale(Y, y)), scale(Z, z));

// The Eagle is shown the way the pillars point, northwest. This is the middle of Webb's
// picture of them, in light-years from the center of the nebula.
export const EAGLE_UP = -30;
export const PILLARS_AT = Object.freeze([-0.53, -4.1, 0]);

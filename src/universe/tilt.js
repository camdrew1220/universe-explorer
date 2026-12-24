// How a galaxy is turned in space, from what astronomers measure on the sky. Pure math.

import { KM_PER_LIGHT_YEAR, directionFromRaDec, displacementKm, moveKm } from '../core/frames.js';
import { add, cross, dot, normalize, scale } from '../core/vec3.js';

const NORTH = directionFromRaDec(0, 90);

/**
 * The axes of a disk seen from Earth, for a recipe in island.js: Z is the axis of the disk, on the side
 * that faces us, and X points along its long side on the sky, toward `angle`.
 * @param ra, dec degrees
 * @param inclination degrees between the disk and the sky: 0 seen from above, 90 from the side
 * @param angle position angle of the long side: degrees from north toward east
 * @param near position angle of the short side that is closer to us (90 degrees from the long one)
 */
export function diskAxes({ ra, dec, inclination, angle, near = angle + 90 }) {
  const toward = directionFromRaDec(ra, dec);
  const east = normalize(cross(NORTH, toward));
  const north = cross(toward, east);
  const onSky = (degrees) => {
    const turn = (degrees * Math.PI) / 180;
    return add(scale(north, Math.cos(turn)), scale(east, Math.sin(turn)));
  };
  const tilt = (inclination * Math.PI) / 180;
  // The near edge leans toward us, so the axis on our side leans the other way.
  const axis = normalize(add(scale(toward, -Math.cos(tilt)), scale(onSky(near), -Math.sin(tilt))));
  const long = onSky(angle);
  const x = normalize(add(long, scale(axis, -dot(long, axis))));
  return [x, normalize(cross(axis, x)), axis];
}


const HOME = Object.freeze({ x: 0, y: 0, z: 0, frame: 'solar' });
/**
 * Something as a recipe of island.js needs it, along the recipe's axes: a direction, or with `place`
 * given, the way in light-years from that place's center to a spot `{ ra, dec, mly }`.
 */
export function offsetIn(axes, what, place) {
  const v = place ? scale(displacementKm(place.position, moveKm(HOME, directionFromRaDec(what.ra, what.dec), what.mly * 1e6 * KM_PER_LIGHT_YEAR)), 1 / KM_PER_LIGHT_YEAR) : what;
  return axes.map((axis) => dot(v, axis));
}

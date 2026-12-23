// How the Crab Pulsar stands. Its spin axis is seen in X-ray pictures of the ring and jets
// around it: 124 degrees from north through east, and 61 degrees from our line of sight.

import { directionFromRaDec, equatorialToEcliptic } from '../../core/frames.js';
import { add, cross, normalize, scale } from '../../core/vec3.js';

const rad = Math.PI / 180;
const toEarth = scale(directionFromRaDec(83.6332, 22.0145), -1);
const pole = equatorialToEcliptic({ x: 0, y: 0, z: 1 });
const west = normalize(cross(pole, toEarth));
const north = cross(toEarth, west);
const onSky = add(scale(north, Math.cos(124 * rad)), scale(west, -Math.sin(124 * rad)));
export const PULSAR_AXIS = Object.freeze(normalize(add(scale(onSky, Math.sin(61 * rad)), scale(toEarth, Math.cos(61 * rad)))));
const across = normalize(cross(PULSAR_AXIS, toEarth));
export const PULSAR_VIEW = Object.freeze(normalize(add(add(scale(across, 0.55), scale(cross(across, PULSAR_AXIS), 0.8)), scale(PULSAR_AXIS, 0.22))));

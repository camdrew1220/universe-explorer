// Galaxies that are no place of their own, but need more care than one line in the catalog.
// The same far look as a record's `galaxy`, with the place and size beside it.

import { KM_PER_LIGHT_YEAR, directionFromRaDec, moveKm, toFrame } from '../../core/frames.js';
import { diskAxes } from '../tilt.js';

const HOME = { x: 0, y: 0, z: 0, frame: 'solar' };
const TRIANGULUM = { ra: 23.4621, dec: 30.6599 };

export const SPOTS = Object.freeze([
  {
    // Gaia could count its brightest stars, so from home it is already in the map of the sky.
    id: 'triangulum', // M33, 2.8 million light-years away
    position: toFrame(moveKm(HOME, directionFromRaDec(TRIANGULUM.ra, TRIANGULUM.dec), 2.8e6 * KM_PER_LIGHT_YEAR), 'universe'),
    radiusKm: 30000 * KM_PER_LIGHT_YEAR,
    galaxy: { magnitude: -18.9, redness: 0.18, up: diskAxes({ ...TRIANGULUM, inclination: 54, angle: 23 })[2], luck: 0.72, inSkyMap: true },
  },
]);

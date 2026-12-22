// The one place where big positions become small, camera-relative ones.

import { displacementKm } from './frames.js';
import { sub } from './vec3.js';

/**
 * Vector in km from the camera to a position, in double precision.
 * The camera is `anchor` (a full position, normally the ship) plus `offset`
 * (km, small). Subtracting the anchor first means anything at the anchor lands
 * exactly at -offset, with no rounding at all, however far out the ship is.
 */
export const relativeToCamera = (camera, position) =>
  sub(displacementKm(camera.anchor, position), camera.offset);

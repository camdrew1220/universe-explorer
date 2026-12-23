// Which way the disk around Sagittarius A* lies. The Event Horizon Telescope and the GRAVITY
// instrument both find that we look at it from nearly above: about 30 degrees from its axis.

import { directionFromRaDec } from '../../core/frames.js';
import { add, cross, normalize, scale } from '../../core/vec3.js';

const toEarth = scale(directionFromRaDec(266.41683, -29.00781), -1);
const side = normalize(cross(toEarth, { x: 0, y: 0, z: 1 }));
const tilt = (30 * Math.PI) / 180;
export const DISK_AXIS = Object.freeze(normalize(add(scale(toEarth, Math.cos(tilt)), scale(side, Math.sin(tilt)))));
const inDisk = normalize(cross(DISK_AXIS, toEarth));
/** From here, 15 degrees above the disk, its far side shows bent up over the shadow. */
export const DISK_VIEW = Object.freeze(normalize(add(scale(inDisk, Math.cos(0.26)), scale(DISK_AXIS, Math.sin(0.26)))));

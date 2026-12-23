// How the Crab Pulsar stands. Its spin axis is seen in X-ray pictures of the ring and jets
// around it: 124 degrees from north through east, and 61 degrees from our line of sight.

import { cross, normalize } from '../../core/vec3.js';
import { along, axesAt } from './sky-axes.js';

const tilt = 61 * Math.PI / 180;
const axes = axesAt(83.6332, 22.0145, 124);
export const PULSAR_AXIS = Object.freeze(normalize(along(axes, [0, Math.sin(tilt), Math.cos(tilt)])));
const across = normalize(cross(PULSAR_AXIS, axes[2]));
export const PULSAR_VIEW = Object.freeze(normalize(along([across, cross(across, PULSAR_AXIS), PULSAR_AXIS], [0.55, 0.8, 0.22])));

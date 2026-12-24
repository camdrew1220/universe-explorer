// How each Imagined galaxy is turned in space. Plain numbers, so the list of places does not
// have to load the scenes. Pure math.

import { KM_PER_LIGHT_YEAR, displacementKm } from '../../core/frames.js';
import { add, addScaled, cross, dot, normalize, scale } from '../../core/vec3.js';

/** Megaparsecs from our galaxy, each picked for what surrounds it in the Modeled web. */
export const DRIFTER_AT = Object.freeze({ x: -343.7, y: -147.6, z: 1543.4, frame: 'universe' }); // in a rich cluster, whose hot gas strips it
export const TEMPEST_AT = Object.freeze({ x: 1017.2, y: -73.4, z: -2379.2, frame: 'universe' }); // in a small, tight group
export const HEARTH_AT = Object.freeze({ x: 2941.3, y: -1617.2, z: -719.4, frame: 'universe' }); // alone in a great void

const HOME = Object.freeze({ x: 0, y: 0, z: 0, frame: 'solar' });
const RAD = Math.PI / 180;

/** Three axes for a galaxy. X points toward home, except that Z leans `lean` degrees that way too. */
function axesAt(at, lean) {
  const home = normalize(displacementKm(at, HOME));
  const across = normalize(cross(home, { x: 0.31, y: 0.86, z: 0.41 }));
  const z = add(scale(home, Math.sin(lean * RAD)), scale(across, Math.cos(lean * RAD)));
  const x = normalize(addScaled(home, z, -dot(home, z)));
  return Object.freeze([x, cross(z, x), z]);
}

const sum = ([X, Y, Z], [x, y, z]) => add(add(scale(X, x), scale(Y, y)), scale(Z, z));
/** A direction given in a galaxy's own axes, turned into the app's. */
export const along = (axes, direction) => Object.freeze(normalize(sum(axes, direction)));
/** The way from its center to a place in it, from thousands of light-years to km. */
export const offsetIn = (axes, place) => Object.freeze(scale(sum(axes, place), 1000 * KM_PER_LIGHT_YEAR));

/** Z is the way it drifts: the top of its bell. */
export const DRIFTER_AXES = axesAt(DRIFTER_AT, 12);
/** Z is the line along which the last galaxies fell in, so its shells face up and down it. */
export const HEARTH_AXES = axesAt(HEARTH_AT, 24);
/** Z is the axis its jets turn around. */
export const TEMPEST_AXES = axesAt(TEMPEST_AT, 30);

/** Where the middle of the Drifter's bell is, above its center. */
export const BELL_MIDDLE = 285;

/** Light-years from the middle of the Tempest to each of its two black holes. */
export const APART = 7.5;

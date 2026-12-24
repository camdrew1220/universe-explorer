// Small pictures of the famous galaxies as Earth sees them. The field (field.js) uses them in place of
// its general recipe for a galaxy, as long as we look from about Earth's side. So from home, and all
// the way until the full picture takes over, each has its own true shape: Andromeda's rings, the Cigar's red wind. Pure math.

import { directionFromRaDec, displacementKm } from '../core/frames.js';
import { dot, normalize } from '../core/vec3.js';

/** The order of the pictures in assets/galaxies/portraits.webp, which tools/galaxies/portraits.mjs takes. */
export const PORTRAITS = Object.freeze([
  'andromeda', 'large-magellanic-cloud', 'small-magellanic-cloud', 'cigar',
  'sombrero', 'm87', 'antennae', 'cartwheel',
  'pale-drifter', 'tempest', 'hearth',
]);
export const ACROSS = 4;
export const DOWN = Math.ceil(PORTRAITS.length / ACROSS);
const HOME = Object.freeze({ x: 0, y: 0, z: 0, frame: 'solar' });
const RIGHT = [0.975, 0.996]; // cosines of the angle off Earth's line of sight at which a picture begins and stops being wrong
/** North on Earth's sky, which is up in the pictures, in the app's axes. */
export const NORTH = Object.freeze(directionFromRaDec(0, 90));

const smooth = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How well a picture taken from Earth fits what is seen along `towardKm`, 0 to 1. Pure. */
export const fit = (place, towardKm) => smooth(...RIGHT, dot(normalize(towardKm), normalize(displacementKm(HOME, place.position))));

/** `[number of its picture, how much of it shows]` for a place, seen along `towardKm`. */
export function portraitOf(place, towardKm) {
  const tile = PORTRAITS.indexOf(place.id);
  return tile < 0 ? [0, 0] : [tile, fit(place, towardKm)];
}

// Which star lights a place, and how brightly. Pure math.
//
// The eye adapts, so near any star a white surface looks the same (engine/sunlight.js).
// Between the stars there is nothing to adapt to: `strength` fades to 0 out there.

import { displacementKm } from './frames.js';
import { AU_KM } from './units.js';
import { length, normalize } from './vec3.js';

const FULL = -4; // log10 of the light at Earth: the Sun from 100 au
const NONE = -9; // the Sun from half a light-year

const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (t) => Math.min(1, Math.max(0, t));

/** Light from a star at a distance, where the Sun at Earth is 1. */
export const lightFrom = (star, km) => (star.star?.luminosity ?? 1) * (AU_KM / Math.max(star.radiusKm, km)) ** 2;

/** Share of full daylight, 0 to 1, for an amount of light. */
export const daylight = (light) => (light > 0 ? smooth(clamp((Math.log10(light) - NONE) / (FULL - NONE))) : 0);

/** The star that shines brightest at a position. @returns {{star, direction, km, light, strength}} */
export function starlightAt(position, stars) {
  let best = null;
  for (const star of stars) {
    const toStar = displacementKm(position, star.position);
    const km = length(toStar);
    const light = lightFrom(star, km);
    if (!best || light > best.light) best = { star, toStar, km, light };
  }
  const { star, toStar, km, light } = best;
  return { star, direction: normalize(toStar), km, light, strength: daylight(light) };
}

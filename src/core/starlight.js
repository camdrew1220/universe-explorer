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

const ALONE = 50; // times brighter than any other star here

/**
 * The star that shines brightest at a position. `lead` is 1 where no other comes close and
 * 0 where two are equal, so what belongs to one star can fade before the other takes over.
 * @returns {{star, direction, km, light, strength, lead}}
 */
export function starlightAt(position, stars) {
  let best = null;
  let second = 0;
  for (const star of stars) {
    const toStar = displacementKm(position, star.position);
    const km = length(toStar);
    const light = lightFrom(star, km);
    if (!best || light > best.light) {
      second = best?.light ?? 0;
      best = { star, toStar, km, light };
    } else second = Math.max(second, light);
  }
  const { star, toStar, km, light } = best;
  const lead = second > 0 ? smooth(clamp(Math.log(light / second) / Math.log(ALONE))) : 1;
  return { star, direction: normalize(toStar), km, light, strength: daylight(light), lead };
}

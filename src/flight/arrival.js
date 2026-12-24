// The most beautiful side to arrive on, for places beyond the solar system. Pure math.
//
// A record in src/galaxy/places/ or src/universe/places/ can name its best side with `arriveFrom` and what should be
// up on screen with `arriveUp`. Where it doesn't, this picks a side: nebulae and clusters
// the way we know them from Earth, stars with their companions in view and the Milky Way
// behind them, planets on their day side.

import { directionTo } from '../core/atlas.js';
import { directionFromGalactic, directionFromRaDec, moveKm } from '../core/frames.js';
import { cloudSide, viewingDistanceKm } from '../core/navigation.js';
import { DEG } from '../core/units.js';
import { dot, normalize, scale } from '../core/vec3.js';
import { hasClearView } from './route.js';

const GALACTIC_NORTH = directionFromGalactic(0, 90);
const GALACTIC_CENTER = directionFromGalactic(0, 0);
const CELESTIAL_NORTH = directionFromRaDec(0, 90);
const TRIES = 240; // directions to compare, spread evenly

/** Up on screen at a place: as astronomers print it for nebulae and galaxies, level with the galaxy elsewhere. */
export function upAt(place) {
  if (!place.galactic) return undefined; // the ecliptic, as everywhere in the solar system
  return place.arriveUp ? normalize(place.arriveUp) : place.kind === 'nebula' || place.extragalactic ? CELESTIAL_NORTH : GALACTIC_NORTH;
}

const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) / DEG;
/** 1 between two values, easing to 0 over `soft` on both sides. */
const within = (value, low, high, soft) => Math.max(0, 1 - Math.max(0, low - value, value - high) / soft);

/** How much of the Milky Way's bright band lies behind, looking along a direction from near home. */
export function bandBehind(direction) {
  const latitude = Math.asin(Math.max(-1, Math.min(1, dot(direction, GALACTIC_NORTH)))) / DEG;
  const towardCenter = (1 + dot(direction, GALACTIC_CENTER)) / 2;
  return Math.exp(-((latitude / 11) ** 2)) * (0.35 + 0.65 * towardCenter);
}

/** Direction from the center of a place to the best viewpoint. @param from where the ship is */
export function bestSide(from, target, atlas) {
  if (target.arriveFrom) return normalize(target.arriveFrom);
  if (target.solid === false) return cloudSide(target);
  const approach = directionTo(target.position, from);
  const star = atlas.starOf(target);
  const toStar = directionTo(target.position, star.position);
  const family = atlas.places.filter((place) => place !== target && place.drawn && place.solid
    && (place.parent === target.id || place.id === target.parent || (place.parent && place.parent === target.parent)));
  const neighbors = atlas.solidsIn(target.position.frame);
  const viewing = viewingDistanceKm(target);
  let best = null;
  for (let i = 0; i < TRIES; i++) {
    const z = 1 - (2 * i + 1) / TRIES;
    const turn = i * Math.PI * (3 - Math.sqrt(5));
    const outward = { x: Math.sqrt(1 - z * z) * Math.cos(turn), y: Math.sqrt(1 - z * z) * Math.sin(turn), z };
    const spot = moveKm(target.position, outward, viewing);
    if (!hasClearView(spot, target, neighbors)) continue;
    const look = scale(outward, -1);
    let score = bandBehind(look) + 0.12 * dot(outward, approach);
    if (star !== target) score += 2 * within(angle(outward, toStar), 35, 60, 25); // day side, with a slice of night
    for (const other of family) {
      const weight = other.kind === 'star' ? 1 : 0.15;
      score += weight * within(angle(look, directionTo(spot, other.position)), 17, 26, 8);
    }
    if (!best || score > best.score) best = { score, outward };
  }
  return best?.outward ?? approach;
}

/** Where to stop at a place beyond the solar system. */
export const bestSpot = (from, target, atlas) => moveKm(target.position, bestSide(from, target, atlas), viewingDistanceKm(target));

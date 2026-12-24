// Which names and brackets to leave out while the ship is at a nebula or region, so that the view is its own. Pure.

import { KM_PER_LIGHT_YEAR, distanceKm } from '../core/frames.js';

const QUIET_GROUPS = ['nebulae', 'imagined'];
const family = (body) => body.parent ?? body.id;

/**
 * @param here from currentPlace
 * @returns a test for whether a place's name may show: the place itself, what lies inside it, and the target
 */
export function namesAllowed(here, targetId) {
  if (!here.near || !QUIET_GROUPS.includes(here.body.group)) return () => true;
  return (body) => body.id === targetId || family(body) === family(here.body);
}

/**
 * Is the ship inside a cloud, region or cluster? Brackets around it would then hang at the edges of the screen.
 * @param seen from galaxy.extentOf, or null while nothing is drawn yet
 */
export function isInside(position, body, seen) {
  if (body.solid !== false || body.id === 'milky-way') return false;
  if (distanceKm(position, body.position) < Math.max(body.radiusKm, (body.seenLy ?? 0) * KM_PER_LIGHT_YEAR)) return true;
  return Boolean(seen) && distanceKm(position, seen.position) < Math.min(seen.wide, seen.high);
}

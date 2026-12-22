// Names where the ship is. Pure.

import { distance } from '../core/vec3.js';

const VISITING_RADII = 10;
const NEAR_RADII = 100;

/**
 * The world being visited up close; failing that, the one that looks largest;
 * and in open space (`near: false`) the nearest one that is not a moon. This
 * keeps you "at Jupiter" when Io happens to be a little closer, and "at Phobos"
 * even though Mars fills more of the sky.
 */
export function currentPlace(state, system) {
  let visiting = null;
  let largest = null;
  let closest = null;
  for (const body of system.bodies) {
    const km = distance(state.position, body.position);
    const size = body.radiusKm / km;
    if (km < body.radiusKm * VISITING_RADII && (!visiting || km < visiting.km)) visiting = { body, km };
    if (!largest || size > largest.size) largest = { body, km, size };
    if (body.kind !== 'moon' && (!closest || km < closest.km)) closest = { body, km };
  }
  const near = Boolean(visiting) || largest.km < largest.body.radiusKm * NEAR_RADII;
  const { body, km } = visiting ?? (near ? largest : closest);
  return { body, altitudeKm: Math.max(0, km - body.radiusKm), near };
}

/** Worlds with no solid ground: their edge is the cloud tops, or the Sun's bright surface. */
export function edgeName(body) {
  if (body.id === 'sun') return 'visible surface';
  return ['jupiter', 'saturn', 'uranus', 'neptune'].includes(body.id) ? 'cloud tops' : 'surface';
}

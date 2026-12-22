// Where to stop, and what is nearby.

import { add, addScaled, cross, distance, normalize, scale, sub } from './vec3.js';
import { clearanceRadiusKm } from './collision.js';

const VISITING_RADII = 10;
const NEAR_RADII = 100;

/** Distance from a body's center where it (and any bright rings) fills the view well. */
export function viewingDistanceKm(body) {
  const rings = body.rings?.prominent ? body.rings.outerKm * 3 : 0;
  return Math.max(body.radiusKm * 4.5, rings, clearanceRadiusKm(body) * 1.5);
}

/** Point at viewing distance, on the side the ship is coming from. */
export function arrivalPoint(from, body) {
  const outward = normalize(sub(from, body.position));
  const direction = outward.x || outward.y || outward.z ? outward : { x: 1, y: 0, z: 0 };
  return addScaled(body.position, direction, viewingDistanceKm(body));
}

/** Point at viewing distance on the sunlit side, with a slice of night showing. */
export function sunlitPoint(body, sun, phaseDegrees = 50) {
  const toSun = normalize(sub(sun.position, body.position));
  if (!(toSun.x || toSun.y || toSun.z)) {
    return addScaled(body.position, { x: 0.8, y: -0.56, z: 0.216 }, viewingDistanceKm(body));
  }
  const side = normalize(cross({ x: 0, y: 0, z: 1 }, toSun));
  const phase = (phaseDegrees * Math.PI) / 180;
  const direction = normalize(add(
    add(scale(toSun, Math.cos(phase)), scale(side, Math.sin(phase))), { x: 0, y: 0, z: 0.2 }));
  return addScaled(body.position, direction, viewingDistanceKm(body));
}

/** The body whose surface is closest, with altitude above its largest radius. */
export function nearestBody(position, bodies) {
  let nearest = null;
  let altitudeKm = Infinity;
  for (const body of bodies) {
    const altitude = distance(position, body.position) - body.radiusKm;
    if (altitude < altitudeKm) {
      altitudeKm = altitude;
      nearest = body;
    }
  }
  return { body: nearest, altitudeKm };
}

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

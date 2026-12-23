// Where to stop, and what is nearby.

import { LEFT_HOME_KM, directionTo } from './atlas.js';
import { clearanceRadiusKm } from './collision.js';
import { distanceKm, moveKm } from './frames.js';
import { add, cross, normalize, scale } from './vec3.js';

const VISITING_RADII = 10;
const NEAR_RADII = 100;
// Nebulae, clusters and regions have no edge to be near, so you have to be almost inside.
const VISITING_CLOUD_RADII = 1.2;
const NEAR_CLOUD_RADII = 3;
const CLOUD_VIEW_RADII = 2.2;

/** Distance from a body's center where it (and any bright rings) fills the view well. */
export function viewingDistanceKm(body) {
  if (body.viewingKm) return body.viewingKm;
  if (body.solid === false) return body.radiusKm * CLOUD_VIEW_RADII;
  const rings = body.rings?.prominent ? body.rings.outerKm * 3 : 0;
  return Math.max(body.radiusKm * 4.5, rings, clearanceRadiusKm(body) * 1.5);
}

/** Point at viewing distance, on the side the ship is coming from. */
export function arrivalPoint(from, body) {
  const outward = directionTo(body.position, from);
  const direction = outward.x || outward.y || outward.z ? outward : { x: 1, y: 0, z: 0 };
  return moveKm(body.position, direction, viewingDistanceKm(body));
}

/** Point at viewing distance on the sunlit side, with a slice of night showing. */
export function sunlitPoint(body, sun, phaseDegrees = 50) {
  const toSun = directionTo(body.position, sun.position);
  if (!(toSun.x || toSun.y || toSun.z)) {
    return moveKm(body.position, { x: 0.8, y: -0.56, z: 0.216 }, viewingDistanceKm(body));
  }
  const side = normalize(cross({ x: 0, y: 0, z: 1 }, toSun));
  const phase = (phaseDegrees * Math.PI) / 180;
  const direction = normalize(add(
    add(scale(toSun, Math.cos(phase)), scale(side, Math.sin(phase))), { x: 0, y: 0, z: 0.2 }));
  return moveKm(body.position, direction, viewingDistanceKm(body));
}

/** The body whose surface is closest, with altitude above its largest radius. */
export function nearestBody(position, bodies) {
  let nearest = null;
  let altitudeKm = Infinity;
  for (const body of bodies) {
    const altitude = distanceKm(position, body.position) - body.radiusKm;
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
 * @param places the solar system, or the atlas, which adds everything beyond it
 */
export function currentPlace(state, places) {
  const clouds = (places.places ?? []).filter(({ solid, drawn }) => drawn && !solid);
  const away = distanceKm(state.position, places.get('sun').position) > LEFT_HOME_KM;
  let visiting = null;
  let largest = null;
  let closest = null;
  for (const body of [...places.bodies, ...clouds]) {
    const cloud = body.solid === false;
    const km = distanceKm(state.position, body.position);
    const size = body.radiusKm / km;
    const isHere = km < body.radiusKm * (cloud ? VISITING_CLOUD_RADII : VISITING_RADII);
    if (isHere && (!visiting || km < visiting.km)) visiting = { body, km };
    const isNear = km < body.radiusKm * (cloud ? NEAR_CLOUD_RADII : NEAR_RADII);
    if (isNear && (!largest || size > largest.size)) largest = { body, km, size };
    // From between the stars the whole solar system is one point, so call it the Sun.
    const counts = body.kind !== 'moon' && (!away || body.galactic || body.kind === 'star');
    if (counts && (!closest || km < closest.km)) closest = { body, km };
  }
  const { body, km } = visiting ?? largest ?? closest;
  return { body, altitudeKm: Math.max(0, km - body.radiusKm), near: Boolean(visiting ?? largest), away };
}

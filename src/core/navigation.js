// Where to stop, and what is nearby.

import { LEFT_HOME_KM, directionTo } from './atlas.js';
import { clearanceRadiusKm } from './collision.js';
import { KM_PER_LIGHT_YEAR, directionFromGalactic, distanceKm, moveKm, toFrame } from './frames.js';
import { add, cross, dot, length, normalize, scale } from './vec3.js';

const VISITING_RADII = 10;
const NEAR_RADII = 100;
// Nebulae, clusters and regions have no edge to be near, so you have to be almost inside.
const VISITING_CLOUD_RADII = 1.2;
const NEAR_CLOUD_RADII = 3;
const CLOUD_VIEW_RADII = 2.2;
// Past these, in light-years, the ship has left the disk of the galaxy and can look back at it.
const ABOVE_DISK_LY = 5000;
const BEYOND_DISK_LY = 56000;
const OUTSIDE_STARS_LY = 150000;
/** Farther than this from the center of the Milky Way, in light-years, the ship is between the galaxies. */
export const LEFT_GALAXY_LY = 400000;
const GALACTIC_NORTH = directionFromGalactic(0, 90);

/** Distance from a body's center where it (and any bright rings) fills the view well. */
export function viewingDistanceKm(body) {
  if (body.viewingKm) return body.viewingKm;
  if (body.viewingLy) return body.viewingLy * KM_PER_LIGHT_YEAR;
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

/** Where a position is in the galaxy, in light-years: from the center, and above (or below) the disk. */
export function galacticPlace(position) {
  const point = toFrame(position, 'galaxy');
  const centerLy = length(point);
  const aboveLy = dot(point, GALACTIC_NORTH);
  const isOutside = Math.abs(aboveLy) > ABOVE_DISK_LY || centerLy > BEYOND_DISK_LY;
  return { centerLy, aboveLy, isOutside, isBeyond: centerLy > LEFT_GALAXY_LY };
}

/** What kind of place a position is in, for the speeds worth offering: 'worlds', 'stars' or 'galaxies'. @param altitudeKm to the nearest solid body */
export function realmAt(position, altitudeKm) {
  if (altitudeKm < LEFT_HOME_KM) return 'worlds';
  return galacticPlace(position).centerLy > OUTSIDE_STARS_LY ? 'galaxies' : 'stars';
}

const HOME = Object.freeze({ x: 0, y: 0, z: 0, frame: 'solar' });

/** Direction from the middle of a nebula, cluster, region or galaxy to its best side: as we know it from Earth, nebulae a little from above. */
export const cloudSide = (cloud) => normalize(cloud.arriveFrom ?? (cloud.extragalactic ? directionTo(cloud.position, HOME) : null) ?? add(directionTo(cloud.position, HOME), scale(GALACTIC_NORTH, 0.25)));

/** How far autopilot has to go from here, before any curves, and whether it is already there. */
export function wayTo(position, target) {
  const distance = distanceKm(position, target.position);
  const viewing = viewingDistanceKm(target);
  if (target.solid !== false) {
    const remainingKm = Math.max(0, distance - viewing);
    return { remainingKm, here: remainingKm <= distance * 0.002 };
  }
  // You can be inside a cloud, or all of the galaxy, and still have the best view ahead of you.
  const remainingKm = distanceKm(position, moveKm(target.position, cloudSide(target), viewing));
  return { remainingKm, here: remainingKm < viewing * 0.05 };
}

const cloudsOf = (places) => (places.places ?? []).filter(({ id, solid, drawn }) => drawn && !solid && id !== 'milky-way');

const BETWEEN_GALAXIES_KM = 3e6 * KM_PER_LIGHT_YEAR; // the next galaxy is seldom farther

/** The two ends of a Cruise: how far the ship is from what it leaves, and will be from what it nears. */
export function cruiseEnds(position, target, places) {
  let startScaleKm = distanceKm(position, nearestBody(position, places.bodies).body.position);
  let fromCloud = false;
  for (const cloud of cloudsOf(places)) {
    const km = Math.max(distanceKm(position, cloud.position), cloud.radiusKm * 0.3);
    if (km < startScaleKm) { startScaleKm = km; fromCloud = true; }
  }
  startScaleKm = Math.min(startScaleKm, BETWEEN_GALAXIES_KM);
  const isOurs = (place) => galacticPlace(place).centerLy < LEFT_GALAXY_LY;
  return {
    startScaleKm, endScaleKm: viewingDistanceKm(target), galaxy: { start: isOurs(position), end: isOurs(target.position) }, clouds: { start: fromCloud, end: target.solid === false },
    home: { start: distanceKm(position, HOME) < LEFT_HOME_KM, end: !target.galactic },
  };
}

/**
 * The world being visited up close; failing that, the one that looks largest;
 * and in open space (`near: false`) the nearest one that is not a moon. This
 * keeps you "at Jupiter" when Io happens to be a little closer, and "at Phobos"
 * even though Mars fills more of the sky.
 * @param places the solar system, or the atlas, which adds everything beyond it
 */
export function currentPlace(state, places) {
  const away = distanceKm(state.position, places.get('sun').position) > LEFT_HOME_KM;
  // From between the galaxies every star is lost in its own, so only galaxies count.
  const { isOutside, isBeyond } = away && places.has?.('milky-way') ? galacticPlace(state.position) : {};
  const candidates = isBeyond ? [places.get('milky-way'), ...cloudsOf(places).filter(({ extragalactic }) => extragalactic)]
    : [...places.bodies, ...cloudsOf(places)];
  let visiting = null;
  let largest = null;
  let closest = null;
  for (const body of candidates) {
    const cloud = body.solid === false;
    const km = distanceKm(state.position, body.position);
    const size = body.radiusKm / km;
    const isHere = km < body.radiusKm * (cloud ? VISITING_CLOUD_RADII : VISITING_RADII);
    if (isHere && (!visiting || km < visiting.km)) visiting = { body, km };
    // Where autopilot stops for a galaxy or nebula always counts, however far back that is.
    const isNear = km < (cloud ? Math.max(body.radiusKm * NEAR_CLOUD_RADII, viewingDistanceKm(body) * 1.05) : body.radiusKm * NEAR_RADII);
    if (isNear && (!largest || size > largest.size)) largest = { body, km, size };
    // From between the stars the whole solar system is one point, so call it the Sun.
    const counts = body.kind !== 'moon' && (!away || body.galactic || body.kind === 'star');
    if (counts && (!closest || km < closest.km)) closest = { body, km };
  }
  // A viewpoint inside a nebula or galaxy is where you are, as soon as you have come to look at it.
  if (visiting?.body.solid === false) {
    for (const body of candidates) {
      const km = distanceKm(state.position, body.position);
      if (body.solid === false && body.parent === visiting.body.id && km < body.radiusKm * NEAR_CLOUD_RADII) visiting = { body, km };
    }
  }
  // High above the disk, the place to be at is the galaxy itself.
  if (!visiting && !largest && isOutside && !isBeyond) {
    const body = places.get('milky-way');
    return { body, altitudeKm: distanceKm(state.position, body.position), near: true, away };
  }
  const { body, km } = visiting ?? largest ?? closest;
  return { body, altitudeKm: Math.max(0, km - body.radiusKm), near: Boolean(visiting ?? largest), away };
}

// Where everything is on a given date: heliocentric km, J2000 ecliptic axes.

import { AU_KM, DEG } from './units.js';
import { centuriesSinceJ2000 } from './time.js';
import { directionFromRaDec } from './frames.js';
import { orbitPosition } from './kepler.js';
import { CATALOG } from './catalog.js';
import { add, addScaled, cross, scale, vec } from './vec3.js';

const GAUSS_DEG_PER_DAY = 0.9856076686; // mean motion of a 1 au orbit

function planetPosition(orbit, days) {
  const t = centuriesSinceJ2000(days);
  const [a, e, i, L, peri, node] = orbit.values.map((value, k) => value + orbit.rates[k] * t);
  return orbitPosition({
    a: a * AU_KM,
    e,
    inclination: i * DEG,
    node: node * DEG,
    periapsis: (peri - node) * DEG,
    meanAnomaly: (L - peri) * DEG,
  });
}

function osculatingPosition(orbit, days) {
  const motion = GAUSS_DEG_PER_DAY / orbit.a ** 1.5;
  return orbitPosition({
    a: orbit.a * AU_KM,
    e: orbit.e,
    inclination: orbit.i * DEG,
    node: orbit.node * DEG,
    periapsis: orbit.w * DEG,
    meanAnomaly: (orbit.m + motion * (days - orbit.epochDays)) * DEG,
  });
}

/** x toward the plane's node on the J2000 equator, z along its pole. */
export function planeAxes(raDeg, decDeg) {
  const z = directionFromRaDec(raDeg, decDeg);
  const x = directionFromRaDec(raDeg + 90, 0);
  return { x, y: cross(z, x), z };
}

const inAxes = (axes, v) =>
  addScaled(addScaled(scale(axes.x, v.x), axes.y, v.y), axes.z, v.z);

function moonOffset(orbit, days) {
  // An inclined orbit's node drifts backward, or forward if the moon is retrograde.
  const retrograde = orbit.i > 90;
  const nodeRate = orbit.nodeYears
    ? ((retrograde ? 1 : -1) * 360) / (orbit.nodeYears * 365.25)
    : 0;
  const argumentRate = orbit.rate - (retrograde ? -nodeRate : nodeRate);
  return inAxes(planeAxes(...orbit.pole), orbitPosition({
    a: orbit.a,
    e: orbit.e,
    inclination: orbit.i * DEG,
    node: (orbit.node + nodeRate * days) * DEG,
    periapsis: orbit.w * DEG,
    meanAnomaly: (orbit.m + argumentRate * days) * DEG,
  }));
}

/** Earth to Moon, from the Astronomical Almanac's low-precision series (about 0.3 degrees). */
function earthMoonOffset(days) {
  const t = centuriesSinceJ2000(days);
  const s = (phase, rate) => Math.sin((phase + rate * t) * DEG);
  const c = (phase, rate) => Math.cos((phase + rate * t) * DEG);
  const longitudeOfDate = 218.32 + 481267.881 * t
    + 6.29 * s(135.0, 477198.87) - 1.27 * s(259.3, -413335.36)
    + 0.66 * s(235.7, 890534.22) + 0.21 * s(269.9, 954397.74)
    - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.5, 966404.03);
  const longitude = (longitudeOfDate - 1.397 * t) * DEG; // precession back to J2000
  const latitude = (5.13 * s(93.3, 483202.02) + 0.28 * s(228.2, 960400.89)
    - 0.28 * s(318.3, 6003.15) - 0.17 * s(217.6, -407332.21)) * DEG;
  const parallax = 0.9508 + 0.0518 * c(135.0, 477198.87) + 0.0095 * c(259.3, -413335.36)
    + 0.0078 * c(235.7, 890534.22) + 0.0028 * c(269.9, 954397.74);
  const r = 6378.14 / Math.sin(parallax * DEG);
  return {
    x: r * Math.cos(latitude) * Math.cos(longitude),
    y: r * Math.cos(latitude) * Math.sin(longitude),
    z: r * Math.sin(latitude),
  };
}

function offsetFromParent(body, days) {
  switch (body.orbit?.type) {
    case 'jpl': return planetPosition(body.orbit, days);
    case 'osculating': return osculatingPosition(body.orbit, days);
    case 'moon': return moonOffset(body.orbit, days);
    case 'earth-moon': return earthMoonOffset(days);
    default: return vec();
  }
}

/** @returns {Map<string, {x,y,z}>} position of every body, `days` from J2000 */
export function computePositions(days) {
  const offsets = new Map(CATALOG.map((body) => [body.id, offsetFromParent(body, days)]));
  const positions = new Map();
  for (const body of CATALOG) {
    let position = offsets.get(body.id);
    if (body.barycenterWith) {
      // The elements track the balance point; the planet sits opposite its moon.
      const { moon, massRatio } = body.barycenterWith;
      position = addScaled(position, offsets.get(moon), -massRatio / (1 + massRatio));
    }
    // Parents come before children in the catalog.
    positions.set(body.id, body.parent ? add(positions.get(body.parent), position) : position);
  }
  return positions;
}

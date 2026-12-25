// The way home from the edge of everything: one unbroken fall that ends with the Sun rising over
// Earth. Pure math.
//
// All the way down, the ship's place is a direction from Earth and a distance that shrinks by the
// clock, so a second near Neptune shows as much as a second among the galaxies. It is all worked out
// from Earth, in km, and a double keeps the same share of any distance: the ship never shakes.
//
// Meanwhile the direction swings slowly around to Earth's night side. So the ship falls toward
// the Sun with Earth in front of it: the last thing to happen is an eclipse, and then a sunrise.

import { clearanceRadiusKm } from '../core/collision.js';
import { KM_PER_LIGHT_YEAR, KM_PER_MPC, directionFromGalactic, displacementKm } from '../core/frames.js';
import { AU_KM } from '../core/units.js';
import { add, addScaled, cross, dot, length, normalize, quatLookAlong, rotate, scale, sub, vec } from '../core/vec3.js';
import { MOMENTS } from './timeline.js';
import { between, curveThrough, smooth, upright } from './steer.js';

export const FALL_SECONDS = MOMENTS.home.arrived;
const LATER = FALL_SECONDS - 42; // the last 42 seconds are timed from their own start

/** Seconds, and how far from Earth, in km. The first is wherever the ship is. The distances down to a billion light-years mirror the way out. */
const WAY = [
  [5, 4.505e10 * KM_PER_LIGHT_YEAR], [8, 4.47e10 * KM_PER_LIGHT_YEAR], [12, 4.1e10 * KM_PER_LIGHT_YEAR], [16, 3.6e10 * KM_PER_LIGHT_YEAR],
  [22, 2.75e10 * KM_PER_LIGHT_YEAR], [27.5, 1.65e10 * KM_PER_LIGHT_YEAR], [32, 6.5e9 * KM_PER_LIGHT_YEAR], [35, 1.2e9 * KM_PER_LIGHT_YEAR],
  [37.6, 45 * KM_PER_MPC], [LATER + 20.6, 1.5 * KM_PER_MPC],
  [LATER + 24.6, 1.45e5 * KM_PER_LIGHT_YEAR], [LATER + 28, 2200 * KM_PER_LIGHT_YEAR], [LATER + 31.2, 3 * KM_PER_LIGHT_YEAR], [LATER + 33.2, 32 * AU_KM],
];
const NEAR = [[LATER + 35, 45], [LATER + 36.4, 3.4], [FALL_SECONDS, 1.5]]; // the same, in Earth's radii
const TURN_SECONDS = MOMENTS.home.facesHome; // to turn around, while the place it leaves is still there to see
const SWING = [32, LATER + 31]; // seconds during which it comes around to the night side
/** How far the ship is around Earth, as a share of where the Sun touches Earth's edge: at 1 it does. */
const SUN_CLIMBS = [[0, 0.72], [LATER + 36, 0.76], [LATER + 38.6, 1.0], [FALL_SECONDS, 1.12]];
/** Our galaxy's north is up while it is in view, and then the edge of Earth that the Sun comes over. */
const NORTH_UP = [27, 37];
const EARTH_UP = [LATER + 23, LATER + 33.5];
/** Degrees from north toward the east, where it is morning: which part of the edge the Sun rises over, tried in turn. */
const ROLLS = [55, 70, 40, 85, 25, 100, 5, 115, -25, 130, -55, 160, -85, -120];
const MORNING = 8; // as many of them are on the morning side, and the one with the most city lights is taken
const ROOM = 4; // times the safety limit to keep from everything on the way
const GALACTIC_NORTH = directionFromGalactic(0, 90);
const ECLIPTIC_NORTH = vec(0, 0, 1);

/** How near a straight line from a to b passes to p. */
function passes(a, b, p) {
  const way = sub(b, a);
  const t = Math.min(1, Math.max(0, dot(sub(p, a), way) / Math.max(dot(way, way), 1e-9)));
  return length(sub(p, addScaled(a, way, t)));
}

/**
 * @param position where the ship is, in any frame, @param orientation how it is turned
 * @param earth, sun from the atlas, @param bodies what to keep clear of in the solar system
 * @param lightsBelow (direction from Earth's center) how brightly its cities shine there, optional: it ends where most of them are in view
 * @returns {{seconds, distanceKm, topSpeedKmS, at(seconds)}} `at` gives `{ position, orientation, direction, remainingKm, speedKmS }`
 */
export function createFall({ position, orientation, earth, sun, bodies, lightsBelow = () => 0 }) {
  const out = displacementKm(earth.position, position);
  const startKm = length(out);
  const from = normalize(out);
  const toSun = normalize(sub(sun.position, earth.position));
  const farKm = curveThrough([
    [0, Math.log(startKm)],
    ...WAY.filter(([, km]) => km < startKm).map(([seconds, km]) => [seconds, Math.log(km)]), ...NEAR.map(([seconds, radii]) => [seconds, Math.log(radii * earth.radiusKm)]),
  ]);
  const climbs = curveThrough(SUN_CLIMBS);
  const [upBefore, aheadBefore] = [vec(0, 1, 0), vec(0, 0, -1)].map((axis) => rotate(orientation, axis));

  function along(rise) {
    const spot = (seconds) => {
      const km = Math.exp(farKm(seconds));
      const angle = Math.asin(earth.radiusKm / km) * climbs(seconds);
      const night = add(scale(toSun, -Math.cos(angle)), scale(rise, Math.sin(angle)));
      return { km, outward: between(from, night, smooth(...SWING, seconds)) };
    };
    return spot;
  }
  const placeAt = ({ km, outward }) => addScaled(earth.position, outward, km);
  const isClear = (spot) => {
    let before = null;
    for (let seconds = SWING[1] - 1; seconds <= FALL_SECONDS; seconds += 0.02) {
      const now = placeAt(spot(seconds));
      if (before && bodies.some((body) => body !== earth && passes(before, now, body.position) < clearanceRadiusKm(body) * ROOM)) return false;
      before = now;
    }
    return true;
  };

  const north = normalize(addScaled(ECLIPTIC_NORTH, toSun, -dot(ECLIPTIC_NORTH, toSun)));
  const aside = cross(toSun, north);
  const rises = ROLLS.map((degrees) => add(scale(north, Math.cos((degrees * Math.PI) / 180)), scale(aside, Math.sin((degrees * Math.PI) / 180))));
  // What is in view at the end: from right below the ship to where the Sun comes up.
  const worth = (one) => {
    const { outward } = along(one)(FALL_SECONDS);
    const sideways = cross(outward, toSun);
    let sum = 0;
    for (const ahead of [0, 10, 20, 30, 40]) for (const side of [-16, 0, 16]) {
      const [a, b] = [(ahead * Math.PI) / 180, (side * Math.PI) / 180];
      sum += lightsBelow(normalize(add(addScaled(scale(outward, Math.cos(a)), toSun, Math.sin(a)), scale(sideways, Math.sin(b))))) * (side ? 0.6 : 1);
    }
    return sum;
  };
  const fit = rises.filter((one, i) => i < MORNING && isClear(along(one)));
  const rise = fit.length ? fit.map((one) => [one, worth(one)]).reduce((best, one) => (one[1] > best[1] * 1.15 ? one : best))[0] : rises.find((one) => isClear(along(one))) ?? rises[0];
  const spot = along(rise);

  /** It turns to the side, not head over heels. */
  function turnAround(home, share) {
    if (dot(aheadBefore, home) > -0.985) return between(aheadBefore, home, share);
    const half = normalize(add(cross(aheadBefore, upBefore), scale(home, 0.02)));
    return share < 0.5 ? between(aheadBefore, half, share * 2) : between(half, home, share * 2 - 1);
  }

  const speedAt = (seconds) => {
    const [a, b] = [Math.max(0, seconds - 0.005), Math.min(FALL_SECONDS, seconds + 0.005)];
    return length(sub(placeAt(spot(b)), placeAt(spot(a)))) / (b - a);
  };
  let topSpeedKmS = 0;
  for (let seconds = 0; seconds <= FALL_SECONDS; seconds += 0.1) topSpeedKmS = Math.max(topSpeedKmS, speedAt(seconds));

  return Object.freeze({
    seconds: FALL_SECONDS, distanceKm: startKm, topSpeedKmS,
    at(elapsed) {
      const seconds = Math.min(FALL_SECONDS, Math.max(0, elapsed));
      const here = spot(seconds);
      const place = placeAt(here);
      // It looks where it falls: at the Sun, which from far away is home.
      const home = normalize(sub(sun.position, place));
      const ahead = seconds < TURN_SECONDS ? turnAround(home, smooth(0, TURN_SECONDS, seconds)) : home;
      let up = add(scale(upBefore, 1 - smooth(...NORTH_UP, seconds)), scale(GALACTIC_NORTH, smooth(...NORTH_UP, seconds)));
      up = add(scale(normalize(up), 1 - smooth(...EARTH_UP, seconds)), scale(rise, smooth(...EARTH_UP, seconds)));
      return {
        position: { ...place, frame: 'solar' }, direction: scale(here.outward, -1),
        orientation: quatLookAlong(ahead, upright(up, ahead)),
        remainingKm: Math.max(0, here.km - Math.exp(farKm(FALL_SECONDS))), speedKmS: seconds >= FALL_SECONDS ? 0 : speedAt(seconds), fromHomeKm: here.km,
      };
    },
  });
}

// The way out: from wherever the ship is to the wall of the oldest light, through it, and around to
// face home. Pure math.
//
// The same story has to fit any start, from beside the Milky Way to 11 billion light-years out. So the
// path is made of one schedule, how far the ship has come after so many seconds, and of two shapes.
// From nearby it is a straight line to the edge. From very far away that line would lead back past
// home first, so there the ship heads straight outward and bends toward the edge as it goes. Either
// way it only ever gets farther from home once it matters, which is what makes farther mean older.

import { KM_PER_LIGHT_YEAR, displacementKm, moveKm } from '../core/frames.js';
import { add, addScaled, cross, dot, length, normalize, quatLookAlong, scale, sub } from '../core/vec3.js';
import { MOMENTS, OUT_SECONDS } from './timeline.js';
import { anyAcross, between, curveThrough, smooth, turnedBetween, upright } from './steer.js';

const LY = KM_PER_LIGHT_YEAR;
const GLY = 1e9 * LY;
/** The middle of the wall lies this far short of where the ship comes to rest. */
export const WALL_SHORT_OF_REST_LY = 1.6e8;

const FIRST_TURN = [0.2, 7.6]; // seconds, to face the edge
const LAST_TURN = [MOMENTS.out.turns, MOMENTS.out.facesHome];
const OUTWARD = [18, 36]; // to face straight away from home
const RIGHTED = [9, 38]; // to come the right way up for the place beyond
const JOIN = [50, 54]; // counted from the start before this, from the end after it
const START_SHARE = 0.04; // of the distance to the nearest galaxy: the scale on which the ship sets off
const NEAR_LY = [2e4, 6e6]; // that distance is taken to lie between these
const FAR_START_LY = 1e9; // from farther out than this, outward first
const BENDS = [0, 0.8]; // as shares of the way, because a turn before it is under way would be a swerve
const CLEAR_RADII = 1.3; // to keep from the middle of any galaxy
const WATCHED_LY = 8e7; // galaxies farther away than this are passed too fast to matter

/** How far the ship has come, in km: `[seconds, km]`. The first ones follow from `nearKm`. */
const FROM_START = [[11, 0.09], [15, 0.6], [20, 2.5], [28, 8.5], [36, 17.8], [43, 26.4], [49, 33.9], [54, 40.2], [58, 45]];
/** And how far it still has to go, in light-years. */
const TO_REST = [[48, 1.3e10], [54, 5e9], [57, 1.1e9], [60, 2e8], [63, 4.5e7], [66, 7e6], [69, 8.5e5], [72, 1.6e5], [77, 3.5e4], [83, 1e4], [90, 1e3]];

/**
 * How to pass clear of the galaxies near the start. @returns `{ aside, km, by }`: how far to move over,
 * and the distance along the way by which it is done
 */
export function stepAside(position, ahead, around) {
  const things = around.map(({ position: at, radiusKm }) => ({ to: displacementKm(position, at), radiusKm }))
    .filter(({ to, radiusKm }) => length(to) < Math.max(WATCHED_LY * LY, radiusKm * 40) && dot(to, ahead) > 0)
    .map(({ to, radiusKm }) => ({ to, along: dot(to, ahead), clear: Math.min(radiusKm * CLEAR_RADII, length(to) * 0.8) }));
  const near = ({ to, along, clear }) => length(addScaled(to, ahead, -along)) < clear;
  const blocking = things.filter(near);
  const none = { aside: anyAcross(ahead), km: 0, by: 1 };
  if (!blocking.length) return none;
  const by = Math.min(...blocking.map(({ along }) => along)) * 0.8;
  const most = Math.max(...blocking.map(({ clear }) => clear));
  const [across, up] = [none.aside, cross(ahead, none.aside)];
  const isClear = (aside, km) => things.every(({ to, along, clear }) => {
    for (let share = 0.05; share < 2; share += 0.05) {
      const at = add(scale(ahead, along * share), scale(aside, km * smooth(0, by, along * share)));
      if (length(sub(to, at)) < clear) return false;
    }
    return true;
  });
  for (const share of [0.4, 0.7, 1, 1.4, 1.8, 2.4, 3.2, 5]) {
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const aside = add(scale(across, Math.cos(angle)), scale(up, Math.sin(angle)));
      if (isClear(aside, most * share)) return { aside, km: most * share, by };
    }
  }
  return none;
}

/**
 * @param position where the ship is, in any frame, @param orientation how it is turned
 * @param home the Sun's position, @param rest where the ship comes to rest, @param axes `{ right, up, back }` there
 * @param around the galaxies to keep clear of: `{ position, radiusKm }`
 * @returns `{ at(seconds) }`, which gives `{ position, orientation, speedKmS, fromHomeKm }`
 */
export function createWayOut({ position, orientation, home, rest, axes, around = [] }) {
  const start = displacementKm(home, position);
  const goal = displacementKm(home, rest);
  const [startKm, restKm] = [length(start), length(goal)];
  const [outward, edgeward] = [startKm > 0 ? scale(start, 1 / startKm) : normalize(goal), scale(goal, 1 / restKm)];
  const isFar = startKm > FAR_START_LY * LY;

  const nearestKm = Math.min(...around.map((one) => length(displacementKm(position, one.position))), NEAR_LY[1] * LY);
  const unit = Math.max(NEAR_LY[0] * LY, nearestKm) * START_SHARE;
  const begin = curveThrough([[0, 0], [2, 0.12], [5.2, Math.log1p(0.8 / START_SHARE)], [8, Math.log1p(14 / START_SHARE)],
    ...FROM_START.map(([seconds, gly]) => [seconds, Math.log1p((gly * GLY) / unit)])]);
  const left = curveThrough([...TO_REST.map(([seconds, ly]) => [seconds, Math.log(ly)]), [OUT_SECONDS, 0]]);
  /** How far along the way, 0 to `restKm`. */
  const comeKm = (seconds) => {
    const early = Math.min(restKm, Math.expm1(begin(seconds)) * unit);
    if (seconds <= JOIN[0]) return early;
    const leftKm = Math.exp(left(seconds)) * LY * (1 - smooth(OUT_SECONDS - 6, OUT_SECONDS, seconds));
    return early + (restKm - leftKm - early) * smooth(...JOIN, seconds);
  };

  const heading = isFar ? outward : normalize(sub(goal, start));
  const over = stepAside(position, heading, around);
  /** The ship's place measured from its start, in km. Near the start nothing here is a difference of two large numbers. */
  function moved(seconds, withAside = true) {
    const km = comeKm(seconds);
    const share = km / restKm;
    const aside = scale(over.aside, withAside ? over.km * smooth(0, over.by, km) * (1 - share) : 0);
    if (!isFar) return add(scale(sub(goal, start), share), aside);
    const out = startKm + (restKm - startKm) * share;
    const bend = smooth(...BENDS, share);
    if (bend === 0) return add(scale(outward, out - startKm), aside);
    return add(sub(scale(between(outward, edgeward, bend), out), start), aside);
  }
  const speedAt = (seconds) => {
    const [a, b] = [Math.max(0, seconds - 0.005), Math.min(OUT_SECONDS, seconds + 0.005)];
    return length(sub(moved(b), moved(a))) / (b - a);
  };
  function wayAt(seconds) {
    if (!isFar) return heading;
    // It does not nod when it steps aside for a galaxy.
    const [a, b] = [moved(seconds, false), moved(seconds + 0.02, false)];
    const way = sub(b, a);
    return length(way) > 0 ? normalize(way) : heading;
  }

  const upAtStart = Math.abs(dot(axes.up, heading)) > 0.97 ? axes.right : axes.up;
  function facing(seconds) {
    if (seconds > LAST_TURN[0]) {
      // Around to the right, level all the way.
      const angle = Math.PI * smooth(...LAST_TURN, seconds);
      const [ahead, side] = [scale(axes.back, -1), axes.right];
      return quatLookAlong(add(scale(ahead, Math.cos(angle)), scale(side, Math.sin(angle))), axes.up);
    }
    // First along its way, then straight away from home, where the wall is nearest, and at last to the edge.
    const fromHome = normalize(add(start, moved(Math.min(seconds, 57))));
    const ahead = normalize(between(between(wayAt(Math.min(seconds, 57)), fromHome, smooth(...OUTWARD, seconds)), edgeward, smooth(50, 57, seconds)));
    const up = add(scale(upAtStart, 1 - smooth(...RIGHTED, seconds)), scale(axes.up, smooth(...RIGHTED, seconds)));
    const goalNow = quatLookAlong(ahead, upright(up, ahead));
    const share = smooth(...FIRST_TURN, seconds);
    return share < 1 ? turnedBetween(orientation, goalNow, share) : goalNow;
  }

  return Object.freeze({
    seconds: OUT_SECONDS,
    at(elapsed) {
      const seconds = Math.min(OUT_SECONDS, Math.max(0, elapsed));
      const way = moved(seconds);
      return {
        // At the end count from the place itself, which keeps it exact there.
        position: seconds < 57 ? moveKm(position, way) : moveKm(rest, sub(add(start, way), goal)),
        orientation: facing(seconds), speedKmS: speedAt(seconds), fromHomeKm: length(add(start, way)),
      };
    },
  });
}

// Where the camera is at every moment of the film. The whole film is one long move
// straight back: away from a blossom, from Earth, down the aisle, out of the galaxy.
// Begin runs the same road forward again. Pure, so Node can test it.

import { LOOP_SECONDS } from './timeline.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (from, to, x) => {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** Up from 0 to 1 over [a, b], and back down over [c, d]. */
export const window_ = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x));

/** A smooth curve through [time, value] points that never overshoots them. */
export function createCurve(points) {
  const n = points.length;
  const slope = [];
  for (let i = 0; i < n - 1; i++) slope.push((points[i + 1][1] - points[i][1]) / (points[i + 1][0] - points[i][0]));
  const tangent = points.map((_, i) => {
    if (i === 0 || i === n - 1 || slope[i - 1] * slope[i] <= 0) return 0;
    const before = points[i][0] - points[i - 1][0];
    const after = points[i + 1][0] - points[i][0];
    const [a, b] = [2 * after + before, after + 2 * before];
    return (a + b) / (a / slope[i - 1] + b / slope[i]);
  });
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    let i = 0;
    while (x > points[i + 1][0]) i++;
    const h = points[i + 1][0] - points[i][0];
    const t = (x - points[i][0]) / h;
    return points[i][1] * (1 + 2 * t) * (1 - t) ** 2 + points[i + 1][1] * t * t * (3 - 2 * t)
      + h * (tangent[i] * t * (1 - t) ** 2 - tangent[i + 1] * t * t * (1 - t));
  };
}

export const LIGHT_YEARS_PER_UNIT = 1.5; // of the cathedral
const CATHEDRAL_MIDDLE = -10; // the pull-back is measured from here, along the aisle
const EARTH_KM = 6378;

// Scenes 1 and 2 ------------------------------------------------------------

/** Meters from the camera to what it looks at on the ship. */
const shipDistance = createCurve([[0, 1.15], [1.6, 1.35], [3.4, 11], [6, 46], [8.6, 62], [10.5, 190], [13, 1500]]);
/** 0: looking at the first blossom. 1: looking at the whole ship. */
const shipFocus = createCurve([[0, 0], [1.6, 0.04], [4.2, 0.85], [6, 1]]);
/** Kilometers from Earth's center, as a logarithm. */
const homeDistance = createCurve([[8.4, Math.log(1.6 * EARTH_KM)], [9.3, Math.log(2.2 * EARTH_KM)], [11.2, Math.log(5e6)], [13.4, Math.log(9e8)]]);
/** Degrees the Sun has climbed above the point where it touches Earth's edge. */
const sunClimb = createCurve([[0, -1.7], [6, -1.1], [8.2, 0.02], [9.6, 1.5], [13, 2]]);

export function homeAt(filmTime) {
  // As the loop closes, the first blossom is already waiting where the web comes together.
  const closing = filmTime > 20;
  const time = closing ? 0 : filmTime;
  return {
    shipMeters: shipDistance(time),
    shipFocus: shipFocus(time),
    earthKm: Math.exp(homeDistance(time)),
    sunClimb: sunClimb(time),
    /** How far the light has spread from blossom to blossom, in meters. */
    wake: time < 0.8 ? 0 : 34 * ((time - 0.8) / 4.6) ** 2.3,
    /** The first blossom, from a spark to full light. */
    spark: closing ? 0.1 * smooth(38.7, 39.9, filmTime) : 0.1 + 0.9 * smooth(0.5, 2.4, time),
    starlight: smooth(3.2, 7, time),
    /** Darkness over everything beyond the ship. */
    veil: 1 - smooth(3.6, 6.8, time),
    sap: smooth(3.8, 6.5, time),
    power: 0.55 * smooth(6.5, 9, time),
    /** Sunlight caught in the thin air along Earth's edge. */
    dawn: window_(6.6, 8.3, 9.0, 10.2, time),
    glare: 1 - 0.93 * smooth(9.4, 12.2, time),
    shown: 1 - smooth(13.2, 14.2, time),
  };
}

// Scene 3 ---------------------------------------------------------------------

const aisle = createCurve([[12.2, -18], [14.4, -7.5], [17.2, 0.6], [21, 3.4], [30, 8.5]]);
const pullBack = createCurve([
  [30, Math.log(8.5 - CATHEDRAL_MIDDLE)], [31.1, 4.4], [32.2, 8.2], [33.3, Math.log(56000)], [34.3, Math.log(70000)],
  [35.1, 14.8], [36.3, Math.log(1.2e8)], [38.2, Math.log(1.7e8)], [LOOP_SECONDS, Math.log(1.75e8)],
]);

/** Distance from the middle of the cathedral, in its units. */
export const distanceAt = (time) => (time < 30 ? aisle(time) - CATHEDRAL_MIDDLE : Math.exp(pullBack(time)));
const logDistance = (time) => Math.log(Math.max(1, distanceAt(time)));

export function cathedralAt(time) {
  const far = distanceAt(time);
  return {
    shown: smooth(12.4, 14.0, time) * (1 - smooth(4.6, 6.4, logDistance(time))) * (time > 34 ? 0 : 1),
    /** The light down the aisle, lost to sight once the camera is well outside. */
    light: 1 - smooth(3.3, 4.3, logDistance(time)),
    z: CATHEDRAL_MIDDLE + far,
    x: 0.35 * Math.sin((time - 13) * 0.19) * window_(13, 17, 28, 31, time),
    y: 0.3 * smooth(13, 20, time) + 1.4 * smooth(29.5, 31.5, time),
    pitch: 10 * window_(13.5, 18, 29.8, 32, time), // degrees
    /** The height the pillars have grown to. */
    rise: -11 + 45 * smooth(12.4, 17.5, time),
    /** Everything brightens slowly toward the middle of the scene. */
    swell: 0.42 + 0.58 * smooth(14, 21, time) - 0.12 * smooth(28, 31, time),
  };
}

// Scenes 4 and 5 ----------------------------------------------------------------

export function galaxyAt(time) {
  const lightYears = distanceAt(time) * LIGHT_YEARS_PER_UNIT;
  const log = Math.log(Math.max(1, lightYears));
  return {
    lightYears,
    shown: time < 29 ? 0 : smooth(7.4, 9.7, log) * (1 - smooth(13.0, 15.8, log)),
    /** 0: the nebula is in the middle of the picture. 1: the whole galaxy is. */
    centered: smooth(8.2, 11.6, log),
    /** The nebula as one glow in a spiral arm. */
    spot: time < 29 ? 0 : smooth(5.0, 6.8, log) * (1 - smooth(12.4, 15.2, log)),
  };
}

export function webAt(time) {
  const megaLightYears = (distanceAt(time) * LIGHT_YEARS_PER_UNIT) / 1e6;
  return {
    megaLightYears,
    shown: time < 33 ? 0 : smooth(13.0, 15.5, Math.log(Math.max(1, megaLightYears * 1e6))) * (1 - smooth(39.0, 39.9, time)),
    /** Strands of galaxies drawing together into branches. */
    branches: clamp01((time - 37.1) / 1.9),
    /** The speck in the middle: our galaxy, then the first blossom. */
    speck: smooth(33.9, 35.2, time) * (1 - smooth(38.8, 39.9, time)),
  };
}

/** Stars streaming past, only while the camera moves quickly. */
export const streamingAt = (time) => Math.max(window_(9.8, 11.2, 13.4, 15.2, time), window_(30.2, 31, 32.2, 32.9, time), 0.6 * window_(34.4, 35.1, 35.5, 36.3, time)); // at the end, galaxies
/** A clock for the streaming stars that runs with the logarithm of distance. */
export const streamClock = (time) => (time < 16 ? homeDistance(time) : logDistance(time));

/** The real starry sky behind everything. */
export const skyAt = (time) => (time < 20 ? 1 - 0.55 * smooth(13.5, 16, time) : 0.45 * (1 - smooth(30.4, 31.6, time)));

/** The ship as one small light: how bright, and where in the picture (tangents). */
export function lanternAt(time) {
  const inAisle = smooth(12.5, 17, time);
  return {
    light: smooth(10.6, 12.4, time) * (1 - smooth(30, 31.2, time)),
    x: 0.012 * Math.sin(time * 0.31) * inAisle,
    y: -0.035 - 0.225 * inAisle + 0.006 * Math.sin(time * 0.53) * inAisle,
    size: 1 + 0.1 * inAisle - 0.35 * smooth(17, 30, time),
  };
}

// The dive ----------------------------------------------------------------------

export const HOME_TIME = 12.6; // going back, the film is left here and the approach to Earth begins
const TOGETHER_BEFORE = 9.6; // until now the ship is close, so it comes along

/** How much road each stretch of the film is worth when run backward. */
const ROAD = [[HOME_TIME, 0], [13.4, 0.25], [30, 1], [31, 1.12], [33.3, 1.75], [34.4, 1.85], [36.9, 2.45], [40, 2.6]];
const line = (table, x, from, to) => {
  if (x <= table[0][from]) return table[0][to];
  for (let i = 1; i < table.length; i++) {
    const [a, b] = [table[i - 1], table[i]];
    if (x <= b[from]) return a[to] + ((b[to] - a[to]) * (x - a[from])) / (b[from] - a[from]);
  }
  return table.at(-1)[to];
};

/**
 * What the dive shows.
 * @param from story time when Begin was pressed
 * @param dive 0 to 1
 * @returns {{time: number, home: number, together: boolean}} the film's time to show, and
 *   how far along the final approach is (0 to 1)
 */
export function diveAt(from, dive) {
  if (from < TOGETHER_BEFORE) return { time: from, home: dive, together: true };
  if (from <= HOME_TIME) return { time: from, home: dive, together: false };
  const road = line(ROAD, from, 0, 1);
  const share = 0.3 + 0.3 * Math.min(1, road / 2.4); // of the four seconds
  if (dive >= share) return { time: HOME_TIME, home: (dive - share) / (1 - share), together: false };
  const t = dive / share;
  return { time: line(ROAD, road * (1 - t * t * (1.6 - 0.6 * t)), 1, 0), home: 0, together: false };
}

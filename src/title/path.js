// Where the camera is at every moment of the film. The whole film is one long move
// straight back: away from a blossom, from Earth, out of the galaxy, and down the aisle
// of pillars that the web of galaxies draws together into.
// Begin runs the same road forward again. Pure, so Node can test it.

import { createCurve } from './curve.js';
export { createCurve };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (from, to, x) => {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};
/** Up from 0 to 1 over [a, b], and back down over [c, d]. */
export const window_ = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x));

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

export function homeAt(time) {
  return {
    shipMeters: shipDistance(time),
    shipFocus: shipFocus(time),
    earthKm: Math.exp(homeDistance(time)),
    sunClimb: sunClimb(time),
    /** How far the light has spread from blossom to blossom, in meters. */
    wake: time < 0.8 ? 0 : 34 * ((time - 0.8) / 4.6) ** 2.3,
    /** The first blossom, from a spark to full light. */
    spark: 0.1 + 0.9 * smooth(0.5, 2.4, time),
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

// Scenes 3 and 4 ----------------------------------------------------------------

/** Light-years from home, as a logarithm. */
const pullBack = createCurve([
  [12.4, Math.log(25)], [13.6, 5.4], [14.7, 8.6], [16.0, Math.log(84000)], [17.1, Math.log(105000)],
  [17.9, 15.2], [19.1, Math.log(1.6e8)], [22.0, Math.log(2.5e8)], [27, Math.log(3.2e8)],
]);
export const lightYearsAt = (time) => Math.exp(pullBack(time));

export function galaxyAt(time) {
  const log = pullBack(time);
  return {
    lightYears: Math.exp(log),
    shown: smooth(7.4, 9.7, log) * (1 - smooth(13.0, 15.8, log)),
    /** 0: home is in the middle of the picture. 1: the whole galaxy is. */
    centered: smooth(8.2, 11.6, log),
    /** Home as one glow in a spiral arm. */
    spot: smooth(5.0, 6.8, log) * (1 - smooth(12.4, 15.2, log)),
  };
}

export function webAt(time) {
  return {
    megaLightYears: lightYearsAt(time) / 1e6,
    shown: smooth(13.0, 15.5, pullBack(time)) * (1 - smooth(25.4, 27.4, time)),
    /** Strands of galaxies drawing together into pillars. */
    gathered: clamp01((time - 21.4) / 3.4),
    /** The speck in the middle: our galaxy, which becomes the ship's light. */
    speck: smooth(17.0, 18.2, time) * (1 - smooth(22.6, 24.4, time)),
  };
}

/** Stars streaming past, only while the camera moves quickly. */
export const streamingAt = (time) => Math.max(window_(9.8, 11.2, 14.1, 15.0, time), 0.6 * window_(17.0, 17.7, 18.2, 19.0, time)); // the second time, galaxies
/** A clock for the streaming stars that runs with the logarithm of distance. */
export const streamClock = (time) => homeDistance(time) + pullBack(time);

/** The real starry sky behind everything. */
export const skyAt = (time) => (time < 20 ? 1 - smooth(13.2, 14.6, time) : 0.45 * smooth(24.4, 27, time));

/** The ship as one small light: how bright, and where in the picture (tangents). */
export function lanternAt(time) {
  const inAisle = smooth(22.6, 28, time);
  return {
    light: smooth(10.6, 12.4, time) * (1 - smooth(13.6, 14.6, time)) + smooth(22.6, 24.4, time),
    x: 0.012 * Math.sin((time - 11) * 0.31) * inAisle,
    y: -0.035 * (1 - smooth(12.6, 14, time)) - 0.26 * inAisle + 0.006 * Math.sin((time - 11) * 0.53) * inAisle,
    size: 1 + 0.1 * inAisle - 0.35 * smooth(28, 41, time),
    tail: smooth(24, 28, time),
  };
}

// Scene 5 -------------------------------------------------------------------------

/** Where the camera is along the aisle. */
const aisle = createCurve([[23.2, -18], [25.4, -7.5], [28.2, 0.6], [32, 3.4], [41, 8.5]]);

export function cathedralAt(time) {
  return {
    shown: smooth(23.4, 25.0, time),
    z: aisle(time),
    x: 0.35 * Math.sin((time - 24) * 0.19) * smooth(24, 28, time),
    y: 0.3 * smooth(24, 31, time),
    pitch: 10 * smooth(24.5, 29, time), // degrees
    /** The height the pillars have grown to. */
    rise: -11 + 45 * smooth(23.4, 28.5, time),
    /** Everything brightens slowly toward the middle of the scene. */
    swell: 0.42 + 0.58 * smooth(25, 32, time),
  };
}

// The dive ----------------------------------------------------------------------

export const HOME_TIME = 12.6; // going back, the film is left here and the approach to Earth begins
const TOGETHER_BEFORE = 9.6; // until now the ship is close, so it comes along

/** How much road each stretch of the film is worth when run backward. */
const ROAD = [[HOME_TIME, 0], [14, 0.3], [16.4, 0.85], [17.4, 0.95], [19.6, 1.45], [21.6, 1.6], [25, 2.0], [28, 2.4], [40, 2.8]];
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

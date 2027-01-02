// What the three ships of Chapter 3 remember. Pure data, in the format of rules/echoes.js, with these additions:
//
// `parts`    a scene may have several stages, one after another: `{ at, stage, from }`. 'here' is where the thing stands that
//            remembers; 'crossing' is the earlier scene itself, from its second `from` on; 'red' is the real place in
//            Chapter 1 where the great dead ship held my pod, in its own measure.
// `measure`  times everything in it, so that a ship of 62 meters fits into the place where I am.
// `hold`     how firmly the roots are woven around what it carries, 0 to 1. Without roots around it, it floats at `bundle`.
// `petals`   the seconds in which one falls. The last of them ends up as the one in front of me.
// `sun`      the last star there, `world` the blue world, as tracks.
//
// The old ship and its burden are those of Chapter 1, to the meter: the last picture of the third scene is the first of that
// chapter (rules/waking.js). Its bells stay closed on their stems; what falls from it is only what they lose.

import { cameraAt, ease, moments, namesAt, shot, tellsOf, trackAt } from '../rules/echoes.js';
import { HUSK } from '../rules/map.js';
import { wakingAt } from '../rules/waking.js';
import { add, scale } from '../../core/vec3.js';
import { at, HUSK_AT, FIRST_HUSK } from './map.js';

const deep = (value) => { if (value && typeof value === 'object') Object.values(value).forEach(deep); return Object.freeze(value); };
const OLD = 62; // the size of the great ship, as in Chapter 1
/** Where the pod lies between its roots, as seen from the ship when it looks toward +Z. */
const HELD = Object.freeze({ x: -HUSK.ship.center.x, y: -HUSK.ship.center.y, z: -HUSK.ship.center.z });
const RAD = Math.PI / 180;
/** The same when the ship is turned and leans, in degrees. */
export function heldAt({ turn = 0, lean = 0 }) {
  const [c, s] = [Math.cos(lean * RAD), Math.sin(lean * RAD)];
  const [y, z] = [HELD.y * c + HELD.z * s, -HELD.y * s + HELD.z * c]; // the ship looks the other way around in its own measure
  const [ct, st] = [Math.cos(turn * RAD), Math.sin(turn * RAD)];
  return { x: z * st, y, z: z * ct };
}
/** Where the ship must be for its pod to lie at `p`. */
const around = (p, pose) => { const h = heldAt(pose); return { ...pose, x: p[0] - h.x, y: p[1] - h.y, z: p[2] - h.z }; };

// It flies toward +Z, and the camera stands on its left, so that it goes from right to left, as it does later to the red star.
const LAST_FALL = 37.6;
const CROSSING = {
  measure: 0.4, seconds: 46, ends: 'crossing', tones: [[0, 'void'], [15, 'light'], [24, 'void'], [38, 'last']],
  ships: [{
    size: OLD, color: 'husk', seed: 44, old: true,
    moments: moments(
      { at: 0, x: 0, y: 300, z: -3100, turn: 4, lean: 0, bank: 0, spread: 0.12, light: 0.42, hold: 1, heart: 0.5 },
      { at: 8, z: -2050, y: 270, light: 0.36 }, { at: 12.5, z: -1620, y: 240, light: 0.34 },
      { at: 15.5, z: -1400, y: 232, spread: 0.3, hold: 0.9 }, { at: 18.2, z: -1240, spread: 0.85, hold: 0.27 }, // it opens its roots, and what it carries floats free
      { at: 20.2, z: -900, y: 262, spread: 0.5, light: 0.62 }, { at: 22.4, z: -640, y: 286, light: 0.66, turn: 4 }, // light and quick, all at once
      { at: 24.2, z: -610, y: 280, turn: 20, light: 0.5 }, { at: 27, z: -1000, y: 250, turn: 8, spread: 0.8, light: 0.44 }, // it stops, and comes back to it
      { at: 29.4, z: -1180, y: 232, turn: 2, spread: 0.5, hold: 0.3 }, { at: 32, z: -1120, y: 236, spread: 0, hold: 1, light: 0.4 }, // tighter than before
      { at: 38, z: -420, y: 262, light: 0.26, turn: 0 }, { at: 46, z: 1900, y: 380, light: 0.14, heart: 0.5 },
    ),
  }],
  // What it carries stays where it was let go.
  free: [18.2, 29.4],
  petals: [3.5, 7, 11, 33, 35, 36.4, LAST_FALL],
  tells: [{ from: 17.6, until: 23.6, words: 'It could let go, and travel lightly.' }],
  camera: [
    shot(0, [760, 420, -2260], [0, 290, -2900]), shot(8, [520, 300, -1620], [0, 250, -2080]),
    shot(9.2, [330, 120, -1960], [0, 190, -2060]), shot(14, [300, 110, -1650], [0, 180, -1700]), // what its roots hold
    shot(18.4, [620, 160, -1420], [0, 190, -1420]), shot(23, [960, 260, -1260], [0, 220, -1060]), // it, and what it has let go
    shot(29, [640, 190, -1400], [0, 190, -1330]), shot(32.4, [420, 150, -1380], [0, 200, -1300]),
    shot(37.4, [420, 210, -500], [0, 260, -440]), shot(40.6, [150, 50, -210], [0, 90, -60]), shot(46, [120, 24, -150], [0, 0, 0]),
  ],
  cues: [{ at: 0.4, cue: 'weary' }, { at: 3.5, cue: 'petal', i: 0 }, { at: 7, cue: 'petal', i: 1 }, { at: 11, cue: 'petal', i: 2 }, { at: 16.6, cue: 'loosens' }, { at: 19, cue: 'lighter' }, { at: 24.4, cue: 'looksBack' }, { at: 30.4, cue: 'holdsTight', hums: 'carried' },
    { at: 33, cue: 'petal', i: 3 }, { at: 35, cue: 'petal', i: 4 }, { at: 36.4, cue: 'petal', i: 5 }, { at: LAST_FALL, cue: 'petal', i: 6 }, { at: 44, cue: 'lies' }],
};

// The first of all. Measured from where it drifts now; the world lies below it.
const W = { x: FIRST_HUSK.center.x - HUSK_AT.x, y: FIRST_HUSK.center.y - HUSK_AT.y, z: FIRST_HUSK.center.z - HUSK_AT.z };
/** From its husk to the world, as it is turned there: its window looks down. */
export const FACES = Object.freeze({ turn: (Math.atan2(W.x, W.z) * 180) / Math.PI, lean: -38 });
const over = (x, y, z) => ({ x: W.x + x, y: W.y + y, z: W.z + z });
const BLINK = 34.6; // the picture goes dark for a moment: a long time has passed
const FIRST = {
  measure: 1, seconds: 49, ends: 'first', tones: [[0, 'dawn'], [18, 'leaves'], [BLINK, 'cold']],
  parts: [{ at: 0, stage: 'here', from: 0 }, { at: BLINK, stage: 'here', from: BLINK }],
  ships: [{
    size: 5.2, color: 'first', seed: 3, first: true,
    moments: moments(
      { at: 0, ...over(10, 330, 80), turn: 130, lean: 50, bank: 0, spread: 0.1, light: 0, window: 0 },
      { at: 3.5, ...over(-20, 480, 110), light: 1, window: 0.6 }, { at: 8, ...over(-62, 610, 117), lean: 12, light: 1.2, window: 1 },
      { at: 12, ...over(-72, 622, -5), turn: 240, lean: 4 }, { at: 15.5, ...over(-167, 628, 12), turn: 320, lean: -2, light: 1.25 }, // around once in the warm light
      { at: 18.5, ...over(-420, 560, 170), turn: 297 }, { at: 21, ...over(-620, 500, 300), turn: 297, lean: 0 },
      { at: 23.4, ...over(-645, 496, 314), turn: 120, lean: -8, light: 1.1 }, // it looks back, once, at its world and its sun
      { at: 25.4, ...over(-648, 496, 316), turn: 120 }, { at: 27.8, ...over(-700, 502, 345), turn: 296, lean: 2, light: 0.95 },
      { at: 30.5, ...over(-930, 530, 470) }, { at: BLINK, ...over(-1750, 620, 880), light: 0.6, window: 1 }, // and into the dark
      { at: BLINK + 0.05, cut: true, x: -74, y: 4, z: 76, turn: 140, lean: -14, light: 0.3, spread: 0.55, window: 1 },
      { at: 40, x: 0, y: 0, z: 0, turn: FACES.turn, lean: FACES.lean, light: 0.16, spread: 1 }, { at: 44.6, light: 0.05, window: 0.95 }, { at: 46.6, light: 0, window: 0 }, { at: 49, light: 0 },
    ),
  }],
  /** Its sun: where it stands, and how bright it still is. */
  sun: { from: [5200, 1500, -2600], power: [[0, 1], [BLINK - 0.4, 1], [BLINK + 0.1, 0.4], [37.6, 0.26], [39.6, 0]] },
  world: { alive: [[0, 1], [BLINK, 1], [BLINK + 0.1, 0.55], [41.5, 0]] },
  tells: [{ from: 10, until: 16.5, words: 'It could have stayed in the warm light.' }],
  names: [{ id: 'first', of: 0, from: 42.6, until: 48.2 }],
  camera: [
    shot(0, [W.x + 1050, W.y + 760, W.z + 950], [W.x + 40, W.y + 180, W.z + 40]), shot(4, [W.x + 560, W.y + 740, W.z + 780], [W.x, W.y + 470, W.z + 90]),
    shot(9.2, [W.x - 160, W.y + 655, W.z + 290], [W.x + 10, W.y + 640, W.z + 60]), shot(16.5, [W.x - 290, W.y + 660, W.z + 270], [W.x - 70, W.y + 640, W.z + 60]), // against its sun
    shot(20.6, [W.x - 728, W.y + 530, W.z + 465], [W.x - 400, W.y + 515, W.z + 190]), shot(26.2, [W.x - 742, W.y + 534, W.z + 472], [W.x - 430, W.y + 515, W.z + 205]), // all that it leaves
    shot(29.2, [W.x - 748, W.y + 538, W.z + 486], [W.x - 830, W.y + 520, W.z + 412]), shot(31.4, [W.x - 760, W.y + 540, W.z + 500], [W.x - 1080, W.y + 540, W.z + 560]), shot(BLINK, [W.x - 800, W.y + 545, W.z + 520], [W.x - 1750, W.y + 620, W.z + 880]),
    shot(BLINK + 0.05, [-286, -130, 367], [48, -92, -4], true), shot(39.4, [-216, -84, 284], [60, -52, -10]), shot(43.4, [30, 58, 86], [0, -4, -6]), shot(49, [38, 56, 80], [0, -4, -6]),
  ],
  cues: [{ at: 0.5, cue: 'rises' }, { at: 9, cue: 'basks' }, { at: 22, cue: 'looksBack' }, { at: 27, cue: 'goes' }, { at: 36, cue: 'sunFades' }, { at: 45.2, cue: 'windowDark' }],
};

const CROSS_AT = 32.4; // when the Crossing shows, and from which second of its own scene
const RED_AT = 39.2;
const over_ = (height, lean) => around([0, height, 0], { turn: 20, lean });
const red = (seconds) => RED_AT + seconds;
const CARRIER = {
  measure: 1, seconds: 58.6, ends: 'silent', tones: [[0, 'lastStar'], [8, 'tries'], [24, 'lifts'], [CROSS_AT, 'void'], [RED_AT, 'red'], [red(12), 'asleep']],
  parts: [{ at: 0, stage: 'here', from: 0 }, { at: CROSS_AT, stage: 'crossing', from: 31.4 }, { at: RED_AT, stage: 'red', from: 0 }],
  ships: [{
    size: OLD, color: 'husk', seed: 44, old: true,
    moments: moments(
      { at: 0, x: -260, y: 300, z: 60, turn: 150, lean: 8, bank: 0, spread: 0.3, light: 0.95, hold: 0, heart: 0 }, // it watches the last star
      { at: 5.6, x: -250, y: 300, z: 60, turn: 150, light: 0.9 }, { at: 8.6, x: -200, y: 330, z: 40, turn: 20, lean: 0, spread: 0.6 }, // then it faces the dark, as they all do
      { at: 11, spread: 1, light: 1.5 }, { at: 12.4, light: 2.1 }, { at: 13.2, light: 0.7 }, { at: 14.6, light: 1.9 }, { at: 15.6, light: 0.5 }, { at: 17.4, light: 0.36, spread: 0.7 }, // it tries, twice
      { at: 20.4, ...over_(90, 38), light: 0.5, spread: 1 }, { at: 23.2, ...over_(70, 44), light: 0.5, spread: 0.9, hold: 0 }, // close above them, and they grow warm
      { at: 25.2, ...over_(0, 50), hold: 0.3, spread: 0.5 }, { at: 26.8, ...over_(0, 50), hold: 1, spread: 0.15, heart: 0.5 },
      { at: 29, ...over_(210, 26), light: 0.46 }, { at: 30.2, ...over_(240, 10), light: 0.46 }, { at: 32.6, ...around([260, 380, 820], { turn: 18, lean: 6 }), light: 0.42 },
    ),
  }],
  /** In Chapter 1's own place: it comes out of the dark, past where the pod will lie, turns back to the dark and lets itself down around it. */
  red: {
    ship: moments(
      { at: 0, x: 300, y: 330, z: 1250, turn: 186, lean: -4, bank: 0, spread: 0.1, light: 0.24, hold: 1, heart: 0.5 },
      { at: 4, x: 210, y: 190, z: 420, turn: 178, lean: -2, light: 0.2 }, { at: 5.6, x: 120, y: 130, z: 330, turn: 120, lean: 0, spread: 0.3 }, { at: 8, x: 0, y: 62, z: 262, turn: 0, spread: 0.85, light: 0.16 },
      { at: 9.4, ...HUSK.ship.center, spread: 1 }, { at: 11.8, light: 0.1 }, { at: 13.6, light: 0 }, { at: 20, light: 0, heart: 0.18 },
    ),
    /** How far the pod is still turned away from the star, and how much of its light falls on it. */
    pod: [[0, 1], [9.6, 1], [12.2, 0]], touched: [[0, 0], [11, 0], [14.4, 1]],
  },
  sun: { from: [-1500, 900, -3600], power: [[0, 1], [2, 0.85], [3, 1], [6.2, 0.05], [7.4, 0]] },
  /** How warm the seeds around it are. */
  warm: [[0, 0.12], [6, 0], [18.6, 0], [21.4, 1], [24.4, 0.85], [28, 0.1], [31, 0.02]],
  tells: [{ from: 13, until: 18.4, words: 'There wasn’t enough light left for a star.' }, { from: 24.6, until: 30.2, words: 'There was enough to carry one.' }],
  names: [{ id: 'carried', of: 0, from: 1.2, until: 6.8 }, { id: 'carried', of: 0, from: red(12.6), until: red(18.6), says: red(13.8) }],
  camera: [
    shot(0, [820, 360, 720], [-240, 380, -500]), shot(6.4, [700, 330, 640], [-220, 340, -260]),
    shot(9.4, [640, 300, 880], [-180, 330, 60]), shot(17, [520, 250, 800], [-170, 300, 40]), // from before it, as all of them were seen
    shot(20.6, [560, 130, 230], [10, 130, 40]), shot(23.4, [330, 60, 300], [0, 50, 20]), // the seeds beneath it
    shot(28.2, [250, 30, 250], [0, 60, 10]), shot(28.3, [170, 60, -330], [0, 70, 60], true), shot(30.8, [150, 50, -290], [40, 120, 120]), // the hollow that stays behind
    shot(CROSS_AT, [420, 90, -560], [150, 260, 500]),
    shot(red(0), [1030, 420, 1500], [60, 250, 120], true), shot(red(3.4), [860, 320, 980], [60, 180, 60]),
    shot(red(6.4), [-420, 130, -130], [60, 70, 160]), shot(red(9.6), [-150, 22, -120], [8, 8, 20]), shot(red(12.4), [-170, 20, -130], [8, 16, 34]),
    ...(({ outside: { eye, look } }) => [shot(red(16.4), [eye.x, eye.y, eye.z], [look.x, look.y, look.z]), shot(red(19.4), [eye.x, eye.y, eye.z], [look.x, look.y, look.z])])(wakingAt(10, true)),
  ],
  cues: [{ at: 5.8, cue: 'starOut' }, { at: 11.4, cue: 'tries', i: 0 }, { at: 13.9, cue: 'tries', i: 1 }, { at: 16, cue: 'cannot' }, { at: 20, cue: 'warms' }, { at: 25.4, cue: 'lifts' }, { at: 29.6, cue: 'looksBack' }, { at: 31, cue: 'goes' },
    { at: CROSS_AT + 1.6, cue: 'petal', i: 3 }, { at: CROSS_AT + 3.6, cue: 'petal', i: 4 }, { at: CROSS_AT + 5, cue: 'petal', i: 5 }, { at: red(0.3), cue: 'redStar' }, { at: red(8.6), cue: 'setsDown', hums: 'carried' }, { at: red(11), cue: 'touches' }, { at: red(13), cue: 'sleeps' }],
};
export const TALES = deep({ 'last-petal': CROSSING, 'first-ship': FIRST, hollow: CARRIER });

/** Seconds of looking at it before a scene begins: none. */
export const beforeOf = () => 0;
/** `{ part, seconds }`: 'lead' while it grows dark, 'scene', 'after'. */
export const partOf = (id, seconds) => ({ part: seconds < 0 ? 'lead' : seconds < TALES[id].seconds ? 'scene' : 'after', seconds, melt: 0 });
export const isTold = (echo) => Boolean(echo) && echo.seconds >= 0 && echo.seconds < TALES[echo.id].seconds;

/** The stage that shows: `{ stage, id, seconds }`, where `id` and `seconds` are those of the scene whose ships and camera count there. */
export function stageAt(id, seconds) {
  const parts = TALES[id].parts;
  if (!parts) return { stage: 'here', id, seconds };
  const now = parts.findLast(({ at: from }) => seconds >= from) ?? parts[0];
  if (now.stage === 'here') return { stage: 'here', id, seconds };
  if (now.stage === 'crossing') return { stage: 'here', id: 'last-petal', seconds: now.from + seconds - now.at };
  return { stage: 'red', id, seconds: seconds - now.at };
}
/** 0 to 1: how dark the picture is, going in, coming back, and for a blink between two stages. */
export function curtainAt(id, seconds) {
  const { parts = [], seconds: all } = TALES[id];
  const step = (from, to) => ease(Math.min(1, Math.max(0, (seconds - from) / (to - from))));
  const shut = (cut, before, open) => (seconds < cut ? step(cut - before, cut - 0.05) : 1 - step(cut + 0.05, cut + open));
  return Math.max(shut(0, 0.9, 1.4), ...parts.slice(1).map(({ at: cut }) => shut(cut, 0.6, 0.8)), shut(all, 1, 1.4));
}
/** Where the camera is, in the world: of the Crossing for 'crossing', of Chapter 1 for 'red'. */
export function viewAt(id, seconds, still = false) {
  const now = stageAt(id, seconds);
  const view = cameraAt(TALES[now.id], now.stage === 'red' ? seconds : now.seconds, still);
  if (now.stage === 'red') return { eye: { x: view.ex, y: view.ey, z: view.ez }, look: { x: view.lx, y: view.ly, z: view.lz } };
  const from = at(now.id);
  const k = TALES[now.id].measure;
  return { eye: add(from, scale({ x: view.ex, y: view.ey, z: view.ez }, k)), look: add(from, scale({ x: view.lx, y: view.ly, z: view.lz }, k)) };
}
export const namesOf = (id, seconds) => (isTold({ id, seconds }) ? namesAt(TALES[id], seconds) : []);
export const tellsAt = (id, seconds) => tellsOf(TALES[id], seconds);
export const sunAt = (id, seconds) => (TALES[id].sun ? trackAt(TALES[id].sun.power, seconds) : 0);

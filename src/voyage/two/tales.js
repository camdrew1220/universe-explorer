// What the ships of Chapter 2 remember, and how they are remembered: the heart of the chapter. Pure
// data, in the format of rules/echoes.js (read its top comment first), with these additions:
//
// `recall`   a ship I have met before. First some seconds of the scene in which I met it, from its own
//            camera; then that picture melts into what stands in front of me, seen from the same side and
//            as large; and only then the new story begins. `ship` is who it is there, `size` how large it was
//            and `now` how large, and turned how far, it is today. `hold`: seconds of looking at it.
// `ships`    may also have `grow` (times its size), `burn`, `ember`, `crest`, `bow` (how far the crest bends down, in radians) and `eye` (its great flower).
// `suns`     ships that become stars: how far, 0 to 1. `fire`: the second in which it catches fire (view/birth.js).
// `strand`   the light that ties two ships together: how far it is torn, 0 to 1.
// `past`     it lies far back, and the sky is still full of stars: how many have `gone` out, 0 to 1, how bright they are, and how fast it `turns`.
// `flock`    others, whose names I never learn.
// `mine`     where my own ship is, from the second in which it is in the picture.
// `close`    when the camera is close to my own ship, and for which size of it: it stands back as my ship has grown.
// `real`     how much is left of the things that stand there today, such as the star itself: `[[second, 0 to 1]]`.
//
// `ties`     when a thread of light ties all of them together, at the center.
// `glimpses` a moment of an earlier scene within this one, from which second of it, and how brightly the two seeds `glow` there.
//
// Seconds below 0 belong to the remembering. Every scene has one choice, shows what else the ship could
// have done, and ends in exactly what is in front of me. No words, but for the names and what each says at its end (`says`).

import { BLOSSOMS, VOICES } from '../story.js';
import { TUNING as T } from '../tuning.js';
import { cameraAt, ease, ECHOES, moments, namesAt, shot, trackAt } from '../rules/echoes.js';
import { mix, smooth } from '../rules/math.js';
import { ARC, NEST, TWINS } from './map.js';

const deep = (value) => { if (value && typeof value === 'object') Object.values(value).forEach(deep); return Object.freeze(value); };

/** Where my ship is while they come: on the side of the galaxy, looking past the empty place into the dark. */
export const HERE = Object.freeze({ x: 12, y: 8, z: -190 });
/**
 * How they come to the center: one after another out of my own ship. `at` is the second, `glimpse` the two seconds that show
 * once more what each chose: [scene, from which second, which ship of it]. Then it stands in its place and faces me.
 */
const COMING = deep([
  { who: ['held'], name: 'held', at: 3.6, glimpse: ['ring-lost', 17.4, 0] },
  { who: ['turned'], name: 'turned', at: 9.4, glimpse: ['storm-lost', 14.3, 0] },
  { who: ['small'], name: 'small', at: 15.2, glimpse: ['nursery-star', 27, 0] },
  { who: ['know'], name: 'know', at: 21, glimpse: ['slow-ship', 11.8, 0] },
  { who: ['blue', 'green'], name: 'twins', at: 26.8, glimpse: ['twins-memory', 22.8, [0, 1]] },
  { who: ['slept'], name: 'slept', at: 32.6, glimpse: ['moon-garden', 25.4, 'seeds'] },
  { who: ['stayed'], name: 'stayed', at: 37.4, glimpse: ['stay-ship', 14.5, 0] },
]);
const RISES = 1.9; // seconds from my ship toward its place, before the glimpse
const GLIMPSE = 2.2;
const ALL = 43.6; // everyone stands
/** The ships of the center, in the order in which they appear, and the second in which they do. */
export const COMES = deep(COMING.flatMap(({ who, at }) => who.map((id, i) => [id, at + 0.5 * i])));
/** One after another they spread their roots and turn to the dark. */
const TURNS = Object.freeze(Object.fromEntries(['held', 'turned', 'small', 'know', 'stayed', 'slept', 'blue', 'green'].map((id, i) => [id, ALL + 4 + 0.95 * i])));
const RING = 57.6; // the empty place begins to shine
/** The way each of them is seen as it rises from my ship, and then in its place. */
const arrivals = COMING.flatMap(({ who, at }) => {
  const [x, y, z] = ['x', 'y', 'z'].map((axis) => who.reduce((sum, id) => sum + ARC[id][axis], 0) / who.length);
  const far = Math.hypot(x - HERE.x, z - HERE.z);
  const [dx, dz] = [(x - HERE.x) / far, (z - HERE.z) / far];
  const from = (along, up, side) => [HERE.x + dx * along - dz * side, HERE.y + up, HERE.z + dz * along + dx * side];
  const near = { blue: 200, stayed: 220, slept: 140, know: 170 }[who[0]] ?? 130;
  const back = (away, side) => [x - dx * away - dz * side, y + 0.2 * away, z - dz * away + dx * side];
  return [
    shot(at, from(-190, 52, -70), from(30, 12, 10), true), shot(at + RISES, from(-150, 48, -60), from(far * 0.6, 16, 0)), // out of my ship
    shot(at + RISES + 0.01, back(near, 0.5 * near), [x, y - 0.1 * near, z], true), shot(at + 5.8, back(near * 0.88, 0.42 * near), [x, y - 0.1 * near, z]),
  ];
});

export const TALES = deep({
  // The Small One, saved in the storm. It is fully grown, others gather, and it could fly on with them.
  // It sees a few seeds asleep in the cold, turns back, opens over them the shield that once saved it, and shines.
  'nursery-star': {
    recall: { of: 'storm-lost', from: 22.95, seconds: 3.7, ship: 1, size: 4, now: 13, turn: 0, nears: 0.42 }, hold: 3.8, name: 'small',
    seconds: 42, ends: 'nursery', tones: [[0, 'cradle'], [27, 'joy']],
    ships: [{
      size: 8, color: 'sheltered', seed: 34, hull: 0,
      moments: moments(
        { at: 0, x: 58, y: 26, z: 150, turn: 205, light: 1.25, burn: 1, ember: 0.8, spread: 0.12 },
        { at: 6.5, x: 0, y: 0, z: 0, turn: 180, spread: 0.3 }, { at: 13.4, turn: 172 },
        { at: 15, turn: 160, spread: 0.12 }, { at: 18.6, x: -34, y: 12, z: -78, turn: 168 }, // it sets out after them
        { at: 20.4, x: -40, y: 8, z: -92, turn: 178, spread: 0.3 }, { at: 22.4, lean: -14, light: 1 }, // it has seen the seeds
        { at: 25.4, x: 0, y: 0, z: 0, turn: 360, lean: 0, spread: 0.4 },
        { at: 27.6, spread: 1, light: 2.1, open: 1 }, { at: 31, light: 3, spread: 1 }, { at: 33, light: 3.4 }, { at: 42, light: 3.4 },
      ),
    }],
    suns: [{ who: 'pink', ship: 0, fire: 31.2, moments: [[0, 0], [29.6, 0], [31.2, 0.35], [33, 1], [42, 1]] }],
    shield: [[26.4, 0], [27.8, 1], [42, 1]],
    /** They come from all sides, hum with it, fly on, and come back for the feast. `young`: when the first of those who slept flies up to them. */
    flock: { count: 9, size: 3.4, rgb: BLOSSOMS.others, moves: [{ at: 6.6, kind: 'gather' }, { at: 13.6, kind: 'on' }, { at: 31.4, kind: 'feast' }], young: 33.8 },
    seeds: [[0, 0], [30.6, 0], [35, 1]], cold: [[0, 1], [27.6, 1], [31, 0]],
    sparks: [{ from: 31, until: 42 }],
    names: [{ id: 'small', of: 0, from: 1, until: 6.2 }, { id: 'small', of: 0, from: 35.4, until: 41, says: 35.7 }],
    camera: [
      shot(0, [96, 22, 122], [52, 20, 148]), shot(2.4, [92, 22, 104], [44, 14, 116]), shot(6.4, [98, 30, 96], [4, 2, 0]), // its burned root, and then all of it
      shot(6.6, [150, 46, 165], [0, 6, 0], true), shot(13.2, [120, 38, 172], [0, 6, 0]),
      shot(13.4, [52, 30, 122], [-26, 22, -130], true), shot(18.6, [34, 34, 70], [-50, 26, -160]), // the others fly on, and it follows
      shot(18.8, [-4, -68, -166], [-36, -16, -92], true), shot(22.6, [0, -66, -170], [-36, -20, -92]), // the seeds, and it over them
      shot(22.8, [-150, 46, 120], [0, 0, -20], true), shot(28.8, [-140, 36, 96], [0, -4, -26]), // from where I saw the storm
      shot(29, [-168, 10, -190], [-10, -14, -20], true), shot(33, [-186, 14, -210], [-8, -10, -20]),
      shot(33.2, [-96, -34, -262], [-14, -30, -60], true), shot(42, [-150, 46, -330], [0, -10, -30]), // those who slept fly up into its light
    ],
    cues: [
      { at: 0.6, cue: 'grown' }, { at: 7, cue: 'gather' }, { at: 8.4, cue: 'hum' }, { at: 13.8, cue: 'fliesOn' }, { at: 19.4, cue: 'falter' }, { at: 21, cue: 'seeds' },
      { at: 26.5, cue: 'shield' }, { at: 30.2, cue: 'kindle' }, { at: 32.2, cue: 'bloom' }, ...NEST.map((_, i) => ({ at: 33 + 0.45 * i, cue: 'open', i })),
    ],
  },

  // Two who fly together. The strong one could be a star now. It has begun when it sees the other fall back into the dark, and it stops.
  'twins-memory': {
    seconds: 40, ends: 'twins', turned: true, tones: [[0, 'pairDark'], [33, 'pair']],
    ships: [{
      size: 9.5, color: 'blue', seed: 41, hull: 0,
      moments: moments(
        { at: 0, x: -20, y: 40, z: -330, turn: 0, light: 1.5, spread: 0.1 }, { at: 5.8, x: -30, y: 0, z: 0, turn: 0, spread: 0.25 },
        { at: 8, spread: 1, light: 2.3 }, { at: 11.6, light: 3 }, { at: 12.6, light: 3 },
        { at: 14.6, light: 2.6, turn: 118 }, { at: 16.8, light: 1.5, spread: 0.4 }, { at: 17.4, spread: 0.15, turn: 118 }, // it stops
        { at: 20.4, x: 42, y: -58, z: 42, turn: 97, spread: 0.3 }, { at: 21.4, spread: 0.5, light: 1.8 }, { at: 27.6, light: 0.5, lit: 0.55 }, // it gives, and grows dim
       
        { at: 30.4, x: -34, y: -8, z: 0, turn: 360, light: 1.6, lit: 1, spread: 0.3 }, { at: 32.2, spread: 1, light: 2.3 }, { at: 34.4, light: 3.2 }, { at: 40, x: -TWINS.apart, y: 0, light: 3.2 },
      ),
    }, {
      size: 9, color: 'green', seed: 42, hull: 0,
      moments: moments(
        { at: 0, x: 44, y: 28, z: -350, turn: 0, light: 0.8, lit: 0.5, spread: 0.1, grow: 0.42 }, { at: 5.8, x: 40, y: -4, z: 0, turn: 0, spread: 0.25 },
        { at: 7.4, spread: 0.95, light: 1.8 }, { at: 8.3, light: 0.25, lit: 0.3 }, { at: 9.2, light: 1.4 }, { at: 10.1, light: 0.15, lit: 0.12, spread: 0.6 }, { at: 12.4, x: 82, y: -30, z: 8 }, // it tries, and cannot
        { at: 17, x: 116, y: -74, z: 40, lean: -24, light: 0.12, lit: 0.06, open: 0.3, spread: 0.3 }, { at: 21, x: 128, y: -78, z: 44, turn: 0, lean: -20 },
        { at: 27.6, y: -70, light: 1.6, lit: 1, open: 1, lean: 0, grow: 0.94 },
        { at: 30.4, x: 38, y: -8, z: 0, turn: 0, light: 1.6, spread: 0.3 }, { at: 32.2, spread: 1, light: 2.3 }, { at: 34.4, light: 3.2 }, { at: 40, x: TWINS.apart, y: 0, light: 3.2 },
      ),
    }],
    suns: [
      { who: 'blue', ship: 0, fire: 34.7, moments: [[0, 0], [9.9, 0], [12, 0.56], [14.4, 0.56], [16.8, 0], [32.6, 0], [34.8, 0.5], [38, 1], [40, 1]] },
      { who: 'green', ship: 1, fire: 34.9, moments: [[0, 0], [32.6, 0], [34.8, 0.5], [38, 1], [40, 1]] },
    ],
    gifts: [{ from: 0, to: 1, start: 21.4, end: 28.2, reach: 1 }],
    past: { gone: [[0, 0.3], [28, 0.42], [40, 1]], power: [[0, 0.85], [33, 0.85], [36, 0.2], [40, 0]], turns: 0.004 },
    strand: [[0, 0], [10.6, 0], [11.6, 0.35], [13.2, 1], [25.6, 1], [28, 0]],
    sparks: [{ from: 34, until: 40 }],
    names: [{ id: 'twins', of: [0, 1], from: 1, until: 6 }, { id: 'twins', of: [0, 1], from: 34.8, until: 39.6, says: 35.4 }],
    camera: [
      shot(0, [96, 34, -196], [6, 32, -330]), shot(5.6, [70, 24, 150], [4, 0, 0]),
      shot(5.8, [16, 16, 172], [6, -2, 0], true), shot(12.2, [58, 22, 250], [22, -8, 0]), // the strong one begins, and the other falls back
      shot(12.4, [212, -84, 132], [22, -30, 6], true), shot(17.2, [196, -80, 116], [40, -38, 14]), // from beside the small one
      shot(17.4, [88, -36, 196], [80, -62, 40], true), shot(28.2, [84, -40, 172], [84, -64, 42]),
      shot(28.4, [10, 18, 186], [2, -6, 0], true), shot(33.6, [6, 26, 210], [2, -4, 0]), shot(40, [0, 150, 860], [0, 0, 0]),
    ],
    cues: [
      { at: 0.5, cue: 'together' }, { at: 7.6, cue: 'kindle' }, { at: 11.6, cue: 'falter' }, { at: 14.6, cue: 'stops' }, { at: 17.6, cue: 'goesBack' }, { at: 21.4, cue: 'offer' },
      { at: 25.4, cue: 'rise' }, { at: 32.4, cue: 'both' }, { at: 34.6, cue: 'bloom' },
    ],
  },

  // It came on purpose. The others turn away from the edge. It goes in, and holds fast where time stands almost still, to see
  // how everything turns out. The stars go out, and it is alone. Then a small light comes: someone is still flying.
  'slow-ship': {
    seconds: 42, ends: 'slow', tones: [[0, 'edge'], [8, 'deep']],
    ships: [{
      size: 10, color: 'know', seed: 51, hull: 0, eye: true,
      moments: moments(
        { at: 0, x: 300, y: 130, z: 260, turn: 232, light: 1.4, spread: 0.1, eye: 0.35 }, { at: 4.4, x: 150, y: 80, z: 170, turn: 224, spread: 0.12 },
        { at: 10.4, x: 0, y: 0, z: 0, turn: 218, spread: 0.3 }, { at: 12.8, turn: 296, spread: 1, lean: 24, eye: 1 }, // it holds fast and looks up
        { at: 15, light: 1.3 }, { at: 26, lit: 0.05, open: 0.2, light: 0.5, eye: 0.5 }, { at: 28.6, eye: 0.4, light: 0.42 },
        { at: 31, turn: 296, lean: 24 }, { at: 33.4, turn: 383, lean: 0, eye: 0.7 }, { at: 36.2, light: 0.5, lit: 0.05, open: 0.2 }, { at: 38.6, light: 1.6, lit: 1, open: 1, eye: 0.8 }, { at: 42, light: 1.5 },
      ),
    }],
    flock: { count: 6, size: 5, rgb: BLOSSOMS.others, moves: [{ at: 0, kind: 'beside' }, { at: 3.4, kind: 'away' }] },
    /** The crown of bright stars: how many of them have gone out, and how fast the sky turns. */
    crown: [[14, 0], [27, 1]], wheel: [[0, 0.004], [9, 0.012], [13, 0.12], [20, 0.5], [27, 0.42], [30, 0.03], [42, 0.02]],
    close: { spans: [[33.62, 35.61]], size: 1.1 },
    mine: { from: 28.4, moments: moments({ at: 0, x: -520, y: 176, z: 1110, turn: 0 }, { at: 28.4, x: -520, y: 176, z: 1110, turn: 0 }, { at: 31.6, x: -250, y: 88, z: 530, turn: 0 }, { at: 33.6, x: -140, y: 50, z: 300, turn: 0 }, { at: 35.6, x: -112, y: 39, z: 244, turn: 0 }, { at: 38.6, x: -78, y: 26, z: 168, turn: 0 }, { at: 42, x: -74, y: 24, z: 158, turn: 0 }) },
    names: [{ id: 'know', of: 0, from: 1, until: 7.4 }, { id: 'know', of: 0, from: 36.6, until: 41.2, says: 37 }],
    camera: [
      shot(0, [452, 196, 380], [222, 88, 162]), shot(4.6, [246, 150, 316], [70, 24, 40]), shot(9.8, [96, 66, 150], [10, -6, -40]),
      shot(10, [96, 16, 142], [-10, 40, -10], true), shot(27.4, [78, 10, 122], [-20, 46, -18]), // over its shoulder, the sky
      shot(27.6, [54, 10, 122], [-8, 4, 6], true), shot(31.4, [48, 18, 92], [-20, 14, 24]),
      shot(31.4, [-96, 36, -112], [-60, 36, 130], true), shot(33.6, [-100, 38, -104], [-64, 34, 120]), // a small light comes
      shot(33.62, [-130, 55, 268], [-140, 50, 298], true), shot(35.6, [-101, 43, 208], [-112, 39.5, 243]), // it is me
      shot(35.62, [-52, 18, 128], [2, 2, 8], true), shot(38.4, [-60, 21, 142], [2, 4, 8]), shot(41.2, [-38, 43, 220], [-68, 12, 40]), shot(42, [-38, 43, 221], [-68, 12, 40]), // the two of us
    ],
    cues: [
      { at: 0.5, cue: 'edge' }, { at: 3.6, cue: 'turnAway' }, { at: 5.4, cue: 'dives' }, { at: 11, cue: 'holds' },
      ...Array.from({ length: 9 }, (_, i) => ({ at: 14.7 + 1.44 * i, cue: 'starGone', i })), { at: 27.8, cue: 'alone' }, { at: 29.6, cue: 'someone' }, { at: 36.3, cue: 'opens' },
    ],
  },

  // Out again. The sky as it was when I went in, and then as it is.
  'slow-after': {
    seconds: 13, ships: [], sky: true, tones: [[0, 'open']],
    crown: [[2.6, 0], [9.2, 1]], names: [], camera: [],
    cues: [{ at: 0.2, cue: 'skyWas' }, ...Array.from({ length: 9 }, (_, i) => ({ at: 2.9 + 0.72 * i, cue: 'starGone', i }))],
  },

  // The Last to Leave. Over ages it saves its light to go back for the two, and never becomes the star it could be. It never has
  // enough. Today it is nearly out and looks away. Then it sees two flowers on me that shine as those two did, and knows them.
  'stay-ship': {
    recall: { of: 'moon-garden', from: 19.1, seconds: 4, ship: 'last', size: 2.3, now: 26, turn: 0 }, hold: 5, name: 'leave', becomes: 'stayed',
    seconds: 75, dusk: 34.4, ends: 'stay', tones: [[0, 'ages'], [34.4, 'dusk']],
    ships: [{
      size: 26, color: 'moon', seed: 77, hull: 0.1, crest: true,
      moments: moments(
        { at: 0, x: 26, y: 88, z: 668, turn: 180, light: 1.2, spread: 0.1, grow: 0.16, crest: 1.6, bow: 0 },
        { at: 2.2, x: 24, y: 86, z: 630, turn: 180 }, { at: 3.6, x: 22, y: 86, z: 612, turn: 350 }, { at: 4.8, x: 22, y: 86, z: 606, turn: 360, grow: 0.16 }, // it looks back at them
        { at: 5.1, x: 8, y: 44, z: 330, turn: 190, grow: 0.28 }, { at: 9.4, x: 0, y: 30, z: 190, turn: 180, grow: 0.3 }, { at: 11, turn: 180, spread: 0.7, light: 1.7 }, // others become stars, and so could it
        { at: 13.2, light: 2.5, spread: 1 }, { at: 14.4, light: 2.3, spread: 0.7 }, { at: 16, turn: 360, light: 1.2, spread: 0.12 }, // it turns to the moon instead
        { at: 18.4, x: 0, y: 20, z: 120, turn: 360, grow: 0.5 }, { at: 20, turn: 250, spread: 0.7, light: 1.8 }, { at: 21.8, light: 2.7, spread: 1 }, { at: 23.6, turn: 360, light: 1.2, spread: 0.12 },
        { at: 25, grow: 0.78, x: 0, y: 8, z: 0 }, { at: 26.4, x: 0, y: 12, z: 0 }, { at: 28.6, x: 0, y: 34, z: 236, light: 1.4, crest: 1.6 }, { at: 30.2, x: 0, y: 16, z: 262, light: 0.5, lit: 0.3, open: 0.4, lean: -12, spread: 0.3, crest: 0.8 }, // it sets out, and cannot
        { at: 32.4, x: 0, y: -26, z: 214, light: 0.16, lit: 0, open: 0.1, lean: -4, spread: 0.6, grow: 0.9, crest: 0.35 }, { at: 34.4, x: 0, y: -40, z: 180, light: 0.1, spread: 0.7, crest: 0.22 }, { at: 34.41, x: 0, y: 0, z: 0, grow: 1, turn: 318, lean: -7 }, // today it has turned away
        { at: 40.4, turn: 318, lean: -7, light: 0.1, crest: 0.22 }, { at: 41.4, crest: 0.9 }, { at: 42.6, crest: 2.1 }, { at: 44.4, turn: 360, lean: 0, light: 0.3, crest: 1.3 }, // it turns to me
        { at: 54.2, x: 0, y: 0, z: 0, lean: 0, light: 0.3, lit: 0.04, open: 0.14, crest: 1.3 }, { at: 58, x: 0, y: -4, z: 46, lean: -9, light: 1.5, lit: 1, open: 1, crest: 2, bow: 0.8 }, // it leans toward them, and flowers
        { at: 61.6, x: 0, y: -4, z: 46, lean: -9, light: 1.5 }, { at: 66, x: 0, y: 0, z: 14, lean: 0, bow: 0.45 }, { at: 68.4, light: 0.35, lit: 0.12, open: 0.6 }, { at: 70.4, x: 0, y: 0, z: 0, light: 0.03, lit: 0, crest: 0.8 }, { at: 73.6, light: 0, crest: 0, bow: 0.3 }, { at: 75, light: 0, crest: 0 },
      ),
    }],
    /** The small dark moon far off toward the dark, with two pale lights on it that go on glowing longer than anything. */
    /** It thinks of them: the two as it left them, in the same light and side by side as my two flowers are. */
    glimpses: [{ name: 'slept', of: 'moon-garden', at: 25.3, ship: 'seeds', glow: 1.25, from: 47.4, until: 50.4 }],
   
    /** It sends them all it has. The light gives out long before it reaches them. */
    tries: { start: 27.8, end: 32, reach: 0.55 },
    moon: { x: 0, y: 40, z: 800, size: 92, lights: [[0, 1], [27, 0.8], [33, 0]] },
    suns: [
      { who: 'ageOne', at: [-240, 40, 60], rgb: BLOSSOMS.ring, size: 34, ship: { size: 6, turn: 0 }, fire: 10.9, moments: [[0, 0], [9, 0], [11, 0.5], [12.4, 1], [19.4, 1], [21.4, 0]] },
      { who: 'ageTwo', at: [230, 70, -40], rgb: BLOSSOMS.storm, size: 40, ship: { size: 7, turn: 0 }, fire: 19.9, moments: [[0, 0], [18, 0], [20, 0.5], [21.4, 1], [24, 1], [25.4, 0.66], [28.6, 0.6], [31.6, 0]] },
    ],
    past: { gone: [[0, 0], [9, 0.1], [24.6, 0.45], [33.6, 1]], power: [[0, 1], [40, 1]], turns: 0.02 },
    motes: [[4, 0], [6, 1], [28, 1], [31, 0]], // the light it gathers
    pair: [[36, 0], [39, 0.7], [44.6, 0.7], [46, 1], [50.4, 1], [51.4, 1.6], [62, 1.4], [66, 0]], // how my two pale flowers shine
    close: { spans: [[44.62, 47.4], [50.4, 53.4]], size: 1.16 },
    mine: { from: 34.4, moments: moments({ at: 0, x: 0, y: 22, z: 236, turn: 180 }, { at: 34.4, x: 0, y: 22, z: 236, turn: 180 }, { at: 40, z: 216 }, { at: 75, z: 212 }) },
    gifts: [{ from: 0, to: 'mine', start: 61.8, end: 70, reach: 1 }],
    names: [{ id: 'stayed', of: 0, from: 29.8, until: 34 }, { id: 'stayed', of: 0, from: 40.9, until: 44.5, says: 41.2, words: 'flowers' }, { id: 'slept', of: 'seeds', from: 47.6, until: 50.4 }, { id: 'stayed', of: 0, from: 68.8, until: 74.2, says: 69.2 }],
    camera: [
      shot(0, [58, 92, 590], [22, 76, 690]), shot(4.8, [78, 100, 548], [16, 78, 660]), // it, and the two it leaves behind
      shot(5, [148, 74, 30], [-40, 34, 176], true), shot(9.4, [132, 62, 30], [-50, 34, 150]), shot(13.4, [120, 60, 20], [-56, 34, 140]), shot(16.6, [96, 58, -40], [0, 40, 260]),
      shot(16.8, [-150, 66, 10], [60, 34, 70], true), shot(22, [-160, 66, 0], [62, 34, 60]), shot(24.4, [-120, 84, -170], [6, 34, 200]),
      shot(24.6, [170, 92, -250], [-8, 26, 170], true), shot(26.4, [174, 94, -254], [-8, 26, 172]),
      shot(26.5, [590, 130, 150], [-10, 26, 390], true), shot(30.4, [596, 134, 170], [-6, 24, 420]), shot(34.2, [610, 124, 160], [0, 12, 400]), // from the side: how far it is, and how far its light goes
      shot(34.6, [250, 62, 270], [0, 10, 80], true), shot(38, [230, 56, 268], [0, 14, 96]), // today: how large it is, and how small I am. It does not look at me
      shot(38.2, [30, 44, 136], [0, 25, 212], true), shot(40.2, [21, 38, 163], [0, 25, 213]), // from its side: two pale lights on me
      shot(40.4, [92, 44, 172], [4, 30, 26], true), shot(44.6, [62, 40, 178], [0, 27, 36]), // it sees them, and turns
      shot(44.62, [7.2, 33.4, 204.6], [0.1, 24.6, 213.8], true), shot(47.4, [4.4, 31.2, 207.4], [0, 25, 213.3]), // two flowers, side by side
      shot(50.4, [4.2, 31, 207.6], [0, 25, 213.3], true), shot(53.4, [2.6, 30, 208.4], [0, 25.2, 213.2]), // and again, once we know whose light it is
      shot(53.6, [150, 54, 226], [0, 34, 116], true), shot(61.4, [136, 50, 240], [0, 30, 130]), // it leans down to them, and its own flowers open
      shot(61.6, [150, 78, 250], [0, 16, 110], true), shot(70.2, [170, 84, 262], [0, 14, 100]), shot(75, [196, 88, 280], [0, 10, 80]),
    ],
    cues: [
      { at: 0.4, cue: 'together' }, { at: 3.4, cue: 'lastOne' }, { at: 9.4, cue: 'kindle' }, { at: 12, cue: 'bloom' }, { at: 14.8, cue: 'turnsBack' }, { at: 18.4, cue: 'kindle' }, { at: 21, cue: 'bloom' }, { at: 22.6, cue: 'turnsBack' },
      { at: 26, cue: 'fliesOn' }, { at: 28, cue: 'falter' }, { at: 30, cue: 'starOut' }, { at: 35.2, cue: 'today' }, { at: 38.4, cue: 'pair' }, { at: 41.2, cue: 'knows' }, { at: 47.4, cue: 'lastOne' },
      { at: 54.4, cue: 'humTogether' }, { at: 61.8, cue: 'offer' }, { at: 66.2, cue: 'rise' }, { at: 71, cue: 'peace' },
    ],
  },

  // The empty place takes my light, and one after another they rise out of my own ship, with what each chose. They face me. Then,
  // one by one, they spread their roots and turn to the dark, together. One place beside them is mine. They look back at me,
  // I drift to it, my light begins to pour out, and I pull back.
  'center-heart': {
    seconds: 74, ends: 'center', tones: [[0, 'heart']], arc: true, ships: [],
    mine: { from: 0, moments: moments({ at: 0, ...HERE }, { at: 60.4, ...HERE }, { at: 66, z: -96 }, { at: 67.4, z: -92 }, { at: 71, z: -160 }, { at: 74, z: -170 }) },
    /** The empty place, and how much of my light has gone into it. */
    ring: [[0, 0.7], [3.4, 0.7], [5, 0.22], [RING, 0.22], [RING + 1.6, 1], [74, 1]],
    pours: { track: [[62, 0], [66.8, 0.86], [68, 0.86], [71.4, 0]], start: 61.6, end: 69 },
    /** When the thread of light runs from both ends to the free place. */
    ties: [ALL + 9, RING + 0.4],
    glimpses: COMING.map(({ name, at, glimpse: [of, from, ship] }) => ({ name, of, at: from, ship, from: at + RISES, until: at + RISES + GLIMPSE })),
    /** How far they turn back to look at me, 0 to 1. */
    looks: [[0, 0], [58.8, 0], [61, 0.86], [69.4, 0.86], [72.4, 0]],
    names: COMING.map(({ who, name, at }, i) => ({ id: name, of: who, from: at + 0.5, until: (COMING[i + 1]?.at ?? ALL) - 0.02, ...(name in VOICES ? { says: at + RISES } : {}) })),
    camera: [
      shot(0, [70, 176, -400], [12, -6, -50]), shot(3.5, [48, 150, -370], [12, -4, -50]), // my light goes into the empty place
      ...arrivals,
      shot(ALL, [20, 350, -620], [2, -20, -30], true), shot(ALL + 3.9, [14, 296, -560], [2, -16, -30]), // all of them look at me
      shot(ALL + 4, [-150, 34, -200], [-250, 6, -30], true), shot(ALL + 7.8, [-60, 34, -214], [-120, 4, -10]), // and turn, one by one
      shot(ALL + 7.9, [40, 176, 470], [2, -16, -40], true), shot(RING, [22, 126, 390], [8, -8, -40]), // seen from the dark; I am behind them, where a place is free
      shot(RING + 0.1, [40, 170, -390], [12, -4, -40], true), shot(61.8, [28, 146, -360], [12, -4, -40]), // the free place, and all who look at me
      shot(61.9, [84, 70, 190], [12, 0, -70], true), shot(67.4, [58, 52, 130], [12, 0, -56]), // my light pours out
      shot(67.5, [30, 130, -320], [12, -4, -40], true), shot(74, [22, 120, -330], [12, 4, -40]),
    ],
    cues: [{ at: 0.4, cue: 'heart' }, ...COMING.flatMap(({ who, at }, k) => who.map((id, i) => ({ at: at + 0.5 * i, cue: 'comes', i: i + COMING.slice(0, k).reduce((sum, one) => sum + one.who.length, 0), ...(id === 'green' ? {} : { hums: id === 'blue' ? 'twins' : id }) }))),
      ...Object.values(TURNS).map((at, i) => ({ at, cue: 'turns', i })), { at: 53.4, cue: 'choir' }, { at: RING, cue: 'empty' }, { at: 62, cue: 'pours' }, { at: 67.4, cue: 'pullsBack' }].sort((one, two) => one.at - two.at),
    line: { at: 49, id: 'are' },
  },
});
/** When a ship of the center turns to the dark. */
export const turnsAt = (id) => TURNS[id];

/** Seconds of remembering before a scene begins. */
export const beforeOf = ({ recall = null, hold = 0 }) => (recall ? recall.seconds : 0) + hold;

/**
 * Which part of a tale is on: `{ part, seconds, melt }`. 'lead': the present goes dark. 'recall': the scene in which I met it,
 * with `seconds` in that scene. 'present': what stands in front of me; `melt` falls from 1 to 0 as the earlier picture leaves it.
 * 'scene', and 'after' when it is over.
 */
export function partOf(id, seconds) {
  const tale = TALES[id];
  const before = beforeOf(tale);
  if (seconds < -before) return { part: 'lead', seconds, melt: 0 };
  if (tale.recall && seconds < -tale.hold) return { part: 'recall', seconds: tale.recall.from + seconds + before, melt: 0 };
  if (seconds < 0) return { part: 'present', seconds: seconds + tale.hold, melt: tale.recall ? 1 - smooth(0, T.recall.melt, seconds + tale.hold) : 0 };
  return { part: seconds < tale.seconds ? 'scene' : 'after', seconds, melt: 0 };
}
/** The two seconds of another scene that show within this one: `{ name, of, seconds, ship }`, or null. */
export function glimpseAt(id, seconds) {
  const one = TALES[id].glimpses?.find(({ from, until }) => seconds >= from && seconds < until);
  return one ? { name: one.name, of: one.of, ship: one.ship, glow: one.glow, seconds: one.at + seconds - one.from } : null;
}
/** 1 to 0: how much of the picture before can still be seen, just after a glimpse has begun or ended. */
export function glimpseMelt(id, seconds) {
  const cut = TALES[id].glimpses?.flatMap(({ from, until }) => [from, until]).findLast((at) => at <= seconds) ?? -9;
  return 1 - smooth(0, T.recall.glimpse, seconds - cut);
}
/** The share of my light that a scene has taken from me. */
export const pouredAt = (id, seconds) => (TALES[id].pours ? trackAt(TALES[id].pours.track, seconds) : 0);
/** Is the tale on, instead of my ship? */
export const isTold = (echo) => Boolean(echo) && ['recall', 'present', 'scene'].includes(partOf(echo.id, echo.seconds).part);

/** 0 to 1: how dark the picture is, going into a tale, between its parts and coming back. */
export function curtainAt(id, seconds) {
  const tale = TALES[id];
  const before = beforeOf(tale);
  const step = (from, to) => ease(Math.min(1, Math.max(0, (seconds - from) / (to - from))));
  const { blink } = T.recall;
  const shut = (at, open = 1.1) => (seconds < at ? step(at - blink - 0.25, at - 0.04) : 1 - step(at + 0.04, at + open));
  if (tale.sky) return seconds < tale.seconds / 2 ? shut(-before, 1.3) : 0;
  const cuts = [shut(-before, 0.7), before ? shut(0) : 0, shut(tale.seconds, 1)];
  if (tale.dusk) cuts.push(shut(tale.dusk));
  return Math.max(...cuts);
}

/** Where the picture of the present is taken from, so that the ship here stands where it stood in the earlier scene, and as large. */
export function presentView(id, seconds, shipThen) {
  const { recall, hold } = TALES[id];
  const view = cameraAt(ECHOES[recall.of], recall.from + recall.seconds);
  const k = recall.now / recall.size;
  const back = mix(1, recall.nears ?? 1.12, smooth(T.recall.melt * 0.6, hold, seconds)); // then a slow step closer, or back, to see all of it
  const turn = (dx, dy, dz) => { const c = Math.cos(recall.turn); const s = Math.sin(recall.turn); return [dx * c + dz * s, dy, -dx * s + dz * c]; };
  const [ex, ey, ez] = turn((view.ex - shipThen.x) * k * back, (view.ey - shipThen.y) * k * back, (view.ez - shipThen.z) * k * back);
  const aim = k * Math.min(1, back); // so that it stays in the picture as it comes closer
  const [lx, ly, lz] = turn((view.lx - shipThen.x) * aim, (view.ly - shipThen.y) * aim, (view.lz - shipThen.z) * aim);
  return { ex, ey, ez, lx, ly, lz };
}

/** The names that show now: `[{ id, of, share, voice }]`. While a ship is remembered its name stays, or changes to what I know it as today. */
export function namesOf(id, seconds) {
  const tale = TALES[id];
  const now = partOf(id, seconds);
  if (now.part === 'recall') { const since = seconds + beforeOf(tale); return [{ id: tale.name, of: 'recall', share: smooth(0.5, 1.1, since), voice: tale.becomes ? smooth(0.9, 1.5, since) : null }]; }
  if (now.part === 'present' && tale.recall) {
    const leave = 1 - smooth(tale.hold - 0.8, tale.hold - 0.3, now.seconds);
    if (!tale.becomes) return [{ id: tale.name, of: 'present', share: leave }];
    // The one goes, and the other comes in its place.
    return [{ id: tale.name, of: 'present', share: 1 - smooth(1.3, 2, now.seconds) }, { id: tale.becomes, of: 'present', share: smooth(2.1, 2.9, now.seconds) * leave }].filter(({ share }) => share > 0);
  }
  if (now.part !== 'scene') return [];
  return namesAt(tale, seconds);
}
/** How far `who` is a star at a moment of a tale. */
export const sunAt = (id, who, seconds) => { const sun = TALES[id].suns?.find((one) => one.who === who); return sun ? trackAt(sun.moments, seconds) : null; };
/** How my two pale flowers shine in a tale, for whoever plays it again. */
export const glowAt = (id, seconds) => trackAt(TALES[id].pair, seconds);

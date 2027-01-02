// What the ships of Chapter 2 remember, and how they are remembered: the heart of the chapter. Pure
// data, in the format of rules/echoes.js (read its top comment first), with these additions:
//
// `recall`   a ship I have met before. First some seconds of the scene in which I met it, from its own
//            camera; then that picture melts into what stands in front of me, seen from the same side and
//            as large; and only then the new story begins. `ship` is who it is there, `size` how large it was
//            and `now` how large, and turned how far, it is today. `hold`: seconds of looking at it. Without `hold` the story goes on from there.
// `ships`    may also have `grow` (times its size), `burn`, `ember`, `crest`, `bow` (how far the crest bends down, in radians) and `eye` (its great flower).
// `suns`     ships that become stars: how far, 0 to 1. `fire`: the second in which it catches fire (view/birth.js).
// `twirls`   from one second to another the two fly around each other (twirl.js): `way` they fly, `wide` in meters, `angle` at the end, `each` how
//            often the small one falls behind, and `fades`: seconds in which it begins and ends.
// `strand`   the light that ties two ships together: how far it is torn, 0 to 1.
// `past`     it lies far back, and the sky is still full of stars: how many have `gone` out, 0 to 1, how bright they are, and how fast it `turns`.
// `flock`    others, whose names I never learn.
// `tells`    a few plain words low in the picture, where a scene could not be understood without them.
// `mine`     where my own ship is, from the second in which it is in the picture.
// `close`    when the camera is close to my own ship, and for which size of it: it stands back as my ship has grown.
// `real`     how much is left of the things that stand there today, such as the star itself: `[[second, 0 to 1]]`.
//
// `ties`     when a thread of light ties all of them together, at the center.
// `glimpses` a moment of an earlier scene within this one, from which second of it, and how brightly the two seeds `glow` there.
//
// Seconds below 0 belong to the remembering. Every scene has one choice, shows what else the ship could
// have done, and ends in exactly what is in front of me. Few words: the names, what each says at its end (`says`), and `tells`.

import { BLOSSOMS } from '../story.js';
import { TUNING as T } from '../tuning.js';
import { cameraAt, ease, ECHOES, moments, namesAt, shipAt, shot, tellsOf, trackAt } from '../rules/echoes.js';
import { add, addScaled, normalize, scale } from '../../core/vec3.js';
import { mix, smooth } from '../rules/math.js';
import { ARC, NEST, TWINS } from './map.js';
import { facingOf, twirled } from './twirl.js';

const deep = (value) => { if (value && typeof value === 'object') Object.values(value).forEach(deep); return Object.freeze(value); };

/**
 * Where my ship is while they come: on the side I came from, looking past the empty place into the dark on the other side. All of the
 * Center is given as if that dark lay toward +Z, like everywhere else, and then turned half around (`turned` in map.js).
 */
export const HERE = Object.freeze({ x: 12, y: 8, z: -190 });
/**
 * How they come to the center: one after another out of my own ship, each to its place, where it stops, faces me and hums. `at` is the
 * second. No name and no words: by now I know them by their color, shape and flower.
 */
const COMING = deep([
  { who: ['held'], at: 3.6 }, { who: ['turned'], at: 8.8 }, { who: ['small'], at: 13.6 }, { who: ['know'], at: 18.4 },
  { who: ['blue', 'green'], at: 23.4 }, { who: ['slept'], at: 28.8 }, { who: ['stayed'], at: 33.4 },
]);
const ALL = 39.2; // everyone stands
/** The ships of the center, in the order in which they appear, and the second in which they do. */
export const COMES = deep(COMING.flatMap(({ who, at }) => who.map((id, i) => [id, at + 0.5 * i])));
/** One after another they spread their roots and turn to the dark. */
const TURNS = Object.freeze(Object.fromEntries(['held', 'turned', 'small', 'know', 'stayed', 'slept', 'blue', 'green'].map((id, i) => [id, ALL + 4 + 0.95 * i])));
const RING = ALL + 14; // the empty place begins to shine
/** One long flight along all their places, without a cut: at each it waits while it hums. */
const arrivals = COMING.flatMap(({ who, at }, i) => {
  const [x, y, z] = ['x', 'y', 'z'].map((axis) => who.reduce((sum, id) => sum + ARC[id][axis], 0) / who.length);
  const far = Math.hypot(x - HERE.x, z - HERE.z);
  const [dx, dz] = [(x - HERE.x) / far, (z - HERE.z) / far];
  const near = { blue: 205, stayed: 205, slept: 150, know: 165 }[who[0]] ?? 130;
  const back = (away) => [x - dx * away, y + 0.3 * away, z - dz * away];
  const look = [x, y + 0.03 * near, z];
  return [shot(at + (i ? 2.5 : 3.2), back(near), look), shot((COMING[i + 1]?.at ?? ALL) - 0.3, back(near * 0.9), look)];
});

/** The way to the edge of the black hole, for the one who goes in and for those who came along: they fly it together. */
const WITH_THEM = deep({ from: { x: 560, y: 254, z: 580 }, edge: { x: 285, y: 124, z: 248 } });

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
    tells: [{ from: 13.8, until: 17.4, words: 'The others flew on.' }, { from: 19, until: 23.6, words: 'These seeds were too cold to wake.' }],
    camera: [
      shot(0, [152, 8, 96], [60, 18, 156]), shot(2.4, [134, 14, 92], [42, 10, 112]), shot(6.4, [98, 30, 96], [4, 2, 0]), // its burned root, and then all of it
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

  // Two who fly together. The strong one could be a great star. It has begun, larger than either of them is today, when it sees the other
  // fall back into the dark, and it stops. Giving costs it: it dims, its leaves fall and its flowers close. Half way it stops, spent, and
  // looks back to where it shone. It could keep the rest. It turns to the small one again and gives on, until little is left. So its own
  // star is small today, and the other's the larger.
  'twins-memory': {
    seconds: 47, ends: 'twins', turned: true, tones: [[0, 'pairDark'], [40, 'pair']],
    ships: [{
      size: 9.5, color: 'blue', seed: 41, hull: 0,
      moments: moments(
        { at: 0, x: -20, y: 40, z: -330, turn: 0, light: 1.5, spread: 0.1, leaves: 1 }, { at: 5.8, x: -30, y: 0, z: 0, turn: 0, spread: 0.25 },
        { at: 8, spread: 1, light: 2.4 }, { at: 11.8, x: -58, y: 6, z: -20, light: 3.4 }, { at: 13, light: 3.4 },
        { at: 15, light: 2.6, turn: 118 }, { at: 17, light: 1.9, spread: 0.4 }, { at: 17.4, spread: 0.15, turn: 118 }, // it stops
        { at: 20.6, x: 98, y: -72, z: 60, turn: 97, spread: 0.3 }, { at: 21.4, spread: 0.5, light: 2 }, // it gives
        { at: 25.4, light: 0.95, lit: 0.66, open: 0.62, leaves: 0.5 }, { at: 26.4, y: -79, turn: 62, lean: -15, light: 0.8, spread: 0.7 }, { at: 28.2, turn: 58, lean: -15, light: 0.78 }, // spent. It could keep the rest
        { at: 29.6, y: -73, turn: 97, lean: 0, light: 0.95, spread: 0.5 }, { at: 34.4, light: 0.34, lit: 0.16, open: 0.14, leaves: 0.06 }, // and gives on
        { at: 38.2, x: -34, y: -8, z: 0, turn: 360, light: 0.62, lit: 0.3, open: 0.3, leaves: 0, spread: 0.3 }, { at: 39.6, spread: 1, light: 1 }, { at: 41.4, light: 1.7 }, { at: 47, x: -TWINS.apart, y: 0, light: 1.7 },
      ),
    }, {
      size: 9, color: 'green', seed: 42, hull: 0,
      moments: moments(
        { at: 0, x: 44, y: 28, z: -350, turn: 0, light: 0.8, lit: 0.5, spread: 0.1, grow: 0.42 }, { at: 5.8, x: 40, y: -4, z: 0, turn: 0, spread: 0.25 },
        { at: 7.4, spread: 0.95, light: 1.8 }, { at: 8.3, light: 0.25, lit: 0.3 }, { at: 9.2, light: 1.4 }, { at: 10.1, light: 0.15, lit: 0.12, spread: 0.6 }, { at: 12.4, x: 128, y: -52, z: 34 }, // it tries, and cannot
        { at: 17, x: 168, y: -88, z: 58, lean: -24, light: 0.12, lit: 0.06, open: 0.3, spread: 0.3 }, { at: 21, x: 182, y: -92, z: 62, turn: 0, lean: -20 },
        { at: 25.4, light: 0.75, lit: 0.5, open: 0.6, lean: -10, grow: 0.64 }, { at: 29.6, light: 0.62 },
        { at: 34.4, y: -84, light: 1.7, lit: 1, open: 1, lean: 0, grow: 0.96 },
        { at: 38.2, x: 38, y: -8, z: 0, turn: 0, light: 1.7, spread: 0.3 }, { at: 39.6, spread: 1, light: 2.5 }, { at: 41.4, light: 3.4 }, { at: 47, x: TWINS.apart, y: 0, light: 3.4 },
      ),
    }],
    /** `swell`: how large the star is at each moment, 1 being what it is today. */
    suns: [
      { who: 'blue', ship: 0, fire: 41.9, moments: [[0, 0], [9.9, 0], [12.2, 0.72], [14.6, 0.72], [17, 0], [39.6, 0], [42, 0.5], [45, 1], [47, 1]], swell: [[0, 3], [20, 3], [21, 1], [47, 1]] },
      { who: 'green', ship: 1, fire: 41.7, moments: [[0, 0], [39.6, 0], [41.8, 0.5], [45, 1], [47, 1]] },
    ],
    gifts: [{ from: 0, to: 1, start: 21.4, end: 26, reach: 1 }, { from: 0, to: 1, start: 29.4, end: 35.2, reach: 1 }],
    /** Leaves and petals that it loses while it gives. */
    sheds: { ship: 0, from: 21.8, until: 34.4, calm: [25.6, 29.4] },
    past: { gone: [[0, 0.3], [35, 0.42], [47, 1]], power: [[0, 0.85], [40, 0.85], [43, 0.2], [47, 0]], turns: 0.004 },
    twirls: [
      { from: 0, until: 6, fades: [0, 1.6], way: { x: 0, y: -0.11, z: 1 }, wide: 25, angle: Math.PI, each: 5.6, first: 0.1 },
      { from: 34.8, until: 39.3, fades: [1.8, 1.5], way: { x: -0.86, y: 0.32, z: -0.36 }, wide: 31, angle: 0, each: 3.6, first: 0.1 },
    ],
    strand: [[0, 0], [10.6, 0], [11.6, 0.35], [13.2, 1], [31.6, 1], [34.6, 0]],
    sparks: [{ from: 41, until: 47 }],
    names: [{ id: 'twins', of: [0, 1], from: 1, until: 6 }, { id: 'twins', of: [0, 1], from: 41.8, until: 46.6, says: 42.4 }],
    tells: [{ from: 10.4, until: 16.6, words: 'One began to be a great star. The other was too weak.' }, { from: 25.9, until: 29.9, words: 'It could have kept the rest of its light.' }],
    camera: [
      shot(0, [96, 34, -196], [6, 32, -330]), shot(5.6, [70, 24, 150], [4, 0, 0]),
      shot(5.8, [16, 16, 172], [6, -2, 0], true), shot(9.4, [30, 18, 220], [6, -4, 0]), shot(12.6, [96, 34, 470], [8, -12, 0]), // the strong one begins, and the other falls back
      shot(12.8, [262, -112, 168], [44, -26, 14], true), shot(17.2, [250, -106, 146], [72, -44, 26]), // from beside the small one
      shot(17.4, [146, -48, 214], [138, -76, 58], true), shot(25.7, [142, -56, 190], [140, -78, 60]),
      shot(25.8, [64, -52, 148], [100, -74, 58], true), shot(29.5, [70, -56, 138], [104, -76, 58]), // the strong one, spent
      shot(29.6, [150, -40, 210], [136, -78, 60], true), shot(35.2, [146, -46, 192], [138, -76, 60]),
      shot(35.4, [90, -44, 214], [106, -56, 34], true), shot(38.4, [14, 18, 196], [2, -4, 0]), shot(40.8, [8, 26, 216], [2, -4, 0]), shot(47, [0, 150, 860], [0, 0, 0]),
    ],
    cues: [
      { at: 0.5, cue: 'together' }, { at: 7.6, cue: 'kindle' }, { at: 11.6, cue: 'falter' }, { at: 14.8, cue: 'stops' }, { at: 17.6, cue: 'goesBack' }, { at: 21.4, cue: 'offer' },
      { at: 25.5, cue: 'spent' }, { at: 29.4, cue: 'givesOn' }, { at: 32.4, cue: 'rise' }, { at: 39.4, cue: 'both' }, { at: 41.6, cue: 'bloom' },
    ],
  },

  // They come together to the edge of the black hole, and stop. The others dare go no closer, and turn back. It goes in alone, and holds
  // fast where time stands almost still, to see how everything turns out: moments for it, ages outside. So it never withers; its flowers
  // only close. The stars go out, and it is alone. Then a small light comes: someone is still flying.
  'slow-ship': {
    seconds: 49, ends: 'slow', tones: [[0, 'edge'], [15, 'deep']],
    ships: [{
      size: 10, color: 'know', seed: 51, hull: 0, eye: true,
      moments: moments(
        { at: -4, ...WITH_THEM.from, turn: 232, light: 1.4, spread: 0.1, eye: 0.35 }, { at: 5.6, ...WITH_THEM.edge, turn: 228, spread: 0.3 },
        { at: 7, turn: 214 }, { at: 8, turn: 222, spread: 0.12, eye: 0.6 }, { at: 12, x: 150, y: 80, z: 170, turn: 224 }, // the others stay behind
        { at: 17.4, x: 0, y: 0, z: 0, turn: 218, spread: 0.3 }, { at: 19.8, turn: 296, spread: 1, lean: 24, eye: 1 }, // it holds fast and looks up
        { at: 22, light: 1.3 }, { at: 33, lit: 0.05, open: 0.2, light: 0.66, eye: 0.5 }, { at: 35.6, eye: 0.4 },
        { at: 38, turn: 296, lean: 24 }, { at: 40.4, turn: 383, lean: 0, eye: 0.7 }, { at: 43.2, lit: 0.05, open: 0.2 }, { at: 45.6, light: 1.6, lit: 1, open: 1, eye: 0.8 }, { at: 49, light: 1.5 },
      ),
    }],
    flock: { count: 6, size: 6.6, rgb: BLOSSOMS.others, moves: [{ at: 0, kind: 'beside' }, { at: 9.6, kind: 'away' }], path: WITH_THEM },
    /** The crown of bright stars: how many of them have gone out, and how fast the sky turns. */
    crown: [[21, 0], [34, 1]], wheel: [[0, 0.004], [16, 0.012], [20, 0.12], [27, 0.5], [34, 0.42], [37, 0.03], [49, 0.02]],
    close: { spans: [[40.62, 42.61]], size: 1.1 },
    mine: { from: 35.4, moments: moments({ at: 0, x: -520, y: 176, z: 1110, turn: 0 }, { at: 35.4, x: -520, y: 176, z: 1110, turn: 0 }, { at: 38.6, x: -250, y: 88, z: 530, turn: 0 }, { at: 40.6, x: -140, y: 50, z: 300, turn: 0 }, { at: 42.6, x: -112, y: 39, z: 244, turn: 0 }, { at: 45.6, x: -78, y: 26, z: 168, turn: 0 }, { at: 49, x: -74, y: 24, z: 158, turn: 0 }) },
    names: [{ id: 'know', of: 0, from: 1, until: 5.6 }, { id: 'know', of: 0, from: 43.6, until: 48.2, says: 44 }],
    tells: [{ from: 7.6, until: 12.4, words: 'The others dared go no closer.' }, { from: 19.4, until: 25.4, words: 'For it, only moments passed. Outside, whole ages went by.' }, { from: 27.4, until: 34, words: 'The stars went out. It looked like the end of everything.' }, { from: 36.4, until: 41.4, words: 'Then someone new came.' }],
    camera: [
      shot(0, [590, 262, 600], [300, 122, 250]), shot(5.8, [452, 206, 420], [250, 108, 200]), // all of them, on the way to it
      shot(5.9, [196, 150, 84], [286, 112, 244], true), shot(9, [184, 146, 68], [280, 114, 240]), // it goes on
      shot(9.1, [66, 166, 372], [214, 86, 150], true), shot(13.4, [40, 158, 366], [190, 74, 130]), // and they turn back
      shot(13.5, [236, 146, 300], [70, 24, 40], true), shot(16.8, [96, 66, 150], [10, -6, -40]),
      shot(17, [96, 16, 142], [-10, 40, -10], true), shot(34.4, [78, 10, 122], [-20, 46, -18]), // over its shoulder, the sky
      shot(34.6, [54, 10, 122], [-8, 4, 6], true), shot(38.4, [48, 18, 92], [-20, 14, 24]),
      shot(38.4, [-96, 36, -112], [-60, 36, 130], true), shot(40.6, [-100, 38, -104], [-64, 34, 120]), // a small light comes
      shot(40.62, [-112, 59, 282], [-139, 50, 300], true), shot(42.6, [-84, 48, 226], [-111, 39.5, 244]), // it is me
      shot(42.62, [-52, 18, 128], [2, 2, 8], true), shot(45.4, [-60, 21, 142], [2, 4, 8]), shot(48.2, [-38, 43, 220], [-68, 12, 40]), shot(49, [-38, 43, 221], [-68, 12, 40]), // the two of us
    ],
    cues: [
      { at: 0.5, cue: 'edge' }, { at: 9.8, cue: 'turnAway' }, { at: 12.4, cue: 'dives' }, { at: 18, cue: 'holds' },
      ...Array.from({ length: 9 }, (_, i) => ({ at: 21.7 + 1.44 * i, cue: 'starGone', i })), { at: 34.8, cue: 'alone' }, { at: 36.6, cue: 'someone' }, { at: 43.3, cue: 'opens' },
    ],
  },

  // Out again. The sky as it was when I went in, and then as it is.
  'slow-after': {
    seconds: 13, ships: [], sky: true, tones: [[0, 'open']],
    crown: [[2.6, 0], [9.2, 1]], names: [], camera: [],
    cues: [{ at: 0.2, cue: 'skyWas' }, ...Array.from({ length: 9 }, (_, i) => ({ at: 2.9 + 0.72 * i, cue: 'starGone', i }))],
  },

  // The Last to Leave, in the order in which it happened. First Chapter 1's own picture: the others fly on, it waits beside the two that
  // sleep, and has to go. Only a star could wake them, so it saves its light for them. Far away, others grow old and become stars. It
  // could too, and does not. When it sets out to go back, it is too old. Today it is nearly out and looks away. Then it sees two flowers
  // on me that shine as those two did, and knows them.
  'stay-ship': {
    recall: { of: 'moon-garden', from: 14.6, seconds: 12.6, ship: 'last' }, name: 'leave',
    seconds: 75, dusk: 34.4, ends: 'stay', tones: [[0, 'ages'], [34.4, 'dusk']],
    ships: [{
      size: 26, color: 'moon', seed: 77, hull: 0.1, crest: true,
      moments: moments(
        { at: -3, x: 44, y: 98, z: 760, turn: 180, light: 1.2, spread: 0.12, grow: 0.17, crest: 1.6, bow: 0 }, { at: 6.7, x: 4, y: 62, z: 380, turn: 180, grow: 0.19 }, // young and alone
        { at: 6.75, cut: true, x: 4, y: 50, z: 330, grow: 0.36 }, { at: 9.4, x: 0, y: 44, z: 250, turn: 180, spread: 0.3 }, { at: 11, turn: 204 }, // far away another becomes a star
        { at: 13, turn: 206, spread: 0.5, light: 2.7 }, { at: 14.4, light: 2.7 }, { at: 15.6, light: 1.1, spread: 0.2, turn: 200 }, { at: 17.2, x: -4, y: 48, z: 236, turn: 176 }, // it could too, and does not
        { at: 17.25, cut: true, x: 6, y: 24, z: 160, grow: 0.64, turn: 180, spread: 0.12 }, { at: 20, x: 0, y: 20, z: 104, turn: 172 }, { at: 21.4, turn: 150, spread: 0.3 }, { at: 22.8, turn: 150 }, { at: 24.3, x: -2, y: 20, z: 80, turn: 180, spread: 0.12 },
        { at: 24.35, cut: true, x: 0, y: 16, z: 6, grow: 0.86, turn: 190 }, { at: 26.6, x: 0, y: 14, z: 10, turn: 360, spread: 0.12 }, { at: 28.8, x: 0, y: 34, z: 176, light: 1.4, crest: 1.6 }, { at: 30.4, x: 0, y: 20, z: 208, light: 0.5, lit: 0.3, open: 0.4, lean: -12, spread: 0.3, crest: 0.8 }, // it turns to go back, and cannot
        { at: 32.4, x: 0, y: -16, z: 190, light: 0.16, lit: 0, open: 0.1, lean: -4, spread: 0.6, grow: 0.9, crest: 0.35 }, { at: 34.4, x: 0, y: -30, z: 176, light: 0.1, spread: 0.7, crest: 0.22 }, { at: 34.41, cut: true, x: 0, y: 0, z: 0, grow: 1, turn: 318, lean: -7 }, // today it has turned away
        { at: 40.4, turn: 318, lean: -7, light: 0.1, crest: 0.22 }, { at: 41.4, crest: 0.9 }, { at: 42.6, crest: 2.1 }, { at: 44.4, turn: 360, lean: 0, light: 0.3, crest: 1.3 }, // it turns to me
        { at: 54.2, x: 0, y: 0, z: 0, lean: 0, light: 0.3, lit: 0.04, open: 0.14, crest: 1.3 }, { at: 58, x: 0, y: -4, z: 46, lean: -9, light: 1.5, lit: 1, open: 1, crest: 2, bow: 0.8 }, // it leans toward them, and flowers
        { at: 61.6, x: 0, y: -4, z: 46, lean: -9, light: 1.5 }, { at: 66, x: 0, y: 0, z: 14, lean: 0, bow: 0.45 }, { at: 68.4, light: 0.35, lit: 0.12, open: 0.6 }, { at: 70.4, x: 0, y: 0, z: 0, light: 0.03, lit: 0, crest: 0.8 }, { at: 73.6, light: 0, crest: 0, bow: 0.3 }, { at: 75, light: 0, crest: 0 },
      ),
    }],
    /** It thinks of them: the two as it left them, in the same light and side by side as my two flowers are. */
    glimpses: [{ name: 'slept', of: 'moon-garden', at: 25.3, ship: 'seeds', glow: 1.25, from: 47.4, until: 50.4 }],
    /** Strangers who grew old as well, far from here and far from each other. */
    suns: [
      { who: 'ageOne', at: [-590, 128, -165], rgb: [1, 0.42, 0.28], size: 40, ship: { size: 13, turn: 0 }, fire: 11.9, moments: [[0, 0], [10, 0], [12, 0.5], [13.4, 1], [17.2, 1], [17.25, 0]] },
      { who: 'ageTwo', at: [570, 92, -490], rgb: [1, 0.84, 0.5], size: 52, ship: { size: 14, turn: 0 }, fire: 20.6, moments: [[0, 0], [18.7, 0], [20.7, 0.5], [22.1, 1], [24.3, 1], [24.35, 0]] },
    ],
    tells: [
      { from: -12.2, until: -9.2, words: 'The others flew on.' }, { from: 1.6, until: 6.6, words: 'Only a star could wake the two. So it saved its light for them.' },
      { from: 12.4, until: 16.8, words: 'Others grew old, and became stars.' }, { from: 17.8, until: 22.6, words: 'It kept its light. It had promised to come back.' },
      { from: 25.6, until: 31, words: 'But when it turned around, it was too old and too far away.' },
    ],
    past: { gone: [[0, 0], [9, 0.1], [24.6, 0.45], [33.6, 1]], power: [[0, 1], [40, 1]], turns: 0.02 },
    motes: [[1, 0], [3, 1], [28, 1], [31, 0]], // the light it gathers
    pair: [[36, 0], [39, 0.7], [44.6, 0.7], [46, 1], [50.4, 1], [51.4, 1.6], [62, 1.4], [66, 0]], // how my two pale flowers shine
    close: { spans: [[44.62, 47.4], [50.4, 53.4]], size: 1.16 },
    mine: { from: 34.4, moments: moments({ at: 0, x: 0, y: 22, z: 236, turn: 180 }, { at: 34.4, x: 0, y: 22, z: 236, turn: 180 }, { at: 40, z: 216 }, { at: 75, z: 212 }) },
    gifts: [{ from: 0, to: 'mine', start: 61.8, end: 70, reach: 1 }],
    names: [{ id: 'stayed', of: 0, from: 0.6, until: 5.6 }, { id: 'stayed', of: 0, from: 31.2, until: 34 }, { id: 'stayed', of: 0, from: 40.9, until: 44.5, says: 41.2, words: 'flowers' }, { id: 'slept', of: 'seeds', from: 47.6, until: 50.4 }, { id: 'stayed', of: 0, from: 68.8, until: 74.2, says: 69.2 }],
    camera: [
      shot(0, [66, 98, 566], [24, 84, 660]), shot(6.7, [50, 72, 306], [2, 62, 392]), // it, and the whole sky
      shot(6.75, [132, 70, 300], [-61, 56, 226], true), shot(17.2, [124, 68, 270], [-66, 58, 196]), // past it, a star far away
      shot(17.25, [-172, 66, 196], [30, 42, 56], true), shot(24.3, [-166, 62, 152], [36, 42, 16]),
      shot(24.35, [270, 96, -30], [0, 20, 20], true), shot(26.6, [272, 94, 0], [0, 22, 36]), shot(30.4, [284, 84, 170], [0, 20, 172]), shot(34.4, [262, 50, 186], [0, -10, 170]),
      shot(34.6, [250, 62, 270], [0, 10, 80], true), shot(38, [230, 56, 268], [0, 14, 96]), // today: how large it is, and how small I am. It does not look at me
      shot(38.2, [30, 44, 136], [0, 25, 212], true), shot(40.2, [21, 38, 163], [0, 25, 213]), // from its side: two pale lights on me
      shot(40.4, [92, 44, 172], [4, 30, 26], true), shot(44.6, [62, 40, 178], [0, 27, 36]), // it sees them, and turns
      shot(44.62, [7.2, 33.4, 204.6], [0.1, 24.6, 213.8], true), shot(47.4, [4.4, 31.2, 207.4], [0, 25, 213.3]), // two flowers, side by side
      shot(50.4, [4.2, 31, 207.6], [0, 25, 213.3], true), shot(53.4, [2.6, 30, 208.4], [0, 25.2, 213.2]), // and again, once we know whose light it is
      shot(53.6, [150, 54, 226], [0, 34, 116], true), shot(61.4, [136, 50, 240], [0, 30, 130]), // it leans down to them, and its own flowers open
      shot(61.6, [150, 78, 250], [0, 16, 110], true), shot(70.2, [170, 84, 262], [0, 14, 100]), shot(75, [196, 88, 280], [0, 10, 80]),
    ],
    cues: [
      { at: 0.4, cue: 'together' }, { at: 3.4, cue: 'lastOne' }, { at: 10.2, cue: 'kindle' }, { at: 12.4, cue: 'bloom' }, { at: 15, cue: 'turnsBack' }, { at: 18.8, cue: 'kindle' }, { at: 21, cue: 'bloom' }, { at: 23, cue: 'turnsBack' },
      { at: 26.6, cue: 'fliesOn' }, { at: 29, cue: 'falter' }, { at: 31, cue: 'starOut' }, { at: 35.2, cue: 'today' }, { at: 38.4, cue: 'pair' }, { at: 41.2, cue: 'knows' }, { at: 47.4, cue: 'lastOne' },
      { at: 54.4, cue: 'humTogether' }, { at: 61.8, cue: 'offer' }, { at: 66.2, cue: 'rise' }, { at: 71, cue: 'peace' },
    ],
  },

  // The empty place takes my light, and one after another they rise out of my own ship, each to its place. Nothing is said.
  // They face me. Then, one by one, they spread their roots and turn to the dark ahead, together. One place beside them is mine. They
  // look back at me, I drift to it, my light begins to pour out, and I pull back.
  'center-heart': {
    seconds: RING + 16.4, ends: 'center', tones: [[0, 'heart']], arc: true, ships: [],
    mine: { from: 0, moments: moments({ at: 0, ...HERE }, { at: RING + 2.8, ...HERE }, { at: RING + 8.4, z: -96 }, { at: RING + 9.8, z: -92 }, { at: RING + 13.4, z: -160 }, { at: RING + 16.4, z: -170 }) },
    /** The empty place, and how much of my light has gone into it. */
    ring: [[0, 0.7], [3.4, 0.7], [5, 0.22], [RING, 0.22], [RING + 1.6, 1], [RING + 16.4, 1]],
    pours: { track: [[RING + 4.4, 0], [RING + 9.2, 0.86], [RING + 10.4, 0.86], [RING + 13.8, 0]], start: RING + 4, end: RING + 11.4 },
    /** When the threads of light run from all of them to the free place. */
    ties: [ALL + 9, RING + 0.4],
    /** How far they turn back to look at me, 0 to 1. */
    looks: [[0, 0], [RING + 1.2, 0], [RING + 3.4, 0.86], [RING + 11.8, 0.86], [RING + 14.8, 0]],
    names: [],
    camera: [
      shot(0, [70, 176, -400], [12, -6, -50]), shot(3.8, [48, 150, -370], [12, -4, -50]), // my light goes into the empty place
      ...arrivals,
      shot(ALL, [10, 190, -660], [-12, 24, -20], true), shot(ALL + 3.9, [4, 160, -606], [-12, 26, -20]), // all of them look at me
      shot(ALL + 4, [-196, 74, -262], [-262, 52, -40], true), shot(ALL + 7.8, [-70, 58, -214], [-136, 26, 20]), // and turn, one by one
      shot(ALL + 7.9, [250, 250, 560], [8, 24, -30], true), shot(RING, [200, 205, 490], [8, 24, -30]), // seen from the dark; I am behind them, where a place is free
      shot(RING + 0.1, [40, 170, -390], [12, -4, -40], true), shot(RING + 4.2, [28, 146, -360], [12, -4, -40]), // the free place, and all who look at me
      shot(RING + 4.3, [84, 70, 190], [12, 0, -70], true), shot(RING + 9.8, [58, 52, 130], [12, 0, -56]), // my light pours out
      shot(RING + 9.9, [30, 122, -350], [12, 10, -30], true), shot(RING + 16.4, [22, 116, -372], [12, 18, -30]),
    ],
    cues: [{ at: 0.4, cue: 'heart' }, ...COMING.flatMap(({ who, at }, k) => who.map((id, i) => ({ at: at + 0.5 * i, cue: 'comes', i: i + COMING.slice(0, k).reduce((sum, one) => sum + one.who.length, 0), ...(id === 'green' ? {} : { hums: id === 'blue' ? 'twins' : id }) }))),
      ...Object.values(TURNS).map((at, i) => ({ at, cue: 'turns', i })), { at: ALL + 9.8, cue: 'choir' }, { at: RING, cue: 'empty' }, { at: RING + 4.4, cue: 'pours' }, { at: RING + 9.8, cue: 'pullsBack' }].sort((one, two) => one.at - two.at),
    line: { at: ALL + 5.4, id: 'are' },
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
  const { recall, hold = 0 } = tale;
  const before = beforeOf(tale);
  if (seconds < -before) return { part: 'lead', seconds, melt: 0 };
  if (recall && seconds < -hold) return { part: 'recall', seconds: recall.from + seconds + before, melt: 0 };
  if (seconds < 0) return { part: 'present', seconds: seconds + hold, melt: recall ? 1 - smooth(0, T.recall.melt, seconds + hold) : 0 };
  return { part: seconds < tale.seconds ? 'scene' : 'after', seconds, melt: 0 };
}
/** The moment of another scene that shows within this one: `{ name, of, seconds, ship }`, or null. */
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
/** Ship number `i` of a scene at a moment: where its list of moments has it, and between them where it twirls around the other. */
export function poseOf(id, i, seconds) {
  const { ships, twirls = [] } = TALES[id];
  const now = shipAt(ships[i], seconds);
  const one = twirls.find(({ from, until }) => seconds >= from && seconds <= until);
  if (!one) return now;
  const { from, until, fades, way, wide, each, first } = one;
  const shareAt = (t) => smooth(from - 1e-6, from + fades[0], t) * (1 - smooth(until - fades[1], until, t));
  const placeAt = (t) => {
    const all = ships.map((ship) => shipAt(ship, t));
    const [middle, share] = [scale(add(all[0], all[1]), 0.5), shareAt(t)];
    const spun = twirled(i, { angle: one.angle - T.twins.turns * (until - t), cycle: first + (t - from) / each, wide, middle, way: normalize(way) });
    return { x: mix(all[i].x, spun.x, share), y: mix(all[i].y, spun.y, share), z: mix(all[i].z, spun.z, share), bank: spun.bank, share };
  };
  const here = placeAt(seconds);
  // It looks where it flies, but always mostly along the way of both: the turns alone would whip it around.
  const [early, late] = [Math.max(from, seconds - 0.15), Math.min(until, seconds + 0.15)];
  const { turn, lean } = facingOf(placeAt(early), addScaled(placeAt(late), normalize(way), (late - early) * T.twins.looks));
  const near = turn + 360 * Math.round((now.turn - turn) / 360); // the shorter way around
  return { ...now, x: here.x, y: here.y, z: here.z, turn: mix(now.turn, near, here.share), lean: mix(now.lean, lean, here.share), bank: mix(now.lean / 2, here.bank - 360 * Math.round(here.bank / 360), here.share), spread: mix(now.spread, 0.1, here.share) };
}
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

/** The names that show now: `[{ id, of, share, voice }]`. */
export function namesOf(id, seconds) {
  const tale = TALES[id];
  const now = partOf(id, seconds);
  // Someone who stays the whole time is named at once; in the garden, where many fly, the names come where they came in Chapter 1.
  if (now.part === 'recall') return tale.recall.ship === 'last' ? namesAt(ECHOES[tale.recall.of], now.seconds) : [{ id: tale.name, of: 'recall', share: smooth(0.5, 1.1, seconds + beforeOf(tale)), voice: null }];
  if (now.part === 'present' && tale.recall) return [{ id: tale.name, of: 'present', share: 1 - smooth(tale.hold - 0.8, tale.hold - 0.3, now.seconds) }];
  if (now.part !== 'scene') return [];
  return namesAt(tale, seconds);
}
/** The plain words that show now, `{ words, share }`, or null. */
export const tellsAt = (id, seconds) => tellsOf(TALES[id], seconds);
/** How far `who` is a star at a moment of a tale. */
export const sunAt = (id, who, seconds) => { const sun = TALES[id].suns?.find((one) => one.who === who); return sun ? trackAt(sun.moments, seconds) : null; };
/** How large that star is then, against today. */
export const sizeAt = (id, who, seconds) => { const sun = TALES[id].suns.find((one) => one.who === who); return sun.swell ? trackAt(sun.swell, seconds) : 1; };
/** How my two pale flowers shine in a tale, for whoever plays it again. */
export const glowAt = (id, seconds) => trackAt(TALES[id].pair, seconds);

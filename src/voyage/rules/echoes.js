// What the lost ships of Chapter 1 and the garden on the moon remember: short scenes, played where
// they happened, in the time when they happened. Pure data: who is where at each second, and where
// the camera stands. `present` marks a moment of today, watched from the side with my ship in it.
//
// `names` says whose name shows from one second to another, and under what: a ship of the scene, by its
// number, the one that stays in the garden ('last') or the two seeds ('seeds'). `says` is the second from
// which its own words show under it (VOICES in story.js): near the end, once I have seen what it did.
// `tells` are a few plain words low in the picture, one short sentence at a time: what happens here, never what it means.
//
// Places are in meters from the lost ship, and +Z is the dark. `turn` is where a ship faces, in
// degrees: 0 is the dark, 180 away from it. `spread` opens its roots, `lit` is the share of its
// blossoms still burning, `open` how far they are open, `light` its sap, `frost` the ice on it.
// Each scene ends in exactly what is in front of me.

import { BLOSSOMS } from '../story.js';
import { mix, smooth } from './math.js';
import { SHELLS } from './map.js';

/** The moments of one ship: whatever one of them does not say stays as it was. `cut`: it is there at once, instead of on the way since the one before. */
export function moments(first, ...rest) {
  let last = { x: 0, y: 0, z: 0, turn: 0, lean: 0, spread: 0.1, lit: 1, open: 1, light: 1, frost: 0, burn: 0, ember: 0, ...first };
  return Object.freeze([last, ...rest.map((next) => (last = { ...last, cut: false, ...next }))].map(Object.freeze));
}
export const shot = (at, eye, look, cut = false) => Object.freeze({ at, ex: eye[0], ey: eye[1], ez: eye[2], lx: look[0], ly: look[1], lz: look[2], cut });

// The garden. One shell after another opens in the first light, and a young ship comes out of each.
const FIRST = 5;
export const LAST = 13; // the ship from here stays a while with the two that sleep
const nearFirst = SHELLS.map((shell, k) => ({ k, far: Math.hypot(shell.x - SHELLS[FIRST].x, shell.z - SHELLS[FIRST].z) })).sort((a, b) => a.far - b.far).map(({ k }) => k);
const OPENS = SHELLS.map((_, k) => { const n = nearFirst.indexOf(k); return n === 0 ? 7.9 : 9.3 + 3.9 * (n / 14) ** 0.7; });
const FLY = 14.2; // when they set out
const BESIDE = Object.freeze({ x: 33, y: -8, z: -13 }); // over the two seeds, measured from the garden
const LEAVES = 23.6; // when the last one goes too
/** How far shell `k` is open in the memory, 0 to 1. */
export const shellAt = (k, seconds) => SHELLS[k].open * smooth(OPENS[k], OPENS[k] + 2.4, seconds);
/** Where the young ship of shell `k` is. `pitch` and `yaw` as my own ship has them. */
export function youngAt(k, seconds) {
  const shell = SHELLS[k];
  const out = seconds - OPENS[k] - 0.7;
  const shown = smooth(0, 1, out);
  const high = shell.y + 9 + 24 * smooth(0, 3.4, out);
  const light = 0.4 + 0.6 * smooth(0, 2, out);
  if (k === LAST) {
    const come = smooth(FLY + 0.6, FLY + 4, seconds);
    const gone = Math.max(0, seconds - LEAVES);
    const swing = come * (1 - smooth(0, 1.5, gone));
    const away = 5 * gone + 9 * gone * gone; // toward the dark, where the others went
    return {
      x: mix(shell.x, BESIDE.x, come) + 5 * swing * Math.sin(seconds * 0.9) - 0.35 * away, y: mix(high, BESIDE.y, come) + 1.6 * swing * Math.sin(seconds * 1.7) + 0.5 * away, z: mix(shell.z, BESIDE.z, come) + 3 * swing * Math.cos(seconds * 0.9) + away,
      pitch: mix(mix(1.2, -0.75, come), 0.4, smooth(0, 1.2, gone)), yaw: mix(-0.9, -3.5, smooth(0, 1.2, gone)), shown, light: light * mix(1, 0.6, smooth(20, 22.5, seconds)),
    };
  }
  const along = Math.max(0, seconds - FLY - 0.12 * ((k * 7) % 15));
  const far = 7 * along + 8 * along * along;
  const around = Math.atan2(shell.z, shell.x) + 0.3;
  const up = 0.62 + 0.3 * ((k * 0.618) % 1);
  return {
    x: shell.x + Math.cos(around) * Math.cos(up) * far, y: high + Math.sin(up) * far, z: shell.z + Math.sin(around) * Math.cos(up) * far,
    pitch: mix(1.25, up, smooth(0, 1, along)), yaw: Math.atan2(-Math.cos(around), -Math.sin(around)), shown, light,
  };
}

export const ECHOES = Object.freeze({
  // It arrives blazing. Behind it a star is going out. It could give its light, and nearly does.
  // Then it turns to the dark and closes its blossoms around what it has left, and freezes.
  'ring-lost': Object.freeze({
    seconds: 29, tones: [[0, 'past'], [15, 'cold']], ends: 'ring',
    ships: [{
      size: 9, color: 'ring', seed: 21, hull: 0.08,
      moments: moments(
        { at: 0, x: -130, y: 380, z: -470, turn: -20, light: 1.5, open: 1 },
        { at: 6, x: 0, y: 0, z: 0, turn: 0, spread: 0.3 },
        { at: 8, turn: 0 }, { at: 10.6, turn: 176, spread: 0.55, light: 1.5 }, // it has seen the star
        { at: 13.4, z: -14, light: 1.9 }, { at: 14.8, z: -14, light: 1.3 }, { at: 16.2, z: 0, turn: 176, open: 1, spread: 0.55 },
        { at: 19.4, turn: 0, open: 0.25, spread: 1, light: 0.7 },
        { at: 21, lit: 1, frost: 0.08 }, { at: 27, lit: 0, frost: 1, light: 0.06, open: 0.12 }, { at: 29, light: 0, lit: 0, frost: 1 },
      ),
    }],
    tells: [{ from: 7.9, until: 11.4, words: 'Far away, a star was going out.' }, { from: 13.6, until: 18.8, words: 'It began to give its light. Then it took it back.' }],
    names: [{ id: 'held', of: 0, from: 1.4, until: 7 }, { id: 'held', of: 0, from: 23.2, until: 28.4, says: 23.6 }],
    // The star far behind it: how bright, 0 to 1. It falters twice before it goes.
    star: { x: -400, y: 420, z: -1900, size: 210, moments: [[0, 1], [7, 1], [8.2, 0.55], [9.6, 0.8], [12, 0.4], [13.4, 0.55], [15.4, 0.12], [16.4, 0]] },
    // Light that sets out for the star, and is called back.
    gifts: [{ from: 0, to: 'star', start: 11.2, end: 15.6, reach: 0.2, back: true }],
    camera: [
      shot(0, [150, 62, 175], [-70, 85, -200]), shot(6.4, [135, 40, 165], [-10, 12, -60]),
      shot(7.6, [66, 58, 205], [-48, 46, -300], true), shot(16.4, [84, 50, 178], [-40, 38, -250]),
      shot(16.6, [-150, 34, 128], [0, 2, 0], true), shot(22, [-92, 30, 140], [0, 2, 0]), shot(29, [-48, 24, 122], [0, 3, 4]),
    ],
    cues: [
      { at: 0.4, cue: 'arrive' }, { at: 8, cue: 'falter' }, { at: 11.2, cue: 'offer' }, { at: 15.6, cue: 'starOut' },
      { at: 17, cue: 'close' }, { at: 21, cue: 'freeze' }, ...[22, 23, 24, 25, 26, 27].map((at, i) => ({ at, cue: 'lampOut', i })),
    ],
  }),
  // Two flee side by side over the brow of the storm world. Lightning breaks the small one. The large one turns back, stands between
  // it and the dark, and gives it every blossom it has, and the small one gets away.
  'storm-lost': Object.freeze({
    seconds: 32.6, tones: [[0, 'fled'], [18, 'cold']], ends: 'storm',
    ships: [{
      size: 9.5, color: 'storm', seed: 33, hull: 0.14, shield: 3,
      moments: moments(
        { at: 0, x: 62, y: 265, z: 400, turn: 180, light: 1.4, lean: -26 },
        { at: 6, x: 74, y: 40, z: -40, turn: 180, lean: -18 }, { at: 8, x: 96, y: 52, z: -190, turn: 200, lean: 0 },
        { at: 10, x: 60, y: 30, z: -205, turn: 300 }, { at: 12.6, x: 0, y: 0, z: 0, turn: 360, spread: 0.4 },
        { at: 14, spread: 1, light: 2 }, { at: 17.6, lit: 1 }, { at: 22.4, lit: 0, light: 0.8, open: 0.4 },
        { at: 25, light: 0.1, open: 0.12 }, { at: 28, light: 0 },
      ),
    }, {
      size: 4, color: 'sheltered', seed: 34, hull: 0,
      moments: moments(
        { at: 0, x: -34, y: 238, z: 370, turn: 180, light: 1.2, lean: -26 },
        { at: 5.7, x: -20, y: 26, z: 20, turn: 180, lean: -22 }, { at: 6.4, x: -14, y: 14, z: -20, turn: 214, lean: 50, light: 0.35, lit: 0.2, open: 0.4, burn: 1, ember: 2.6 },
        { at: 10, x: 0, y: -10, z: -92, turn: 190, lean: 24, light: 0.12, lit: 0, ember: 1.2 }, { at: 18.2, light: 0.15, open: 0.3 },
        { at: 22.4, y: 0, turn: 180, lean: 0, light: 1.7, lit: 1, open: 1, ember: 0.7 }, { at: 23.2, y: 6, z: -100 },
        { at: 26, x: -60, y: 150, z: -520, light: 2 }, { at: 28, x: -190, y: 520, z: -1500, light: 2.4 },
      ),
    }],
    tells: [{ from: 8.9, until: 13, words: 'It could have flown on. It turned back.' }, { from: 18.2, until: 22.6, words: 'It gave the small one all its light.' }],
    names: [{ id: 'turned', of: 0, from: 0.7, until: 5.2 }, { id: 'small', of: 1, from: 0.7, until: 8 }, { id: 'small', of: 1, from: 22.9, until: 26.8 }, { id: 'turned', of: 0, from: 28.2, until: 32.2, says: 28.4 }],
    gifts: [{ from: 0, to: 1, start: 17.6, end: 23, reach: 1 }],
    shield: [[13.2, 0], [14.2, 1], [19, 1], [23, 0]], // held up in front of it, toward the dark
    dark: [[0, 700], [6, 330], [13, 150], [20, 120], [28, 60]], // the front of the dark: how far it still is
    camera: [
      shot(0, [112, 262, 232], [12, 258, 400]), shot(6, [126, 50, -178], [14, 26, 6]), // with them, the dark behind
      shot(6.15, [26, 40, -34], [-14, 14, -4], true), shot(8.4, [34, 18, -72], [-6, 0, -50]), // one root burns
      shot(8.6, [-205, 62, -170], [30, 18, -90]), shot(12.6, [-190, 52, -120], [0, 4, -20]),
      shot(12.8, [-150, 46, 120], [0, 0, -20], true), shot(17.2, [-140, 36, 96], [0, 0, -22]),
      shot(17.4, [150, 38, -150], [0, 0, -42], true), shot(22.6, [128, 26, -8], [0, 4, -60]),
      shot(26, [118, 18, 66], [-30, 70, -250]), shot(28, [118, 18, 72], [-70, 110, -420]),
      shot(28.02, [-74, 20, 34], [0, 5, 0], true), shot(32.6, [-62, 17, 34], [0, 5, 0]), // and the one that stays
    ],
    cues: [
      { at: 0.4, cue: 'flee' }, { at: 5.7, cue: 'bolt', x: -20, y: 26, z: 14, hit: true }, { at: 8, cue: 'falter' }, { at: 13.2, cue: 'shield' },
      { at: 14.6, cue: 'bolt', x: 10, y: 14, z: 82 }, { at: 15.8, cue: 'bolt', x: -26, y: 2, z: 78 }, { at: 16.8, cue: 'bolt', x: 20, y: -6, z: 84 },
      { at: 17.8, cue: 'offer' }, { at: 22.6, cue: 'rise' }, { at: 25.6, cue: 'lampOut', i: 5 },
    ],
  }),
  // The garden, long ago. A star comes up, and all but two of the shells open. The young ships fly
  // out, and one stays beside the two that sleep. Then the star goes out. It waits a little longer,
  // and has to go. Only a star can wake a seed, and there is none anymore.
  'moon-garden': Object.freeze({
    seconds: 30.5, lead: 6.4, // the lights come out over the moon first
    tones: [[0, 'night'], [3, 'dawn'], [21, 'night']], music: [4, 20],
    ships: [], young: true,
    tells: [{ from: 1.6, until: 6.4, words: 'Long ago, a star rose over this garden.' }, { from: 25.7, until: 30, words: 'The others woke. These two slept on.' }],
    names: [{ id: 'leave', of: 'last', from: 18.5, until: 24.4, says: 19.9 }, { id: 'slept', of: 'seeds', from: 18.5, until: 25.5 }],
    star: {
      x: 900, y: 420, z: -1900, size: 230, sun: true,
      rise: [[0.4, -900], [8, 250], [16, 420]],
      moments: [[0, 0.8], [6, 1], [17.4, 1], [18.6, 0.5], [19.8, 0.78], [21.4, 0.25], [22.2, 0.34], [23.4, 0]],
    },
    camera: [
      shot(0, [-34, -4, 122], [30, -8, -40]), shot(7.4, [-24, -12, 100], [30, -8, -40]),
      shot(7.6, [-66, -16, 76], [-22, -23, 34], true), shot(13.8, [-58, -8, 82], [-14, -14, 20]),
      shot(14, [-50, -14, 106], [6, 22, -20], true), shot(17.8, [-46, -10, 112], [6, 62, -40]),
      shot(18, [0, -20, 52], [37, -14, -24], true), shot(22.6, [6, -21, 42], [37, -14.5, -24]), shot(24.8, [16, -23, 22], [39, -21, -23]), shot(30.5, [24, -25, 6], [40, -27, -22]),
    ],
    cues: [
      { at: -1.1, cue: 'past' }, { at: 0.5, cue: 'dawn' }, ...OPENS.map((at, i) => ({ at, cue: 'open', i })).sort((a, b) => a.at - b.at),
      { at: FLY, cue: 'flyOut' }, { at: 17.4, cue: 'falter' }, { at: 21.4, cue: 'starOut' }, { at: LEAVES, cue: 'lastOne' }, { at: 26.4, cue: 'alone' },
    ],
  }),
  // Today. My light is not enough for the two seeds. They nearly open, and the whole garden with
  // them. Then one goes out, and the other. What was left in them comes to me.
  'moon-seed-1': Object.freeze({
    seconds: 13.4, lead: 0.1, present: true, ends: 'moon', ships: [],
    glow: [[[0, 0.8], [3.4, 1.5], [5, 1.7], [7, 0.4], [7.8, 0.6], [9.2, 0]], [[0, 0.8], [3.8, 1.5], [5.2, 1.7], [7.4, 0.8], [9, 1], [11.8, 0]]],
    open: [[[0, 0.02], [5, 0.2], [5.8, 0.2], [9.2, 0]], [[0, 0.02], [5.2, 0.17], [6.4, 0.17], [11.8, 0]]],
    hope: [[0, 0], [5, 1], [6, 1], [9, 0]], // how much the open shells light up with them
    hush: [[0, 0], [6, 0], [11.8, 1], [13.6, 1], [16.6, 0]], // how far every light on the moon goes down for them
    tells: [{ from: 8.9, until: 13, words: 'They had waited too long.' }],
    names: [{ id: 'slept', of: 'seeds', from: 1.2, until: 5.6 }],
    spark: { rgb: BLOSSOMS.seeds, from: [[0, 0, 0], [6.35, 0, 11.34]] },
    camera: [],
    cues: [
      { at: 0.2, cue: 'hope' }, ...[0.6, 1.7, 2.8, 3.8, 4.8, 6].map((at, i) => ({ at, cue: 'beat', i })),
      { at: 6.4, cue: 'fail', i: 0 }, { at: 7.4, cue: 'beat', i: 6 }, { at: 9.1, cue: 'beat', i: 7 }, { at: 9.6, cue: 'fail', i: 1 }, { at: 11.9, cue: 'still' },
    ],
  }),
});

export const ease = (t) => t * t * (3 - 2 * t);
/** Everything about a list of moments at one second, eased between them. */
export function between(list, seconds) {
  const next = list.findIndex(({ at }) => at > seconds);
  if (next === 0) return list[0];
  if (next < 0) return list.at(-1);
  const a = list[next - 1];
  const b = list[next];
  if (b.cut) return a;
  const e = ease((seconds - a.at) / (b.at - a.at));
  return Object.fromEntries(Object.keys(a).filter((key) => key !== 'cut').map((key) => [key, a[key] + (b[key] - a[key]) * e]));
}
/** One ship of a scene at a moment. */
export const shipAt = ({ moments: list }, seconds) => between(list, seconds);
/** Where the camera stands and looks. `still` holds each view instead of gliding, for reduced motion. */
export function cameraAt({ camera }, seconds, still = false) {
  if (!still) return between(camera, seconds);
  const from = camera.findLast(({ at }, i) => at <= seconds && (i === 0 || camera[i].cut)) ?? camera[0];
  const until = camera.find(({ at, cut }) => cut && at > from.at)?.at ?? Infinity;
  const views = camera.filter(({ at }) => at >= from.at && at < until);
  return views[Math.floor((views.length - 1) / 2)];
}
/** A number that changes over a scene, from `[[second, value], ...]`. */
export const trackAt = (track, seconds) => between(track.map(([at, value]) => ({ at, value })), seconds).value;

/** The value of a list like `[[second, name], ...]` that holds now. */
export const latest = (list, seconds) => list.findLast(([at]) => at <= seconds)?.[1] ?? list[0][1];
/** Whose names show now: `[{ id, of, share, voice }]`, `share` from 0 to 1, and `voice` how clearly its words show with it, or null. */
export const namesAt = (script, seconds) => (script.names ?? []).map(({ id, of, from, until, says = null, words = id }) => ({ id, of, words, share: smooth(from, from + 0.7, seconds) * (1 - smooth(until - 0.7, until, seconds)), voice: says && smooth(says, says + 0.7, seconds) })).filter(({ share }) => share > 0);
/** The plain words of a scene that show now, `{ words, share }`, or null. */
export function tellsOf(script, seconds) {
  const one = script?.tells?.find(({ from, until }) => seconds >= from && seconds < until);
  return one ? { words: one.words, share: smooth(one.from, one.from + 0.9, seconds) * (1 - smooth(one.until - 0.8, one.until, seconds)) } : null;
}
/** Seconds into the moment with the two seeds, or -1. */
export const vigilAt = (echo) => (echo && ECHOES[echo.id]?.present ? Math.max(0, echo.seconds) : -1);

/** What is heard and seen between two moments of a scene, for whoever plays it again. */
export const cuesBetween = (cues, after, until) => cues.filter(({ at }) => at > after && at <= until);

/** Is the scene on, instead of my ship? Chapter 2 says so itself, in `staged`. */
export const isStaged = (echo) => Boolean(echo) && (echo.staged ?? isOn(echo));
const isOn = (echo) => !ECHOES[echo.id].present && echo.seconds >= 0 && echo.seconds < ECHOES[echo.id].seconds;
/** 0 to 1: how dark the picture is, going into the past and coming back. */
export function curtainOf(echo) {
  if (!echo || ECHOES[echo.id].present) return 0;
  const { seconds } = echo;
  const end = ECHOES[echo.id].seconds;
  const step = (from, to) => ease(Math.min(1, Math.max(0, (seconds - from) / (to - from))));
  return seconds < 0 ? step(-0.9, -0.05) : seconds < end / 2 ? 1 - step(0.05, 1.4) : seconds < end ? step(end - 0.9, end - 0.05) : 1 - step(end + 0.05, end + 1);
}

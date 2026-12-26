// What the two lost ships of Chapter 1 remember: short scenes, played where they happened, in the
// time when they happened. Pure data: who is where at each second, and where the camera stands.
//
// Places are in meters from the lost ship, and +Z is the dark. `turn` is where a ship faces, in
// degrees: 0 is the dark, 180 away from it. `spread` opens its roots, `lit` is the share of its
// blossoms still burning, `open` how far they are open, `light` its sap, `frost` the ice on it.
// Each scene ends in exactly the pose of the wreck in front of me. No words, ever.

/** A list of moments. Each says only what is new; the rest stays as it was. */
function moments(first, ...rest) {
  let last = { x: 0, y: 0, z: 0, turn: 0, lean: 0, spread: 0.1, lit: 1, open: 1, light: 1, frost: 0, ...first };
  return Object.freeze([last, ...rest.map((next) => (last = { ...last, ...next }))].map(Object.freeze));
}
const shot = (at, eye, look, cut = false) => Object.freeze({ at, ex: eye[0], ey: eye[1], ez: eye[2], lx: look[0], ly: look[1], lz: look[2], cut });

export const ECHOES = Object.freeze({
  // It arrives blazing. Behind it a star is going out. It could give its light, and nearly does.
  // Then it turns to the dark and closes its blossoms around what it has left, and freezes.
  'ring-lost': Object.freeze({
    seconds: 29,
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
    // The star far behind it: how bright, 0 to 1. It falters twice before it goes.
    star: { x: -400, y: 420, z: -1900, size: 210, moments: [[0, 1], [7, 1], [8.2, 0.55], [9.6, 0.8], [12, 0.4], [13.4, 0.55], [15.4, 0.12], [16.4, 0]] },
    // Light that sets out for the star, and is called back.
    gifts: [{ from: 0, to: 'star', start: 11.2, end: 15.6, reach: 0.11, back: true }],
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
  // Two flee side by side. Lightning breaks the small one. The large one turns back, stands between
  // it and the dark, and gives it every blossom it has, and the small one gets away.
  'storm-lost': Object.freeze({
    seconds: 28,
    ships: [{
      size: 9.5, color: 'storm', seed: 33, hull: 0.14,
      moments: moments(
        { at: 0, x: 62, y: 62, z: 400, turn: 180, light: 1.4 },
        { at: 6, x: 74, y: 40, z: -40, turn: 180 }, { at: 8, x: 96, y: 52, z: -190, turn: 200 },
        { at: 10, x: 60, y: 30, z: -205, turn: 300 }, { at: 12.6, x: 0, y: 0, z: 0, turn: 360, spread: 0.4 },
        { at: 14, spread: 1, light: 2 }, { at: 17.6, lit: 1 }, { at: 22.4, lit: 0, light: 0.8, open: 0.4 },
        { at: 25, light: 0.1, open: 0.12 }, { at: 28, light: 0 },
      ),
    }, {
      size: 4, color: 'sheltered', seed: 34, hull: 0,
      moments: moments(
        { at: 0, x: -34, y: 40, z: 370, turn: 180, light: 1.2 },
        { at: 5.6, x: -20, y: 26, z: 20, turn: 180 }, { at: 6.4, x: -14, y: 14, z: -20, turn: 214, lean: 50, light: 0.35, lit: 0.2, open: 0.4 },
        { at: 10, x: 0, y: -10, z: -92, turn: 190, lean: 24, light: 0.12, lit: 0 }, { at: 18.2, light: 0.15, open: 0.3 },
        { at: 22.4, y: 0, turn: 180, lean: 0, light: 1.7, lit: 1, open: 1 }, { at: 23.2, y: 6, z: -100 },
        { at: 26, x: -60, y: 150, z: -520, light: 2 }, { at: 28, x: -190, y: 520, z: -1500, light: 2.4 },
      ),
    }],
    gifts: [{ from: 0, to: 1, start: 17.6, end: 23, reach: 1 }],
    shield: [[13.2, 0], [14.2, 1], [19, 1], [23, 0]], // held up in front of it, toward the dark
    dark: [[0, 700], [6, 330], [13, 150], [20, 120], [28, 60]], // the front of the dark: how far it still is
    camera: [
      shot(0, [118, 62, -215], [10, 42, 200]), shot(6.2, [128, 52, -205], [0, 22, 0]),
      shot(8.6, [-205, 62, -170], [30, 18, -90]), shot(12.6, [-190, 52, -120], [0, 4, -20]),
      shot(12.8, [-150, 46, 120], [0, 0, -20], true), shot(17.2, [-140, 36, 96], [0, 0, -22]),
      shot(17.4, [150, 38, -150], [0, 0, -42], true), shot(22.6, [128, 26, -8], [0, 4, -60]),
      shot(26, [118, 18, 66], [-30, 70, -250]), shot(28, [118, 18, 72], [-70, 110, -420]),
    ],
    cues: [
      { at: 0.4, cue: 'flee' }, { at: 5.7, cue: 'bolt', x: -20, y: 26, z: 14, hit: true }, { at: 8, cue: 'falter' }, { at: 13.2, cue: 'shield' },
      { at: 14.6, cue: 'bolt', x: 10, y: 14, z: 82 }, { at: 15.8, cue: 'bolt', x: -26, y: 2, z: 78 }, { at: 16.8, cue: 'bolt', x: 20, y: -6, z: 84 },
      { at: 17.8, cue: 'offer' }, { at: 22.6, cue: 'rise' }, { at: 25.6, cue: 'lampOut', i: 5 },
    ],
  }),
});

const ease = (t) => t * t * (3 - 2 * t);
/** Everything about a list of moments at one second, eased between them. */
function between(list, seconds) {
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

/** Is the scene on, instead of my ship? */
export const isStaged = (echo) => Boolean(echo) && echo.seconds >= 0 && echo.seconds < ECHOES[echo.id].seconds;
/** 0 to 1: how dark the picture is, going into the past and coming back. */
export function curtainOf(echo) {
  if (!echo) return 0;
  const { seconds } = echo;
  const end = ECHOES[echo.id].seconds;
  const step = (from, to) => ease(Math.min(1, Math.max(0, (seconds - from) / (to - from))));
  return seconds < 0 ? step(-0.9, -0.05) : seconds < end / 2 ? 1 - step(0.05, 1.4) : seconds < end ? step(end - 0.9, end - 0.05) : 1 - step(end + 0.05, end + 1);
}

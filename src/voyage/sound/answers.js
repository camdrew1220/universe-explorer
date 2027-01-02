// The sound of everything that happens, as plain lists, so Node can test it. Each entry of
// ANSWERS and CUES returns what to play: struck notes, rushes of air, and recorded hits.
// No D at all in here, of any height, and above all never D5: see VOYAGE.md.
//
// `strum` notes bend to the chord that sounds now, so that whatever I do belongs to the music.

import { TUNING as T } from '../tuning.js';
import { clamp } from '../rules/math.js';

const FORBIDDEN = 2; // the pitch class of D
/** Moves notes to the nearest ones of the chord, still rising (or falling) as they were written. */
export function tuned(notes, tones = []) {
  const allowed = tones.filter((tone) => tone !== FORBIDDEN);
  if (allowed.length < 2) return notes;
  const falls = notes.length > 1 && notes[1] < notes[0];
  let last = null;
  return notes.map((note) => {
    const fits = (n) => allowed.includes(((n % 12) + 12) % 12) && (last === null || (falls ? n < last : n > last));
    let found = note;
    for (let away = 0; away < 14; away++) {
      if (fits(note + away)) { found = note + away; break; }
      if (fits(note - away)) { found = note - away; break; }
    }
    return (last = found);
  });
}

const note = (tool, pitch, at, level, more) => ({ tool, note: pitch, at, level, ...more });
const row = (tool, pitches, each, level, at = 0) => pitches.map((pitch, i) => note(tool, pitch, at + each * i, level));
/** Air: noise through a filter that moves from one height to another. */
const air = (hz, to, seconds, level, q = 0.7, at = 0) => ({ tool: 'air', hz, to, seconds, level, q, at });
const hit = (tool, level, rate = 1, at = 0) => ({ tool, level, rate, at });

/** @param details of the event, @param now `{ tones, random, state }` */
export const ANSWERS = {
  // Waking
  crack: ({ step }) => [hit('crack', 0.7, 0.8 + 0.12 * step), hit('creak', 0.4, 0.9), hit('thud', 0.5, 0.8)],
  hatch: () => [hit('crack', 1, 0.62), hit('crack', 0.7, 0.9, 0.09), hit('thud', 0.9, 0.6), air(900, 70, 2.6, 0.6), ...row('bell', [54, 59, 64, 66, 71, 76], 0.13, 0.42, 0.25), ...row('harp', [59, 66, 71, 78, 83], 0.13, 0.3, 0.3)],

  // Light
  /** Sparks caught one after another climb. */
  mote: ({ run = 0 }, { tones }) => [note('bell', tuned([[71, 73, 76, 78, 81, 83, 85, 88][Math.min(7, run)]], tones)[0], 0, 0.26), note('chime', tuned([[83, 85, 88, 90, 93, 95, 97, 100][Math.min(7, run)]], tones)[0], 0.03, 0.12)],
  give: ({ on }) => (on ? [air(240, 900, 0.9, 0.09, 1)] : [air(700, 180, 0.8, 0.07, 1)]),
  passed: (_, { tones }) => [air(300, 1400, 1.8, 0.12, 1.2), ...row('chime', tuned([73, 76, 81, 85, 88], tones), 0.2, 0.26)],
  full: () => row('bell', [69, 73, 76, 81], 0.14, 0.34),
  dormant: () => [...row('bell', [64, 59, 57, 52], 0.62, 0.34), air(500, 60, 3.4, 0.16), hit('thud', 0.35, 0.5, 2.6)],
  moved: ({ quick = false }) => (quick ? [air(260, 1100, 0.9, 0.12, 1), ...row('harp', [57, 64], 0.12, 0.34, 0.1)] : row('bell', [57, 64], 0.9, 0.2, 0.7)),

  // What wakes
  wake({ kind, id }, { tones }) {
    if (kind === 'shelter') return [hit('bowl', 0.6), hit('thud', 0.5, 0.7), air(120, 900, 2, 0.14), ...row('harp', tuned([45, 52, 57, 61, 64, 69, 73, 76, 81], tones), 0.09, 0.5), ...row('bell', tuned([69, 76, 81], tones), 0.27, 0.3, 0.5)];
    if (kind === 'blossom') return [hit('crack', 0.16, 2.2), ...row('chime', tuned([69, 76, 81, 85, 88], tones), 0.1, 0.4), ...row('harp', tuned([57, 64, 69], tones), 0.12, 0.42), hit('thud', 0.25, 1), ...(id?.endsWith('hidden') ? row('chime', tuned([88, 90, 93, 97], tones), 0.16, 0.24, 0.7) : [])];
    if (kind === 'lamp') return [hit('bowl', 0.3, 1.5), ...row('bell', tuned([61, 66, 73], tones), 0.16, 0.4)];
    if (kind === 'garden') return [hit('bowl', 0.6, 0.75), hit('thud', 0.5, 0.6), ...row('bell', [54, 61, 66, 69, 73, 78, 81, 85], 0.34, 0.34), ...row('chime', [78, 81, 85, 88, 90, 93], 0.41, 0.2, 0.9)];
    if (kind === 'seed') return [...row('bell', id === 'moon-seed-1' ? [61, 66] : [64, 69], 0.5, 0.4), hit('thud', 0.3, 0.8)];
    if (kind === 'lost') return [hit('creak', 0.5, 0.7), hit('bowl', 0.7, 0.5), hit('thud', 0.7, 0.5)];
    return []; // the star's own moment is `phase`
  },
  revealed: (_, { tones }) => row('chime', tuned([76, 83, 88], tones), 0.17, 0.32, 0.2),
  called: ({ run = 0 }, { tones }) => [note('chime', tuned([[73, 76, 81, 78, 85, 83, 88, 90][run % 8]], tones)[0], 0, 0.24)],

  // What I can do
  burst: () => [air(160, 1500, 1.1, 0.3), hit('thud', 0.36, 0.9), note('bass', 45, 0, 0.4), note('bass', 52, 0.05, 0.26)],
  pulse: (_, { tones }) => [hit('bowl', 0.42, 1.25), air(500, 2600, 2.4, 0.07, 2), ...row('chime', tuned([69, 76, 81, 88], tones), 0.08, 0.34)],
  rest: ({ first }) => (first ? [...row('harp', [57, 64, 69, 73], 0.15, 0.4), air(700, 200, 1.6, 0.05)] : []),
  leave: () => [air(200, 700, 0.9, 0.05, 1)],
  choose: () => [note('bell', 76, 0, 0.2), note('harp', 64, 0, 0.16)],
  grow({ big, part }, { tones }) {
    if (!big) return [hit('creak', 0.24, 1.3), ...row('harp', tuned([57, 64, 69, 73, 76, 81], tones), 0.12, 0.45), ...row('chime', tuned([81, 85, 88], tones), 0.2, 0.26, 0.7)];
    // It climbs from the root to the last blossom while the new part unfolds.
    return [hit('creak', 0.4, 0.8), hit('bowl', 0.5, 0.75), air(110, 900, 5, 0.16), ...row('harp', [52, 55, 59, 64, 67, 71, 69, 73, 76, 81, 85, 88].map((pitch) => pitch), 0.36, 0.5, 0.1), ...row('bell', [69, 73, 76, 81], 0.36, 0.3, 2.62), hit('thud', 0.6, 0.6, 2.5),
      // The last stage: seven boughs rise, and on each opens a flower of somebody I have met (two/view/kin.js).
      ...(part === 'whole' ? [hit('creak', 0.26, 1.1, 3.6), hit('creak', 0.2, 1.4, 5.2), ...[69, 76, 81, 85, 88, 93, 97].flatMap((pitch, i) => [{ ...note('chime', pitch, 7 + 0.48 * i, 0.26), pan: 0.7 * Math.sin(i * 2.4) }, note('harp', pitch - 12, 7 + 0.48 * i, 0.3)])] : [])];
  },

  // What happens to me
  bump: ({ force }) => [hit('thud', 0.35 + 0.6 * force, 0.9), hit('creak', 0.3 * force, 1.2), hit('crack', 0.25 * force, 1.3)],
  warning: () => [air(1800, 4200, T.storm.warning, 0.07, 5), { tool: 'air', hz: 90, to: 160, seconds: T.storm.warning, level: 0.2, q: 1.2, at: 0 }],
  // The race through the storm: it closes in behind me, a wall of cloud carries me, I am in the cloud, it has me, I am through
  race: (_, { tones }) => [hit('thunder', 0.8, 0.5), hit('thud', 0.7, 0.5), air(70, 620, 2.6, 0.4, 0.8), ...row('harp', tuned([45, 52, 57, 64, 69], tones), 0.08, 0.42, 0.1)],
  skim: ({ side = 1 }, { tones }) => [{ ...air(420, 2300, 1.1, 0.2, 1.1), pan: 0.6 * side }, ...row('chime', tuned([76, 81, 88], tones), 0.06, 0.2)],
  cloud: () => [air(700, 150, 0.9, 0.2, 0.8), hit('thud', 0.24, 0.6)],
  swallowed: () => [hit('thunder', 0.85, 0.42), hit('thud', 0.8, 0.45), air(900, 60, 1.3, 0.5, 0.7), note('bass', 33, 0, 0.45)],
  escaped: ({ left = false }, { tones }) => (left ? [air(600, 180, 1.4, 0.12)] : [hit('bowl', 0.5, 0.9), air(1200, 160, 2.2, 0.26), ...row('harp', tuned([57, 64, 69, 73, 76, 81], tones), 0.07, 0.46), ...row('bell', tuned([69, 76, 81], tones), 0.14, 0.3, 0.2)]),
  // Bending the light: it touches another glass, and stays there. Each link on the way to the garden is a step higher.
  meets: (_, { tones }) => [note('chime', tuned([81], tones)[0], 0, 0.2), hit('bowl', 0.12, 1.9)],
  bent: ({ i = 0, on = true }, { tones }) => (on
    ? [hit('bowl', 0.5, 1.3 - 0.08 * Math.min(5, i)), air(500, 2600, 1.3, 0.12, 1.6), ...row('harp', tuned([[57, 64, 69], [59, 66, 71], [61, 69, 73], [64, 71, 76], [66, 73, 78], [69, 76, 81]][Math.min(5, i)], tones), 0.08, 0.44), ...row('chime', tuned([[81, 85], [83, 88], [85, 90], [88, 93], [90, 95], [93, 97]][Math.min(5, i)], tones), 0.12, 0.28, 0.2)]
    : [hit('bowl', 0.34, 1.1), ...row('chime', tuned([81, 76], tones), 0.14, 0.24)]),
  // Chapter 2: heat, a swing around a star, the two lights, and a burned-out star for one heartbeat
  heatWave: () => [air(70, 320, 3.2, 0.2, 0.8)],
  heatHit: ({ hit: struck, force = 0.5 }) => (struck ? [air(300, 1600, 1.4, 0.2 + 0.3 * force, 0.8), hit('thud', 0.3 + 0.4 * force, 0.7)] : [air(300, 900, 1.6, 0.08, 1)]),
  swing: (_, { tones }) => [air(140, 1700, 1.8, 0.3), ...row('harp', tuned([57, 64, 69, 76, 81], tones), 0.09, 0.4)],
  dance: (_, { tones }) => [...row('chime', tuned([69, 76, 81, 88], tones), 0.16, 0.3), ...row('harp', tuned([57, 61, 69, 73], tones), 0.16, 0.36, 0.08)],
  glimpse: (_, { tones }) => [hit('bowl', 0.5, 0.75), hit('heart', 0.7), hit('heart', 0.45, 0.92, 0.26), ...row('chime', tuned([69, 73, 81, 85], tones), 0.14, 0.32, 0.1), air(90, 900, T.flare.after, 0.16, 1)],
  flares: ({ near = 1 }) => [air(1900, 160, 4.5, 0.5 * near, 0.7), hit('bowl', 0.6 * near, 0.6), hit('thud', 0.6 * near, 0.6)],
  // Chapter 2: what there is to do before each scene
  caught: (_, { tones }) => [air(180, 1900, 1.5, 0.26, 0.9), ...row('harp', tuned([57, 64, 69, 73, 76], tones), 0.07, 0.36), ...row('chime', tuned([81, 88], tones), 0.12, 0.18, 0.2)],
  fell: () => [air(1300, 140, 1.8, 0.17, 0.9), note('bass', 45, 0, 0.3)],
  leaps: ({ i = 0 }, { tones }) => [hit('creak', 0.2, 1.7), ...row('bell', tuned([[69, 76, 73, 81], [71, 78, 76, 83], [73, 81, 78, 85], [76, 83, 81, 88], [78, 85, 81, 90]][i % 5], tones), 0.11, 0.36)],
  inTime: ({ i = 0 }, { tones }) => [hit('heart', 0.8, 0.9), hit('bowl', 0.3, 0.75), ...row('harp', tuned([[57, 64], [61, 69], [64, 73]][i % 3], tones), 0.07, 0.42)],
  offBeat: () => [hit('thud', 0.2, 0.6), air(300, 120, 0.5, 0.05)],
  sings: ({ i = 0 }, { tones }) => [note('chime', tuned([[81, 85, 88, 85, 81, 83, 85, 88][i % 8]], tones)[0], 0.03, 0.14)],
  answers: ({ i = 0 }, { tones }) => [hit('bowl', 0.22, 1.2), ...row('chime', tuned([[69, 76], [73, 81], [76, 85], [78, 85], [73, 81], [76, 83], [78, 85], [81, 88]][i % 8], tones), 0.09, 0.2, 0.06)],
  slip: () => [hit('thud', 0.26, 0.6), hit('creak', 0.12, 0.7, 0.05), air(420, 120, 0.8, 0.07)],
  phrase: ({ i = 0 }, { tones }) => [hit('bowl', 0.5, 0.9), air(160, 1200, 2, 0.16, 1.1), ...row('harp', tuned([[57, 64, 69, 73], [61, 66, 71, 76, 78], [57, 64, 69, 73, 76, 81, 85]][i % 3], tones), 0.09, 0.44), ...row('bell', tuned([69, 76, 81], tones), 0.27, 0.3, 0.3)],
  follows: ({ i = 0 }, { tones }) => [hit('creak', 0.16, 1.5), ...row('bell', tuned([[61, 66], [64, 69], [66, 71], [69, 73], [71, 76]][i % 5], tones), 0.24, 0.4), ...row('chime', tuned([81, 85, 88], tones), 0.14, 0.2, 0.3)],
  home: ({ i = 0 }, { tones }) => [note('harp', tuned([[57, 61, 64, 69, 73][i % 5]], tones)[0], 0, 0.5), note('chime', tuned([[81, 85, 88, 93, 97][i % 5]], tones)[0], 0.1, 0.3)],
  gate: ({ i = 1 }, { tones }) => [air(140, 1900, 1.6, 0.34), hit('bowl', 0.4, 1 / i), ...row('harp', tuned([57, 64, 69, 76, 81], tones), 0.08, 0.42)],
  torn: ({ force = 0.5 }) => [air(1700, 260, 0.9, 0.16 + 0.2 * force, 1.2), hit('thud', 0.25 + 0.3 * force, 1.1)],
  heartbeat: ({ near = 0 }) => [hit('heart', 0.24 + 0.6 * near, 0.8), hit('heart', 0.15 + 0.4 * near, 0.72, 0.28)],
  stirs: ({ i = 0 }, { tones }) => [hit('creak', 0.5, 0.42 + 0.03 * i), hit('thud', 0.4, 0.5), ...row('harp', tuned([[45, 52], [49, 57], [52, 61], [57, 64], [61, 69]][i % 5], tones), 0.3, 0.44, 0.2)],
  // Chapter 3. What I give away leaves with the sound it once came with.
  lantern: ({ i = 0 }, { tones }) => [hit('bowl', 0.5, 0.9), air(160, 1100, 2.4, 0.16, 1.1), ...row('harp', tuned([45, 52, 57, 61, 64, 69, 73].slice(0, 3 + Math.ceil(i / 2)), tones), 0.11, 0.42), ...row('chime', tuned([76, 81, 88], tones), 0.16, 0.26, 0.4)],
  tookBack: (_, { tones }) => [air(900, 200, 1.2, 0.1), ...row('harp', tuned([69, 64, 57], tones), 0.1, 0.34)],
  threadBreaks: () => [hit('crack', 0.12, 2.1), air(1200, 260, 1.1, 0.08, 1.4), note('bass', 42, 0, 0.3)],
  stone: (_, { tones }) => [air(2600, 900, 3.2, 0.06, 3), ...row('chime', tuned([93, 88], tones), 0.24, 0.22)],
  shieldOpens: () => [hit('bowl', 0.3, 0.9), air(140, 620, 1.2, 0.12)],
  missed: (_, { tones }) => [air(2200, 300, 2.4, 0.12, 1), ...row('chime', tuned([97, 93, 88, 85, 81], tones), 0.16, 0.14)],
  veil: (_, { tones }) => [hit('bowl', 0.8, 0.6), air(90, 800, 4.5, 0.24), ...row('strings', tuned([45, 52, 57, 64], tones), 0.5, 0.7).map((one) => ({ ...one, seconds: 6 })), ...row('harp', tuned([57, 61, 64, 69, 73, 76, 81, 85], tones), 0.2, 0.42, 0.4)],
  gifts: ({ what }) => (what === 'root' ? [hit('creak', 0.34, 0.8), air(200, 700, 1.4, 0.1)] : []),
  tied: (_, { tones }) => [hit('creak', 0.26, 1.2), ...row('harp', tuned([45, 52, 57], tones), 0.1, 0.44)],
  loose: () => [air(800, 200, 1.4, 0.1), hit('creak', 0.14, 1.5), note('bass', 42, 0, 0.26)],
  joined: ({ i = 0 }, { tones }) => [hit('bowl', 0.5, 0.75 + 0.06 * i), air(120, 900, 3, 0.18), ...row('bell', tuned([57, 61, 64, 69, 73, 76, 81].slice(0, 2 + i), tones), 0.22, 0.36), ...row('chime', tuned([81, 85, 88], tones), 0.2, 0.2, 0.5)],
  // The gleam has always moved away. Here it waits, and sinks into me.
  sinks: (_, { tones }) => [hit('bowl', 0.6, 0.5), air(900, 120, 4, 0.1), ...row('harp', tuned([88, 85, 81, 76, 73, 69, 64, 57, 52, 45], tones), 0.34, 0.36), hit('heart', 0.6, 1, 3.9), hit('heart', 0.4, 0.92, 4.16)],
  begins: ({ again }) => (again ? [] : [hit('heart', 0.6), hit('heart', 0.4, 0.92, 0.26), air(90, 500, 5, 0.12)]),
  waits: () => [],
  goesOn: () => [],
  leaves: () => [air(200, 700, 0.9, 0.05, 1)],
  note: ({ i = 0 }) => [hit('bowl', 0.16 + 0.02 * i, 0.5)],
  hush: () => [], // silence
  returns: (_, { tones }) => [...row('harp', tuned([45, 52, 57], tones), 0.3, 0.3, 0.3)], // back to where it was warm
  lights: () => [], // one note, and nothing with it
  resolves: () => [],
  opens: (_, { tones }) => row('chime', tuned([69, 76, 81, 85, 88], tones), 0.3, 0.3),
  chorus: () => [],
  morning: (_, { tones }) => [hit('crack', 0.12, 1.2, 1.5), hit('crack', 0.1, 1.5, 2.8), ...row('harp', tuned([57, 61, 64, 69, 73, 76, 81], tones), 0.24, 0.4, 0.6)],
  pullsAway: () => [],
  wakes: () => [hit('heart', 0.4, 1, 3), hit('heart', 0.26, 0.92, 3.26)],
  born: () => [hit('crack', 1, 0.62), hit('crack', 0.7, 0.9, 0.09), hit('thud', 0.8, 0.6), air(900, 70, 2.6, 0.5), ...row('harp', [57, 61, 64, 69, 73, 76], 0.13, 0.3, 0.3)],
  hum: () => [],
  strike: ({ hit: struck }) => (struck ? [hit('thunder', 1, 1.1), hit('thud', 1, 0.6), hit('creak', 0.5, 0.8, 0.1)] : [hit('thunder', 0.62, 0.95)]),

  // The story
  echo: () => [air(1500, 180, T.echo.lead + 0.8, 0.16, 1.4), hit('bowl', 0.34, 0.5)],
  spark: () => [...row('chime', [61, 64, 69, 73, 76, 81, 85], 0.4, 0.34, 0.3), ...row('harp', [49, 52, 57, 61, 64, 69, 73], 0.4, 0.34, 0.3)],
  still: () => [note('bass', 33, 0, 0.5), hit('bowl', 0.25, 0.5)],
  phase: ({ phase }) => ({
    blaze: [hit('thunder', 0.9, 0.5), hit('bowl', 0.9, 0.5), hit('thud', 1, 0.45), air(60, 1100, 3.4, 0.8), ...row('harp', [45, 52, 57, 61, 64, 69, 73, 76, 81, 85, 88], 0.09, 0.6, 0.15)],
    dark: [hit('thud', 0.8, 0.4), air(420, 40, 4, 0.3), note('bass', 33, 0, 0.6)],
  }[phase] ?? []),
};

/** What is heard in a scene from the past, besides the song and the music. */
export const CUES = {
  arrive: () => [air(180, 1300, 5.4, 0.3), ...row('chime', [69, 73, 76, 81, 85, 88], 0.4, 0.22, 0.4)],
  flee: () => [air(130, 800, 5.6, 0.45, 0.6), hit('thunder', 0.35, 0.6)],
  // Between the Two Together a strand of light is drawn out, and tears.
  falter: ({ id }) => [...row('bell', [69, 64, 57], 0.55, 0.3), ...(id === 'twins-memory' ? [air(500, 2600, 1.4, 0.07, 4), hit('crack', 0.24, 1.9, 1.4), ...row('chime', [93, 88, 81], 0.07, 0.24, 1.42)] : [])],
  // What the old ship saved goes around mine in petals of light, and sinks into it.
  offer: ({ id }) => [air(260, 1000, 3.4, 0.1, 1), ...row('harp', [57, 61, 64, 69, 73, 76], 0.42, 0.42), ...(id === 'stay-ship' ? [88, 85, 81, 90, 88, 85, 93, 90, 88, 85, 81, 78].map((pitch, i) => ({ ...note('chime', pitch, 2.1 + 0.36 * i, 0.2 - 0.01 * i), pan: 0.85 * Math.sin(i * 1.05) })) : [])],
  starOut: () => [hit('thud', 1, 0.42), air(500, 45, 3.4, 0.36), note('bass', 33, 0, 0.7)],
  close: () => [hit('creak', 0.6, 0.62), air(420, 120, 2.4, 0.14)],
  freeze: () => [air(2600, 5200, 6, 0.035, 5), ...[0.2, 1.3, 2.6, 3.7, 4.9].map((at, i) => hit('crack', 0.12 + 0.02 * i, 2 + 0.2 * i, at)), ...row('chime', [85, 88, 93, 97, 90, 100], 0.9, 0.12)],
  lampOut: ({ i = 5 }) => [note('bell', [73, 71, 69, 66, 64, 57][i] ?? 57, 0, 0.36), air(900, 200, 0.7, 0.04, 1)],
  bolt: ({ hit: struck }) => [hit('thunder', struck ? 1 : 0.75, struck ? 1 : 1.15), hit('thud', struck ? 1 : 0.6, 0.6)],
  shield: () => [hit('bowl', 0.8, 0.75), hit('thud', 0.8, 0.5), air(90, 460, 2, 0.4), ...row('harp', [45, 52, 57, 64, 69], 0.1, 0.5)],
  rise: ({ id }) => [...(id === 'twins-memory' ? row('chime', [76, 81, 88, 81], 0.12, 0.3) : []), air(200, 1600, 3.5, 0.24), ...row('harp', [57, 61, 64, 69, 73, 76, 81], 0.2, 0.45), ...row('chime', [81, 85, 88, 93], 0.4, 0.26, 1)],
  // The garden, and the two seeds
  past: () => [air(1500, 200, 1.8, 0.16, 1.4)],
  dawn: () => [air(90, 700, 8, 0.2), ...row('bell', [52, 59, 64, 67, 71], 1.3, 0.24)],
  open: ({ i = 0 }) => [hit('creak', 0.16, 1.5 + 0.05 * i), note('harp', [66, 69, 71, 73, 76, 78, 81, 83][i % 8], 0.3, 0.44), note('chime', [78, 81, 83, 85, 88, 90, 93, 95][i % 8], 0.5, 0.2)],
  flyOut: () => [air(160, 1500, 4.5, 0.34), hit('bowl', 0.5, 1), ...row('harp', [59, 66, 71, 73, 78, 81, 83, 85], 0.18, 0.5), ...row('chime', [83, 85, 88, 90, 93], 0.36, 0.24, 0.8)],
  lastOne: () => [air(200, 700, 3, 0.13), ...row('bell', [73, 69], 0.7, 0.3)],
  alone: () => row('bell', [61, 64], 0.9, 0.34), // the notes the two seeds answer with
  hope: () => row('bell', [57, 61, 64, 69, 73, 76], 0.78, 0.26),
  // Chapter 2. Each of these is also a moment in two/tales.js
  melts: () => [air(1500, 260, 1.8, 0.1, 1.4), ...row('chime', [81, 76, 69], 0.3, 0.2)],
  grown: () => row('harp', [45, 52, 57, 61, 64, 69, 73, 76], 0.16, 0.42),
  gather: () => [air(160, 900, 3.4, 0.16), ...row('chime', [76, 81, 85, 88, 90, 93], 0.34, 0.2)],
  hum: () => [],
  // In the dust the old ship also sends all its light ahead, and it runs dry on the way.
  fliesOn: ({ id }) => [air(180, 1300, 3.6, 0.24), ...row('harp', [59, 64, 67, 71, 76], 0.16, 0.36), ...(id === 'stay-ship' ? [air(500, 2200, 2.2, 0.08, 2, 1.8), ...[76, 78, 81, 83, 85, 88, 90].map((pitch, i) => ({ ...note('chime', pitch, 1.8 + 0.36 * i + 0.03 * i * i, 0.3 * 0.72 ** i), pan: -0.5 + 0.16 * i }))] : [])],
  seeds: () => row('bell', [66, 61], 0.8, 0.26),
  kindle: () => [air(60, 420, 3.2, 0.22), hit('bowl', 0.4, 0.5), ...row('harp', [45, 52, 57, 64], 0.4, 0.34)],
  bloom: () => [hit('bowl', 0.7, 0.75), hit('thud', 0.5, 0.5), air(120, 1700, 3.4, 0.34), ...row('harp', [57, 61, 64, 69, 73, 76, 81, 85], 0.1, 0.5), ...row('chime', [81, 85, 88, 93, 97], 0.2, 0.28, 0.5)],
  together: () => row('harp', [57, 61, 64, 69], 0.24, 0.34),
  stops: () => [air(900, 90, 2.4, 0.2), hit('thud', 0.3, 0.6)],
  goesBack: () => [air(180, 700, 2.8, 0.16), ...row('harp', [64, 59, 57, 52], 0.3, 0.34)],
  // The strong one has given half, and wavers. Then it gives on.
  spent: () => [hit('creak', 0.34, 0.7), air(420, 130, 2.6, 0.12), ...row('bell', [64, 61, 57], 0.6, 0.24)],
  givesOn: () => [air(240, 1100, 3.6, 0.11, 1), ...row('harp', [52, 57, 61, 64, 69, 73], 0.5, 0.42)],
  both: () => row('harp', [45, 52, 57, 64, 69, 73], 0.18, 0.46),
  edge: () => [air(50, 110, 6, 0.3, 1.2), hit('bowl', 0.4, 0.375)],
  turnAway: () => [air(500, 1300, 2.4, 0.12), ...row('bell', [73, 69, 66], 0.3, 0.2)],
  dives: () => [air(160, 60, 5, 0.3), note('bass', 33, 0, 0.4)],
  holds: () => [hit('creak', 0.4, 0.6), hit('bowl', 0.4, 0.5)],
  /** Each star that goes out: one note, lower than the last, and nothing after it. */
  starGone: ({ i = 0 }) => [note('bell', [88, 85, 83, 81, 78, 76, 73, 71, 69][i] ?? 69, 0, 0.36), air(1800, 300, 0.8, 0.035, 2)],
  someone: () => row('chime', [81, 76, 81], 0.5, 0.34),
  opens: () => [hit('bowl', 0.4, 1), ...row('harp', [57, 61, 64, 69, 73, 76, 81], 0.12, 0.46), ...row('chime', [81, 85, 88, 93], 0.2, 0.28, 0.4)],
  skyWas: () => row('chime', [78, 81, 85, 88], 0.2, 0.2),
  turnsBack: () => [air(700, 200, 1.6, 0.1), ...row('bell', [69, 66], 0.5, 0.28)],
  today: () => [hit('creak', 0.4, 0.4)],
  pair: () => row('bell', [61, 64], 0.9, 0.36), // what the two seeds answered with
  knows: () => [...row('bell', [61, 64], 0.9, 0.3, 0.2), hit('creak', 0.36, 0.5), ...row('harp', [45, 52, 57, 61, 64], 0.3, 0.34, 0.6)],
  humTogether: () => [hit('creak', 0.16, 0.55, 0.8), air(240, 620, 3.2, 0.06, 1, 0.6)], // the old ship bows its flowers to mine
  peace: () => [hit('bowl', 0.4, 0.5), ...row('bell', [69, 64, 57, 52, 45], 0.55, 0.28), air(400, 60, 3.6, 0.1)],
  heart: () => [hit('bowl', 0.5, 0.5), air(60, 300, 5, 0.2)],
  comes: ({ i = 0 }, { tones }) => [hit('bowl', 0.2, 1), ...row('chime', tuned([69, 76, 81, 85], tones), 0.12, 0.28), note('harp', [57, 59, 61, 64, 66, 67, 69, 73][i % 8], 0, 0.42)],
  turns: ({ i = 0 }) => [hit('creak', 0.2, 0.7), note('bass', [33, 40, 42, 45, 47, 49, 52, 54][i % 8], 0, 0.34)],
  // A thread of light runs through all of them, from both ends to the place that is free, and stops there.
  choir: () => [air(300, 1500, 4.4, 0.06, 2), ...[-1, 1].flatMap((side) => [57, 64, 69, 76, 81, 88].map((pitch, i) => ({ ...note('chime', pitch + (side > 0 ? 12 : 0), 0.35 + 0.72 * i + (side > 0 ? 0.36 : 0), 0.1 + 0.025 * i), pan: side * (0.9 - 0.17 * i) })))],
  empty: () => [hit('heart', 0.6), hit('heart', 0.4, 0.92, 0.26), note('bell', 57, 0.4, 0.2)],
  pours: () => [air(260, 900, 5, 0.14, 1), ...row('harp', [76, 73, 69, 64, 61, 57], 0.6, 0.36)],
  pullsBack: () => [air(900, 160, 2.6, 0.2), hit('heart', 0.7), hit('heart', 0.45, 0.92, 0.26), hit('creak', 0.3, 0.9)],
  beat: ({ i = 0 }) => { const level = i < 5 ? 0.42 + 0.09 * i : clamp(0.7 - 0.13 * (i - 4), 0.1); return [hit('heart', level), hit('heart', level * 0.6, 0.92, 0.26)]; },
  // Chapter 3. Each of these is also a moment in three/tales.js
  weary: () => [hit('creak', 0.34, 0.45), air(300, 90, 5, 0.12)],
  petal: ({ i = 0 }) => [note('bell', [76, 73, 71, 69, 66, 64, 61][i % 7], 0, 0.34), note('chime', [88, 85, 83, 81, 78, 76, 73][i % 7], 0.06, 0.16), air(900, 260, 1.4, 0.03, 2)],
  loosens: () => [hit('creak', 0.46, 0.55), hit('creak', 0.3, 0.7, 0.8), air(160, 520, 2.4, 0.1)],
  lighter: () => [air(200, 1700, 3, 0.26), ...row('harp', [57, 61, 64, 69, 73, 76, 81, 85], 0.11, 0.42)],
  looksBack: () => [air(600, 180, 2, 0.1), ...row('bell', [69, 66], 0.6, 0.28), hit('heart', 0.5, 1, 1.4), hit('heart', 0.34, 0.92, 1.66)],
  holdsTight: () => [hit('creak', 0.6, 0.5), hit('creak', 0.4, 0.62, 0.6), hit('heart', 0.7, 1, 1.5), hit('heart', 0.45, 0.92, 1.76)],
  lies: () => row('chime', [73, 69], 0.7, 0.2),
  rises: () => [air(90, 700, 6, 0.22), ...row('harp', [45, 52, 57, 61, 64, 69], 0.4, 0.38)],
  basks: () => [...row('harp', [57, 61, 64, 69, 73, 76, 81, 85], 0.14, 0.42), ...row('chime', [81, 85, 88, 93], 0.3, 0.24, 0.6)],
  goes: () => [air(220, 900, 3.2, 0.16), ...row('harp', [64, 59, 52], 0.4, 0.32)],
  sunFades: () => [air(500, 50, 6, 0.24), note('bass', 33, 0.5, 0.5)],
  windowDark: () => [note('bell', 57, 0, 0.34), air(700, 160, 1, 0.03, 1)],
  tries: ({ i = 0 }) => [hit('bowl', 0.6, 0.7), air(90, 1300 - 300 * i, 1.6, 0.3), ...row('harp', i ? [52, 57, 61, 64] : [45, 52, 57, 64, 69, 73, 76], 0.1, 0.46)],
  cannot: () => [air(700, 60, 2.4, 0.2), hit('thud', 0.4, 0.5), ...row('bell', [64, 61, 57], 0.7, 0.26, 0.2)],
  warms: () => [hit('creak', 0.24, 0.5), ...row('bell', [61, 64, 61, 64], 0.9, 0.26, 0.4)], // what the two seeds answered with
  lifts: () => [hit('creak', 0.4, 0.55), hit('creak', 0.3, 0.7, 0.5), ...row('harp', [45, 52, 57, 61, 64, 69, 73, 76], 0.18, 0.42, 0.3), hit('heart', 0.6, 1, 1.7), hit('heart', 0.4, 0.92, 1.96)],
  redStar: () => [air(60, 300, 6, 0.3), hit('bowl', 0.5, 0.5)],
  setsDown: () => [hit('creak', 0.6, 0.45), hit('creak', 0.4, 0.55, 0.9), hit('thud', 0.5, 0.5, 0.3)],
  touches: () => [...row('bell', [57, 64, 69, 73, 76], 0.34, 0.3), hit('heart', 0.6, 1, 1.9), hit('heart', 0.4, 0.92, 2.16)],
  sleeps: () => [note('bell', 57, 0, 0.3), air(400, 50, 4, 0.1)],
  fail: ({ i = 0 }) => [note('bell', [64, 61][i] ?? 61, 0, 0.4), air(500, 90, 1.6, 0.06)],
};

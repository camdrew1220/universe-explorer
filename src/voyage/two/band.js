// More players for Chapter 2. Pure, like sound/score.js: whole beats in, notes out.
//
// Two things. Every place has a figure of its own, which follows what I do there: the tide of the shore fills as my
// leaves do, the Nursery's lullaby gains a voice with each seed I catch, two bells at the Twins chase each other and meet
// when I fly in step, the clocks outside the black hole run away, and each root of the old ship is one more low string.
//
// And every ship I have met brings back a trace of the music from where I first met it (TRACES): the same few notes on
// the same instrument, wherever it returns. They sound in its scene, as it comes to the center, all together
// there, and one after another under my own song as I sail away, each with its note of the song.
//
// Nothing here is ever a D, of any height, so any ship may hum over it (VOYAGE.md, “The song”).

import { distance } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, smooth } from '../rules/math.js';
import { tuned } from '../sound/answers.js';
import { chordOf, HARMONY, ladder as rungs } from '../sound/score.js';
import { HUM, HUM_BEAT_SECONDS } from '../story.js';
import { at, SLOW, twinAt } from './map.js';
import { caughtOf, ROOTS } from './play.js';
import { isSinging, ORDER } from './song.js';
import { isTold, partOf, TALES } from './tales.js';
import { trackAt } from '../rules/echoes.js';

const BACK = 0.76;
const isD = (note) => note !== undefined && Math.round(note) % 12 === 2;
/** The notes of a chord between two heights, but no D. */
const ladder = (chord, low, high) => rungs({ ...chord, free: true }, low, high);

// Traces ------------------------------------------------------------------------
// `beats` is how long the figure is, and `notes` are [beat, tool, note, level, pan, seconds]. `bends`: it leans to the chord. The
// garden's tune and the two seeds keep their own notes, because those are what is remembered.

const evenly = (tool, notes, each, level, pan = () => 0) => notes.map((note, i) => [i * each, tool, note, level * (i % 4 ? 0.7 : 1), pan(i)]);
/** What the shells of the Dark Moon played as they opened: `open` in sound/answers.js. */
export const GARDEN = Object.freeze([66, 69, 71, 73, 76, 78, 81, 83, 85]);
/** The two notes with which the two seeds answered. */
export const PAIR = Object.freeze([61, 64]);

export const TRACES = Object.freeze({
  // The rings: splinters of glass over one long low note.
  held: { beats: 4, bends: true, notes: [[0, 'bass', 45, 0.5], [0, 'chime', 88, 0.55, -0.5], [0.5, 'chime', 93, 0.3, 0.5], [1, 'chime', 85, 0.5, 0.2], [1.75, 'chime', 97, 0.24, -0.6], [2.5, 'chime', 88, 0.4, 0.5], [3.25, 'chime', 81, 0.34, -0.2]] },
  // The storm: the rocking bass, the drum and the bowed strings.
  turned: { beats: 4, bends: true, notes: [...evenly('bass', [40, 47, 49, 47, 40, 47, 49, 47], 0.5, 0.75), [0, 'drum', 40, 0.6], [1.5, 'drum', 40, 0.32], [2, 'drum', 40, 0.5], [3.5, 'drum', 40, 0.32], [0, 'strings', 52, 0.6, 0, 4], [0, 'strings', 59, 0.5, 0, 4]] },
  // The same rocking, two octaves up: it was in that storm too, and somebody carried it out.
  small: { beats: 4, bends: true, notes: [...evenly('harp', [64, 71, 73, 71, 64, 71, 76, 73], 0.5, 0.7, (i) => (i % 2 ? 0.3 : -0.3)), [0, 'chime', 88, 0.24, 0.2], [2.5, 'chime', 93, 0.2, -0.2]] },
  // The black hole: clocks that go around.
  know: { beats: 4, bends: true, notes: [[0, 'bowl', undefined, 0.3], ...evenly('chime', [81, 85, 88, 93, 88, 85, 81, 85, 88, 93, 97, 93, 88, 85, 88, 85], 0.25, 0.3, (i) => Math.sin((i / 16) * Math.PI * 2) * 0.85)] },
  // Two bells side by side, always a third or a sixth apart.
  twins: { beats: 4, bends: true, notes: [57, 61, 64, 61, 66, 64].flatMap((note, i) => [[i * 0.5, 'bell', note, 0.42, -0.6], [i * 0.5, 'bell', note + (i % 3 ? 7 : 12), 0.34, 0.6]]) },
  blue: { beats: 4, bends: true, notes: [57, 61, 64, 61, 66, 64].map((note, i) => [i * 0.5, 'bell', note, 0.46, -0.5]) },
  green: { beats: 4, bends: true, notes: [69, 73, 76].map((note, i) => [1 + i * 0.75, 'bell', note, 0.4, 0.55]) }, // it is late, and never gets to the end
  // Two notes, and a long silence.
  slept: { beats: 6, notes: [[0, 'bell', PAIR[0], 0.5, -0.3], [1, 'bell', PAIR[1], 0.44, 0.3]] },
  // Chapter 3: a music box under the ice, and somebody who walks slowly with something in its arms.
  first: { beats: 8, bends: true, notes: [[0, 'chime', 81, 0.5], [1, 'chime', 85, 0.3, 0.3], [2, 'chime', 88, 0.4, -0.3], [4, 'chime', 93, 0.3, 0.2], [5, 'chime', 85, 0.26, -0.2]] },
  carried: { beats: 8, bends: true, notes: [[0, 'bass', 42, 0.6], [0, 'bell', 54, 0.44], [2, 'bell', 57, 0.34, 0.2], [4, 'bass', 42, 0.5], [4, 'bell', 61, 0.4, -0.2], [6, 'bell', 57, 0.3]] },
  // The morning in the garden, slowly.
  stayed: { beats: 8, notes: [[0, 'harp', 66, 0.7], [0.75, 'harp', 69, 0.6], [1.5, 'harp', 71, 0.6], [2.25, 'harp', 73, 0.7], [3, 'harp', 76, 0.7], [4, 'harp', 78, 0.75], [4, 'chime', 90, 0.2], [5.5, 'harp', 73, 0.45]] },
});
/** The notes of a trace in its beat number `n`, so many of them at `most`. */
export function traceBeat(who, n, level, chord, { most = Infinity } = {}) {
  const { beats, notes, bends } = TRACES[who];
  const into = n % beats;
  return notes.flatMap(([beat, tool, note, loud, pan = 0, seconds], i) => {
    if (Math.floor(beat) !== into || i >= most) return [];
    const bent = note === undefined || !bends || tool === 'drum' ? note : tuned([note], chord.tones)[0];
    return [{ tool, note: bent, at: beat - into, level: loud * level, pan, ...(seconds && { seconds }) }];
  });
}

/** The old ship's tune in the scene and in the dust: each time it gets a little farther. Never to its end, until it gives its light. */
const tuneOf = (many, each, level, tool = 'harp') => (n) => GARDEN.slice(0, many).flatMap((note, i) => (Math.floor(i * each) === n ? [{ tool, note, at: i * each - n, level: level * (i === many - 1 ? 1 : 0.85), pan: 0.3 * Math.sin(i * 2) }] : []));

// Scenes ---------------------------------------------------------------------------
/** What plays in each scene besides its chords: [who, how loud over time, how it is played]. A figure begins anew each time it comes in. */
const cueIn = (id) => (name, n = 0) => TALES[id].cues.filter(({ cue }) => cue === name)[n].at;
const IN_SCENES = Object.freeze(Object.fromEntries(Object.entries({
  // The storm is still in its ears as I remember it, and comes back as it opens the shield that once saved it. Then it is a dance.
  'nursery-star': (at) => [
    ['turned', [[-T.recall.melt - 2.2, 0.55], [-0.6, 0.12], [0.4, 0]]],
    ['small', [[at('grown'), 0], [at('gather'), 0.3], [at('fliesOn'), 0.6], [at('falter'), 0]]],
    ['turned', [[at('seeds') + 0.8, 0], [at('seeds') + 1.4, 0.16], [at('shield') - 0.6, 0.3], [at('shield') + 0.2, 0.8], [at('bloom') - 0.4, 0.7], [at('bloom'), 0]]],
    ['small', [[at('bloom') - 0.1, 0], [at('bloom'), 1], [38, 0.9], [41.6, 0]]],
  ],
  // Two bells. One stops, because the other cannot keep up; and at last they sound as one.
  'twins-memory': (at) => [
    ['twins', [[at('together'), 0], [at('together') + 0.2, 0.7], [at('kindle'), 0.5], [at('kindle') + 0.2, 0]]],
    ['blue', [[at('kindle'), 0], [at('kindle') + 0.2, 0.6], [at('stops') - 0.6, 0.9], [at('stops') - 0.2, 0]]],
    ['green', [[at('kindle') + 0.6, 0], [at('kindle') + 1, 0.55], [at('falter'), 0.3], [at('stops') + 2, 0.1], [at('offer'), 0.08], [at('offer') + 0.4, 0.2], [at('spent'), 0.22], [at('rise'), 0.5], [at('both') - 0.6, 0.5], [at('both') - 0.4, 0]]],
    ['twins', [[at('both') - 0.4, 0], [at('both') - 0.2, 0.55], [at('bloom') + 1, 1], [45.4, 0.7], [47, 0]]],
  ],
  // The clocks run, and run down. One comes back, because somebody comes.
  'slow-ship': (at) => [
    ['know', [[at('holds'), 0], [at('holds') + 1, 0.4], [at('starGone'), 0.7], [at('starGone', 5), 0.6], [at('starGone', 8), 0.12], [at('alone'), 0]]],
    ['know', [[at('opens') - 0.2, 0], [at('opens') + 0.4, 0.55], [47, 0.4], [49, 0]]],
  ],
  'slow-after': () => [['know', [[0, 0.5], [2.4, 0.3], [6, 0.12], [8, 0]]]],
  'stay-ship': (at) => [
    ['stayed', [[0.4, 0], [0.8, 0.5], [2.6, 0.3], [2.9, 0]]],
    ['slept', [[at('lastOne') - 0.4, 0], [at('lastOne') - 0.2, 0.7], [8.4, 0.5], [8.6, 0]]],
    // Twice it could shine, and twice the tune breaks off.
    [tuneOf(5, 0.75, 0.7), [[at('kindle') + 0.8, 0], [at('kindle') + 1, 0.8], [at('turnsBack'), 0]]],
    [tuneOf(6, 0.75, 0.7), [[at('kindle', 1) - 0.4, 0], [at('kindle', 1), 0.8], [at('turnsBack', 1), 0]]],
    [tuneOf(3, 1, 0.6), [[at('fliesOn') - 0.4, 0], [at('fliesOn'), 0.7], [at('falter') + 0.5, 0]]],
    ['slept', [[at('pair') - 0.2, 0], [at('pair'), 0.8], [at('knows') - 0.4, 0]]],
    [tuneOf(6, 1, 0.6, 'bell'), [[at('knows') + 1.5, 0], [at('knows') + 1.7, 0.7], [at('lastOne', 1) + 3, 0]]],
    ['slept', [[at('lastOne', 1) - 0.4, 0], [at('lastOne', 1), 0.9], [52.6, 0.7], [53.4, 0]]],
    // It gives me all of it, and here the tune comes to its end, for once.
    [tuneOf(9, 0.75, 1), [[at('offer') + 1.6, 0], [at('offer') + 1.8, 1], [at('peace'), 0.9], [at('peace') + 0.4, 0]]],
    ['slept', [[at('peace') + 1, 0], [at('peace') + 1.2, 0.5], [75, 0]]],
  ],
  // Each comes with its own. Then they turn, one after another, and each lays its figure over those before it.
  'center-heart': (at) => {
    const comes = TALES['center-heart'].cues.filter(({ hums }) => hums);
    const turn = TALES['center-heart'].cues.filter(({ cue }) => cue === 'turns').map((one) => one.at);
    const choir = at('choir');
    const over = at('empty') - 0.6;
    return [
      ...comes.map(({ at: from, hums }, i) => { const until = comes[i + 1]?.at ?? from + 6; return [hums, [[from + 0.1, 0], [from + 0.5, 0.75], [until - 1, 0.6], [until - 0.1, 0]]]; }),
      ...['held', 'turned', 'small', 'know', 'stayed', 'slept', 'twins'].map((who, i) => [who, [[turn[i] - 0.1, 0], [turn[i] + 0.4, 0.5], [Math.max(choir, turn[i] + 1.2), 0.34], [choir + 2.4, 0.56], [over - 0.4, 0.5], [over, 0]]]),
    ];
  },
}).map(([id, make]) => [id, make(cueIn(id))])));

/** Everything in a scene that begins, changes or ends, for the tests. */
export const TRACED = IN_SCENES;

/** How each of the last seven joins my own song, as I sail away: with its note, for `ORDER` is who hums which. */
const FAREWELL = ORDER.map((id) => id.replace('center-', ''));

// The places --------------------------------------------------------------------------
/** @returns a function for the conductor, asked once a beat; `at` in its answers is in beats from the start of this one */
export function createBand() {
  const since = new Map(); // figure -> the beat with which it came in
  /** How many beats something has been going on. */
  const count = (key, beat, on) => { if (!on) { since.delete(key); return null; } if (!since.has(key)) since.set(key, beat); return beat - since.get(key); };

  function shore({ beat, chord, state, level }) {
    const { ride, sail } = state;
    const inside = ride.inside;
    const full = Math.max(inside, 0.8 * sail.power);
    const high = ladder(chord, 57, 90);
    if (high.length < 2) return [];
    const list = [];
    // A tide of the harp, eight beats long. In a beam it runs, and out in the dark there is only its low end.
    const each = inside > 0.5 ? 4 : full > 0.3 ? 2 : 1;
    for (let i = 0; i < each; i++) {
      const tide = 0.5 - 0.5 * Math.cos(((beat % 8) + i / each) * (Math.PI / 4));
      const k = Math.round(tide * (high.length - 1) * (0.25 + 0.75 * full) + (i % 2));
      list.push({ tool: 'harp', note: high[Math.min(high.length - 1, k)], at: i / each, level: level * (0.12 + 0.5 * full) * (0.6 + 0.4 * tide), pan: 0.7 * Math.sin((beat + i / each) * 0.8) });
    }
    if (inside > 0.5 && beat % 2 === 0) list.push({ tool: 'chime', note: high.at(-1), at: 0.5, level: 0.32 * level * inside });
    if (beat % 4 === 0) list.push({ tool: 'strings', note: ladder(chord, 45, 57)[0], at: 0, level: level * (0.1 + 0.6 * full), seconds: 4 });
    return list;
  }

  function nursery({ beat, chord, state, level, panOf }) {
    const caught = state.done.nursery ? 5 : caughtOf(state);
    const list = [];
    // A lullaby that rocks, long and short: one voice for every seed that follows me, each a beat after the one before.
    const high = ladder(chord, 69, 93);
    if (!high.length) return list;
    for (let voice = 0; voice <= caught && voice < 5; voice++) {
      const phrase = [0, 2, 1, 3, 2, 4, 3, null];
      const step = phrase[(((beat - voice) % 8) + 8) % 8];
      if (step === null) continue;
      const pan = [0, -0.45, 0.45, -0.75, 0.75][voice];
      const note = (more) => high[Math.min(high.length - 1, step + more + (voice % 3))];
      list.push({ tool: 'chime', note: note(0), at: 0, level: level * 0.3, pan }, { tool: voice % 2 ? 'harp' : 'chime', note: note(1), at: 0.66, level: level * 0.2, pan });
    }
    // One that runs from me skips.
    const runner = state.flock.find(({ run }) => run);
    if (runner) {
      const pan = panOf(runner.position);
      const near = 1 - 0.6 * smooth(40, 220, distance(runner.position, state.ship.position));
      for (let i = 0; i < 4; i++) if ((beat * 3 + i) % 5) list.push({ tool: 'harp', note: high[(beat * 4 + [0, 2, 1, 3][i]) % high.length], at: i / 4, level: level * near * (i % 2 ? 0.26 : 0.42), pan });
    }
    return [...list, ...storm({ beat, chord, state, level })];
  }
  /** The pink star still has the storm in its ears, far away. */
  function storm({ beat, chord, state, level }) {
    const near = state.done.nursery ? 0 : 1 - smooth(260, 700, distance(state.ship.position, at('nursery-star')));
    const n = count('storm', beat, near > 0.05);
    return n === null ? [] : traceBeat('turned', n, 0.42 * near * level, chord);
  }

  function twins({ beat, chord, state, level, panOf }) {
    const list = [];
    const low = ladder(chord, 57, 76);
    if (low.length < 3) return list;
    const { dance } = state;
    // How far the second is behind the first: half a beat while nobody has found them, nothing once I fly in step.
    const together = state.done.twins || (dance && dance.far < T.twins.step);
    const late = together ? 0 : dance ? 0.25 : 0.5;
    const shape = [0, 2, 1, 3, 2, 4, 3, 1];
    const pans = [0, 1].map((which) => panOf(twinAt(which, state.turned)));
    for (let i = 0; i < 2; i++) {
      if (!together && !dance && (beat * 2 + i) % 8 > 4) continue; // they stop, and look for each other
      const k = shape[(beat * 2 + i) % 8];
      const loud = level * (together ? 0.44 : 0.3) * (i ? 0.75 : 1);
      list.push({ tool: 'bell', note: low[k % low.length], at: i / 2, level: loud, pan: pans[0] });
      if (i / 2 + late < 1) list.push({ tool: 'bell', note: low[Math.min(low.length - 1, k + 2)], at: i / 2 + late, level: loud * 0.85, pan: pans[1] });
    }
    return list;
  }

  function slow({ beat, chord, state, level }) {
    const { depth } = state.slow;
    const list = [];
    const high = ladder(chord, 78, 97);
    if (!high.length) return list;
    // Out there every clock runs faster, the nearer I come; and my own time has almost stopped.
    const each = Math.min(8, Math.round(1 + 7.4 * depth ** 1.3));
    for (let i = 0; i < each; i++) {
      const around = (beat * each + i) / 16;
      list.push({ tool: 'chime', note: high[(beat * each + i) % high.length], at: i / each, level: level * (0.13 + 0.12 * depth) * (i ? 0.7 : 1), pan: 0.85 * Math.sin(around * Math.PI * 2) });
    }
    const own = [4, 6, 8, 12][Math.min(3, Math.floor(depth * 4))];
    if (beat % own === 0) list.push({ tool: 'bowl', note: undefined, at: 0, level: level * (0.18 + 0.2 * depth), rate: 0.375 }, { tool: 'bass', note: ladder(chord, 33, 45)[0], at: 0, level: level * (0.3 + 0.3 * depth) });
    return list;
  }

  /** Each root that wakes is one more old string under it, and it remembers a little more of a morning. */
  function stay({ beat, chord, state, level, humming }) {
    const awake = ROOTS.filter((id) => state.things[id].awake).length;
    if (state.done.stay) return [];
    const list = [];
    if (beat % 8 === 0 && awake) {
      const low = ladder(chord, 33, 66);
      for (const k of [0, 2, 1, 3, 4].slice(0, awake)) if (low[k]) list.push({ tool: 'strings', note: low[k], at: 0.05 * k, level: level * 0.6, seconds: 8 });
    }
    if (!humming) list.push(...tuneOf(Math.min(6, 1 + awake), 1, 0.42 * level)(beat % 16));
    return list;
  }

  /** Close to somebody who hums, only what belongs to that one is left. */
  function lost(now) {
    const { state, level, humming } = now;
    if (state.inPlace === 'stay') return stay(now);
    if (state.inPlace === 'slow') return slow({ ...now, level: level * 0.6 });
    if (state.inPlace === 'nursery' && !humming) return storm(now);
    return [];
  }

  const PLACES = { shore, nursery, twins, slow, stay, lost };

  return (now) => play(now).filter(({ note }) => !isD(note));
  function play(now) {
    const { beat, mood, state, seconds, chord, light } = now;
    if (mood === 'memory') {
      const { id } = state.echo;
      const scene = IN_SCENES[id];
      if (!scene || !['present', 'scene'].includes(partOf(id, seconds).part)) return [];
      return scene.flatMap(([who, track], i) => {
        const level = seconds < track[0][0] ? 0 : trackAt(track, seconds);
        const n = count(`${id} ${i}`, beat, level > 0.02);
        if (n === null) return [];
        return typeof who === 'function' ? who(n).map((one) => ({ ...one, level: one.level * level })) : traceBeat(who, n, level, chord);
      });
    }
    if (mood === 'end') {
      // They stay behind. Each is heard with its note of the song, and then farther and farther off.
      const step = now.step ?? -1;
      if (state.phase !== 'leaving' || step < 0) return [];
      return FAREWELL.flatMap((who, i) => {
        const n = count(`leave ${who}`, beat, step >= i && step < FAREWELL.length);
        if (n === null) return [];
        return traceBeat(who, n, 0.6 * Math.exp(-0.16 * n) * (step === 7 ? 0.8 : 1), chord).filter(({ tool }) => tool !== 'drum' && tool !== 'strings');
      });
    }
    const place = PLACES[mood];
    if (!place || !chord.tones.length) return [];
    const level = smooth(0.1, 0.35, light) * (state.phase === 'arriving' ? smooth(T.arriving.opens, T.arriving.seconds, state.since) : 1);
    return level > 0.02 ? place({ ...now, level }) : [];
  };
}

/** Leans a moment of the music to what I do here: how much light is in my leaves, how deep I am, how much of the song is played. */
export function color(before, { state, mood }) {
  // The places step back a little, so that the stories are what is heard best.
  const softer = (all) => Object.fromEntries(Object.entries(all).map(([part, level]) => [part, typeof level === 'number' ? level * BACK : level]));
  const moment = mood in HARMONY ? { ...before, pads: { ...softer(before.pads), vowel: before.pads.vowel, open: before.pads.open }, players: softer(before.players) } : before;
  const louder = (by) => ({ ...moment, pads: Object.fromEntries(Object.entries(moment.pads).map(([part, level]) => [part, clamp(level * (by[part] ?? 1) + (by.add?.[part] ?? 0))])) });
  if (mood === 'shore') {
    const full = Math.max(state.ride.inside, 0.8 * state.sail.power);
    const rises = 0.55 + 1.1 * full;
    return louder({ organ: rises, choir: 0.4 + 1.5 * full, glass: 0.7 + 0.5 * full, add: { choir: 0.16 * state.ride.inside, open: 0.3 * full } });
  }
  if (mood === 'slow') {
    const { depth } = state.slow;
    return louder({ pedal: 1 + 0.6 * depth, organ: 1 - 0.8 * depth, choir: 1 - 0.3 * depth, add: { pedal: 0.12 * depth } });
  }
  if (mood === 'nursery') { const share = state.done.nursery ? 1 : caughtOf(state) / 5; return louder({ organ: 0.7 + 0.5 * share, choir: 0.6 + 0.7 * share }); }
  if (mood === 'lost' && isSinging(state)) {
    // Every phrase that is finished stays under the next one, so the hall fills up.
    const share = ORDER.filter((id) => state.things[id].awake).length / ORDER.length;
    return louder({ add: { pedal: 0.2 * share, organ: 0.16 * share, choir: 0.2 * share } });
  }
  return moment;
}
/** How far off the black hole is for the ear, 0 to 1 beside it. */
export const nearHole = (state) => (isTold(state.echo) ? (state.echo.id === 'slow-ship' ? 0.8 : 0) : 1 - smooth(SLOW.floor * 1.4, SLOW.reach, distance(state.ship.position, SLOW.center)));

/** The chord that belongs to each, for the Memories page. */
const AT_HOME = Object.freeze({ held: 'A: A C# E', turned: 'E: E G B', small: 'A: A C# E', know: 'F#: F# A C#', twins: 'E: E A B', slept: 'F#: F# C#', leave: 'F#: F# A C#', first: 'E: E G B', carried: 'F#: F# A C#', stayed: 'F#: F# A C#', all: 'A: A E' });
const ALIKE = Object.freeze({ leave: 'stayed' });
/** What is heard when I point at somebody on the Memories page: `{ chord, notes, song }`, in seconds from now. The two that slept and the first of all never sing. */
export function recallOf(who) {
  const chord = chordOf(AT_HOME[who]);
  const all = who === 'all' ? ['held', 'small', 'twins', 'know'] : [ALIKE[who] ?? who];
  const notes = Array.from({ length: 8 }, (_, n) => all.flatMap((one) => traceBeat(one, n, (n < 4 ? 0.8 : 0.45) / Math.sqrt(all.length), chord)).map((note) => ({ ...note, at: note.at + n }))).flat().filter(({ note }) => !isD(note));
  return { chord, notes, song: who === 'slept' || who === 'first' ? null : { song: HUM.slice(0, 4).map(([note, beats]) => [note, beats * HUM_BEAT_SECONDS]), like: { leave: 'stayed', all: 'choir' }[who] ?? who, low: who === 'turned', glassy: who === 'held' } };
}

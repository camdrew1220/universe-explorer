// What Voyage plays, as plain numbers, so Node can test it. sound/conductor.js turns this into
// notes in time, and sound/index.js plays them.
//
// The secret of this music: it is the lost ships' song. Every place harmonizes the same eight
// notes in its own way, eight times slower than the ships hum them. One bell carries them, and
// the top voice of the choir. The low strings rock on its first four notes, and the high bells
// play scraps of it. It always stops at the same place, waits, and begins again.
//
// So the rule for the song holds for everything here: D5 (MIDI 74) is never played, and from
// the song's last note until it begins again there is no D of any height. See VOYAGE.md.

import { TUNING as T } from '../tuning.js';
import { HUM } from '../story.js';
import { ECHOES, trackAt } from '../rules/echoes.js';
import { clamp, mix, smooth } from '../rules/math.js';

const MISSING = 74;
const NAMES = { C: 0, 'C#': 1, D: 2, E: 4, 'F#': 6, G: 7, A: 9, B: 11 };
/** May this note be played? @param free while there may be no D at all */
export const mayPlay = (note, free = false) => note !== MISSING && !(free && note % 12 === MISSING % 12);

// Voicing ---------------------------------------------------------------------
// Chords are written as 'bass: tones'. Which octave each part plays is worked out here: every
// voice moves as little as it can from one chord to the next, as singers do.

function choices(tones, low, high, count) {
  const notes = [];
  for (let note = low; note <= high; note++) if (tones.includes(note % 12) && mayPlay(note)) notes.push(note);
  const sets = [];
  const pick = (from, set) => {
    if (set.length === count) { sets.push(set); return; }
    for (let i = from; i < notes.length; i++) pick(i + 1, [...set, notes[i]]);
  };
  pick(0, []);
  return sets.length ? sets : [notes];
}
function best(sets, before, tones, { least = 3, others = [] } = {}) {
  let found = null;
  for (const set of sets) {
    let cost = 0;
    set.forEach((note, i) => {
      if (before?.[i]) cost += Math.abs(note - before[i]);
      if (i && note - set[i - 1] < least) cost += 9;
      if (i && note - set[i - 1] > 12) cost += 6;
    });
    for (const tone of tones) if (![...set, ...others].some((note) => note % 12 === tone)) cost += 7;
    if (!found || cost < found.cost) found = { cost, set };
  }
  return found.set;
}
/** @param song the note of the song that belongs to this chord, for the top voice of the choir */
function voice(text, song, before) {
  const [root, rest] = text.split(': ');
  const tones = rest.split(' ').map((name) => NAMES[name]);
  let bass = NAMES[root] + 24;
  while (bass < 31) bass += 12;
  const organ = best(choices(tones, 45, 62, 3), before?.organ, tones);
  const under = best(choices(tones, 54, (song ?? 74) - 1, 2), before?.choir, tones, { others: song ? [song] : [] });
  const choir = song ? [...under, song] : under;
  const glass = best(choices(tones, 78, 91, 2), before?.glass, tones);
  return Object.freeze({
    pedal: [bass, bass + 12], organ, choir, glass, song,
    /** Every pitch class of the chord, for whatever joins in. */
    tones: [...new Set([NAMES[root], ...tones])],
    free: ![...tones, NAMES[root]].includes(MISSING % 12),
  });
}
export function voiced(list, song = []) {
  let before = null;
  return Object.freeze(list.map((text, i) => (before = voice(text, song[i] ?? null, before))));
}

/** The song, one note for each chord, and then a breath without it. */
export const SLOW_SONG = Object.freeze(HUM.map(([note]) => note));
/** Seconds each chord lasts: the song's own rhythm, eight times slower. Its last note is not held as long, but the silence after it is. */
export const STEPS = Object.freeze([...HUM.map(([, beats], i) => (i === HUM.length - 1 ? 8 : beats * 8)), 10]);
export const CYCLE = STEPS.reduce((sum, seconds) => sum + seconds, 0);

/** The same eight notes, in the light of each place. After the last one no chord has a D, and none comes to rest on D. */
export const HARMONY = Object.freeze(Object.fromEntries(Object.entries({
  // Inside the shell: one low B under everything.
  husk: ['B: B D F#', 'B: B F# A', 'B: B F#', 'B: B F# A', 'B: B D F#', 'G: G B D', 'E: E G B', 'F#: F# A C#', 'F#: F# C#'],
  // Between the places: always on the way.
  open: ['G: G B D', 'F#: D F# A', 'E: E G B', 'A: A D E', 'B: B D F#', 'E: E G B', 'F#: F# A E', 'A: A C# E', 'A: A E B'],
  // Pale and high, over one long A.
  ring: ['A: A D E', 'A: A C# E', 'E: E A B', 'F#: F# A C#', 'D: D F# A', 'E: E G B', 'A: A B E', 'F#: F# A C#', 'F#: F# C# E'],
  // Dark and driving, around E.
  storm: ['E: E G D', 'A: A C# E', 'E: E G B', 'D: D F# A', 'B: B D F#', 'G: G B D', 'E: E G B', 'F#: F# A C#', 'F#: F# C#'],
  // Hardly there.
  moon: ['F#: F# B D', 'F#: F# A C#', 'G: G B', 'F#: F# A', 'F#: F# C#', 'G: G B D', 'E: E G B', 'F#: F# C#', 'F#: F# C#'],
  // Vast and slow.
  star: ['G: G B D', 'G: D F# A', 'G: G B E', 'A: A D E', 'B: B D F#', 'E: E G B', 'A: A C# E', 'F#: F# A C#', 'A: A E'],
  // Chapter 2. The shore: hardly a chord, over dark water.
  shore: ['B: B D', 'E: E A', 'G: G B', 'A: A E', 'F#: F# C#', 'E: E G B', 'A: A E', 'F#: F# C#', 'F#: F# C#'],
  // Warm, as under a wing.
  nursery: ['G: G B D', 'F#: D F# A', 'G: G B D', 'A: A C# E', 'B: B D F#', 'G: G B D', 'A: A C# E', 'A: A C# E', 'A: A E'],
  // Two that turn around each other.
  twins: ['B: B D F#', 'A: A C# E', 'E: E G B', 'F#: F# A C#', 'F#: D F# A', 'E: E G B', 'A: A C# E', 'F#: F# A C#', 'F#: F# C# E'],
  // One low note that does not move.
  slow: ['B: B D F#', 'B: B F# A', 'B: B F#', 'B: B E A', 'B: B F#', 'B: B D G', 'B: B E G', 'F#: F# C#', 'F#: F# C#'],
  // Old, and nearly empty.
  stay: ['G: G D', 'F#: F# A', 'E: E B', 'A: A E', 'F#: F# C#', 'G: G B', 'E: E G', 'F#: F# C#', 'F#: F# C#'],
  // Everybody.
  center: ['A: A D E', 'F#: D F# A', 'G: G B D', 'F#: F# A C#', 'B: B D F#', 'E: E G B', 'A: A C# E', 'A: A C# E', 'A: A E'],
  // Chapter 3. Where no star is: wide and hollow.
  crossing: ['B: B D F#', 'B: B E A', 'G: G B', 'F#: F# A', 'B: B F#', 'E: E G B', 'A: A E', 'F#: F# C#', 'F#: F# C#'],
  // Ice, and something under it.
  first: ['G: G B D', 'A: A E', 'E: E G B', 'F#: F# A C#', 'B: B D F#', 'E: E G B', 'A: A C# E', 'F#: F# A C#', 'F#: F# C# E'],
  // Many that sleep.
  silent: ['G: G D', 'F#: F# A', 'E: E B', 'A: A E', 'B: B F#', 'G: G B', 'A: A C# E', 'A: A C# E', 'A: A E'],
  // A shelter: warm, and in the end not quite home.
  rest: ['B: B D F#', 'F#: D F# A', 'G: G B D', 'F#: D F# A', 'B: B D F#', 'G: G B D', 'A: A C# E', 'A: A C# E', 'A: A E'],
}).map(([name, list]) => [name, voiced(list, SLOW_SONG)])));

export const chordOf = (text) => voiced([text])[0];
const one = chordOf;
export const SILENCE = Object.freeze({ pedal: [], organ: [], choir: [], glass: [], song: null, tones: [], free: true });
/** Beside a lost ship: only A and E, so that nothing answers its song. */
export const LOST = one('A: A E');
const GROW = Object.freeze([one('E: E G B'), one('A: A C# E')]);

const NO_PADS = Object.freeze({ pedal: 0, organ: 0, choir: 0, glass: 0, vowel: 0, open: 0 });
const NO_PLAYERS = Object.freeze({ bell: 0, bass: 0, harp: 0, strings: 0, high: 0, own: 0, drum: 0, sparks: 0, quick: false });
const pads = (values) => ({ ...NO_PADS, ...values });
const players = (values) => ({ ...NO_PLAYERS, ...values });

/** Where the slow song is, this many seconds after it began. */
export function stepAt(seconds) {
  let into = ((seconds % CYCLE) + CYCLE) % CYCLE;
  let step = 0;
  while (into >= STEPS[step]) { into -= STEPS[step]; step += 1; }
  return { step, into };
}

// What belongs to this moment ---------------------------------------------------

/** Which music this moment has. @param singing a lost ship nearby is humming, or did a moment ago */
export function moodOf(state, { singing = false, beside = false } = {}) {
  if (state.phase === 'husk') return 'husk';
  if (state.phase === 'dormant') return 'dormant';
  if (state.phase === 'blaze') return 'blaze';
  if (state.phase === 'dark' || state.phase === 'end') return 'end';
  if (state.echo && state.echo.seconds > -(ECHOES[state.echo.id].lead ?? T.echo.lead)) return 'memory';
  if (state.growing && state.growing.length >= T.growth.seconds) return 'grow';
  if (singing || beside) return 'lost';
  if (state.rest.at) return 'rest';
  return state.inPlace && state.inPlace !== 'husk' ? state.inPlace : 'open';
}

/** How each place leans: more of some parts and less of others. */
const LEANS = Object.freeze({
  husk: { pedal: 0.8, organ: 0.5, glass: 0.4 },
  open: {},
  ring: { pedal: 0.7, organ: 0.6, glass: 2, bass: 0.7, sparks: 1 },
  storm: { pedal: 1.4, organ: 1.3, glass: 0.3, harp: 0.7, bass: 1.2, strings: 1.2, drum: 1 },
  moon: { pedal: 0.9, organ: 0.35, choir: 0.5, glass: 0.8, harp: 0.4, bass: 0.45, strings: 0.45, high: 0.5, sparks: 1 },
  star: { pedal: 1.5, organ: 1.2, choir: 1.2, glass: 0.5, harp: 0.8 },
  shore: { pedal: 1.1, organ: 0.4, choir: 0.4, glass: 1.1, harp: 0.6, strings: 0.5, sparks: 0.5 },
  nursery: { pedal: 1.1, organ: 1.1, choir: 1.1, glass: 0.7, sparks: 0.7 },
  twins: { pedal: 1.1, organ: 0.9, bass: 1.2, harp: 1.2, sparks: 0.5 },
  slow: { pedal: 1.6, organ: 0.5, choir: 0.9, glass: 1.4, harp: 0.35, bass: 0.4, strings: 0.6 },
  stay: { pedal: 0.8, organ: 0.35, choir: 0.4, glass: 0.6, harp: 0.3, bass: 0.35, strings: 0.45, high: 0.4 },
  center: { pedal: 1.2, organ: 0.9, choir: 1.2, glass: 1.2, harp: 0.6 },
  crossing: { pedal: 1.3, organ: 0.6, choir: 0.8, glass: 0.7, harp: 0.5, bass: 0.6, strings: 0.7, high: 0.9, sparks: 0.2 },
  first: { pedal: 0.9, organ: 0.6, choir: 0.9, glass: 1.6, harp: 0.6, bass: 0.6, strings: 0.8, sparks: 0.9 },
  silent: { pedal: 1.2, organ: 0.9, choir: 1.2, glass: 0.8, harp: 0.8, sparks: 0.4 },
  rest: { organ: 1.15, choir: 1.1, harp: 0.85, bass: 0.7 },
});

/**
 * Loudness of every part, 0 to 1. A bare seedling has one bell over a low note. Roots bring the
 * low strings, leaves the harp, the shield the bowed strings, and blossoms the high bells; the
 * choir and the organ grow with all of them. As the light runs low they stop, one after another.
 * @param light share of what the ship can hold @param flow how strongly it gives, 0 to 1
 * @param share how much of what it gives to is filled @param woken share of a place that is awake
 * @param quiet 0 to 1, a rest that has gone on too long @param storm how strong the storm is here
 * @param fresh the part that has just grown, which is heard above the others for a while
 */
export function levelsOf({ mood, grown, light, flow = 0, share = 0, woken = 0, quiet = 0, storm = 0, fresh = null }) {
  const all = clamp((grown.roots + grown.leaves + grown.shield + grown.blossoms) / 8);
  const heard = (from, to) => smooth(from, to, light);
  const lean = (part) => LEANS[mood]?.[part] ?? 1;
  const hush = 1 - 0.85 * quiet;
  const swell = flow * (0.45 + 0.55 * share);
  const joins = (part, from, to) => (grown[part] ? (0.62 + 0.19 * (grown[part] - 1)) * heard(from, to) * hush * (fresh === part ? 1.35 : 1) : 0);
  return {
    pads: {
      pedal: clamp((0.24 + 0.26 * all) * heard(-0.02, 0.1) * lean('pedal') * (0.4 + 0.6 * hush) + 0.3 * swell),
      organ: clamp((0.07 + 0.36 * all) * heard(0.18, 0.42) * lean('organ') * hush + 0.38 * swell),
      choir: clamp((0.05 + 0.43 * all) * heard(0.34, 0.62) * lean('choir') * hush + 0.55 * swell),
      glass: clamp((0.12 + 0.12 * all + 0.1 * woken) * heard(0.14, 0.32) * lean('glass') * hush + 0.12 * swell),
      vowel: clamp(0.12 + 0.2 * all + 0.6 * swell),
      open: clamp(0.06 + 0.16 * light + 0.2 * all + 0.45 * swell),
    },
    players: {
      bell: 0.95 * heard(0.04, 0.16) * lean('bell') * (0.5 + 0.5 * hush),
      bass: joins('roots', 0.18, 0.34) * lean('bass'),
      strings: joins('shield', 0.26, 0.46) * lean('strings'),
      harp: joins('leaves', 0.32, 0.54) * lean('harp'),
      high: joins('blossoms', 0.42, 0.64) * lean('high'),
      own: clamp((all - 0.5) * 2.4) * heard(0.5, 0.7) * hush, // when much has grown, the ship itself begins to sing along
      drum: mood === 'storm' ? 0.45 + 0.55 * storm : 0,
      sparks: (LEANS[mood]?.sparks ?? 0) * (0.12 + 0.88 * woken) * hush * heard(0.1, 0.2),
      quick: mood === 'storm',
    },
  };
}

// Scenes from the past ------------------------------------------------------------
// They are scored by the names of their cues in rules/echoes.js, so their times may move freely.

/** When a cue comes, or `otherwise` if the scene has none of that name. */
export const cueAt = (id, name, otherwise = Infinity) => ECHOES[id].cues.find(({ cue }) => cue === name)?.at ?? otherwise;
const lastCue = (id, name, otherwise) => ECHOES[id].cues.findLast(({ cue }) => cue === name)?.at ?? otherwise;

/** The cue with which a ship begins to sing, in the scene that it remembers. The garden never learned the song. */
export const SINGS = Object.freeze({ 'ring-lost': 'arrive', 'storm-lost': 'shield' });

const track = (list) => list.map(([at, value], i) => [i ? Math.max(at, list[i - 1][0] + 0.01) : at, value]);
function scene(id) {
  const at = (name) => cueAt(id, name, ECHOES[id].seconds);
  if (id === 'ring-lost') {
    const [arrive, falter, offer, out, close, freeze] = ['arrive', 'falter', 'offer', 'starOut', 'close', 'freeze'].map(at);
    const end = lastCue(id, 'lampOut', freeze + 6);
    return {
      // It sings and blazes; it nearly gives; then the star is gone, and only ice is left.
      chords: [[-9, SILENCE], [arrive, LOST], [offer, one('E: E A B')], [offer + (out - offer) * 0.5, one('A: A C# E')], [out, one('F#: F# C#')], [freeze, one('F#: F# C# E')], [end + 1, SILENCE]],
      pads: {
        pedal: [[arrive, 0], [arrive + 3, 0.4], [falter, 0.3], [offer, 0.35], [out - 0.3, 0.6], [out + 2, 0.3], [end, 0.08]],
        organ: [[arrive, 0], [arrive + 3, 0.3], [falter, 0.1], [offer, 0.15], [out - 0.3, 0.55], [out + 0.6, 0], [close, 0.12], [freeze + 2, 0]],
        choir: [[arrive, 0], [arrive + 3, 0.22], [falter, 0.05], [offer, 0.2], [out - 0.3, 0.75], [out + 0.6, 0]],
        glass: [[arrive, 0], [arrive + 2, 0.4], [falter, 0.12], [out, 0], [freeze, 0], [freeze + 2, 0.45], [end, 0.1]],
        vowel: [[arrive, 0.3], [offer, 0.1], [out - 0.3, 0.8], [out, 0]], open: [[arrive, 0.4], [falter, 0.1], [out - 0.3, 0.6], [out, 0]],
      },
      players: { harp: [[arrive, 0], [arrive + 1.5, 0.6], [falter - 1, 0.5], [falter, 0]] },
    };
  }
  if (id === 'storm-lost') {
    const [flee, bolt, falter, shield, offer, rise] = ['flee', 'bolt', 'falter', 'shield', 'offer', 'rise'].map(at);
    const end = lastCue(id, 'lampOut', rise + 3);
    return {
      // Two run. One falls behind, and everything stops. The other turns back, and sings.
      chords: [[-9, SILENCE], [flee, one('E: E G B')], [bolt, one('E: E B')], [falter, one('G: G B E')], [(falter + shield) / 2, one('F#: F# A C#')], [shield, LOST], [rise, one('A: A C# E')], [end, one('F#: F# C#')], [end + 1.6, SILENCE]],
      pads: {
        pedal: [[flee, 0], [flee + 1.5, 0.7], [bolt, 0.7], [bolt + 0.6, 0.2], [falter, 0.25], [shield, 0.75], [offer, 0.6], [rise, 0.4], [end, 0.1]],
        organ: [[flee, 0], [flee + 2, 0.5], [bolt, 0.5], [bolt + 0.5, 0], [falter, 0.05], [shield, 0.7], [shield + 2, 0.35], [rise, 0.3], [end, 0]],
        choir: [[falter, 0], [shield, 0.6], [shield + 2, 0.3], [offer, 0.35], [rise - 0.4, 0.3], [rise + 1.2, 0.6], [end, 0]],
        glass: [[offer, 0], [rise, 0.1], [rise + 1.5, 0.4], [end + 1, 0]],
        vowel: [[falter, 0], [shield, 0.8], [shield + 2, 0.3], [rise + 1.2, 0.8]], open: [[flee, 0.4], [bolt, 0.4], [bolt + 0.6, 0.05], [shield, 0.7], [rise, 0.3]],
      },
      players: { bass: [[flee, 0.9], [bolt, 0.9], [bolt + 0.1, 0]], drum: [[flee, 0.9], [bolt, 0.9], [bolt + 0.1, 0]], quick: true },
    };
  }
  if (id === 'moon-garden') {
    const [dawn, opens, fly, falter, out, last] = ['dawn', 'open', 'flyOut', 'falter', 'starOut', 'lastOne'].map(at);
    const alone = cueAt(id, 'alone', last + 3);
    const between = (share) => opens + (fly - opens) * share;
    return {
      // A morning. Each chord opens a little farther than the one before, and then the light goes.
      chords: [[-9, one('F#: F# C#')], [dawn, one('E: E B')], [dawn + (opens - dawn) * 0.5, one('G: G B D')], [opens, one('F#: D F# A')], [between(0.36), one('G: G B D')], [between(0.7), one('A: A C# E')], [fly, one('B: B D F#')], [fly + (falter - fly) * 0.5, one('G: G B D')], [falter, one('E: E G B')], [out, SILENCE], [last, one('F#: F# C#')], [alone, SILENCE]],
      pads: {
        pedal: [[-6, 0], [-2, 0.15], [dawn, 0.12], [opens, 0.45], [fly, 0.7], [falter, 0.5], [out - 0.2, 0.4], [out + 0.5, 0], [last, 0], [last + 1, 0.2], [alone, 0]],
        organ: [[dawn, 0], [opens, 0.35], [fly + 0.8, 0.75], [falter, 0.4], [out, 0.2], [out + 0.5, 0]],
        choir: [[dawn + 1, 0], [opens, 0.25], [fly + 0.8, 0.9], [falter, 0.4], [out, 0.15], [out + 0.5, 0], [last, 0], [last + 1, 0.22], [alone, 0]],
        glass: [[-6, 0.05], [-1, 0.3], [dawn, 0.2], [fly, 0.35], [falter, 0.1], [out, 0]],
        vowel: [[dawn, 0], [fly, 0.7], [falter, 0.2], [last, 0]], open: [[dawn, 0], [opens, 0.3], [fly + 0.8, 0.75], [falter, 0.2]],
      },
      players: { harp: [[opens - 1, 0], [opens, 0.5], [fly, 0.9], [falter - 0.5, 0.7], [falter, 0]], strings: [[opens - 1, 0], [opens, 0.4], [fly, 0.8], [falter, 0]] },
    };
  }
  // The two seeds, today. It rises with them, and goes out with them.
  const [hope, fail, still] = ['hope', 'fail', 'still'].map(at);
  return {
    chords: [[-9, SILENCE], [hope, one('A: A E')], [mix(hope, fail, 0.45), one('A: A C# E')], [fail, one('F#: F# C#')], [still - 0.8, SILENCE]],
    pads: {
      pedal: [[hope, 0], [fail - 1, 0.45], [fail, 0.25], [still - 1, 0]],
      organ: [[hope, 0], [fail - 1, 0.35], [fail, 0]],
      choir: [[hope, 0], [fail - 1, 0.6], [fail - 0.2, 0.4], [fail + 0.5, 0.08], [still - 1, 0]],
      glass: [[hope, 0], [fail - 1, 0.3], [fail, 0]], vowel: [[hope, 0], [fail - 1, 0.6], [fail, 0]], open: [[hope, 0], [fail - 1, 0.4], [fail, 0]],
    },
    players: {},
  };
}
const SCENES = Object.fromEntries(Object.keys(ECHOES).map((id) => {
  const { chords, pads: levels, players: joins } = scene(id);
  const tracks = (all) => Object.fromEntries(Object.entries(all).map(([part, list]) => [part, Array.isArray(list) ? track(list) : list]));
  return [id, { chords, pads: tracks(levels), players: tracks(joins) }];
}));

const read = (all, seconds) => Object.fromEntries(Object.entries(all).map(([part, list]) => [part, Array.isArray(list) ? trackAt(list, seconds) : list]));
/** The music of a scene from the past. */
export function memoryMoment(id, seconds) {
  const { chords, pads: levels, players: joins } = SCENES[id];
  return { chord: chords.findLast(([at]) => at <= seconds)?.[1] ?? SILENCE, pads: pads(read(levels, seconds)), players: players(read(joins, seconds)) };
}

// The star, and the end of the chapter --------------------------------------------------

const BLAZE = one('A: A C# E');
const SONG_SECONDS = HUM.reduce((sum, [, beats]) => sum + beats, 0);
/** The star's last light: everything at once, then only the ship inside it, and then nothing. */
export function blazeMoment(seconds) {
  const { song, blaze } = T.star;
  const over = song + SONG_SECONDS;
  const level = (loud, under) => trackAt(track([[0, loud * 0.5], [0.8, loud], [song - 1.6, loud], [song, under], [over - 1, under * 1.5], [Math.min(over + 2.5, blaze - 0.5), 0]]), seconds);
  return {
    chord: seconds < song - 1.2 ? BLAZE : LOST,
    pads: { pedal: level(1, 0.4), organ: level(0.95, 0.18), choir: level(1, 0.16), glass: level(0.4, 0.12), vowel: level(1, 0.3), open: level(1, 0.25) },
    players: players(),
  };
}

/** The far galaxy rises, and my own ship sings what it has heard: three times slower, with everything it has grown. */
export const END_FROM = T.star.dark - 1;
export const END_SONG = Object.freeze(HUM.map(([note, beats], i) => [note, i === HUM.length - 1 ? 8 : beats * 3]));
const END_CHORDS = voiced(['B: B D F#', 'F#: D F# A', 'G: G B D', 'F#: D F# A', 'B: B D F#', 'E: E G B', 'A: A E B', 'A: A C# E', 'A: A E'], SLOW_SONG);
export const END_STEPS = Object.freeze([...END_SONG.map(([, seconds]) => seconds), Infinity]);
const ends = END_SONG.reduce((sum, [, seconds]) => sum + seconds, END_FROM);
/** @param seconds since the star went out */
export function endMoment(seconds) {
  if (seconds < END_FROM) return { chord: SILENCE, pads: pads(), players: players(), step: -1, into: 0 };
  let into = seconds - END_FROM;
  let step = 0;
  while (into >= END_STEPS[step]) { into -= END_STEPS[step]; step += 1; }
  const last = ends - 8; // when the song's last note begins
  const rises = (from, to) => trackAt(track([[END_FROM, from], [last + 1, to], [ends, to * 0.6], [ends + 9, 0]]), seconds);
  return {
    chord: END_CHORDS[step], step, into,
    pads: { pedal: rises(0.15, 0.7), organ: rises(0, 0.65), choir: rises(0.05, 0.75), glass: rises(0.15, 0.3), vowel: rises(0, 0.7), open: rises(0, 0.6) },
    players: players({ harp: rises(0, 0.8), strings: rises(0, 0.75), bass: rises(0, 0.6) }),
  };
}

/** A new part grows: the chord opens halfway. */
export const growMoment = (seconds, whole) => {
  const t = clamp(seconds / whole);
  const level = 0.25 + 0.6 * smooth(0, 0.6, t) - 0.35 * smooth(0.8, 1, t);
  return { chord: GROW[t < 0.45 ? 0 : 1], pads: { pedal: level, organ: 0.8 * level, choir: level, glass: 0.3 * level, vowel: level, open: 0.8 * level }, players: players() };
};
export const lostMoment = (light) => ({ chord: LOST, pads: pads({ pedal: 0.24, organ: 0.07, choir: 0.05 * smooth(0.3, 0.6, light), glass: 0.05 }), players: players() });
/** The light has run out: one last low note, silence, and then the way back to the light. */
export const dormantMoment = (seconds) => {
  const { fade, drift, wake } = T.dormant;
  const back = smooth(fade + drift, fade + drift + wake, seconds);
  return { chord: LOST, pads: pads({ pedal: 0.2 * (1 - smooth(0, fade, seconds)) + 0.25 * back, organ: 0.12 * back, glass: 0.1 * back }), players: players() };
};

// The players ------------------------------------------------------------------------
// One beat is one second, as in the song, and every place keeps the same beat, so the music can
// change from one to another without a stumble.

const inOctave = (note, low) => low + ((((note - low) % 12) + 12) % 12);
/** The notes of a chord between two heights, from low to high. */
export function ladder(chord, low, high) {
  const notes = [];
  for (let note = low; note <= high; note++) if (chord.tones.includes(note % 12) && mayPlay(note, chord.free)) notes.push(note);
  return notes;
}
const ROCKING = [0, 7, 9, 7]; // the song's first four notes, measured from the first
const SCRAPS = Object.freeze({ // of the song, an octave higher: never its first note, and never past the seventh
  1: [[0, 81], [1, 83], [1.5, 81], [2, 78]],
  4: [[0, 78], [1, 79], [2, 76]],
  6: [[0, 76]],
});

/**
 * Everything the players do in one beat.
 * @param beat counted from the start of the music @param step and @param into the place in the slow song, or null outside it
 * @returns {{ tool, note, at, level, seconds? }[]} `at` in beats from the start of this one
 */
export function playBeat({ beat, step = null, into = 0, long = 8, chord, players: now, grown, random }) {
  const notes = [];
  const add = (tool, note, at, level, more) => { if (level > 0.01 && mayPlay(note, chord.free)) notes.push({ tool, note, at, level, ...more }); };
  if (!chord.tones.length) return notes;
  const late = () => 0.014 * random(); // nobody plays like a clock
  if (into === 0 && chord.song && step !== null) {
    add('bell', chord.song, 0, now.bell);
    if (now.own) add('own', chord.song, 0, now.own, { seconds: long });
    add('bell', chord.song, 1.5, now.bell * 0.28); // a small echo
  }
  if (now.bass) {
    const root = inOctave(chord.pedal[0], 42);
    const at = (i) => {
      const note = root + ROCKING[i % 4];
      const scale = [1, 2, 4, 6, 7, 9, 11];
      return scale.includes(note % 12) && mayPlay(note, chord.free) ? note : root + (ROCKING[i % 4] === 9 ? 12 : 7);
    };
    const each = now.quick ? 2 : 1;
    for (let i = 0; i < each; i++) add('bass', at(beat * each + i), i / each + late(), now.bass * (i ? 0.7 : beat % 4 === 0 ? 1 : 0.82));
    if (grown.roots > 1 && !now.quick) add('bass', at(beat), 0.5 + late(), now.bass * 0.4);
    if (grown.roots > 2 && beat % 4 === 0) add('bass', root - 12 < 31 ? root : root - 12, 0, now.bass * 0.8);
  }
  if (now.strings && into === 0) {
    const bowed = [...chord.organ, ...(grown.shield > 1 ? [chord.choir.at(-1)] : []), ...(grown.shield > 2 ? [chord.pedal[1]] : [])].filter((note) => note !== undefined);
    for (const note of new Set(bowed)) add('strings', note, 0, now.strings, { seconds: long });
  }
  if (now.harp) {
    const reach = ladder(chord, 57, [76, 81, 86][Math.max(0, grown.leaves - 1)] ?? 81);
    const each = [2, 3, 4][Math.max(0, grown.leaves - 1)] ?? 3;
    const round = Math.max(1, 2 * (reach.length - 1));
    for (let i = 0; i < each; i++) {
      const k = (beat * each + i) % round;
      add('harp', reach[k < reach.length ? k : round - k], i / each + late(), now.harp * (i === 0 ? 1 : 0.62 + 0.18 * random()));
    }
  }
  if (now.high && step in SCRAPS && into === Math.min(4, long - 4)) {
    for (const [at, note] of SCRAPS[step]) {
      add('chime', note, at, now.high * 0.8);
      if (grown.blossoms > 1) add('harp', note - 12, at + 0.02, now.high * 0.5);
      if (grown.blossoms > 2) add('chime', note, at + 3, now.high * 0.3);
    }
  }
  if (now.drum) {
    const strong = beat % 2 === 0;
    add('drum', 40, strong ? 0 : 0.5, now.drum * (strong ? 1 : 0.55));
    if (now.quick && beat % 8 === 7) { add('drum', 40, 0.75, now.drum * 0.5); }
  }
  if (now.sparks) {
    const high = ladder(chord, 79, 95);
    for (let i = 0; i < 2; i++) if (random() < 0.42 * now.sparks) add('chime', high[Math.floor(random() * high.length)], (i + random()) / 2, 0.16 + 0.26 * random(), { pan: 1.4 * random() - 0.7 });
  }
  return notes;
}

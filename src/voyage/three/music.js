// What the conductor plays in Chapter 3. Pure, plain numbers, like sound/score.js.
//
// With every gift a group of players falls silent: my flowers take the high bells with them, my shield the bowed strings,
// my roots the bass. What grows instead is the choir: less ship, more light. At the end the eight notes of the song come
// one by one, in the voices of those who taught them to me, over chords that never come home. Then there is real silence.
// Then my star sings the ninth, alone (`lights` in sound/conductor.js), and only T.last.alone seconds later the first
// chord on D in the whole game opens beneath it. When hundreds are awake they sing the whole song, and the star ends it.

import { TUNING as T } from '../tuning.js';
import { trackAt } from '../rules/echoes.js';
import { clamp, smooth } from '../rules/math.js';
import { distance } from '../../core/vec3.js';
import { chordOf, HARMONY, ladder, SILENCE, voiced } from '../sound/score.js';
import { traceBeat } from '../two/band.js';
import { AFTER, afterAt, NOTES } from './end.js';
import { lightsOf } from './lanterns.js';
import { at as placeAt, ANSWERS, THINGS } from './map.js';
import { isTold, TALES } from './tales.js';
import { heartOf } from './game.js';

const L = T.last;
const NO_PLAYERS = Object.freeze({ bell: 0, bass: 0, harp: 0, strings: 0, high: 0, own: 0, drum: 0, sparks: 0, quick: false });
const pads = (all) => ({ pedal: 0, organ: 0, choir: 0, glass: 0, vowel: 0, open: 0, ...all });
const isGiving = ({ phase, end }) => phase === 'fly' && (end.part === 'gives' || (end.part === 'asks' && end.held > 0));

export function moodOf(state) {
  if (state.phase === 'dormant') return 'dormant';
  if (state.phase === 'after' || state.phase === 'seed') return state.phase;
  if (state.echo && isTold(state.echo)) return 'memory';
  if (isGiving(state)) return 'giving';
  return state.phase === 'arriving' ? 'crossing' : state.inPlace ?? 'open';
}

// The scenes ------------------------------------------------------------------------------
function scored(id, make) {
  const cue = (name, n = 0) => TALES[id].cues.filter((one) => one.cue === name)[n].at;
  const { chords, swell, high = [[0, 0.2]], players = {} } = make(cue);
  return [id, { chords: chords.map(([at, text]) => [at, text ? chordOf(text) : SILENCE]), swell, high, players }];
}
const SCORES = Object.fromEntries([
  // It is tired, and everything is low. It lets go, and for a moment the music is as light as it is. Then it goes back.
  scored('last-petal', (at) => ({
    chords: [[-1, 'F#: F# C#'], [7, 'E: E B'], [at('loosens'), 'F#: F# C#'], [at('lighter'), 'A: A C# E'], [at('looksBack'), 'F#: F# C#'], [at('holdsTight'), 'E: E G B'], [at('petal', 4), 'A: A C# E'], [at('petal', 6) + 1, 'F#: F# A C#'], [at('lies'), 'F#: F# C#']],
    swell: [[-1, 0.08], [2, 0.24], [at('loosens'), 0.2], [at('lighter'), 0.25], [at('lighter') + 2, 0.72], [at('looksBack') - 0.4, 0.6], [at('looksBack') + 1.2, 0.12], [at('holdsTight'), 0.15], [at('petal', 4), 0.55], [at('petal', 6), 0.5], [at('lies'), 0.1], [46, 0]],
    high: [[0, 0.1], [at('lighter'), 0.1], [at('lighter') + 2, 0.7], [at('looksBack'), 0], [at('petal', 4), 0.4], [46, 0]],
    players: { harp: [[at('lighter') - 0.2, 0], [at('lighter') + 0.8, 0.8], [at('looksBack') - 0.3, 0.6], [at('looksBack'), 0]] },
  })),
  scored('first-ship', (at) => ({
    chords: [[-1, 'A: A E'], [at('basks'), 'A: A C# E'], [14, 'E: E G B'], [18, 'A: A C# E'], [at('looksBack'), 'F#: F# A C#'], [at('goes'), 'E: E B'], [at('sunFades'), 'F#: F# C#'], [at('windowDark'), 'F#: F#']],
    swell: [[-1, 0.1], [3, 0.35], [at('basks') + 2, 0.8], [18, 0.7], [at('looksBack') + 1, 0.3], [at('goes') + 2, 0.4], [at('sunFades') + 3, 0.16], [at('windowDark'), 0.1], [at('windowDark') + 1.4, 0], [44, 0]],
    high: [[0, 0.4], [at('basks') + 2, 0.7], [at('looksBack'), 0.3], [at('sunFades'), 0.2], [at('windowDark'), 0]],
    players: { harp: [[0.5, 0], [2, 0.5], [at('basks'), 0.9], [at('looksBack') - 0.3, 0.6], [at('looksBack'), 0], [at('goes'), 0], [at('goes') + 1, 0.3], [at('sunFades') + 2, 0]], strings: [[at('basks') - 1, 0], [at('basks') + 1, 0.7], [at('looksBack'), 0.2], [at('goes') + 1, 0]] },
  })),
  scored('hollow', (at) => ({
    chords: [[-1, 'F#: F# A C#'], [at('starOut'), 'F#: F# C#'], [at('tries') - 1, 'E: E G B'], [at('tries', 1), 'A: A C# E'], [at('cannot'), null], [at('warms') - 1.4, 'E: E B'], [at('warms') + 2, 'E: E G B'], [at('lifts'), 'A: A C# E'], [at('looksBack'), 'F#: F# A C#'], [at('goes'), 'E: E B'], [at('redStar'), 'E: E G B'], [at('setsDown') - 2, 'F#: F# A C#'], [at('touches'), 'A: A E'], [at('sleeps') + 4.5, null]],
    swell: [[-1, 0.15], [1, 0.4], [at('starOut') - 0.3, 0.35], [at('starOut') + 1.5, 0.08], [at('tries') - 0.5, 0.14], [at('tries') + 1, 0.8], [at('tries') + 1.9, 0.15], [at('tries', 1) + 0.8, 0.72], [at('cannot'), 0.06], [at('warms') - 1.4, 0], [at('warms') + 2, 0.4], [at('lifts') + 1.6, 0.72], [at('looksBack') + 1, 0.3], [at('goes') + 1, 0.3], [at('redStar') - 1, 0.3], [at('redStar') + 2, 0.62], [at('setsDown'), 0.4], [at('touches') + 1.5, 0.55], [at('sleeps') + 4, 0.16], [at('sleeps') + 5.6, 0]],
    high: [[0, 0.4], [at('starOut'), 0], [at('tries'), 0], [at('tries') + 1, 0.5], [at('cannot'), 0], [at('lifts'), 0.1], [at('lifts') + 2, 0.6], [at('goes') + 2, 0.1], [at('touches'), 0.1], [at('touches') + 2, 0.5], [at('sleeps') + 5, 0]],
    players: { harp: [[at('warms'), 0], [at('warms') + 2, 0.4], [at('lifts') + 1, 0.7], [at('looksBack'), 0], [at('redStar'), 0], [at('redStar') + 2, 0.4], [at('setsDown'), 0]], strings: [[at('lifts') - 0.5, 0], [at('lifts') + 1, 0.6], [at('goes'), 0.1], [at('redStar') + 1, 0.6], [at('sleeps') + 2, 0]] },
  })),
]);
export function memoryOf(id, seconds) {
  const { chords, swell, high, players } = SCORES[id];
  const full = trackAt(swell, seconds);
  return {
    chord: chords.findLast(([at]) => at <= seconds)?.[1] ?? SILENCE,
    pads: pads({ pedal: 0.85 * full, organ: 0.66 * full, choir: full ** 1.3, glass: 0.45 * trackAt(high, seconds), vowel: 0.8 * full, open: 0.7 * full }),
    players: { ...NO_PLAYERS, ...Object.fromEntries(Object.entries(players).map(([part, list]) => [part, trackAt(list, seconds)])) },
  };
}

// The end -----------------------------------------------------------------------------------
/** One chord for each note of the song. The last one leans toward home, and then there is nothing. */
const GIVING = voiced(['B: B D F#', 'F#: D F# A', 'G: G B D', 'F#: D F# A', 'B: B D F#', 'E: E G B', 'A: A E B', 'A: A C# E'], NOTES.map(({ note }) => note));
const WAITING = chordOf('A: A E');
function giving({ end }, later) {
  const held = end.held + (end.on ? later : 0);
  if (held >= L.whole) return { chord: SILENCE, pads: pads(), players: NO_PLAYERS, step: null };
  const i = NOTES.findLastIndex(({ at }) => at <= held);
  // It grows with everything I give, and waits with me, warm and hardly there, whenever I let go.
  const rises = smooth(0, L.whole * 0.86, held) * (1 - 0.55 * smooth(L.whole - 3, L.whole, held));
  const goes = 0.4 + 0.6 * end.flow;
  return {
    chord: i < 0 ? WAITING : GIVING[i], step: null,
    pads: pads({ pedal: (0.3 + 0.4 * rises) * goes, organ: (0.08 + 0.5 * rises) * goes, choir: (0.1 + 0.66 * rises) * goes, glass: 0.12 + 0.14 * rises, vowel: 0.15 + 0.6 * rises, open: (0.1 + 0.55 * rises) * goes }),
    players: { ...NO_PLAYERS, harp: 0.5 * smooth(20, 45, held) * end.flow * smooth(L.whole, L.whole - 4, held), strings: 0 },
  };
}

/** Home, for the first time. Each chord has its second after my star has lit. */
const HOME = (() => {
  const at = (beats) => L.chorus + beats * L.chorusBeat; // under the eight notes of the young ones
  const sung = [[at(0), 'B: B D F#'], [at(1), 'F#: D F# A'], [at(2), 'G: G B D'], [at(3), 'B: B D F#'], [at(4), 'E: E G B'], [at(5), 'A: A E B'], [at(6), 'A: A C# E']];
  const list = [[L.alone, 'D: D F# A'], [18, 'G: G B D'], [24, 'D: D F# A'], ...sung, [L.morning[0], 'D: D F# A'], [54, 'G: G B D'], [59, 'A: A D E'], [L.back[0], 'D: D F# A'], [73, 'G: G B D'], [82, 'B: B D F#'], [91, 'G: G D A'], [L.back[1], 'D: D A'], [L.far + 1, 'D: D A']];
  const chords = voiced(list.map(([, text]) => text));
  return list.map(([at], i) => [at, chords[i]]);
})();
const FULL = [[0, 0], [L.alone, 0], [L.alone + 6, 0.8], [L.opens[0] + 6, 0.8], [33, 0.95], [43, 1], [L.morning[0] + 3, 1], [55, 0.95], [L.back[0], 0.8], [82, 0.5], [L.back[1], 0.24], [L.far, 0.16], [L.far + L.fades, 0], [AFTER, 0]];
function home(lit) {
  const full = trackAt(FULL, lit);
  // The low voices come first, so that the one note stands above them all.
  const step = (after, over) => smooth(L.alone + after, L.alone + after + over, lit);
  return {
    chord: HOME.findLast(([at]) => at <= lit)?.[1] ?? SILENCE, step: null,
    pads: pads({ pedal: 0.95 * full * step(0, 3), organ: 0.9 * full * step(0.8, 5), choir: full ** 1.2 * step(2, 6), glass: 0.34 * full * step(5, 6), vowel: 0.75 * full, open: 0.65 * full }),
    players: { ...NO_PLAYERS, harp: 0.75 * smooth(18, 30, lit) * smooth(L.back[1], L.back[1] - 12, lit), bass: 0.7 * smooth(24, 36, lit) * smooth(L.back[0] + 14, L.back[0], lit) },
  };
}

/** The new one: the low note of Chapter 1's first moment, then the chord of home under the title. */
const ASLEEP = chordOf('B: B F#');
const FREE = (() => { const list = [[0, 'D: D A'], [L.title[0], 'D: D F# A'], [10, 'G: G B D'], [15.5, 'A: A D E'], [21, 'D: D F# A'], [28, 'D: D A']]; const chords = voiced(list.map(([, text]) => text)); return list.map(([at], i) => [at, chords[i]]); })();
function born({ part, seconds, free }, later) {
  if (part !== 'free') { const k = smooth(1, 6, seconds + later); return { chord: ASLEEP, step: null, pads: pads({ pedal: 0.3 * k, glass: 0.06 * k, open: 0.1 }), players: NO_PLAYERS }; }
  const t = free + later;
  const full = trackAt([[0, 0.42], [L.title[0], 0.3], [L.title[0] + 3.5, 0.72], [16, 0.5], [30, 0.3], [60, 0.2]], t);
  return { chord: FREE.findLast(([at]) => at <= t)?.[1] ?? FREE[0][1], step: null, pads: pads({ pedal: 0.7 * full, organ: 0.5 * full * smooth(0, 4, t), choir: 0.9 * full * smooth(1, 5, t), glass: 0.15 * full, vowel: 0.7 * full, open: 0.6 * full }), players: { ...NO_PLAYERS, harp: 0.5 * smooth(L.title[0], L.title[0] + 4, t) * smooth(60, 30, t) } };
}
/** The moods that only this chapter has. @returns a moment, or nothing for the usual way */
export function momentOf(mood, { state, later }) {
  if (mood === 'giving') return giving(state, later);
  if (mood === 'after') return home(state.end.lit + later);
  if (mood === 'seed') return born(state.seed, later);
  return undefined;
}

/** What I have given away no longer plays, and the choir has more light. */
export function color(before, { state, mood }) {
  if (!(mood in HARMONY)) return before;
  const looks = state.looks ?? state.grown;
  const heart = heartOf(state);
  const { pads: p, players: all } = before;
  return {
    ...before,
    pads: { ...p, organ: clamp(p.organ * 0.75 + 0.1 * heart), choir: clamp(p.choir * (0.55 + 0.4 * heart) + 0.2 * heart), vowel: clamp(p.vowel + 0.2 * heart) },
    players: { ...all, high: all.high * (looks.blossoms / 3), strings: all.strings * (looks.shield / 3), bass: all.bass * (looks.roots / 3), harp: 0.6 * all.harp, own: 0 },
  };
}

// More players -----------------------------------------------------------------------------------
export function createBand() {
  const since = new Map();
  const count = (key, beat, on) => { if (!on) { since.delete(key); return null; } if (!since.has(key)) since.set(key, beat); return beat - since.get(key); };
  const FAR = 900;
  const PLACES = {
    /** Beside each lantern I hear a trace of whoever's flower it is, and it fades as the dark comes. */
    crossing({ beat, chord, state, panOf }) {
      return lightsOf(state).slice(1).flatMap(({ who, position }) => {
        const near = 1 - smooth(140, FAR, distance(position, state.ship.position));
        const n = count(who, beat, near > 0.03);
        const pan = panOf(position);
        return n === null ? [] : traceBeat(who, n, 0.5 * near ** 1.5, chord).filter(({ tool }) => tool !== 'strings').map((one) => ({ ...one, pan: clamp((one.pan ?? 0) * 0.4 + pan, -1, 1) }));
      });
    },
    /** A music box under the ice: each stone caught gives it one more tooth. */
    first({ beat, chord, state }) {
      const many = state.stones.caught.length;
      const high = ladder(chord, 76, 96);
      if (!many || !high.length) return [];
      const place = [0, 4, 2, 6, 1, 5].indexOf(beat % 8);
      if (place < 0 || place >= many) return [];
      const note = high[[0, 2, 1, 3, 2, 4][place] % high.length];
      return [{ tool: 'chime', note, at: 0, level: 0.34, pan: 0.5 * Math.sin(beat) }, ...(many > 3 ? [{ tool: 'harp', note: note - 12, at: 0.5, level: 0.3 }] : [])];
    },
    /** Each group of seeds that has come home breathes: one more low voice, slowly in turn. */
    silent({ beat, chord, state }) {
      const many = state.cradle.tied.length;
      const low = ladder(chord, 40, 70);
      if (!many || !low.length) return [];
      const list = [];
      if (beat % 2 === 0) { const k = (beat / 2) % 6; if (k < many) list.push({ tool: 'bell', note: low[(k * 2 + 1) % low.length], at: 0, level: 0.2 + 0.03 * many, pan: Math.sin(k * 1.05) * 0.8 }); }
      if (beat % 8 === 0) for (let k = 0; k < Math.min(3, many); k++) if (low[k]) list.push({ tool: 'strings', note: low[k], at: 0, level: 0.3, seconds: 8 });
      return list;
    },
    /** They open: one, then a few, then hundreds. Then the lanterns go by, one after another, and stay behind. */
    after({ beat, chord, state }) {
      const { lit } = state.end;
      const now = afterAt(lit);
      const high = ladder(chord, 76, 100);
      const list = [];
      // Bowed strings from the first chord on, and low ones once the young ones sing.
      const bowed = 0.95 * smooth(L.alone, L.alone + 5, lit) * smooth(L.back[0] + 22, L.back[0], lit);
      if (beat % 2 === 0 && bowed > 0.02) for (const note of [...chord.organ, ...(lit > 24 ? [chord.pedal[1]] : [])]) list.push({ tool: 'strings', note, at: 0, level: bowed * (lit > 24 ? 1 : 0.7), seconds: 2.6, home: true });
      const many = now.view === 'star' ? now.seeds : now.view === 'world' ? 0.35 : 0;
      if (high.length && many > 0) {
        const each = Math.ceil(5 * many);
        for (let i = 0; i < each; i++) list.push({ tool: 'chime', note: high[(beat * 5 + i * 3) % high.length], at: (i + 0.3 * (beat % 3)) / (each + 1), level: 0.14 + 0.14 * many, pan: 0.9 * Math.sin(beat * 2.1 + i * 1.7) });
      }
      if (now.view === 'back') {
        const passed = [...ANSWERS].reverse();
        for (const [i, who] of passed.entries()) { const from = L.back[0] + 7 + 4 * i; const n = count(`by ${who} ${i}`, beat, lit > from && lit < from + 9); if (n !== null) list.push(...traceBeat(who, n, 0.5 * Math.exp(-0.28 * n), chord).filter(({ tool }) => tool !== 'drum' && tool !== 'strings' && tool !== 'bass')); }
      }
      return list;
    },
  };
  return (now) => (now.chord.tones.length ? PLACES[now.mood]?.(now) ?? [] : []).filter(({ note, home: comes }) => note === undefined || comes || Math.round(note) % 12 !== 2); // at home, and only there, a D is welcome
}

/** What is heard around my ship: behind a wall where the dark drinks my light, and nothing at all in the silence. */
export const around = (state) => ({
  sail: 0, flutter: 0, beam: 0, deep: 0,
  wall: state.phase === 'fly' && !state.echo && !state.done.crossing ? 0.5 * (1 - state.path.lit) : 0,
  still: state.phase === 'after' || (state.phase === 'fly' && state.end.part === 'gives') ? 1 : state.phase === 'seed' ? 0.5 : 0,
});

export const MUSIC = Object.freeze({
  things: THINGS, hums: [], moodOf, memoryOf, momentOf, sings: {}, manners: {}, notes: NOTES, createBand, color, around,
  /** Who sings each of the eight notes, and where from: the lanterns along the Crossing. */
  answerers: ANSWERS, lanternOf: (state, who) => state.path.lanterns.find((one) => one.who === who || (one.who === 'twins' && (who === 'blue' || who === 'green')))?.position ?? placeAt('last-petal'),
});

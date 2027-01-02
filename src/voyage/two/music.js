// What the conductor needs to know about Chapter 2: who hums and how, which music each moment has, and
// how the scenes are scored. Plain numbers. The rule of the missing note holds here as in sound/score.js:
// no scene here has a D at all, so a ship may hum anywhere in it.

import { TUNING as T } from '../tuning.js';
import { ECHOES, trackAt } from '../rules/echoes.js';
import { chordOf, memoryMoment, SILENCE, SINGS } from '../sound/score.js';
import { around } from './around.js';
import { color, createBand } from './band.js';
import { THINGS } from './map.js';
import { isSinging, NOTES } from './song.js';
import { isTold, partOf, TALES } from './tales.js';

/** Each ship's own way of humming: names of MANNERS in sound/singer.js. */
export const HUMS = Object.freeze({ 'nursery-star': 'small', 'twins-memory': 'twins', 'slow-ship': 'know', 'stay-ship': 'stayed', 'center-heart': 'choir' });
/** The cue with which somebody begins to sing. */
export const SINGS_TWO = Object.freeze({ ...SINGS, 'nursery-star': 'hum', 'twins-memory': 'together', 'slow-ship': 'holds', 'stay-ship': 'humTogether', 'center-heart': 'choir' });

export function moodOf(state, { singing = false, beside = false } = {}) {
  if (state.phase === 'dormant') return 'dormant';
  if (state.phase === 'leaving' || state.phase === 'end') return 'end';
  if (state.echo && (state.echo.id in ECHOES || isTold(state.echo))) return 'memory';
  if (state.growing && state.growing.length >= T.growth.seconds) return 'grow';
  // At the center the places hum the song: until it has been played there is no D in the music either.
  if (singing || beside || isSinging(state)) return 'lost';
  if (state.rest.at) return 'rest';
  return state.phase === 'arriving' ? 'shore' : state.inPlace ?? 'open';
}

/** A scene as chords, and one curve that says how full the music is. @param more curves for the players */
function scored(id, make) {
  const cue = (name, n = 0) => TALES[id].cues.filter((one) => one.cue === name)[n].at;
  const { chords, swell, high = [[0, 0.2]], players = {} } = make(cue);
  return [id, { chords: chords.map(([at, text]) => [at, text ? chordOf(text) : SILENCE]), swell, high, players }];
}
const SCORES = Object.fromEntries([
  scored('nursery-star', (at) => ({
    chords: [[-1, 'E: E B'], [at('gather'), 'A: A C# E'], [at('fliesOn'), 'E: E G B'], [at('falter'), 'F#: F# C#'], [at('seeds'), 'F#: F# A C#'], [at('shield'), 'E: E A B'], [at('kindle'), 'E: E G B'], [at('bloom'), 'A: A C# E'], [41, 'A: A E']],
    swell: [[-1, 0.1], [at('gather'), 0.35], [at('fliesOn'), 0.55], [at('falter'), 0.15], [at('shield'), 0.2], [at('kindle'), 0.5], [at('bloom') + 1, 1], [40.5, 0.75], [43, 0]],
    high: [[0, 0.3], [at('falter'), 0], [at('bloom'), 0.1], [at('bloom') + 1.5, 0.9]],
    players: { harp: [[at('gather'), 0], [at('gather') + 1, 0.6], [at('falter') - 0.4, 0.5], [at('falter'), 0], [at('bloom'), 0], [at('bloom') + 0.8, 1], [41.5, 0.4]], strings: [[at('kindle'), 0], [at('bloom'), 0.8], [41.5, 0.3]], bass: [[at('bloom'), 0], [at('bloom') + 0.8, 0.8], [41.5, 0]] },
  })),
  scored('twins-memory', (at) => ({
    chords: [[-1, 'E: E B'], [at('kindle'), 'A: A C# E'], [at('falter'), 'F#: F# A C#'], [at('stops'), 'F#: F# C#'], [at('goesBack'), 'E: E G B'], [at('offer'), 'A: A E'], [at('spent'), 'F#: F# C#'], [at('givesOn'), 'E: E G B'], [at('rise'), 'A: A C# E'], [at('both'), 'E: E G B'], [at('bloom'), 'A: A C# E'], [46.4, 'A: A E']],
    swell: [[-1, 0.1], [2, 0.3], [at('kindle'), 0.3], [at('falter') - 0.3, 0.75], [at('stops'), 0.3], [at('stops') + 1.5, 0.08], [at('offer'), 0.2], [at('spent') - 0.4, 0.3], [at('spent') + 1, 0.07], [at('givesOn'), 0.12], [at('rise') + 2, 0.5], [at('both'), 0.5], [at('bloom') + 1.5, 1], [46, 0.7], [48, 0]],
    high: [[at('falter'), 0.3], [at('stops'), 0], [at('offer'), 0.1], [at('bloom'), 0.3], [at('bloom') + 2, 0.8]],
    players: { harp: [[0, 0], [1, 0.5], [at('falter') - 0.2, 0.7], [at('falter') + 0.1, 0], [at('givesOn'), 0], [at('rise'), 0.4], [at('bloom'), 1], [46.4, 0.3]], strings: [[at('both'), 0], [at('bloom'), 1], [46.4, 0.3]], bass: [[at('both'), 0], [at('bloom'), 0.9], [46.4, 0.2]] },
  })),
  scored('slow-ship', (at) => ({
    chords: [[-1, 'E: E B'], [at('dives'), 'F#: F# C#'], [at('holds'), 'F#: F# A C#'], [at('starGone', 3), 'E: E B'], [at('starGone', 6), 'E: E'], [at('alone'), null], [at('someone'), 'E: E B'], [at('opens'), 'A: A C# E'], [47, 'A: A E']],
    swell: [[-1, 0.1], [2, 0.3], [at('turnAway'), 0.2], [at('dives') + 2, 0.45], [at('holds') + 1, 0.4], [at('starGone', 8), 0.05], [at('alone'), 0], [at('someone'), 0], [at('opens'), 0.3], [at('opens') + 1.6, 0.85], [47, 0.6], [49, 0]],
    high: [[at('holds'), 0.1], [at('holds') + 1, 0.7], [at('starGone', 8), 0], [at('opens'), 0.1], [at('opens') + 1.5, 0.8]],
    players: { harp: [[at('opens') - 0.2, 0], [at('opens') + 0.6, 0.7]] },
  })),
  scored('slow-after', () => ({ chords: [[-1, 'F#: F# A C#'], [6, 'F#: F# C#'], [10, null]], swell: [[-1, 0.05], [1.5, 0.3], [9, 0.08], [11, 0]], high: [[0, 0.5], [9, 0]] })),
  scored('stay-ship', (at) => ({
    chords: [[-1, 'F#: F# C#'], [at('lastOne'), 'F#: F# A C#'], [at('bloom'), 'A: A C# E'], [at('turnsBack'), 'F#: F# C#'], [at('bloom', 1), 'E: E G B'], [at('turnsBack', 1), 'F#: F# C#'], [at('fliesOn'), 'E: E B'], [at('falter'), 'F#: F# C#'], [at('today'), 'F#: F#'], [at('pair'), 'A: A E'], [at('knows'), 'A: A C# E'], [at('lastOne', 1), 'F#: F# A C#'], [50.4, 'A: A C# E'], [at('humTogether'), 'E: E A B'], [at('offer') + 2, 'F#: F# A C#'], [at('rise'), 'E: E G B'], [at('peace'), 'A: A E'], [74.6, null]],
    swell: [[-1, 0.08], [2, 0.25], [at('kindle'), 0.25], [at('bloom') + 1, 0.55], [at('turnsBack') + 1, 0.15], [at('bloom', 1) + 1, 0.55], [at('turnsBack', 1) + 1, 0.12], [at('fliesOn') + 1.4, 0.4], [at('falter') + 1, 0.05], [at('today'), 0.03], [at('pair'), 0.06], [at('knows') + 2, 0.25], [at('lastOne', 1), 0.3], [50.4, 0.45], [at('humTogether') + 2, 0.35], [at('offer'), 0.5], [at('rise') + 2, 1], [at('peace'), 0.45], [75, 0]],
    high: [[at('lastOne'), 0.3], [at('falter'), 0.1], [at('today'), 0], [at('pair'), 0.1], [at('pair') + 1, 0.6], [at('peace'), 0.3], [75, 0]],
    players: { harp: [[at('knows'), 0], [at('knows') + 2, 0.4], [at('offer'), 0.6], [at('peace') - 0.5, 0.8], [at('peace') + 0.5, 0]], strings: [[at('offer'), 0], [at('rise'), 0.8], [at('peace') + 1, 0]] },
  })),
  // Each comes with the chord of the place where I met it.
  scored('center-heart', (at) => ({
    chords: [[-1, 'A: A E'], ...[['E: E G B', 1], ['A: A C# E', 2], ['F#: F# A C#', 3], ['E: E A B', 4], ['F#: F# C#', 6], ['A: A C# E', 7]].map(([text, n]) => [at('comes', n), text]), [at('turns'), 'F#: F# C#'], [at('turns', 4), 'F#: F# A C#'], [at('choir'), 'E: E A B'], [at('empty'), 'A: A E'], [at('empty') + 0.4, null], [at('pours'), 'A: A E'], [at('pullsBack') + 1.4, null]],
    swell: [[-1, 0.1], [at('comes'), 0.2], [at('comes', 7) + 2, 0.55], [at('turns'), 0.3], [at('choir'), 0.4], [at('choir') + 3, 0.8], [at('empty') - 0.6, 0.6], [at('empty') + 1.5, 0.1], [at('pours') + 0.5, 0], [at('pullsBack') - 0.1, 0.55], [at('pullsBack') + 1.2, 0]],
    high: [[at('comes'), 0.4], [at('turns'), 0.3], [at('empty'), 0.3], [at('empty') + 2, 0]],
    players: { harp: [[at('comes'), 0], [at('comes') + 1, 0.4], [at('turns') - 1, 0.7], [at('turns'), 0.2], [at('choir'), 0]] },
  })),
]);
const NO_PLAYERS = Object.freeze({ bell: 0, bass: 0, harp: 0, strings: 0, high: 0, own: 0, drum: 0, sparks: 0, quick: false });

export function memoryOf(id, seconds) {
  if (id in ECHOES) return memoryMoment(id, seconds);
  const now = partOf(id, seconds);
  if (now.part === 'recall') return memoryMoment(TALES[id].recall.of, now.seconds);
  const { chords, swell, high, players } = SCORES[id];
  const full = trackAt(swell, seconds);
  const glass = trackAt(high, seconds);
  return {
    chord: chords.findLast(([at]) => at <= seconds)?.[1] ?? SILENCE,
    pads: { pedal: 0.85 * full, organ: 0.72 * full, choir: full ** 1.3, glass: 0.45 * glass, vowel: 0.8 * full, open: 0.7 * full },
    players: { ...NO_PLAYERS, ...Object.fromEntries(Object.entries(players).map(([part, list]) => [part, trackAt(list, seconds)])) },
  };
}

/** The same as FIRST in sound/conductor.js. */
export const MUSIC = Object.freeze({ things: THINGS, hums: THINGS.filter(({ kind }) => kind === 'soul' || kind === 'elder'), moodOf, memoryOf, sings: SINGS_TWO, manners: HUMS, notes: NOTES, createBand, color, around });

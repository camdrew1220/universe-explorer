// What Voyage plays, as plain numbers, so Node can test it. A placeholder until the music is
// written, but it already follows the story: parts join as the ship grows and fall silent, one
// after another, as its light runs low.
//
// Never use D5 (MIDI 74), and no D at all where a lost ship hums. See VOYAGE.md.

import { TUNING as T } from '../tuning.js';
import { ECHOES } from '../rules/echoes.js';
import { clamp, smooth } from '../rules/math.js';

const chord = (pedal, organ, choir, glass) => Object.freeze({ pedal, organ, choir, glass });

/** Slow chords for each place, turned one after another. */
export const CHORDS = Object.freeze({
  husk: [chord([35], [47, 54], [59, 66], [78]), chord([31, 43], [47, 55], [59, 67], [79])],
  open: [chord([35], [47, 54, 59], [66, 71], [78, 85]), chord([31, 43], [50, 55, 59], [67, 71], [79, 83]), chord([33], [45, 52, 57], [64, 69], [76, 81])],
  ring: [chord([33], [45, 52, 59], [64, 71], [81, 88]), chord([40], [52, 56, 59], [64, 68], [80, 83]), chord([42], [54, 57, 61], [66, 69], [81, 85])],
  storm: [chord([28, 40], [47, 52, 55], [59, 64], [76]), chord([36], [48, 55, 60], [60, 67], [79]), chord([33], [45, 48, 57], [60, 64], [76])],
  moon: [chord([30], [42, 49], [61, 66], [85]), chord([28], [40, 47], [59, 64], [83])],
  star: [chord([31, 43], [47, 55, 59], [62, 67, 71], [79]), chord([33, 45], [52, 57, 61], [64, 69], [81]), chord([35], [47, 54, 59], [66, 71], [78])],
  rest: [chord([33, 45], [52, 57, 61], [64, 69], [81, 85]), chord([31, 43], [47, 55, 59], [66, 71], [78, 83])],
  still: [chord([], [], [], [])],
  end: [chord([31, 43], [55, 59, 62], [67, 71], [79, 83]), chord([33, 45], [52, 57, 61], [64, 69, 73], [81, 85])],
});
export const CHORD_SECONDS = 11;

/** Which chords belong to this moment. */
export function moodOf(state) {
  if (state.phase === 'husk') return 'husk';
  if (state.phase === 'dormant') return 'still';
  if (state.phase === 'blaze') return state.since < T.star.song - 1 ? 'star' : 'still'; // then the ship inside hums, alone
  if (state.phase === 'dark' || state.phase === 'end') return state.phase === 'end' || state.since > T.star.dark + 3 ? 'end' : 'still';
  if (state.echo && state.echo.seconds > -T.echo.lead) { // only the song, or a morning long ago
    const [from, to] = ECHOES[state.echo.id].music ?? [0, 0];
    return state.echo.seconds >= from && state.echo.seconds < to ? 'rest' : 'still';
  }
  if (state.rest.at) return 'rest';
  if (state.weather.dark > 0.5) return 'moon';
  return state.inPlace ?? 'open';
}

/**
 * Loudness of each part, 0 to 1.
 * @param light share of capacity @param quiet 0 to 1, a rest that has gone on too long
 */
export function levelsOf({ grown, phase, mood, light, flow, quiet, since = 0 }) {
  const parts = grown.roots + grown.leaves + grown.shield + grown.blossoms;
  const young = clamp(parts / 6);
  // The lowest note is the last to go.
  const heard = (from, to) => smooth(from, to, light);
  const loud = { rest: 1, moon: 0.55, husk: 0.8 }[mood] ?? 0.85;
  const hush = 1 - 0.8 * quiet;
  const blaze = phase === 'blaze' ? 1 : 0;
  const ending = mood === 'end' ? smooth(8, 20, since) : 1;
  return {
    pedal: clamp((0.32 + 0.22 * young) * heard(-0.02, 0.1) * loud * (0.5 + 0.5 * hush) + 0.25 * flow + 0.6 * blaze) * ending,
    organ: clamp((0.1 + 0.32 * young) * heard(0.2, 0.45) * loud * hush + 0.3 * flow + 0.6 * blaze) * ending,
    choir: clamp((0.08 + 0.36 * young) * heard(0.32, 0.62) * loud * hush + 0.42 * flow + 0.8 * blaze) * ending,
    glass: clamp((0.14 + 0.3 * clamp(grown.blossoms + 0.4 * grown.leaves)) * heard(0.12, 0.3) * hush + 0.15 * flow) * ending,
    vowel: clamp(0.15 + 0.5 * flow + 0.6 * blaze),
    open: clamp(0.08 + 0.3 * light + 0.35 * flow + 0.5 * blaze),
  };
}

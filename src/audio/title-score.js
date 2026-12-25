// What the title music plays, with no Web Audio here so Node can test it.
// Nothing is scheduled ahead: for any moment of the sequence this says which
// chord is sounding and how loud each part is. So sound can be switched on
// halfway, the picture can hold on a scene, and the end can last as long as it likes.
//
// The key is D major, the same as Earth's flight music, so Begin can settle
// straight into it.

import { MOMENTS, SCENES, readTrack } from '../title/timeline.js';

/** Each part holds MIDI notes. A note shared by two chords is held, not struck again. */
const chord = (pedal, organ, choir, glass = []) => Object.freeze({ pedal, organ, choir, glass });

const at = MOMENTS;
const start = Object.fromEntries(SCENES.map((scene) => [scene.id, scene.start]));
const peak = at.cathedralPeak;
const between = (from, to, share) => from + (to - from) * share;
const beforePeak = between(start.cathedral, peak, 0.5);
const end = SCENES.at(-1).end;

export const CATHEDRAL_CHORDS = Object.freeze([
  chord([38], [50, 57, 62, 66], [62, 66, 69, 74]), // D
  chord([35], [47, 54, 62, 66], [62, 66, 71, 74]), // B minor 7, as the title appears
  chord([31, 43], [50, 55, 59, 62, 66], [62, 71, 74, 78]), // G major 7, the height of it
  chord([33, 45], [52, 57, 62, 64], [64, 69, 74, 76]), // A, held back from resolving
]);

/** [time it starts, chord], up to the peak. After that see restMoment. */
export const TITLE_CHORDS = Object.freeze([
  [0, chord([38], [], [], [81])], // one blossom, one note
  [at.allBlossoms, chord([38], [], [], [81, 88])],
  [start.leaving, chord([38], [50, 57], [], [81, 88])],
  [at.sunrise, chord([38], [50, 55, 62], [62, 67, 71], [])], // light over Earth's edge
  [start.galaxy, chord([38], [50, 57], [69, 74, 78])],
  [at.wholeGalaxy, chord([38], [57], [69, 76], [88])],
  [at.web, chord([38], [], [69, 81], [88])],
  [at.gathering, chord([38], [], [69], [81])],
  [start.cathedral, CATHEDRAL_CHORDS[0]],
  [beforePeak, CATHEDRAL_CHORDS[1]],
  [peak, CATHEDRAL_CHORDS[2]],
]);

// Loudness of each part through the story, 0 to 1, as [time, value]. `vowel` runs
// from "oo" to "ah", and `open` is how far the organ's shutters are open.
export const TITLE_LEVELS = Object.freeze({
  pedal: [[0, 0.05], [at.allBlossoms, 0.1], [start.leaving, 0.2], [at.sunrise + 1, 0.5], [start.galaxy, 0.45], [at.wholeGalaxy, 0.3], [at.web, 0.15], [at.gathering, 0.15], [start.cathedral, 0.5], [peak + 1, 1], [end, 1]],
  organ: [[0, 0], [at.allBlossoms, 0], [at.sunrise + 1, 0.42], [start.galaxy, 0.35], [at.wholeGalaxy, 0.16], [at.web, 0], [at.gathering, 0], [start.cathedral, 0.35], [peak + 1, 0.95], [end, 0.95]],
  choir: [[0, 0], [start.leaving, 0], [at.sunrise + 1, 0.32], [start.galaxy, 0.45], [at.wholeGalaxy, 0.45], [at.web, 0.25], [at.gathering, 0.12], [start.cathedral, 0.35], [peak + 1, 1], [end, 1]],
  glass: [[0, 0.5], [at.allBlossoms, 0.8], [start.leaving, 0.7], [at.sunrise, 0.2], [start.galaxy, 0.15], [at.wholeGalaxy, 0.4], [at.web, 0.5], [at.gathering, 0.5], [start.cathedral, 0], [end, 0]],
  vowel: [[0, 0], [start.leaving, 0], [start.galaxy, 0.3], [at.web, 0], [at.gathering, 0], [start.cathedral, 0.2], [peak + 1, 1], [end, 1]],
  open: [[0, 0], [start.leaving, 0.05], [at.sunrise + 1, 0.35], [start.galaxy, 0.3], [at.wholeGalaxy, 0.1], [at.gathering, 0.05], [start.cathedral, 0.3], [peak + 1, 0.85], [end, 0.85]],
});

/** The music for one moment of the story. @returns {{chord, levels}} */
export function titleMoment(time) {
  return {
    chord: TITLE_CHORDS.findLast(([from]) => from <= time)[1],
    levels: Object.fromEntries(Object.entries(TITLE_LEVELS).map(([part, track]) => [part, readTrack(track, time)])),
  };
}

/** Reduced motion holds one scene, so the cathedral's chords turn slowly under it. */
export const CALM_CHORD_SECONDS = 9;
export function calmMoment(seconds) {
  const breath = 0.5 - 0.5 * Math.cos((2 * Math.PI * seconds) / (CALM_CHORD_SECONDS * CATHEDRAL_CHORDS.length));
  return {
    chord: CATHEDRAL_CHORDS[Math.floor(seconds / CALM_CHORD_SECONDS) % CATHEDRAL_CHORDS.length],
    levels: {
      pedal: 0.6 + 0.15 * breath, organ: 0.42 + 0.2 * breath, choir: 0.4 + 0.25 * breath,
      glass: 0.05, vowel: 0.3 + 0.3 * breath, open: 0.3 + 0.2 * breath,
    },
  };
}

/** From the peak on: the swell dies down, and the cathedral's chords turn slowly for as long as the viewer stays. */
const EASE = Object.freeze([[10, 0], [22, 1]]); // seconds of rest over which the swell dies down
export function restMoment(time, seconds) {
  const { levels } = titleMoment(time);
  const calm = calmMoment(seconds + CALM_CHORD_SECONDS * 2); // the peak is on the third chord
  const eased = readTrack(EASE, seconds);
  return { chord: calm.chord, levels: Object.fromEntries(Object.entries(levels).map(([part, level]) => [part, level + (calm.levels[part] - level) * eased])) };
}

/** How far through the dive the chord opens. */
export const LANDING = 0.72;

/** Begin: the held chord gathers on the way down and opens into D at the ship. */
export const GATHER = chord([26, 38], [45, 52, 57, 62, 64], [64, 69, 74, 76]);
export const ARRIVE = chord([26, 38], [50, 57, 62, 66], [62, 69, 74, 78]);
const FULL = Object.freeze({ pedal: 1.2, organ: 1, choir: 1.1, glass: 0, vowel: 1, open: 1 });
/** @param from the levels when Begin was pressed @param strength 0 to 1, less for the quiet fade of reduced motion */
export function swellMoment(fraction, from, strength = 1) {
  const t = Math.min(1, Math.max(0, fraction));
  const rise = t * t * (3 - 2 * t);
  return {
    chord: t < LANDING ? GATHER : ARRIVE,
    levels: Object.fromEntries(Object.entries(FULL).map(([part, full]) => [part, from[part] + (full * strength - from[part]) * rise])),
  };
}

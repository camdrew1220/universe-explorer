// The Cathedral's music: the title's organ and choir, heard again inside the galaxy. It
// grows as the ship nears the middle, and its four chords turn more slowly than on the title.

import { CATHEDRAL_CHORDS } from './title-score.js';
import { createTitleMusic } from './title-music.js';

export const REGION_CHORD_SECONDS = 13;
const ARRIVE_SECONDS = 9; // to rise from silence
const LOUDNESS = 0.62; // of the title's: this is a place to stay in

const mix = (from, to, share) => from + (to - from) * share;

/** How deep into a region, 0 at three radii out to 1 at its middle. */
export const depthInto = (km, radiusKm) => Math.min(1, Math.max(0, 1 - km / radiusKm / 3));

/** The music for one moment inside. @param depth from depthInto. @returns {{chord, levels}} as in title-score.js */
export function cathedralMoment(seconds, depth) {
  const turn = REGION_CHORD_SECONDS * CATHEDRAL_CHORDS.length;
  const breath = 0.5 - 0.5 * Math.cos((2 * Math.PI * seconds) / turn);
  const rise = Math.min(1, seconds / ARRIVE_SECONDS);
  const full = LOUDNESS * rise * rise * (3 - 2 * rise);
  return {
    chord: CATHEDRAL_CHORDS[Math.floor(seconds / REGION_CHORD_SECONDS) % CATHEDRAL_CHORDS.length],
    levels: {
      pedal: full * (mix(0.45, 0.95, depth) + 0.12 * breath),
      organ: full * (mix(0.3, 0.8, depth) + 0.18 * breath),
      choir: full * (mix(0.45, 0.85, depth) + 0.2 * breath),
      glass: full * 0.1,
      vowel: mix(0.1, 0.75, depth) + 0.2 * breath,
      open: mix(0.2, 0.6, depth) + 0.15 * breath,
    },
  };
}

export function createCathedralMusic(context, destination) {
  const music = createTitleMusic(context, destination);
  const start = context.currentTime;
  return {
    follow(depth) { music.follow(cathedralMoment(context.currentTime - start, depth), 1.6); },
    finish: () => music.finish(7),
  };
}

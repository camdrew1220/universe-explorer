// What the music plays, with no Web Audio here so Node can test it. Slow
// chords wander through one scale, and each region has its own scale and root.

import { LEFT_GALAXY_LY } from '../core/navigation.js';

const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const PENTATONIC = [0, 2, 4, 7, 9, 12, 14]; // seven steps like the others; no two of its notes clash

/**
 * `root` is a MIDI note. `brightness` 0 to 1 opens the filter. Optional, for places among
 * the stars: `glass` adds high, slowly shimmering tones and `depth` a low beating drone (both
 * 0 to 1), `slow` stretches the chords, and `bells` is how often one rings, where 1 is usual.
 * `beat` is how many times a second the drone throbs. `voice` is 'strings' (usual), 'organ' or
 * 'pure'. `embers` (0 to 1) lets each chord sink while it lasts. `voicing` picks other steps of
 * the scale. `sparse: { notes, silence, level }` plays no chords at all, only that many single
 * notes ([fewest, most]) and then that many seconds of nothing. `ease` is how slowly it takes over.
 */
export const MOODS = Object.freeze({
  sun: { root: 40, scale: LYDIAN, brightness: 1 },
  mercury: { root: 38, scale: DORIAN, brightness: 0.7 },
  venus: { root: 41, scale: LYDIAN, brightness: 0.65 },
  earth: { root: 38, scale: MAJOR, brightness: 0.75 },
  mars: { root: 40, scale: DORIAN, brightness: 0.6 },
  ceres: { root: 43, scale: DORIAN, brightness: 0.45 },
  jupiter: { root: 36, scale: MAJOR, brightness: 0.55 },
  saturn: { root: 41, scale: LYDIAN, brightness: 0.6 },
  uranus: { root: 42, scale: DORIAN, brightness: 0.4 },
  neptune: { root: 37, scale: MINOR, brightness: 0.35 },
  pluto: { root: 35, scale: MINOR, brightness: 0.3 },
  deep: { root: 38, scale: MINOR, brightness: 0.25 },
  // Beyond the solar system
  between: { root: 33, scale: DORIAN, brightness: 0.22, slow: 1.3, bells: 0.45, glass: 0.15 },
  'blue-star': { root: 43, scale: LYDIAN, brightness: 0.85, glass: 0.3 },
  'sun-like': { root: 38, scale: MAJOR, brightness: 0.7 },
  'red-star': { root: 36, scale: DORIAN, brightness: 0.4, depth: 0.35 },
  cluster: { root: 43, scale: LYDIAN, brightness: 0.5, glass: 0.6, bells: 2.2 },
  nebula: { root: 40, scale: LYDIAN, brightness: 0.62, glass: 0.8, slow: 1.25, bells: 1.4 },
  wreck: { root: 37, scale: MINOR, brightness: 0.5, glass: 0.45, depth: 0.5 },
  center: { root: 34, scale: PHRYGIAN, brightness: 0.28, depth: 1, slow: 1.4, bells: 0.4 },
  galaxy: { root: 36, scale: MAJOR, brightness: 0.55, glass: 0.5, depth: 0.4, slow: 1.5, bells: 0.7 },
  imagined: { root: 39, scale: LYDIAN, brightness: 0.5, glass: 1, slow: 1.4, bells: 1.2 },
  // Beyond our galaxy
  void: { root: 38, scale: DORIAN, brightness: 0.2, voice: 'pure', bells: 0, sparse: { notes: [2, 3], silence: [5, 11], level: 0.055 }, ease: 5 },
  tempest: { root: 35, scale: PHRYGIAN, brightness: 0.4, depth: 1, beat: 1.1, bells: 0.35, slow: 0.95 },
  duel: { root: 33, scale: PHRYGIAN, brightness: 0.3, depth: 1.25, beat: 1.9, bells: 0.15, slow: 0.95 },
  hearth: { root: 36, scale: MAJOR, brightness: 0.3, voice: 'organ', embers: 0.6, depth: 0.25, bells: 0.12, slow: 1.5 },
  // Root, fifth, ninth, seventh and ninth: with no third, the chord never settles.
  drifter: { root: 41, scale: LYDIAN, brightness: 0.3, voice: 'pure', glass: 1.3, bells: 1.3, slow: 1.5, voicing: [0, 4, 8, 13, 15] },
  // The edge of everything we can see: one or two notes, then silence.
  edge: { root: 38, scale: PENTATONIC, brightness: 0.16, voice: 'pure', bells: 0, sparse: { notes: [1, 2], silence: [9, 20], level: 0.04 }, ease: 9 },
});

/** Mood for the nearest planet, or 'deep' when it is over 200 radii away. */
export function moodFor(planetId, altitudeKm, radiusKm) {
  if (altitudeKm > radiusKm * 200) return MOODS.deep;
  return MOODS[planetId] ?? MOODS.deep;
}

const CENTER_LY = 1500; // the crowded middle of the galaxy
const REGION_MOODS = Object.freeze({ // Imagined regions and galaxies with music of their own
  cathedral: 'cathedral', tempest: 'tempest', duel: 'duel', hearth: 'hearth', domes: 'hearth', 'pale-drifter': 'drifter', 'beneath-the-bell': 'drifter',
});
const WRECKS = ['crab-nebula', 'crab-pulsar'];

/**
 * The name of the music for a place beyond the solar system. 'cathedral' has no mood: it is
 * played by the title's instruments (see region.js).
 * @param here from currentPlace, @param centerLy light-years from the center of the galaxy
 */
export function moodAmongStars({ body, near }, centerLy) {
  if (body.group === 'edge') return near ? 'edge' : 'void';
  if (!near) return centerLy < CENTER_LY ? 'center' : centerLy > LEFT_GALAXY_LY ? 'void' : 'between';
  if (REGION_MOODS[body.id]) return REGION_MOODS[body.id];
  if (body.group === 'imagined') return 'imagined';
  if (WRECKS.includes(body.id)) return 'wreck';
  if (body.kind === 'black-hole') return 'center';
  if (body.kind === 'star' && body.star) return body.star.kelvin > 7500 ? 'blue-star' : body.star.kelvin > 4500 ? 'sun-like' : 'red-star';
  return { planet: 'red-star', star: 'sun-like', nebula: 'nebula', region: 'nebula', cluster: 'cluster', galaxy: 'galaxy', 'neutron-star': 'wreck' }[body.kind] ?? 'between';
}

/** How long a note takes to fade once it is let go. */
export const FADE_SECONDS = 9;

export const frequency = (note) => 440 * 2 ** ((note - 69) / 12);

/** The scale carried on past one octave, so step 7 is the root an octave up. */
export const scaleNote = ({ root, scale }, step) =>
  root + 12 * Math.floor(step / 7) + scale[((step % 7) + 7) % 7];

// Steps above the root. Most sit above 150 Hz, where laptop speakers can play them.
const VOICING = [0, 7, 11, 16, 20]; // root, octave, fifth, third, seventh
const BELLS = [18, 21, 23, 25];
const ROOT_MOVES = [0, 3, 5, 1, 4]; // steps of the scale that sit well after each other

const SPARSE_STEPS = [7, 8, 9, 11, 12, 14, 15, 16, 18, 20]; // for single notes, all within reach of small speakers

/** @param firstMove set to 0 to open on the home chord */
export function createScore(random = Math.random, firstMove = null) {
  let last = -1;
  let heard = []; // the last few single notes, so that none comes back soon
  /** A few single notes, never in a fixed order or rhythm, and then silence. */
  function single(mood) {
    const { notes: [fewest, most], silence: [shortest, longest] } = mood.sparse;
    const count = fewest + Math.floor(random() * (most - fewest + 1));
    const starts = [];
    const notes = [];
    for (let i = 0, at = 0; i < count; i++, at += 3.5 + random() * 5) {
      const fresh = SPARSE_STEPS.map((step) => scaleNote(mood, step)).filter((note) => !heard.includes(note));
      notes.push(fresh[Math.floor(random() * fresh.length)]);
      heard = [...heard, notes.at(-1)].slice(-3);
      starts.push(at);
    }
    const holds = notes.map(() => 7 + random() * 6);
    const sounding = Math.max(...holds.map((hold, i) => starts[i] + hold));
    return { seconds: sounding + FADE_SECONDS + shortest + random() * (longest - shortest), notes, starts, holds, bells: [] };
  }
  return {
    /**
     * `starts` and `holds` say when each note begins and how long it is held, in seconds.
     * @returns {{seconds, notes: number[], starts: number[], holds: number[], bells: {after, note, strength}[]}}
     */
    next(mood) {
      if (mood.sparse) return single(mood);
      let move;
      if (last < 0 && firstMove !== null) move = firstMove;
      else do move = ROOT_MOVES[Math.floor(random() * ROOT_MOVES.length)]; while (move === last);
      last = move;
      const { slow = 1, bells: often = 1, voicing = VOICING } = mood;
      const seconds = (16 + random() * 8) * slow;
      const notes = voicing.map((step) => scaleNote(mood, move + step));
      const starts = notes.map((_, i) => i * 0.7);
      const bells = [];
      for (let after = 2 + random() * 5; often > 0 && after < seconds - 1; after += (2.5 + random() * 6) / often) {
        const step = move + BELLS[Math.floor(random() * BELLS.length)];
        bells.push({ after, note: scaleNote(mood, step), strength: 0.4 + random() * 0.6 });
      }
      return { seconds, notes, starts, holds: starts.map((at) => seconds - at), bells };
    },
  };
}

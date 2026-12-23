// What the music plays, with no Web Audio here so Node can test it. Slow
// chords wander through one scale, and each region has its own scale and root.

const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];

/**
 * `root` is a MIDI note. `brightness` 0 to 1 opens the filter. Optional, for places among
 * the stars: `glass` adds high, slowly shimmering tones and `depth` a low beating drone (both
 * 0 to 1), `slow` stretches the chords, and `bells` is how often one rings, where 1 is usual.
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
});

/** Mood for the nearest planet, or 'deep' when it is over 200 radii away. */
export function moodFor(planetId, altitudeKm, radiusKm) {
  if (altitudeKm > radiusKm * 200) return MOODS.deep;
  return MOODS[planetId] ?? MOODS.deep;
}

const CENTER_LY = 1500; // the crowded middle of the galaxy
const REGION_MOODS = Object.freeze({ cathedral: 'cathedral' }); // Imagined regions with music of their own
const WRECKS = ['crab-nebula', 'crab-pulsar'];

/**
 * The name of the music for a place beyond the solar system. 'cathedral' has no mood: it is
 * played by the title's instruments (see region.js).
 * @param here from currentPlace, @param centerLy light-years from the center of the galaxy
 */
export function moodAmongStars({ body, near }, centerLy) {
  if (!near) return centerLy < CENTER_LY ? 'center' : 'between';
  if (REGION_MOODS[body.id]) return REGION_MOODS[body.id];
  if (body.group === 'imagined') return 'imagined';
  if (WRECKS.includes(body.id)) return 'wreck';
  if (body.kind === 'black-hole') return 'center';
  if (body.kind === 'star' && body.star) return body.star.kelvin > 7500 ? 'blue-star' : body.star.kelvin > 4500 ? 'sun-like' : 'red-star';
  return { planet: 'red-star', star: 'sun-like', nebula: 'nebula', region: 'nebula', cluster: 'cluster', galaxy: 'galaxy', 'neutron-star': 'wreck' }[body.kind] ?? 'between';
}

export const frequency = (note) => 440 * 2 ** ((note - 69) / 12);

/** The scale carried on past one octave, so step 7 is the root an octave up. */
export const scaleNote = ({ root, scale }, step) =>
  root + 12 * Math.floor(step / 7) + scale[((step % 7) + 7) % 7];

// Steps above the root. Most sit above 150 Hz, where laptop speakers can play them.
const VOICING = [0, 7, 11, 16, 20]; // root, octave, fifth, third, seventh
const BELLS = [18, 21, 23, 25];
const ROOT_MOVES = [0, 3, 5, 1, 4]; // steps of the scale that sit well after each other

/** @param firstMove set to 0 to open on the home chord */
export function createScore(random = Math.random, firstMove = null) {
  let last = -1;
  return {
    /** @returns {{seconds, notes: number[], bells: {after, note, strength}[]}} */
    next(mood) {
      let move;
      if (last < 0 && firstMove !== null) move = firstMove;
      else do move = ROOT_MOVES[Math.floor(random() * ROOT_MOVES.length)]; while (move === last);
      last = move;
      const { slow = 1, bells: often = 1 } = mood;
      const seconds = (16 + random() * 8) * slow;
      const notes = VOICING.map((step) => scaleNote(mood, move + step));
      const bells = [];
      for (let after = 2 + random() * 5; after < seconds - 1; after += (2.5 + random() * 6) / often) {
        const step = move + BELLS[Math.floor(random() * BELLS.length)];
        bells.push({ after, note: scaleNote(mood, step), strength: 0.4 + random() * 0.6 });
      }
      return { seconds, notes, bells };
    },
  };
}

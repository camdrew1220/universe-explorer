// What the music plays, with no Web Audio here so Node can test it. Slow
// chords wander through one scale, and each region has its own scale and root.

const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

/** `root` is a MIDI note. `brightness` 0 to 1 opens the filter. */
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
});

/** Mood for the nearest planet, or 'deep' when it is over 200 radii away. */
export function moodFor(planetId, altitudeKm, radiusKm) {
  if (altitudeKm > radiusKm * 200) return MOODS.deep;
  return MOODS[planetId] ?? MOODS.deep;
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
      const seconds = 16 + random() * 8;
      const notes = VOICING.map((step) => scaleNote(mood, move + step));
      const bells = [];
      for (let after = 2 + random() * 5; after < seconds - 1; after += 2.5 + random() * 6) {
        const step = move + BELLS[Math.floor(random() * BELLS.length)];
        bells.push({ after, note: scaleNote(mood, step), strength: 0.4 + random() * 0.6 });
      }
      return { seconds, notes, bells };
    },
  };
}

// The words, the song and the lost ships. VOYAGE.md has the reasons.

/** Lines from Tennyson's "Ulysses" (1842). Each is shown once. */
export const LINES = Object.freeze({
  waking: ['How dull it is to pause, to make an end,', 'To rust unburnish’d, not to shine in use!'],
  growth: ['I am a part of all that I have met.'],
  dormant: ['every hour is saved', 'From that eternal silence'],
  garden: ['The lights begin to twinkle from the rocks'],
  star: ['To follow knowledge like a sinking star,', 'Beyond the utmost bound of human thought.'],
  end: ['’Tis not too late to seek a newer world.'],
});

/** A few words that teach a control the first time it is needed: [key, what it does]. */
export const LESSONS = Object.freeze({
  fly: ['W', 'hold to push'],
  steer: ['mouse', 'or arrows to turn'],
  give: ['Space', 'hold to give light'],
  slow: ['S', 'hold near an arch to stop and rest'],
  wake: ['Space', 'hold to give it light'],
  flowers: ['✿', 'wake the flowers in the ice, and it can wake'],
  strengthen: ['Space', 'hold to grow'],
  pick: ['Space', 'tap to pick another part, hold to grow it'],
  burst: ['Shift', 'burst'],
  pulse: ['E', 'send out a wave: whatever still sleeps will glow'],
  seek: ['E', 'see what still sleeps'],
  found: ['✿', 'a hidden flower: wake it, and a part of you grows'],
  gift: ['S', 'stop beside the flower to grow a part'],
});

/** Shown each time I come into an area. */
export const AREAS = Object.freeze({ husk: 'The Shell', ring: 'The Ringed World', storm: 'The Storm Giant', moon: 'The Dark Moon', star: 'The Dying Star' });

/** Shown on black when the chapter is over. */
export const OVER = 'End of Chapter 1';

/** The keys, for whoever comes back and has forgotten: [key, what it does, the part it needs]. In the pause menu. */
export const KEYS = Object.freeze([
  ['Mouse', 'turn (or the arrows)'], ['W', 'fly (or the mouse button)'], ['S', 'slow down, and rest near an arch'],
  ['Space', 'give light'], ['Shift', 'burst', 'roots'], ['E', 'send out a wave', 'blossoms'],
]);

/** What each part does: [its name, what one more level gives, what the first one gives]. Never a number. */
export const PARTS_DO = Object.freeze({
  roots: ['Roots', 'fly faster, burst farther', 'fly faster, and burst'],
  leaves: ['Leaves', 'hold more light', 'hold more light'],
  shield: ['Shield', 'lose less light to storms and heat', 'lose less light to storms and heat'],
  blossoms: ['Flowers', 'your wave reaches farther', 'send out a wave that finds what sleeps'],
});

/** Shown for as long as the ship rests: [while light flows in, when it is full, the key that ends it, what that does]. */
export const RESTING = Object.freeze(['Resting. Light is flowing in.', 'Resting. Full of light.', 'W', 'fly on']);

/** What every lost ship hums: [MIDI note, beats]. It stops too soon, on purpose. Read VOYAGE.md before touching it. */
export const HUM = Object.freeze([[62, 1], [69, 1], [71, 0.5], [69, 0.5], [66, 1], [67, 1], [64, 1], [73, 3]]);
export const HUM_BEAT_SECONDS = 1;

/** The names of the ships I meet, small under each when it is met and when it returns. Nothing else is ever said about them. */
export const NAMES = Object.freeze({
  held: 'The One Who Held On', turned: 'The One Who Turned Back', small: 'The Small One', leave: 'The Last to Leave', slept: 'The Two Who Slept',
  twins: 'The Two Together', know: 'The One Who Wanted to Know', stayed: 'The One Who Stayed',
});

/** The part of the sky with no stars in it. Every lost ship faces it. */
export const DARK = Object.freeze({ x: 0, y: 0, z: 1 });

/** Blossom colors, linear RGB. A star has the color of the ship it was. */
export const BLOSSOMS = Object.freeze({
  mine: [1, 0.52, 0.24],
  husk: [0.55, 0.75, 1], // the great ship that carried me
  ring: [1, 0.76, 0.2], // never became a star
  storm: [0.72, 0.5, 1],
  sheltered: [1, 0.5, 0.72], // the one it turned back for
  moon: [0.4, 0.95, 0.8],
  star: [1, 0.3, 0.13], // the Sinking Star was this one
  seeds: [1, 0.88, 0.66], // the two that slept, and two of my flowers after the Dark Moon
  // Chapter 2
  blue: [0.3, 0.52, 1], // the strong one of the Twins
  green: [0.55, 1, 0.3], // the small one
  know: [0.8, 0.88, 1], // silver
  others: [1, 0.8, 0.6], // strangers
});

// The words, the song and the lost ships. VOYAGE.md has the reasons.

/** Lines from Tennyson's "Ulysses" (1842). Each is shown once. */
export const LINES = Object.freeze({
  waking: ['How dull it is to pause, to make an end,', 'To rust unburnish’d, not to shine in use!'],
  growth: ['I am a part of all that I have met.'],
  dormant: ['every hour is saved', 'From that eternal silence'],
  garden: ['The lights begin to twinkle from the rocks'],
  star: ['To follow knowledge like a sinking star,', 'Beyond the utmost bound of human thought.'],
  end: ['’Tis not too late to seek a newer world.'],
  // Chapter 2
  shore: ['There lies the port; the vessel puffs her sail:', 'There gloom the dark, broad seas.'],
  nursery: ['Souls that have toil’d, and wrought, and thought with me'],
  twins: ['both with those', 'That loved me, and alone'],
  slow: ['whose margin fades', 'For ever and for ever when I move.'],
  stay: ['Made weak by time and fate, but strong in will'],
  are: ['that which we are, we are;'],
  leave: ['for my purpose holds', 'To sail beyond the sunset, and the baths', 'Of all the western stars, until I die.'],
  // Chapter 3
  deep: ['the deep', 'Moans round with many voices'],
  noble: ['Some work of noble note, may yet be done'],
  taken: ['Tho’ much is taken, much abides'],
  yield: ['To strive, to seek, to find, and not to yield.'],
});

/** A few words that teach a control the first time it is needed: [key, what it does]. */
export const LESSONS = Object.freeze({
  fly: ['W', 'hold to push'],
  steer: ['mouse', 'or arrows to turn'],
  give: ['Space', 'hold to give light'],
  slow: ['S', 'hold near an arch to stop and rest'],
  stop: ['S', 'hold to stop at the arch: a part of you can grow here'],
  wake: ['Space', 'hold to give it light'],
  flowers: ['✿', 'wake the flowers in the ice, and it can wake'],
  strengthen: ['Space', 'hold to grow'],
  pick: ['Space', 'tap to pick another part, hold to grow it'],
  burst: ['Shift', 'burst'],
  pulse: ['E', 'send out a wave: whatever still sleeps will glow'],
  seek: ['E', 'see what still sleeps'],
  found: ['✿', 'a hidden flower: wake it, and a part of you grows'],
  gift: ['S', 'stop beside the flower to grow a part'],
  aside: ['✦', 'a light at the edge of the picture: turn that way to go on'],
  race: ['W', 'the storm closes in behind you: race to the next arch'],
  skim: ['✦', 'fly close along the clouds, and they carry you faster'],
  caught: ['✦', 'it caught you, and nothing is lost: go again'],
  through: ['✦', 'only the canyon leads here: go to the arch where your light flew'],
  bend: ['Space', 'hold beside the shining glass, and turn: its light goes where you look'],
  onward: ['✦', 'send the light on, from glass to glass, until it reaches the garden'],
  last: ['✦', 'the garden is in sight from here: turn the light to it'],
  astray: ['✦', 'look for another great piece of black glass, and hold the light on it'],
  dark: ['✦', 'only the light of the star stays there: bring it, from glass to glass'],
  // Chapter 2
  sail: ['☼', 'the star behind you fills your leaves: keep it at your back, and its light carries you'],
  into: ['☼', 'you fly into its light, and it slows you: turn away from the star'],
  lights: ['✦', 'two small ships of light wait before the stars: fly to them, and give them light'],
  follow: ['✦', 'they lead the way: follow them, and stay close'],
  behind: ['✦', 'they wait for you: turn toward the light at the edge'],
  slowly: ['◌', 'near the black hole your time runs slower: outside, whole ages fly by'],
  edge: ['✦', 'a ship has stayed here all that time: fly to it, and give it light'],
  ages: ['✧', 'moments for you were ages out here: those stars have burned out'],
  swing: ['☼', 'fly close around a star, and it flings you on'],
  dead: ['✦', 'this star has burned out: fly close, and give it light'],
  ride: ['☼', 'its light swings through the dark: fly into it, and keep turning to stay inside'],
  calm: ['☼', 'the beam waits for you: turn back into its light'],
  cross: ['☼', 'another star has caught fire: where the two beams cross, change to the other'],
  seeds: ['✦', 'seeds sleep in the cold behind the pillars: find one, and give it light'],
  catch: ['✦', 'it is awake, and wants to play: chase it around the pillars, and catch it'],
  bring: ['✦', 'they all follow you: bring them to the pink star'],
  gates: ['◌', 'each ring of torn light has one opening: fly to it, and dive through'],
  climb: ['☼', 'the black hole holds you: fly once all the way around it, and it flings you out'],
  heartbeat: ['♥', 'something still lives in this dust: follow its heartbeat'],
  roots: ['Space', 'stay still beside the tip of a great root, and press with each heartbeat'],
  listen: ['✦', 'their places hum the song: stand back, see them all, and watch the order'],
  repeat: ['Space', 'your turn: point at each place in the same order, and press'],
  slip: ['✦', 'not that one: watch once more'],
  place: ['✦', 'a place is waiting: fly to the ring, and give it light'],
  turn: ['W', 'sail on, past them, into the dark'],
  // Chapter 3. Each that gives something away says plainly what.
  drinks: ['✦', 'out here the dark drinks your light: stay where a lantern shines'],
  petals: ['✦', 'pale petals lie in the dark: follow them'],
  thread: ['✦', 'a thread ties you to the nearest lantern: where it breaks, its light ends'],
  'plant-held': ['Space', 'hold to give away the flower of The One Who Held On: it stays here as a lantern'],
  'plant-turned': ['Space', 'farther on, give away the flower of The One Who Turned Back'],
  'plant-small': ['Space', 'give away the flower of The Small One'],
  'plant-slept': ['Space', 'give away the pale flowers of The Two Who Slept'],
  'plant-know': ['Space', 'give away the flower of The One Who Wanted to Know'],
  'plant-twins': ['Space', 'give away the flowers of The Two Together'],
  'plant-stayed': ['Space', 'give away the last flower, of The Last to Leave. Your wave (E) goes with it.'],
  near: ['✦', 'too close to another lantern: fly a little farther'],
  takeBack: ['Space', 'beside a lantern, hold to take its flower back'],
  gap: ['Space', 'the path does not reach the last petal: beside a lantern, hold to take its flower back, and place it better'],
  petal: ['Space', 'the path is whole: give light to the last petal'],
  stone: ['Space', 'a stone of ice will fall: wait in the ring on its way, and hold to open your shield'],
  missed: ['✦', 'it burned up in the sky, and no harm is done: another one comes'],
  veil: ['Space', 'hold to give this world your shield for good. You will not have it again.'],
  window: ['Space', 'an old, small husk looks down on the world: give it light'],
  tie: ['Space', 'hold beside a group of seeds to give away a root. Some of your speed goes with it.'],
  loop: ['W', 'your root follows you as a thread: fly once around the seeds, and back to its knot'],
  loose: ['✦', 'the thread came loose, and nothing is lost: tie it again'],
  hollow: ['Space', 'one place in the ring is empty: give it light'],
  middle: ['✦', 'the light ahead no longer moves away: fly to it'],
});

/** These belong to the place I am in, so they don't wait for words that are still there. Those come back after them. */
export const PRESSING = Object.freeze(['stop', 'race', 'skim', 'caught', 'through', 'bend', 'onward', 'last', 'astray', 'dark', 'into', 'lights', 'follow', 'behind', 'slowly', 'edge', 'ages', 'dead', 'ride', 'calm', 'cross', 'seeds', 'catch', 'bring', 'gates', 'climb', 'heartbeat', 'roots', 'listen', 'repeat', 'slip', 'place',
  'drinks', 'near', 'gap', 'petal', 'stone', 'missed', 'veil', 'window', 'tie', 'loop', 'loose', 'hollow', 'middle']);

/** Shown each time I come into an area. */
export const AREAS = Object.freeze({ husk: 'The Shell', ring: 'The Ringed World', storm: 'The Storm Giant', moon: 'The Dark Moon', star: 'The Dying Star',
  shore: 'The Dead Shore', nursery: 'The Nursery', twins: 'The Twins', slow: 'The Edge of Time', stay: 'The Dust', center: 'The Center',
  crossing: 'The Crossing', first: 'The First Husk', silent: 'The Silent Galaxy' });

/** Shown on black when a chapter is over. */
export const OVER = Object.freeze({ 1: 'End of Chapter 1', 2: 'End of Chapter 2', 3: '' });
/** At the very end, while the new seed flies: the title, and a very short credit. */
export const TITLE = Object.freeze({ name: 'Voyage', credits: ['Created by Cameron', 'With lines from Ulysses by Alfred, Lord Tennyson, 1842'] });
/** The choice of a chapter: its name, and what stands under it when it is new, begun or finished. */
export const CHAPTERS = Object.freeze({ 1: 'Chapter 1', 2: 'Chapter 2', 3: 'Chapter 3', begin: 'Begin', on: 'Go on', again: 'Play again' });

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
  whole: ['Fully grown', 'with the light it gave you', 'with the light it gave you'],
  blossoms: ['Flowers', 'your wave reaches farther', 'send out a wave that finds what sleeps'],
});

/** Shown for as long as the ship rests: [while light flows in, when it is full, the key that ends it, what that does]. */
export const RESTING = Object.freeze(['Resting. Light is flowing in.', 'Resting. Full of light.', 'W', 'fly on']);
/** Under it, where an arch has no part to offer: why. */
export const NOTHING_TO_GROW = Object.freeze({ grown: 'Every part of you is fully grown, so there is nothing to pick here.', used: 'A part of you has grown at this arch already. The next arch can do more.' });

/** What every lost ship hums: [MIDI note, beats]. It stops too soon, on purpose. Read VOYAGE.md before touching it. */
export const HUM = Object.freeze([[62, 1], [69, 1], [71, 0.5], [69, 0.5], [66, 1], [67, 1], [64, 1], [73, 3]]);
export const HUM_BEAT_SECONDS = 1;

/** The names of the ships I meet, small under each when it is met and when it returns. Nothing else is ever said about them. */
export const NAMES = Object.freeze({
  held: 'The One Who Held On', turned: 'The One Who Turned Back', small: 'The Small One', leave: 'The Last to Leave', slept: 'The Two Who Slept',
  twins: 'The Two Together', know: 'The One Who Wanted to Know', stayed: 'The Last to Leave', // the same ship, ages later
  first: 'The First One', carried: 'The One Who Carried Me',
});
/** What each says, once its scene has shown it, and only then. It never says what became of anybody. */
export const VOICES = Object.freeze({
  held: 'I thought if I kept my light, I would last.', turned: 'It was so small. I couldn’t leave it.', leave: 'I’ll come back for you.',
  small: 'Someone sheltered me once. Now it’s my turn.', twins: 'Not without you.', know: 'I wanted to see how it ends.', stayed: 'Thank you for carrying them.',
  carried: 'I could only carry one.',
  flowers: 'Those flowers…', // the same ship, as it recognizes the two on me
});

/**
 * The Memories page. `ships`: where each stands on it (percent; `tall` in a window that is higher than wide), and its scenes: [id, what the
 * scene is called, whose words end it]. `links`: whose stories connect, from the one that gave. At the end of Chapter 2 all of them are linked
 * to the empty place in the middle.
 */
export const MEMORIES = Object.freeze({
  ships: {
    held: { at: [12, 39], tall: [25, 17], color: 'ring', scenes: [['ring-lost', 'in the ice', 'held']] },
    turned: { at: [32, 23], tall: [74, 14], color: 'storm', scenes: [['storm-lost', 'in the storm', 'turned']] },
    small: { at: [50, 38], tall: [58, 30], color: 'sheltered', scenes: [['storm-lost', 'in the storm'], ['nursery-star', 'today, a star', 'small']] },
    leave: { at: [69, 23], tall: [28, 40], color: 'moon', becomes: 'stayed', scenes: [['moon-garden', 'on the Dark Moon', 'leave'], ['stay-ship', 'today, in the dust', 'stayed']] },
    slept: { at: [88, 39], tall: [76, 47], color: 'seeds', scenes: [['moon-garden', 'on the Dark Moon']] },
    twins: { at: [26, 60], tall: [24, 63], color: 'green', scenes: [['twins-memory', 'two stars', 'twins']] },
    know: { at: [74, 60], tall: [76, 67], color: 'know', scenes: [['slow-ship', 'at the black hole', 'know']] },
    first: { at: [12, 82], tall: [14, 79], color: 'first', later: true, scenes: [['first-ship', 'leaving its world']] },
    carried: { at: [88, 83], tall: [86, 80], color: 'husk', later: true, scenes: [['last-petal', 'crossing the dark'], ['hollow', 'among the seeds', 'carried']] },
  },
  links: [['turned', 'small'], ['leave', 'slept'], ['carried', 'all']],
  all: { at: [50, 65], tall: [50, 55], scenes: [['center-heart', 'together'], ['ending', 'the end']] },
});

/** In which chapter each scene is played; the rest are of Chapter 1. */
export const CHAPTER_OF = Object.freeze({ 'nursery-star': 2, 'twins-memory': 2, 'slow-ship': 2, 'stay-ship': 2, 'center-heart': 2, 'last-petal': 3, 'first-ship': 3, hollow: 3, ending: 3 });

/** The part of the sky with no stars in it. Every lost ship faces it. */
export const DARK = Object.freeze({ x: 0, y: 0, z: 1 });

/** Blossom colors, linear RGB. A star has the color of the ship it was. */
export const BLOSSOMS = Object.freeze({
  mine: [1, 0.52, 0.24],
  husk: [0.62, 0.9, 1], // the great ship that carried me: pale ice blue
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
  first: [0.9, 0.97, 1], // Chapter 3: the first of all
  others: [1, 0.8, 0.6], // strangers
});

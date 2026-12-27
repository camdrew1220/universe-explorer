// Every number that decides how Voyage feels. Change them here and nowhere else.
//
// Distances are in meters and times in seconds. "Light" runs from 0 to the ship's
// capacity, which is 100 before any leaves grow. Lists are by level: [none, 1, 2, 3].

export const TUNING = {
  /** Steering and thrust. */
  flight: {
    topSpeed: [52, 64, 71, 78], // by roots
    speedUp: 0.95, // how quickly it reaches top speed: 1 is about a second to two thirds of it
    glide: 0.3, // how quickly it slows down when no key is held; smaller glides farther
    brake: 2.6, // the same, while holding S: about a second to a stop
    brakeEase: 6, // how quickly roots and leaves open to catch the air
    grip: 2.1, // how quickly the path follows the nose in a turn; smaller slides wider
    yawRate: 1.5, // radians a second at full steering
    pitchRate: 1.2,
    turnEase: 0.16, // seconds until steering takes hold: the ship's weight in a turn
    maxPitch: 1.32, // never quite straight up or down, so nobody gets lost
    bank: 0.85, // how far it leans into a full turn, in radians
    bankEase: 0.32,
    giveSpeed: 0.45, // share of top speed while giving: it leans into the gift
    weakSpeed: 0.72, // share of top speed as the last light goes
    bounce: 0.35, // share of speed kept when it bumps into something
  },

  /** The short push that comes with roots. */
  burst: {
    speed: [0, 2.0, 2.2, 2.4], // times top speed
    seconds: [0, 0.75, 0.95, 1.15],
    rest: 1.5, // before the next one
    cost: 4,
  },

  /** Mouse steering: how far from the middle of the screen, as a share of its smaller side. */
  mouse: { still: 0.05, full: 0.4, curve: 1.35 },

  light: {
    capacity: [100, 130, 160, 190], // by leaves
    atWaking: 34,
    drain: 0.34, // always, away from light
    thrustDrain: 0.26, // extra while thrusting
    bumpCost: 2.5,
    low: 0.32, // share of capacity where the ship begins to fade
    afterDormant: 0.72, // share of capacity when it wakes again
    mote: 4, // one drifting spark
    moteReach: 34, // sparks closer than this come to the ship
    moteReturns: 75, // seconds until a gathered spark is back
    farOut: 7600, // beyond this it is cold
    farDrain: 5,
  },

  /** Holding the one key. */
  give: {
    beats: 1.1, // heartbeats a second while light flows
    slow: 7, // light a second as it begins
    fast: 21, // and once it flows
    swell: 1.3, // seconds between the two
    fadeOut: 0.35, // seconds the stream takes to stop
    intoNothing: 5, // light a second when there is nobody to give to
    lineUp: 0.15, // how far to the side something may be and still be chosen; -1 is behind
  },

  /** What each thing needs, how near the ship must be, and what it gives back a second. */
  things: {
    shelter: { needs: 14, range: 125, returns: 24, glow: 135 },
    blossom: { needs: 9, range: 75, returns: 7, glow: 85 },
    lamp: { needs: 11, range: 80, returns: 0, glow: 150 },
    lost: { needs: 22, range: 175, returns: 3, glow: 110 },
    garden: { needs: 30, range: 115, returns: 12, glow: 170 },
    seed: { needs: 12, range: 70, returns: 0, glow: 60 },
    star: { needs: 96, range: 1290, returns: 0, glow: 0 },
  },

  rest: {
    radius: 100, // how near an arch counts as resting
    speed: 16, // slower than this
    brakeSpeed: 48, // or slower than this while holding S
    again: 1.5, // seconds after leaving in which only S rests again
    settle: 1.5, // how quickly the ship comes to a stop there, wherever it is; nothing pulls or turns it
    tap: 0.28, // Give let go sooner than this picks another part to grow instead
    before: 58, // how far in front of the arch the ship wakes
    low: 0.6, // share of capacity: coming with less than this and filling up is worth a chime
    quietAfter: 22, // seconds until it begins to feel too quiet
    quietOver: 25, // seconds that takes
  },

  growth: {
    cost: 46, // light to strengthen one part by one level
    most: 3,
    stock: 1, // how many times one shelter can do it
    giftHaste: 1.6, // how much faster a hidden flower grows a part, and it costs nothing
    seconds: 5.5, // the moment when a new part grows
    strengthenSeconds: 2.6,
    size: [0.62, 0.74, 0.86, 1], // the whole ship, by how many of the three places have been finished
  },

  shield: { storm: [0, 0.38, 0.52, 0.64], heat: [0, 0.45, 0.6, 0.72] }, // share kept out

  pulse: {
    reach: [0, 700, 950, 1250], // how far it finds what is hidden
    calls: [0, 1100, 1450, 1800], // how far everything still asleep answers with a glow
    glow: 7, // for so many seconds
    speed: 420,
    cost: 3,
    rest: 2.2,
    remind: 75, // seconds in which nothing woke before the words about it come back
  },

  husk: { pushSeconds: 2.6, cracks: 3, wakeSeconds: 3.2, kick: 34 },

  /** What a lost ship remembers. The ship is held still meanwhile. The scenes are in rules/echoes.js. */
  echo: {
    calls: 330, // from how near the gleam leads to a lost ship and nowhere else
    teach: 1.2, // seconds beside one before the words about Space come back
    again: 9, // light to see it once more
    turn: 1.6, // how quickly the ship turns to watch
    lead: 1.2, // seconds in which the present goes dark
    spark: 3.4, // seconds in which its last spark crosses to my ship
  },

  /** The lost ship in the rings wakes only with this many frozen blossoms. Before, it passes on what it is given. */
  ring: { blossomsNeeded: 4, passesOn: 5, flight: 4, called: 45 }, // light it passes on; seconds that takes to arrive, and that a blossom then shines brighter

  /** How long the whole ship glows when it is full. */
  bloom: 1.6,

  storm: {
    drain: 2.6,
    after: 0.25, // how much of the storm is left when its place is finished
    wind: 26, // how hard gusts push
    ceiling: 270, // above this the air falls and pushes the ship back down
    fall: 60,
    strikeEvery: [2.0, 3.6],
    warning: 1.15, // seconds that a cloud glows before it strikes
    strikeAhead: 34, // meters in front of the ship, so that it is seen
    strikeReach: 46,
    strikeCost: 9,
    strikePush: 34,
  },

  moon: { drain: 1.45, lampSaves: 0.75 },

  star: {
    drain: 2.6, // in the heat
    windOut: 55, // pushes the ship away until all three places are finished
    spare: 9, // light it always keeps for itself
    enough: 55, // giving everything but that is enough, if it was at least this much
    blaze: 17.5, // seconds of its last light, with the ship it was
    song: 5, // seconds into it when the ship inside begins to hum
    push: 105, // how hard that light pushes my ship back, so that all of the star is seen
    dark: 5, // seconds of darkness before the ship moves again
    eyes: [2.5, 18], // seconds into the dark in which the far galaxy comes out, as stars do for eyes that get used to the night
    beside: 0.21, // how far beside the edge of the star it stands, in radians
    line: 10, // seconds into the dark until the poem's last line
    end: 18, // seconds more until the ship flies off: the galaxy is wholly out for the last 5, and the song's last note (`END_FROM`) has just begun
  },

  /** The end of the chapter, in seconds. My ship flies off while its song's last note sounds. */
  finale: { push: 48, flies: 8.5, fade: 4, wait: 1, card: 5.5, leaves: 1.4 },

  /** The name of an area, each time I come in. `leave`: how far outside its edge (1) I am when I have left it. */
  area: { leave: 1.12, nearer: 0.12, first: 5, wait: 0.6, comes: 1.1, holds: 3, goes: 1.4 },

  /** Each time the light runs out it lasts a little longer, until something new wakes. Nobody gets stuck. */
  mercy: { each: 0.15, most: 0.8 },

  dormant: { fade: 3.2, drift: 1.4, wake: 2.6 },

  gleam: { ahead: 950, near: 230, turn: 0.8 },

  /** Everything that sleeps and can be woken has the same slow warm heartbeat. From how far away it is seen. */
  heartbeat: { blossom: 1500, shelter: 1300, lamp: 460, garden: 600, seed: 170, lost: 330 },

  /** When nothing has been woken for a while, a few sparks fly ahead to show the way. */
  guide: { after: 14, every: 8, seconds: 3.6, speed: 85 },

  camera: {
    back: 15.5, // behind the ship, times its size
    up: 4.2,
    lag: 0.17, // seconds behind in a turn
    far: 0.28, // how much farther back at top speed
    fov: 58,
    fovSpeed: 9, // wider at top speed
    fovBurst: 11,
    fovGive: -7, // closer while giving
    shake: 0.16,
    starFar: 27, // behind the ship in the star's last blaze, times its size
    starLow: 0.34, // how much lower than the star my ship is seen then
    starBack: 7, // seconds into the dark until it is behind the ship again
  },
};

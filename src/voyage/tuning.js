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
    shard: { needs: 9, range: 85, returns: 4, glow: 150 }, // it keeps nothing: it only throws light on
    lamp: { needs: 11, range: 80, returns: 0, glow: 150 },
    lost: { needs: 22, range: 175, returns: 3, glow: 110 },
    garden: { needs: 30, range: 115, returns: 12, glow: 170 },
    seed: { needs: 12, range: 70, returns: 0, glow: 60 },
    star: { needs: 96, range: 1290, returns: 0, glow: 0 },
    // Chapter 2
    dead: { needs: 8, range: 165, returns: 0, glow: 0 }, // a burned-out star
    memory: { needs: 10, range: 150, returns: 0, glow: 0 }, // the two lights to fly with
    soul: { needs: 18, range: 210, returns: 4, glow: 200 },
    elder: { needs: 46, range: 270, returns: 0, glow: 0 },
    gather: { needs: 10, range: 230, returns: 0, glow: 0 },
    seedling: { needs: 6, range: 95, returns: 0, glow: 0 }, // a seed asleep among the pillars
    root: { needs: 9, range: 120, returns: 0, glow: 0 }, // the tip of a great root
    ring: { needs: 5, range: 1000, returns: 3, glow: 200 }, // where one of the others will stand
    // Chapter 3
    petal: { needs: 9, range: 170, returns: 0, glow: 0 }, // the last of the fallen ones
    oldest: { needs: 12, range: 190, returns: 0, glow: 0 }, // the first husk of all
    hollow: { needs: 12, range: 190, returns: 0, glow: 0 }, // where my own pod lay
  },

  rest: {
    radius: 100, // how near an arch counts as resting
    speed: 16, // slower than this
    brakeSpeed: 48, // or slower than this while holding S
    again: 1.5, // seconds after leaving in which only S rests again
    settle: 1.5, // how quickly the ship comes to a stop there, wherever it is; nothing pulls or turns it
    tap: 0.28, // Give let go sooner than this picks another part to grow instead
    tell: 1.2, // seconds beside an arch that could make me grow until I am told to stop there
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

  /** The race through the storm (rules/race.js). Lists are by run. Distances off the middle of the canyon are shares of its half width. */
  race: {
    mouth: [70, 150], // meters into the canyon where a run begins
    head: [140, 125, 112], // how far behind me the storm starts,
    speed: [0.84, 0.91, 0.96], // how fast it is, as a share of my own top speed there,
    leash: [225, 195, 170], // and the farthest that it ever falls behind
    catches: 12, // meters before it reaches me that it has me
    eases: 0.07, least: 0.7, // slower by this share each time it has caught me, and the least of its speed that stays
    skims: [0.52, 1.12], // so near the wall the air carries me
    carries: 0.32, // times faster then
    gathers: 0.45, fades: 1.5, // seconds until it does, and until it no longer does
    inCloud: [1.05, 1.5], // from where the cloud slows me to where it slows me most
    slow: 0.45, drags: 0.3, pushes: 34, // what is left of my top speed there, how quickly the rest goes, and how hard it holds me to the open way
    counts: 1.35, // farther out than this I get no farther along
    high: 135, deep: 80, // half its height: up to where it is open over the way, and below it
    leaves: 400, // meters over the ground where I am out of the storm
    arrives: 104, // so near the next arch I am safe
    shows: 235, // lightning strikes in the wall of a bend when I am so many meters before it
    looks: 0.95, // seconds that the automatic player looks ahead
    drain: 0.35, wind: 0.3, spare: 20, // share of the storm's drain and of its gusts there, and the light that a run never takes
    takes: 0.75, wakes: 0.35, // seconds that being caught lasts, and until I fly on
  },

  moon: { drain: 1.45, lampSaves: 0.75 },
  /** Bending the light on the Dark Moon (rules/glass.js). */
  glass: {
    range: 95, // so near a lit shard I can turn it
    turns: 0.42, steers: 0.6, // seconds that the glass lags behind where I look, and how fast I turn meanwhile, times the usual
    catches: 7.5, holds: 0.75, // degrees from my line of sight within which another shard draws the light, and seconds until it stays there
    stands: [32, 30], glides: 1.1, // meters behind the glass and beside it where I stand meanwhile, and how fast I glide there
    reach: 620, // meters that the light goes on into the open
    spare: 5, // it has to stay so many meters clear of all glass and of the moon
    costs: 0.8, flows: 0.12, // light a second, and how strongly it is seen to flow from me, 0 to 1
    fills: 3.2, // seconds that the garden takes to wake in it
    astray: 3.5, // seconds that it may fall on nothing until a few words say what to do
    lamps: 1.1, // seconds until the rocks near by answer a new link, one after the other
  },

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
  heartbeat: { blossom: 1500, shelter: 1300, shard: 900, lamp: 460, garden: 600, seed: 170, lost: 330, dead: 1500, memory: 1000, soul: 460, elder: 620, seedling: 330, root: 260, ring: 1, petal: 500, oldest: 700, hollow: 900 },

  /** How much brighter what comes next glows. */
  next: 0.6,
  /** The light on the edge of the picture while the next thing is out of view: how far I am turned away from it (radians), seconds until it comes, how quickly, and how near a thing needs no sign. */
  cue: { from: 0.6, to: 1, after: 2.2, quick: 1.8, near: 45 },

  // Chapter 2 ------------------------------------------------------------------------------------

  /** Starlight in open leaves. How strong it is falls from 1 near a star to 0 at the edge of its light. */
  sail: {
    speed: 1.15, // with all of it, straight away from the star, top speed is so many times higher
    push: 0.92, // share of that speed it reaches without W
    takes: 0.55, // how quickly the light takes hold: like a gust that fills a sail
    across: 0.62, // what is left flying across the light
    against: 0.4, // how far into the light the leaves still catch some; beyond it they flutter
    slows: 0.3, // top speed lost flying straight into full light
    fills: 2.4, // light a second that full leaves gather
    eases: 2.2, // how quickly the leaves open and close
    learned: 8, // seconds of good sailing until the words about it go away
    wrong: 1.5, // seconds into the light until other words say so
  },
  /** A burned-out star that I give light gathers it, and then flares. In seconds. */
  flare: { after: 1.7, rises: 0.5, holds: 2.5, fades: 3 },
  /** The beams I ride over the shore, and the dark beside them (two/beams.js). */
  ride: {
    opens: 1.7, // seconds until the beam comes out
    light: 620, // meters a second: how fast it reaches out
    past: 70, // meters that it goes on past its goal
    top: 1.38, // times my top speed, flying along it
    speed: 1.12, // the same, without any key
    burst: 0.86, // and what is left of a burst inside: it is fast already
    points: [0.76, 0.94], // how well I must point along it to be carried: as the cosine of the angle, from hardly to fully
    holds: 0.85, // share of its own swing that it takes me along with
    fills: 5, // light a second
    from: -330, to: -400, // where the dark of the shore begins (z)
    haven: [130, 190], // so near a star the dark leaves me alone
    closes: 1.15, // how quickly it closes around me when I fall out of a beam: smaller forgives more
    glides: 3.5, earns: 0.7, // seconds after a fall in which my speed is still mine, at most, and for each second of riding before
    drag: 1.5, // how quickly the speed goes of somebody who flies on into the dark
    returns: 0.85, // times my speed, flying back into the light
    crawl: [0.5, 0.1], // and flying anywhere else out there: near where the light brought me, and farther on than that
    beside: [170, 300], // or so many meters from its edge
    heads: [0.5, 0.8], // what counts as flying back: as the cosine of the angle
    ahead: 230, // and so far past where I last rode it a beam may be entered
    waits: [6, 10], // seconds that a beam stands nearly still for somebody who fell out of it
    lost: [8, 13, 90], back: 24, // after so many seconds of neither light nor turning back to it, so many meters from its edge, the dark carries me to the last star, at so many meters a second
    ember: 0.22, // share of my light that the dark never takes
  },
  /** The song at the Center (two/song.js). In seconds and meters. */
  song: {
    from: 1000, near: 640, // as long as I am so near it goes on, and from so near they are large enough to watch
    beat: 1.2, least: 0.9, // how long a beat of it is, and the shortest note
    stands: 270, sees: 0.85, after: 1.2, waits: 14, // a phrase begins when I am `near`, stand so far off and look at them (cosine), after so long; or anyhow
    silence: 2, // after the eighth note, where the last one is missing
    repeats: 11, // it plays again when I have done nothing for so long
    slips: 1.6, // after a wrong one, until it plays once more
    rings: 2.2, // all of them ring together when a phrase is done
    gathers: 6, // seconds after the last one until mine can take light
    fades: 1.5, // how quickly a light goes out again
    held: 0.55, stays: 0.3, // how brightly those shine that I have lit in this phrase, and in those before
    aims: 0.9, // how well I must point at a place: as the cosine of the angle
    pours: 0.45, // how long the light of a press flows
    keeps: 0.5, // share of my light that is always there for it
  },
  /** Seeds that follow me: how far from my nose they fly, how quickly they swing after me in a turn, how near the star they leave me for it and how soon after one another, and the seconds until they are there. */
  flock: { apart: 14, quick: 2.6, home: 330, each: 0.55, settles: 3.2 },
  /**
   * A seed that wakes wants to be caught. `speed`: times my top speed; it `tires` by that share between so many seconds of running (`after`), and
   * `waits` for me when I am so many meters behind. `reach`: how near I must come, and `free` how long nobody can catch it.
   */
  tag: { speed: 0.84, tires: 0.6, after: [4, 13], waits: [130, 210], reach: 17, free: 1.3, quick: 2.6 },
  /** Waking a great root in time with the heart: presses for `each` root, how many seconds beside the beat still count, how long a press pours, seconds between two beats there, and how slow I must be to stay `still` enough beside it. */
  beat: { each: 3, close: 0.34, pours: 0.42, every: 1.9, still: 34 },
  /** The rings of torn light: how fast they throw me back, and the share of my speed along them that they leave me. */
  gates: { back: 26, keeps: 0.9, words: 1130 },
  /**
   * After the scene the black hole holds me until I have flown once `around` it (radians). I can rise no higher than `low` meters at first, and ever
   * higher the farther around I am; at `holds` I am out. `soft`: how gently I come to a stop below that, a second. `rises`: the fastest way up.
   * `unwinds`: how many times faster what I have goes when I fly back. `flings`: the speed it gives me at the end.
   */
  climb: { around: 6.0, low: 440, most: 520, holds: 610, soft: 0.9, rises: 190, unwinds: 3, flings: 45, ember: 0.3 },
  /** The dust around The Last to Leave: how far it reaches, what each root takes of it, and its heartbeat: seconds between two, far off and near. */
  murk: { from: 1010, to: 780, each: 0.13, beats: [3.4, 1.7] },
  /** Every star and the black hole tug, and swinging around one gives speed. */
  pull: {
    strength: 21, // meters a second, each second, at `near` times its radius
    near: 1.8,
    most: 26,
    swing: 2.4, // radians around one for a full swing
    reach: 5.2, // times its radius: how near counts as around it
    speed: 0.95, // what a full swing adds to top speed
    lasts: 6.5, // seconds it takes to fade
    steady: 0.75, // it fades more slowly while still going around
  },
  /** Time near the black hole. */
  slow: {
    from: 1250, // meters from it where time begins to slow
    to: 330, // and where it is slowest: where The One Who Wanted to Know is
    most: 420, // how many times faster everything outside goes then
    wheel: 0.0016, // radians a second the sky turns out here
    outside: 640, // so far out again, it shows which stars are gone,
    clear: 0.62, // once the black hole stands so many radians beside them,
    latest: 1500, // or I am so far away
    words: { from: 0.08, seconds: 5 }, // how slow it must be until words say so, and how long they stay
  },
  twins: {
    speed: 74, // of the two lights
    ahead: 46, // meters they keep in front of me
    waits: 210, // and farther than this they wait
    size: 3.1, apart: 10, above: 13, each: 6.5, // how large they are, how far each flies from the middle, and how high above the way, to be seen over my leaves, and how often the small one falls behind and darts past
    looks: 110, // in their scene: how much each looks along the way of both and not only where its own turns carry it, in meters a second
    turns: 1.7, // radians a second that they fly around each other, in full flight
    seen: 1000, // from so far the words about them come
    lost: 2.5, // seconds behind until words say that they wait
    step: 125, // so near I fly in step with them: heat does no harm, and light comes back
    fills: 3,
    every: 7.5, // seconds between two waves of heat
    wave: 135, // meters a second
    dies: 760, // meters from the star where a wave is gone
    cost: 9,
    push: 30,
  },
  /**
   * How large my ship is in Chapter 2: after none, one, two and all three of the open places, and with all the light of The Last to
   * Leave. Then it is as large as the others at the center (8 to 10; view/cast.js). `faster`: a ship twice as large flies 2 ** this times as fast.
   */
  grownSize: { first: 1, open: [1, 1.7, 2.7, 4], whole: 8.5, faster: 0.35 },
  /** A burned-out star that I give light shows the ship it was, for a heartbeat. */
  glimpse: { seconds: 3.4 },
  /** A ship returns: seconds of the earlier scene, of melting into the one here, and of looking at it. */
  recall: { lead: 1.1, melt: 1.7, blink: 0.45, glimpse: 0.45 },
  /** I drift past the last star, my leaves open in its light, and the camera swings from the two of us to the way ahead. */
  arriving: { from: 400, speed: [12, 58], seconds: 12.5, line: 1.2, opens: 2.2, turns: [4.6, 10], galaxy: [9, 13.8], words: 10 },
  leaving: { from: 300, seconds: 27, line: 5, turns: [1, 9], push: 26, most: 85 },

  // Chapter 3 ------------------------------------------------------------------------------------

  /** The Crossing (three/lanterns.js). In meters, seconds, and light a second. */
  lantern: {
    reach: 1450, // how far the light of a flower goes, where no dead shape is in the way
    apart: 260, // so far from the others each must stand
    beside: 120, // and from so near I can take one back
    gives: 1.7, takes: 1.1, slows: 2.4, // seconds to give one and to take it back, and how quickly I come to a stop meanwhile
    drinks: 17, // what the dark takes
    fills: 9, // what a lantern gives back
    spares: 0.35, // seconds after which the dark counts at all: a gap between two lights costs nothing
  },
  /** The stones of ice at the First Husk (three/stones.js). */
  stones: {
    near: 1900, // so near the world they come
    from: 2600, waits: 820, // from so far off a stone comes, and where I should wait for it: meters from the middle of the world
    glows: 7, speed: 125, // seconds that it glows before, and how fast it falls
    catches: 150, deep: 70, // how near its way I must be, and how thick my shield is along it
    opens: 4, slows: 1.5, gives: 3.4, // how quickly the shield opens, how it slows me, and seconds to give it away
    between: 3.5, fills: 12,
  },
  /** Gathering the seeds with my roots (three/cradle.js). */
  cradle: {
    ties: 430, // so near the middle of a group I can tie a root to it
    gives: 1.6, step: 16, // seconds to give one, and how often the thread keeps where I flew
    joins: 130, // so near its knot the thread closes
    circles: 330, // how wide the automatic player flies around
    tears: 1100, most: 700, // farther off, or longer than so many steps, it comes loose
    draws: 11, // seconds until the seeds are home
    slowest: 62, // my speed without any root
  },
  /** The last ten minutes (three/end.js), in seconds. */
  last: {
    sinks: 150, sinking: 4, // so near the gleam comes to me, and how long it takes to sink in
    place: 130, rests: 2.4, slow: 9, // how near the middle, how long and how slowly I must rest until the last line shows
    line: 9, // how long it stands alone before the sign for Space comes
    first: 6, beat: 9.3333, whole: 70, // the first of the eight notes, how long a beat of their song is here, and when the eighth has gone
    hush: 5, // silence and darkness, in which I must go on holding
    before: 61.2, // where I am again after letting go there: just before the eighth note
    eases: 1.4, // how quickly everything comes to wait when I let go, and goes on
    leaves: 1.6, // seconds after letting go until W takes me out of the place again
    /** After the star has lit. */
    alone: 7, // how long it sings its note before the harmony comes
    opens: [13, 50], morning: [47, 64], back: [64, 99], far: 121, fades: 6, dark: 3, // the seeds, the blue world, the long way back, how long it stays there, and the end of the picture
    chorus: 29.9, chorusBeat: 1.9, // when the young ships sing the whole song, and how long a beat is: it ends as the morning comes
    radius: 120, // of my star
    /** The new seed. */
    stirs: 6, breaks: 1.6, small: 0.62, title: [4.5, 12.5], credits: [13.5, 24], arrives: 90, over: 46, out: 4,
  },

  /** The short look back for whoever has not played Chapter 1: seconds each scene melts into the next. */
  back: { melt: 1.1 },

  camera: {
    back: 15.5, // behind the ship, times its size
    up: 4.2,
    lag: 0.17, // seconds behind in a turn
    far: 0.28, // how much farther back at top speed
    fov: 58,
    fovSpeed: 9, // wider at top speed
    fovBurst: 11,
    fovDraft: 9, // carried along a wall of cloud
    fovGive: -7, // closer while giving
    shake: 0.16,
    starFar: 27, // behind the ship in the star's last blaze, times its size
    starLow: 0.34, // how much lower than the star my ship is seen then
    starBack: 7, // seconds into the dark until it is behind the ship again
  },
};

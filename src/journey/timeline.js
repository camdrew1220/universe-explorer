// The Last Journey's shared clock: what happens when, and how strong each thing is. The path
// (path.js, fall.js), the pictures (visuals/), the music (src/audio/), the ship and the display all
// read this file, so they always agree. Pure: no Three.js and no DOM. Times are in seconds.

const freeze = (list) => Object.freeze(list.map(Object.freeze));

/** The way out. Each part begins where the last one ends. Esc goes to the next. */
export const OUT_PARTS = freeze([
  { id: 'letting-go', start: 0, end: 8 },
  { id: 'back-in-time', start: 8, end: 58 },
  { id: 'wall', start: 58, end: 70 },
  { id: 'turn', start: 70, end: 95 },
]);
/** After it comes stillness, for as long as anyone likes. Its clock starts at 0 again. */
export const STILL_PART = Object.freeze({ id: 'stillness', start: 0, end: Infinity });
/** The way home, on a clock of its own. */
export const HOME_PARTS = freeze([
  { id: 'back-to-now', start: 0, end: 40 },
  { id: 'milky-way', start: 40, end: 56 },
  { id: 'sunrise', start: 56, end: 74 },
]);

export const OUT_SECONDS = OUT_PARTS.at(-1).end;
export const HOME_SECONDS = HOME_PARTS.at(-1).end;

/** Moments worth a change in the music or the ship, on the clock of their phase. */
export const MOMENTS = Object.freeze({
  out: Object.freeze({
    turnedAway: 7, // the ship faces the edge
    young: 25, // galaxies are clearly smaller and stranger
    firstStars: 40, // only scattered lights are left
    dark: 48, // nothing but the wall far ahead
    wallFills: 57,
    opens: 62, // the mist begins to thin: the first moment of awe
    open: 69,
    turns: 72.5,
    facesHome: 84.5, // home hangs in the middle of the view from here on
    reddens: 86,
    gone: 94, // home has sunk into the glow
  }),
  still: Object.freeze({ homeReturns: 60, homeIsBack: 68 }),
  home: Object.freeze({
    facesHome: 7, dark: 11, firstStars: 15, young: 21, today: 34,
    milkyWay: 44, // it fills the view
    ourStars: 47.4, eclipse: 55.8, sunrise: 58, arrived: 61.4, display: HOME_SECONDS,
  }),
});

const OFF = Object.freeze({
  /** How much of the display may show. */
  display: 1,
  /** Today's universe: the measured and Modeled galaxies that the rest of the app draws. */
  today: 1,
  /** The universe as seen from Earth, where farther means older. */
  past: 0,
  /** The oldest light, seen from inside: a sphere around home that the ship nears. */
  wall: 0,
  /** The cloud of the wall, for the ship to fly through and look back at: how solid it is. */
  mist: 0,
  /** How brightly that cloud glows, from within and seen from beyond. */
  bank: 0,
  /** How much of it hangs in front of home. */
  sunk: 0,
  /** The place beyond the wall: the galaxies the ship comes to rest among. */
  beyond: 0,
  /** What is left of it everywhere, once the eye is used to the dark. */
  oldest: 0,
  /** Home as one warm point: its light, and how far it has reddened. */
  home: 0,
  red: 0,
  /** How deep the quiet is: the ship's lights dim and breathe, the engine and the music thin. */
  calm: 0,
  /** How many of the ship's blossoms are awake, as a share: they fall asleep one by one, and wake one by one. */
  awake: 1,
});
/** How strong each thing is, as [time, value] with smooth steps between. What is not listed stays as in OFF. */
export const TRACKS = Object.freeze({
  out: Object.freeze({
    display: [[0, 1], [1.8, 0]],
    today: [[9, 1], [20, 0], [60, 0], [66, 1]],
    past: [[8, 0], [14, 1], [47, 1], [50.5, 0]],
    wall: [[30, 0], [41, 0.10], [49, 0.32], [55, 1], [58, 0]],
    mist: [[53, 0], [55.5, 1]],
    beyond: [[60, 0], [66, 1]],
    bank: [[53, 0], [54, 1], [65, 1], [74, 0.4], [82, 0.24], [86, 0.24], [93.5, 0.5], [95, 0.48]],
    sunk: [[88.5, 0], [94, 1]],
    home: [[72, 0], [79, 1], [91, 1], [94, 0]],
    red: [[85.5, 0], [92, 1]],
    oldest: [[80, 0], [95, 0.4]],
    calm: [[1, 0], [14, 0.6], [44, 1]],
    awake: [[3, 1], [44, 0]],
  }),
  still: Object.freeze({
    display: [[0, 0]],
    beyond: [[0, 1]],
    mist: [[0, 1], [6, 1], [30, 0.55]], // it pales, but it stays: home is behind it
    bank: [[0, 0.48], [5, 0.48], [28, 0.18]],
    sunk: [[0, 1], [60, 1], [68, 0]],
    home: [[60, 0], [68, 0.9]],
    red: [[0, 1], [60, 0.7], [68, 0.35]],
    oldest: [[0, 0.4], [30, 1]],
    calm: [[0, 1]],
    awake: [[0, 0]],
  }),
  home: Object.freeze({
    display: [[MOMENTS.home.display - 0.2, 0], [MOMENTS.home.display, 1]],
    today: [[0, 1], [4, 1], [7, 0], [30, 0], [36, 1]],
    past: [[13.5, 0], [16, 1], [33, 1], [38, 0]],
    beyond: [[0, 1], [3.5, 1], [6.5, 0]],
    bank: [[0, 0.18], [4, 0.4], [8, 1], [12, 1], [14, 0]],
    sunk: [[0, 0]],
    mist: [[0, 0.55], [3.5, 1], [9.5, 1], [11.5, 0]],
    home: [[0, 0.9], [2.5, 1], [12, 1], [20, 0.7], [36, 0.45], [42, 0]], // until our own galaxy takes its place
    red: [[0, 0.35], [6, 0.5], [26, 0]],
    oldest: [[0, 1], [6, 0]],
    calm: [[0, 1], [26, 1], [56, 0]],
    awake: [[MOMENTS.home.young, 0], [MOMENTS.home.sunrise + 2, 1]],
  }),
});

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const mix = (from, to, share) => from + (to - from) * share;

/** Read a [time, value] track. */
export function readTrack(track, time) {
  if (time <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [end, to] = track[i];
    if (time >= end) continue;
    const [start, from] = track[i - 1];
    return mix(from, to, smooth((time - start) / (end - start)));
  }
  return track.at(-1)[1];
}

/** In the quiet, the blossoms and the note for home rise and fall together, as slowly as breath in sleep. */
export const BREATH_SECONDS = 10;
/** 0 to 1: in a little faster than out, and a rest before the next. */
export function breathAt(seconds) {
  const share = (seconds / BREATH_SECONDS) % 1;
  return share < 0.42 ? smooth(share / 0.42) : 1 - smooth(clamp01((share - 0.42) / 0.5));
}

const PARTS = { out: OUT_PARTS, still: [STILL_PART], home: HOME_PARTS };
export const partAt = (phase, time) => PARTS[phase].find((part) => time < part.end) ?? PARTS[phase].at(-1);

/** How strong each thing is at one moment. */
export function lightsAt(phase, time) {
  if (phase === 'off') return { ...OFF };
  const tracks = TRACKS[phase];
  return Object.fromEntries(Object.entries(OFF).map(([name, value]) => [name, tracks[name] ? readTrack(tracks[name], time) : name === 'today' && phase === 'still' ? 1 : value]));
}

/**
 * What is shown: stretches of the story, each played over so many seconds. With reduced motion the
 * long moves are left out: it stops at a few places, with a slow fade through the dark between them.
 */
export const PROGRAMS = Object.freeze({
  usual: Object.freeze({
    out: freeze([{ from: 0, to: OUT_SECONDS, seconds: OUT_SECONDS }]),
    home: freeze([{ from: 0, to: HOME_SECONDS, seconds: HOME_SECONDS }]),
  }),
  reduced: Object.freeze({
    out: freeze([
      { from: 0, to: 0.4, seconds: 2 }, { from: 14, to: 14.3, seconds: 6 }, { from: 27, to: 27.2, seconds: 6 }, { from: 43.6, to: 43.8, seconds: 6 },
      { from: 50, to: 50.3, seconds: 5 }, { from: 58.8, to: 59, seconds: 6 }, { from: 65, to: 70, seconds: 10 }, { from: 84.5, to: OUT_SECONDS, seconds: 13 },
    ]),
    home: freeze([
      { from: 0, to: 0.3, seconds: 2 }, { from: 12, to: 12.2, seconds: 4 }, { from: 17, to: 17.2, seconds: 6 }, { from: 26, to: 26.2, seconds: 6 },
      { from: 38, to: 38.1, seconds: 6 }, { from: 44, to: 44.1, seconds: 6 }, { from: 48, to: 48.1, seconds: 5 }, { from: 56, to: 56.1, seconds: 6 }, { from: 59.8, to: HOME_SECONDS, seconds: 20 },
    ]),
  }),
});
const DARKEN = Object.freeze({ usual: Object.freeze([0.5, 1.2]), reduced: Object.freeze([1.6, 2]) }); // seconds into and out of the dark

const SLOWING = 0.7; // seconds to come to a halt while waiting, and to get going again
const CARRY_SECONDS = 2; // to pass from what one phase shows to what the next does
const MOST_STEP = 0.1; // a hidden window pauses the story instead of skipping through it

/** The running clock. `phase` goes 'off' > 'out' > 'still' > 'home' > 'off'. */
export function createJourneyClock() {
  const state = {
    phase: 'off',
    part: null, // the id of the part under way
    time: 0, // story time: which moment of the phase is shown
    seconds: 0, // since the phase began, as the viewer has it; runs on where the story stands still
    rate: 1, // how fast it runs: 0 while waiting
    dark: 0, // 0 to 1: how far the picture has faded out
    cuts: 0, // goes up when the story jumps, always in full darkness
    lights: lightsAt('off', 0),
  };
  let program = 'usual';
  let step = 0; // which stretch of the program
  let into = 0; // seconds into it
  let going = null; // where the story jumps to once it is dark: `{ phase, step, time }`
  let carried = null; // what was shown when the phase began
  let sinceCarried = 0;

  const stretches = () => PROGRAMS[program][state.phase];
  const storyAt = ({ from, to, seconds }) => mix(from, to, clamp01(into / seconds));

  function show() {
    const now = lightsAt(state.phase, state.time);
    const share = carried ? smooth(clamp01(sinceCarried / CARRY_SECONDS)) : 1;
    if (share === 1) carried = null;
    else for (const name of Object.keys(now)) now[name] = mix(carried[name], now[name], share);
    state.lights = now;
    state.part = state.phase === 'off' ? null : partAt(state.phase, state.time).id;
  }
  function enter(phase, time = 0) {
    carried = state.lights;
    sinceCarried = 0;
    Object.assign(state, { phase, time, seconds: 0 });
    step = 0;
    into = 0;
    if (stretches()) place(time);
    show();
  }
  /** To the stretch that shows this story time, or the next one there is. */
  function place(time) {
    const list = stretches();
    step = Math.max(0, list.findIndex(({ to }) => time < to));
    const { from, to, seconds } = list[step];
    into = Math.max(0, ((time - from) / (to - from)) * seconds);
    state.time = storyAt(list[step]);
  }
  function cutTo({ phase, time }) {
    if (phase !== state.phase) enter(phase, time);
    else if (stretches()) place(time);
    carried = null;
    state.cuts += 1;
  }

  return {
    state,
    start({ reduced = false, time = 0 } = {}) {
      program = reduced ? 'reduced' : 'usual';
      going = null;
      enter('out', time);
    },
    /** Straight to the stillness, as on a page opened there. */
    settle() {
      going = null;
      enter('still');
      carried = null;
      state.cuts += 1;
      show();
    },
    goHome({ reduced = false } = {}) {
      program = reduced ? 'reduced' : 'usual';
      going = null;
      enter('home');
    },
    /** On to the next part, through the dark. In the stillness there is no next one: returns false. */
    skip() {
      if (!PROGRAMS.usual[state.phase] || going) return false;
      const { end } = partAt(state.phase, state.time);
      const last = end >= PARTS[state.phase].at(-1).end;
      going = last ? { phase: state.phase === 'out' ? 'still' : 'off', time: 0 } : { phase: state.phase, time: end };
      return true;
    },
    /** For tools: show one moment. */
    seek(phase, time) {
      going = null;
      state.dark = 0;
      if (phase !== state.phase) enter(phase, time);
      if (stretches()) place(time);
      else state.time = state.seconds = time;
      carried = null;
      show();
    },
    leave() {
      going = null;
      if (state.phase !== 'off') enter('off');
    },
    /**
     * @param away the viewer has left the window: hold everything
     * @param ready (part id) => can this part be shown yet?
     */
    update(dt, { away = false, ready = () => true } = {}) {
      const real = Math.min(dt, MOST_STEP);
      const [into_, outOf] = DARKEN[program];
      if (state.phase === 'off') {
        sinceCarried += real;
        state.dark = Math.max(0, state.dark - real / outOf);
        show();
        return;
      }
      const list = stretches();
      const parts = PARTS[state.phase];
      const next = parts[parts.findIndex(({ id }) => id === state.part) + 1];
      const waits = next && !going && next.start - state.time < SLOWING && !ready(next.id);
      state.rate = away || waits ? Math.max(0, state.rate - real / SLOWING) : Math.min(1, state.rate + real / SLOWING);
      const passed = real * smooth(state.rate);
      state.seconds += passed;
      sinceCarried += passed;

      // The dark between two stretches takes a little from the end of one and the start of the other.
      const ending = list?.[step + 1] && into > list[step].seconds - into_;
      state.dark = clamp01(state.dark + (going || ending ? passed / into_ : -passed / outOf));
      if (!list) state.time = state.seconds;
      else {
        const before = step;
        into += passed;
        if (into >= list[step].seconds && !going) {
          if (step + 1 < list.length) { step += 1; into = 0; state.cuts += 1; }
          else { enter(state.phase === 'out' ? 'still' : 'off'); return; }
        }
        state.time = storyAt(list[step]);
        if (waits && step === before) state.time = Math.min(state.time, next.start - 1e-3);
      }
      if (going && state.dark === 1) {
        const to = going;
        going = null;
        cutTo(to);
      }
      show();
    },
  };
}

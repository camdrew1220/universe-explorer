// The music of The Last Journey, with no Web Audio here so Node can test it. It is played by the
// title's instruments and, like the title's (title-score.js), it has no schedule: for any moment of
// the story this says which notes sound and how loud each part is. So it stays right when the
// story waits, skips, or stops at a few still pictures.
//
// The key is D, the title's. One high A stands for home: it is the title's first note, the last to
// be heard when the ship sets off, and the one that sinks as home does. The way out never settles,
// and even the wall opens on a chord that asks for more. The answer comes at sunrise.

import { HOME_SECONDS, MOMENTS, OUT_SECONDS, readTrack } from '../journey/timeline.js';
import { ARRIVE, CATHEDRAL_CHORDS, GATHER, TITLE_CHORDS } from './title-score.js';

const { out, still, home } = MOMENTS;
const HOME_NOTE = 81;
const freeze = (tracks) => Object.freeze(Object.fromEntries(Object.entries(tracks).map(([name, track]) => [name, Object.freeze(track)])));

const notes = (glass = [], choir = [], organ = [], pedal = [38]) => Object.freeze({ pedal, organ, choir, glass });
const SILENCE = notes([], [], [], []);
const LOW = notes(); // only the deep D
/** Inside the wall: the title's gathering chord, without its top. */
const WITHIN = notes([], [57, 64], [45, 52], [26, 38]);
/** The wall opens: G with its seventh and ninth, wide and unresolved. */
const OPENING = notes([], [62, 66, 69, 74, 78], [50, 55, 59, 66], [31, 43]);
const AFTERGLOW = notes([], [62, 69, 76], [50, 57], [26, 38]);
const TODAY = notes([], [69, 74, 78], [50, 57]); // the title's chord for our galaxy
const BLOSSOM = TITLE_CHORDS[0][1];

/** [time it starts, notes] on the way out. */
export const OUT_CHORDS = Object.freeze([
  [0, LOW],
  [out.turnedAway - 3, notes([HOME_NOTE])], // home, slipping behind
  [out.turnedAway + 2, LOW],
  [13, notes([78])], [17, LOW],
  [20, notes([74])], [23.5, LOW],
  [out.young + 0.5, notes([80])], [30, LOW], // a note from outside the key: things have grown strange
  [33, notes([76, 87])], [36.5, LOW],
  [out.firstStars - 0.5, notes([93])], [42, LOW], [43.5, notes([90])], [46, LOW], // single lights
  [out.dark, notes([], [], [], [26, 38])],
  [out.dark + 6, WITHIN],
  [out.opens, OPENING],
  [out.turns, AFTERGLOW],
  [out.turns + 7, notes([HOME_NOTE], [62, 69], [], [26, 38])], // there it hangs
  [out.reddens + 1, notes([78], [62], [], [26, 38])], // and sinks
  [out.reddens + 3.5, notes([74], [], [], [26, 38])],
  [out.gone - 1, notes([69], [], [], [26])],
  [out.gone + 0.8, SILENCE],
]);

/** Loudness of each part as [time, value]. `vowel` runs from "oo" to "ah", and `open` is how far the organ's shutters are open. */
export const OUT_LEVELS = freeze({
  pedal: [[0, 0], [5, 0.12], [30, 0.07], [out.firstStars, 0.03], [out.dark + 2, 0.03], [out.wallFills, 0.2], [out.opens, 0.4], [out.opens + 3.5, 0.85], [out.turns, 0.35], [80, 0.1], [out.gone, 0.05], [OUT_SECONDS, 0]],
  organ: [[0, 0], [out.dark + 6, 0], [out.wallFills + 1, 0.05], [out.opens, 0.18], [out.opens + 3.5, 0.6], [out.turns, 0.2], [78, 0]],
  choir: [[0, 0], [out.dark + 6, 0], [out.wallFills + 1, 0.14], [out.opens, 0.34], [out.opens + 3.5, 0.95], [out.turns, 0.4], [out.facesHome, 0.1], [out.reddens + 3, 0]],
  glass: [[0, 0.6], [out.firstStars, 0.5], [out.dark, 0.25], [out.wallFills, 0], [out.turns + 4, 0], [out.turns + 8, 0.8], [out.reddens, 0.8], [out.gone, 0.3], [OUT_SECONDS, 0]],
  vowel: [[out.wallFills, 0], [out.opens, 0.15], [out.opens + 3.5, 0.9], [out.turns + 4, 0.1]],
  open: [[out.wallFills, 0], [out.opens, 0.2], [out.opens + 3.5, 0.7], [out.turns + 4, 0.1]],
});

/** On the way home: the same in mirror image, and then the title's own chords, up to the sunrise. */
export const HOME_CHORDS = Object.freeze([
  [0, notes([HOME_NOTE])],
  [home.dark - 1, LOW],
  [home.firstStars, notes([93])], [17.5, notes([90])],
  [home.young - 1, notes([80, 88])],
  [24, notes([HOME_NOTE, 88], [], [50, 57])],
  [29, notes([HOME_NOTE], [69, 76], [50, 57])],
  [home.today, TODAY],
  [38.5, CATHEDRAL_CHORDS[0]],
  [home.milkyWay - 2, CATHEDRAL_CHORDS[1]],
  [home.ourStars, CATHEDRAL_CHORDS[2]],
  [52, CATHEDRAL_CHORDS[3]], // held back from resolving
  [home.eclipse - 0.5, GATHER],
  [home.sunrise + 0.4, ARRIVE], // and here it does
  [home.arrived + 6, notes([HOME_NOTE, 88], [62, 69], [50, 57], [26, 38])],
  [home.arrived + 9.5, BLOSSOM], // one blossom, one note: where the title begins
]);
export const HOME_LEVELS = freeze({
  pedal: [[0, 0.03], [home.dark, 0.03], [home.young, 0.12], [home.today, 0.35], [home.milkyWay, 0.65], [home.eclipse - 1, 0.7], [home.sunrise + 3, 1.1], [home.arrived + 3, 0.9], [HOME_SECONDS, 0.1]],
  organ: [[home.young, 0], [home.today, 0.28], [home.milkyWay, 0.55], [52, 0.65], [home.eclipse + 0.6, 0.45], [home.sunrise + 3, 1], [home.arrived + 3, 0.7], [HOME_SECONDS - 1, 0]],
  choir: [[27, 0], [home.today, 0.3], [home.milkyWay, 0.6], [52, 0.65], [home.eclipse + 0.6, 0.5], [home.sunrise + 3, 1.05], [home.arrived + 3, 0.7], [HOME_SECONDS - 1, 0]],
  glass: [[0, 0.5], [home.dark, 0.2], [home.firstStars, 0.5], [home.today, 0.5], [home.milkyWay, 0], [home.arrived + 5, 0], [home.arrived + 8, 0.6], [HOME_SECONDS, 0.5]],
  vowel: [[27, 0], [home.milkyWay, 0.5], [52, 0.6], [home.eclipse + 0.6, 0.2], [home.sunrise + 3, 1], [home.arrived + 6, 0.2]],
  open: [[home.young, 0], [home.today, 0.2], [home.milkyWay, 0.45], [home.eclipse + 0.6, 0.35], [home.sunrise + 3, 0.95], [home.arrived + 6, 0.2]],
});

/** How much of the engine is heard. It falls silent as home does, and is not heard again before the view is held. */
const ENGINE = Object.freeze({ out: [[2, 1], [13, 0]], still: [[0, 0]], home: [[home.arrived, 0], [HOME_SECONDS, 1]] });
export const engineAt = (phase, time) => (ENGINE[phase] ? readTrack(ENGINE[phase], time) : 1);

/** From here on the usual music of the place comes in underneath: Earth's, which is in D too. */
export const HANDOVER = home.arrived + 8;

const RETURN = Object.freeze([[still.homeReturns, 0], [still.homeIsBack, 0.62]]);
const RETURNED = notes([HOME_NOTE], [], [], []);
const levelsAt = (tracks, time) => Object.fromEntries(Object.entries(tracks).map(([part, track]) => [part, readTrack(track, time)]));
const chordAt = (list, time) => list.findLast(([from]) => from <= time)[1];

/**
 * The music for one moment.
 * @param phase and @param time from ctx.journey, @param breath from there too: the note for home swells with it
 * @returns {{chord, levels}} as in title-score.js
 */
export function journeyMoment(phase, time, breath = 1) {
  if (phase === 'out') return { chord: chordAt(OUT_CHORDS, time), levels: levelsAt(OUT_LEVELS, time) };
  if (phase === 'home') return { chord: chordAt(HOME_CHORDS, time), levels: levelsAt(HOME_LEVELS, time) };
  return {
    chord: time < still.homeReturns ? SILENCE : RETURNED,
    levels: { pedal: 0, organ: 0, choir: 0, glass: readTrack(RETURN, time) * (0.12 + 0.88 * breath), vowel: 0, open: 0 },
  };
}

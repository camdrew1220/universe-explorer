// Plays scenes again, while the game stands still: one from the Memories page, or, for whoever starts
// with Chapter 2, a short look back at Chapter 1, without a word but the names.

import { cuesBetween, curtainOf, ECHOES } from './rules/echoes.js';
import { createPast } from './rules/past.js';
import { TUNING as T } from './tuning.js';
import { clamp, smooth } from './rules/math.js';

/** What to look back at: [scene, from which second, to which, whose names (id and ship)]. */
const LOOK_BACK = [['ring-lost', 14.6, 21.6, [['held', 0]]], ['storm-lost', 11.6, 23.4, [['turned', 0], ['small', 1]]], ['moon-garden', 17.6, 24.6]];

let past = null;

/**
 * @param list scenes to play: `[id, from, to, names]`, whole if no seconds are given
 * @param two Chapter 2 (two/index.js) and `game`, for its scenes
 * @returns `{ step(dt), skip(), done }`; `step` gives what the view and the sound need: `{ state, past, happened }`
 */
export function createReplay(list, { two = null, game = null } = {}) {
  let n = 0;
  let age = 0;
  let leaving = null; // seconds since it was asked to stop
  const clips = list.map(([id, from, to, names]) => {
    const old = id in ECHOES;
    const seconds = old ? ECHOES[id].seconds : two.TALES[id].seconds;
    return { id, old, from: from ?? (old ? -0.9 : 0), to: to ?? seconds, whole: from === undefined, names, tale: old ? null : two.TALES[id] };
  });
  const melts = list.length > 1;
  const own = game && { ...game.state, ship: { ...game.state.ship }, paired: { glow: 0 }, weather: { ...game.state.weather }, rest: { ...game.state.rest, at: null }, give: { ...game.state.give, on: false, flow: 0, target: null }, growing: null, phase: 'fly', waves: [], gleam: { ...game.state.gleam, strength: 0 } };
  return {
    get done() { return n >= clips.length || leaving > 0.7; },
    get clip() { return clips[n]?.id ?? null; },
    /** The second of the scene that shows now. */
    get at() { return clips[n] ? clips[n].from + age : Infinity; },
    skip() { leaving ??= 0; },
    step(dt) {
      const clip = clips[n];
      const { id, old, from, to, whole, tale, names } = clip;
      const last = from + age;
      age += dt;
      if (leaving !== null) leaving += dt;
      const now = Math.min(to, from + age);
      const happened = cuesBetween(old ? ECHOES[id].cues : tale.cues, last, now).map((cue) => ({ ...cue, type: 'cue', id }));
      if (age <= dt) happened.unshift({ type: 'replay', id });
      const gone = leaving === null ? 0 : clamp(leaving / 0.6);
      let frame;
      if (old) {
        past ??= createPast();
        const share = smooth(1.2, 2, age) * (1 - smooth(to - from - 1, to - from - 0.3, age));
        const state = past(id, now, names?.map(([name, of]) => ({ id: name, of, share })));
        const melt = melts && n > 0 ? 1 - smooth(0, T.back.melt, age) : 0;
        const dark = whole ? curtainOf(state.echo) : Math.max(n === 0 ? 1 - smooth(0.1, 1.6, age) : 0, n === clips.length - 1 ? smooth(to - 1.2, to, now) : 0);
        frame = { state, past: { id, seconds: now, state, melt, curtain: Math.max(dark, gone) }, happened };
      } else {
        const { ship } = own;
        two.placeMine(ship, id, now);
        Object.assign(own, two.remembered?.()); // in Chapter 3, as it is when the scene is told
        own.echo = { id, seconds: now, first: false, staged: now < to };
        own.light = game.state.light * (1 - two.pouredAt(id, now));
        own.paired.glow = tale.pair ? two.glowAt(id, now) : 0;
        own.inPlace = own.place = two.placeOf(id);
        frame = { state: own, past: null, curtain: Math.max(gone, 1 - smooth(0, 0.8, age), smooth(to - 0.8, to, now)), happened };
      }
      if (now >= to) { n += 1; age = 0; }
      return frame;
    },
  };
}
export const createLookBack = () => createReplay(LOOK_BACK);

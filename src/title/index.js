// The title sequence: runs the shared clock, draws the film, and hands over to
// the game. The words over it are in src/ui/title/ and its music is in src/audio/.

import { LEFT_HOME_KM } from '../core/atlas.js';
import { KM_PER_LIGHT_YEAR } from '../core/frames.js';
import { createFilm } from './film.js';
import { createTitleScreen } from '../ui/title/index.js';
import { startMode } from '../ui/title/mode.js';
import { STARTS, createTitleClock, textAt } from './timeline.js';

const REWIND_SECONDS = 1.2;

const OFF = Object.freeze({
  phase: 'off', mode: null, time: 0, told: false, resting: 0, scene: null, ambient: 0, holding: false, begun: false,
  dive: 0, diveSeconds: 0, rewind: 0, text: Object.freeze({ title: 0, line: 0, skip: 0, begin: 0, imagined: 0, again: 0 }),
});

/**
 * ?title=off skips it; ?title=intro, cathedral or calm picks how it opens; ?t=21
 * picks the moment. Pages opened at a place or for testing (?at, ?paused) go straight to the game.
 * @returns {{mode: string, time?: number} | null}
 */
export function titleRequest(params, settings) {
  const asked = params.get('title');
  if (asked === 'off') return null;
  if (asked === null && ['paused', 'at', 'bench', 'journey'].some((name) => params.has(name))) return null;
  const time = params.has('t') ? Number(params.get('t')) : undefined;
  return { mode: asked in STARTS ? asked : startMode(settings, params), time: Number.isFinite(time) ? time : undefined };
}

export function createTitle(ctx) {
  const { events, input, params, settings } = ctx;
  const root = document.getElementById('title');
  let clock = null;
  let film = null;
  let lastScene = null;
  let waited = false;
  let held = null;
  let rewinding = false; // going dark, to play the story from the beginning

  const title = {
    /** Starts from `mode`: 'intro' | 'cathedral' | 'calm'. */
    start(mode, time) {
      // The film begins and ends beside Earth, so playing it again from far away brings the ship home.
      if (ctx.atlas.lyFromHome(ctx.flight.state.position) * KM_PER_LIGHT_YEAR > LEFT_HOME_KM) ctx.flight.jumpTo('earth');
      clock = createTitleClock(mode, time);
      lastScene = null;
      waited = false;
      rewinding = false;
      input.blocked = true;
      root.hidden = false;
      film = createFilm(ctx, mode);
      events.emit('title:started', { mode });
    },
    /** Dive into the game. Safe to call at any moment, more than once. */
    begin() {
      if (!clock?.begin()) return;
      rewinding = false;
      settings.set('introSeen', true);
    },
    /** From the settled title: fade out, then play the whole story again. */
    playAgain() {
      if (clock && !clock.state.begun) rewinding = true;
    },
    /** The game loop calls this instead of the game's updates while `phase` is not 'off'. */
    update(frame) {
      // Wait in the dark until the first picture is ready.
      if (held) Object.assign(clock.state, held);
      else if (film.canOpen) clock.update(frame.dt, film.sceneReady, film.gameReady);
      const rewind = Math.min(1, Math.max(0, clock.state.rewind + (rewinding ? 1 : -1) * (Math.min(frame.dt, 0.1) / REWIND_SECONDS)));
      if (rewinding && rewind === 1) {
        rewinding = false;
        clock = createTitleClock('intro');
        film.restart();
      } else clock.state.rewind = rewind;
      const { state } = clock;
      if (state.scene !== lastScene) {
        lastScene = state.scene;
        events.emit('title:scene', { scene: state.scene, told: state.told });
      }
      if (state.mode === 'intro' && state.told) settings.set('introSeen', true);
      if (state.begun && state.phase === 'playing' && !waited) {
        waited = true;
        events.emit('title:waiting', {});
      }
      if (state.phase === 'diving' && !state.announced) {
        state.announced = true;
        events.emit('title:begin', { mode: state.mode, scene: state.scene, time: state.time, seconds: state.diveSeconds });
      }
      film.update(frame, state);
      screen.update(frame);
      if (state.phase === 'off') {
        film.dispose();
        film = null;
        clock = null;
        root.hidden = true;
        input.blocked = false;
        events.emit('title:done', {});
      }
    },
  };
  Object.assign(title, {
    /** For tools/title.mjs: hold the film at one story time, or part way through a dive from there. Null lets it run. */
    show(time, dive = 0) { held = time === null ? null : { time, dive, text: textAt(time, clock.state.mode) }; },
  });
  Object.defineProperty(title, 'film', { get: () => film });
  // ctx.title.phase, .time, .text and the rest are the clock's; see timeline.js.
  for (const key of Object.keys(OFF)) Object.defineProperty(title, key, { get: () => (clock?.state ?? OFF)[key] });

  const screen = createTitleScreen({ ...ctx, title }, root);
  events.on('title:replay', () => { if (!clock) title.start(settings.get('reducedMotion') ? 'calm' : 'intro'); });
  return title;
}

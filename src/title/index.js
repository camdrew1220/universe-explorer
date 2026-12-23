// The title sequence: runs the shared clock, draws the film, and hands over to
// the game. The words over it are in src/ui/title/ and its music is in src/audio/.

import { createFilm } from './film.js';
import { createTitleScreen } from '../ui/title/index.js';
import { startMode } from '../ui/title/mode.js';
import { STARTS, createTitleClock, textAt } from './timeline.js';

/** Shown to everyone only once the whole sequence runs through; until then, open `?title`. */
export const TITLE_ON = false;

const OFF = Object.freeze({
  phase: 'off', mode: null, time: 0, loops: 0, scene: null, ambient: 0, holding: false, begun: false,
  dive: 0, diveSeconds: 0, text: Object.freeze({ title: 0, line: 0, prompt: 0, imagined: 0 }),
});

/**
 * ?title=off skips it; ?title=intro, cathedral or calm picks how it opens; ?t=21
 * picks the moment. Test pages (?paused, ?at) go straight to the game.
 * @returns {{mode: string, time?: number} | null}
 */
export function titleRequest(params, settings) {
  const asked = params.get('title');
  if (asked === 'off') return null;
  if (asked === null && (!TITLE_ON || params.has('paused') || params.has('at'))) return null;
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

  const title = {
    /** Starts from `mode`: 'intro' | 'cathedral' | 'calm'. */
    start(mode, time) {
      clock = createTitleClock(mode, time);
      lastScene = null;
      waited = false;
      input.blocked = true;
      root.hidden = false;
      film = createFilm(ctx, mode);
      events.emit('title:started', { mode });
    },
    /** Dive into the game. Safe to call at any moment, more than once. */
    begin() {
      if (clock?.begin()) settings.set('introSeen', true);
    },
    /** The game loop calls this instead of the game's updates while `phase` is not 'off'. */
    update(frame) {
      // Wait in the dark until the first picture is ready.
      if (held) Object.assign(clock.state, held);
      else if (film.canOpen) clock.update(frame.dt, film.sceneReady, film.gameReady);
      const { state } = clock;
      if (state.scene !== lastScene) {
        lastScene = state.scene;
        events.emit('title:scene', { scene: state.scene, loops: state.loops });
      }
      if (state.loops > 0) settings.set('introSeen', true);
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
    /** For tools/title.mjs: hold the film at one story time, or part way through a dive from there. */
    show(time, dive = 0) { held = { time, dive, text: textAt(time, clock.state) }; },
  });
  Object.defineProperty(title, 'film', { get: () => film });
  // ctx.title.phase, .time, .text and the rest are the clock's; see timeline.js.
  for (const key of Object.keys(OFF)) Object.defineProperty(title, key, { get: () => (clock?.state ?? OFF)[key] });

  const screen = createTitleScreen({ ...ctx, title }, root);
  events.on('title:replay', () => { if (!clock) title.start(settings.get('reducedMotion') ? 'calm' : 'intro'); });
  return title;
}

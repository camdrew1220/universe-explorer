// Voyage: starts the story game and runs it. Loaded by src/main.js only for `?voyage`, and then
// Explore is never started, so none of its memory is in use.
//
// Address: `?voyage` goes on from the last safe place. `?voyage=husk|ring|storm|moon|star` starts
// at a place, for testing, and never saves. `&autoplay` lets it play itself, `&paused` waits for
// `voyage.step(dt)`, `&fps` shows the frame rate, `&quality=low|medium|high` for this visit only.

import { createEvents } from '../engine/events.js';
import { createSettings } from '../engine/settings.js';
import { createLoop } from '../engine/loop.js';
import { createControls } from './controls.js';
import { createMenu } from './menu.js';
import { createSaves } from './saves.js';
import { createSound } from './sound/index.js';
import { createVoyageView } from './view/index.js';
import { createBar } from './bar.js';
import { createWords } from './words.js';
import { createGame } from './rules/game.js';
import { STARTS } from './rules/map.js';
import { TUNING as T } from './tuning.js';

const PLACE_KEYS = { Digit1: 'husk', Digit2: 'ring', Digit3: 'storm', Digit4: 'moon', Digit5: 'star' };
const LONGEST = 0.1; // seconds one frame may move the game on; a slow start must not cost light

function loadStyles() {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('../../css/voyage.css', import.meta.url).href;
  const ready = new Promise((resolve) => { link.onload = link.onerror = resolve; });
  document.head.append(link);
  return ready;
}

export async function startVoyage({ canvas, root, boot, params }) {
  document.title = 'Voyage';
  document.documentElement.classList.add('voyage');
  boot.textContent = '';
  const events = createEvents();
  const saves = createSaves();
  const settings = createSettings(events, saves.settings);
  if (['low', 'medium', 'high'].includes(params.get('quality'))) {
    const { get } = settings;
    settings.get = (key) => (key === 'quality' ? params.get('quality') : get(key));
  }
  const styles = loadStyles();
  root.className = 'is-voyage';
  const view = createVoyageView(canvas, settings, events);
  const words = createWords(root);
  const bar = createBar(root);
  const sound = createSound(settings);

  let place = params.get('voyage') in STARTS ? params.get('voyage') : null;
  let game = null;
  let play = null; // the automatic player
  let paused = false;
  let time = 0;
  let unsaved = 0;
  let undrawn = 0; // seconds since the last picture
  let over = null; // seconds since the picture began to go dark at the end of the chapter
  let canStore = true;
  const unseen = []; // events since the last frame drawn

  function begin(save) {
    game = createGame({ save, start: place });
    view.cut();
  }
  const store = () => { if (!place && game.state.phase !== 'husk') saves.store(game.save()); };
  const restart = () => { location.search = place ? `?voyage=${place}` : '?voyage'; };

  /** The chapter is over, and the title comes back. */
  function finish() {
    if (over === Infinity) return;
    over = Infinity;
    store();
    location.search = '';
  }
  /** Whoever has read the last words may go on at once. */
  const isRead = () => over !== null && over > T.finale.fade + T.finale.wait + 1;

  function pause(on) {
    if (paused === on) return;
    paused = on;
    controls.block(on);
    sound.pause(on);
    root.classList.toggle('is-paused', on);
    if (on) { menu.show(); store(); } else { menu.hide(); canvas.focus({ preventScroll: true }); sound.start(); }
  }
  const menu = createMenu(root, {
    settings,
    resume: () => pause(false),
    startOver: () => { saves.clear(); place = null; canStore = false; restart(); },
    leave: () => { store(); location.search = ''; },
    has: (part) => game.state.grown[part] > 0,
  });

  const controls = createControls(canvas, {
    onKey(event) {
      if (isRead()) { finish(); return true; }
      sound.start();
      if (event.code === 'Escape' || event.code === 'KeyP') { pause(!paused); return true; }
      if (event.code === 'KeyM') { settings.set('muted', !settings.get('muted')); return true; }
      // Hidden: with the menu open, 1 to 5 go to the five places.
      if (paused && PLACE_KEYS[event.code]) { store(); canStore = false; place = PLACE_KEYS[event.code]; restart(); return true; }
      return false;
    },
  });
  addEventListener('pointerup', () => { if (isRead() && !paused) finish(); else sound.start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  addEventListener('pagehide', () => { if (canStore) store(); });
  events.on('settings:changed', () => { sound.setVolumes(); menu.draw(); });

  function step(dt, draw = true) {
    const { state } = game;
    const moving = paused ? 0 : Math.min(dt, LONGEST);
    const typed = controls.read(moving);
    if (!paused) {
      game.step(moving, play ? play() : voyage.input ?? typed);
      time += moving;
    }
    const happened = game.events.splice(0);
    for (const event of happened) {
      if (event.type === 'line') words.line(event.id);
      if (event.type === 'lesson') words.lesson(event.id);
      if (event.type === 'learned') words.learned(event.id);
      if (event.type === 'save') store();
      if (event.type === 'entered') words.entered(event.place);
      if (event.type === 'over') { over = 0; sound.fadeOut(T.finale.fade); }
      voyage.heard?.(event);
    }
    unsaved += moving;
    if (unsaved > 10) { unsaved = 0; store(); }
    if (over !== null) over += moving;
    words.update(moving, { area: state.area, over,
      busy: state.phase === 'husk' ? state.time < T.area.first : state.phase !== 'fly' || Boolean(state.echo || state.growing),
      mouse: play ? null : controls.mouse, quiet: paused || state.phase === 'dormant',
      rest: state.rest.at && state.phase === 'fly' && !state.growing ? (state.light < game.capacity() - 0.5 ? 'filling' : 'full') : null,
      choices: view.choices(state), growing: state.growing && { part: state.growing.part, first: state.growing.level === 1 && state.growing.part !== 'leaves' } });
    bar.update(moving, state, happened.some(({ type }) => type === 'full'));
    sound.update({ state, happened, ready: game.isReady });
    unseen.push(...happened);
    undrawn += dt;
    if (draw) view.render({ state, dt: undrawn, time, happened: unseen.splice(0), ready: game.isReady, finished: game.isFinished(), shipSize: game.size(), reducedMotion: settings.get('reducedMotion') });
    if (draw) undrawn = 0;
    const { fade, wait, card, leaves } = T.finale;
    if (over !== null && over > fade + wait + card + leaves) finish();
    voyage.frame?.(dt);
  }
  const loop = createLoop((frame) => step(frame.dt));
  const voyage = {
    view, sound, words, settings, loop, controls,
    get game() { return game; },
    get state() { return game.state; },
    get paused() { return paused; },
    pause,
    /** Move on by hand while the loop is stopped. `draw` false only plays. */
    step,
    /** Set this to steer from outside, for the checks in tools/. */
    input: null,
  };
  globalThis.voyage = voyage;

  begin(place ? null : saves.load());
  if (params.has('autoplay')) {
    const { createAutoplay } = await import('./autoplay.js');
    const order = params.get('autoplay').split(',').filter((id) => ['ring', 'storm', 'moon'].includes(id));
    play = createAutoplay(game, { order: order.length === 3 ? order : undefined });
  }
  if (params.has('fps')) {
    const shown = document.createElement('p');
    shown.className = 'rate';
    root.append(shown);
    let count = 0;
    let since = 0;
    voyage.frame = (dt) => { count += 1; since += dt; if (since >= 0.5) { shown.textContent = Math.round(count / since); count = since = 0; } };
  }
  sound.prepare();
  await Promise.all([styles, view.prepare()]);
  controls.block(false);
  canvas.focus({ preventScroll: true });
  voyage.ready = true;
  if (!params.has('paused')) loop.start();
  // Coming from the title, sound may go on at once where the browser allows it. Otherwise it waits for a key.
  if (document.referrer.startsWith(location.origin) && !params.has('paused')) sound.start();
  return voyage;
}

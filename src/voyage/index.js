// Voyage: starts the story game and runs it. Loaded by src/main.js only for `?voyage`, and then
// Explore is never started, so none of its memory is in use.
//
// Address: `?voyage` asks which chapter to play, and `&chapter=1`, `2` or `3` goes straight there, on from the
// last safe place. `?voyage=husk|ring|storm|moon|star`, or in Chapter 2 `shore|nursery|twins|slow|stay|center`,
// or in Chapter 3 `crossing|first|silent|end|after|seed`, // starts at a place, for testing, and never saves. `&autoplay` lets it play itself, `&paused` waits for
// `voyage.step(dt)`, `&fps` shows the frame rate, `&quality=low|medium|high` for this visit only. `&bench` is
// the speed check (bench.js), which goes through Chapter 1 and then opens itself again as `&bench=2` and `&bench=3`.

import { createEvents } from '../engine/events.js';
import { createSettings } from '../engine/settings.js';
import { createLoop } from '../engine/loop.js';
import { createControls } from './controls.js';
import { chooseChapter } from './chooser.js';
import { createMemoriesPage } from './memories-page.js';
import { createMenu } from './menu.js';
import { createLookBack, createReplay } from './replay.js';
import { createSaves } from './saves.js';
import { createSound } from './sound/index.js';
import { createVoyageView } from './view/index.js';
import { createBar } from './bar.js';
import { createEdge } from './edge.js';
import { createWords } from './words.js';
import { ECHOES, tellsOf } from './rules/echoes.js';
import { createGame } from './rules/game.js';
import { CHAPTER_OF, OVER } from './story.js';
import { TUNING as T } from './tuning.js';

const PLACE_KEYS = { 1: ['husk', 'ring', 'storm', 'moon', 'star'], 2: ['shore', 'nursery', 'twins', 'slow', 'stay', 'center'], 3: ['crossing', 'first', 'silent', 'end', 'after', 'seed'] };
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

  let place = Object.values(PLACE_KEYS).flat().find((id) => id === params.get('voyage')) ?? null;
  const journey = saves.journey();
  const measures = params.has('bench');
  if (measures) place = { 2: 'shore', 3: 'crossing' }[params.get('bench')] ?? 'husk'; // so nothing is saved
  const ORDER = (params.get('autoplay') ?? '').split(',');
  const chapterOf = (id) => Number(Object.keys(PLACE_KEYS).find((one) => PLACE_KEYS[one].includes(id)) ?? 0);
  let chapter = chapterOf(place) || (PLACE_KEYS[params.get('chapter')] ? Number(params.get('chapter')) : Math.max(1, ...ORDER.map(chapterOf)));
  if (!place && !params.has('chapter') && !params.has('paused') && !params.has('autoplay')) {
    await styles;
    chapter = await chooseChapter(root, { journey, begun: (one) => Boolean(saves.load(one)) });
    history.replaceState(null, '', `?voyage&chapter=${chapter}`);
  }
  // Chapters 2 and 3 are only loaded when they are played. `two` is either of them.
  const two = chapter === 2 ? await import('./two/index.js') : chapter === 3 ? await import('./three/index.js') : null;
  const options = saves.options();
  // One orange star in the empty part of the sky for each time I have finished the game.
  const view = createVoyageView(canvas, settings, events, two, { stars: params.has('stars') ? Number(params.get('stars')) : journey.stars });
  const words = createWords(root, { over: OVER[chapter] });
  const bar = createBar(root);
  const edge = createEdge(root);
  const sound = createSound(settings, two?.MUSIC);

  let game = null;
  let play = null; // the automatic player
  let paused = false;
  let time = 0;
  let unsaved = 0;
  let undrawn = 0; // seconds since the last picture
  let over = null; // seconds since the picture began to go dark at the end of the chapter
  let canStore = true;
  const unseen = []; // events since the last frame drawn
  let replay = null; // a scene that is played again, while the game stands still
  let backTo = null; // the scene on the Memories page to come back to

  function begin(save) {
    game = two ? two.createGame({ save, start: place, before: journey.before }) : createGame({ save, start: place });
    // Whoever has not played Chapter 1 sees a little of it first.
    if (two && !save && !place && !journey.before && !journey.ended.length && !params.has('autoplay') && !params.has('paused')) look(createLookBack());
    view.cut();
  }
  const store = () => {
    if (place || game.state.phase === 'husk') return;
    saves.store(game.save(), chapter);
    Object.assign(journey, { last: chapter });
    if (game.isOver()) {
      if (!journey.ended.includes(chapter)) journey.ended.push(chapter);
      if (chapter === 1) journey.before = { grown: game.state.grown, seen: game.state.seen };
    }
    saves.keepJourney(journey);
  };
  /** My star has lit. It stays, in every game to come. */
  const kindle = () => { if (place || replay) return; journey.stars += 1; if (!journey.met.includes('ending')) journey.met.push('ending'); if (!journey.ended.includes(3)) journey.ended.push(3); store(); };
  const restart = () => { location.search = place ? `?voyage=${place}` : `?voyage&chapter=${chapter}`; };

  function look(next) {
    replay = next;
    view.settle(replaySize());
    edge.show(0);
    root.classList.add('is-replaying');
  }
  /** Back from a scene that was played again. */
  function lookedBack() {
    replay = null;
    view.settle(game.size());
    root.classList.remove('is-replaying');
    words.names([]);
    words.tells(null);
    view.cut();
    if (backTo) { sound.pause(true); page.show(backTo); backTo = null; }
  }

  /** The chapter is over, and the title comes back. */
  function finish() {
    if (over === Infinity) return;
    over = Infinity;
    store();
    location.search = '';
  }
  /** Whoever has read the last words may go on at once. */
  const isRead = () => chapter !== 3 && over !== null && over > T.finale.fade + T.finale.wait + 1;

  function pause(on) {
    if (paused === on) return;
    paused = on;
    page.hide();
    controls.block(on);
    sound.pause(on);
    root.classList.toggle('is-paused', on);
    if (on) { menu.show(); store(); } else { menu.hide(); canvas.focus({ preventScroll: true }); sound.start(); }
  }
  const menu = createMenu(root, {
    settings,
    resume: () => pause(false),
    memories: () => { menu.hide(); page.show(); },
    chapters: () => { store(); location.search = '?voyage'; },
    startOver: () => { saves.clear(chapter); place = null; canStore = false; restart(); },
    leave: () => { store(); location.search = ''; },
    has: (part) => game.state.grown[part] > 0,
    ending: chapter !== 3 ? null : { get taps() { return options.taps; }, set taps(on) { options.taps = on; saves.keepOptions(options); } },
  });

  const page = createMemoriesPage(root, {
    met: () => journey.met,
    replay(id) {
      // The end is not watched but done, by hand, and then again and again: it is never saved from there.
      if (id === 'ending') { store(); canStore = false; location.search = '?voyage=end'; return; }
      const where = CHAPTER_OF[id];
      if (where && where !== chapter) { store(); canStore = false; location.search = `?voyage&chapter=${where}&memory=${id}`; return; }
      backTo = id; page.hide(); sound.pause(false); look(createReplay([[id]], { two, game })); },
    back: () => { page.hide(); menu.show(); },
    // Whoever is pointed at brings back a trace of its music.
    async listen(who) {
      sound.recall(null);
      if (!who) return;
      const { recallOf } = await import('./two/band.js');
      if (page.open) sound.recall(recallOf(who));
    },
    calm: () => settings.get('reducedMotion'),
  });

  const controls = createControls(canvas, {
    onKey(event) {
      if (replay) { if (!['MetaLeft', 'MetaRight', 'KeyM'].includes(event.code)) { sound.start(); replay.skip(); return true; } }
      if (isRead()) { finish(); return true; }
      sound.start();
      if (page.open && event.code === 'Escape') { page.hide(); menu.show(); return true; }
      if (event.code === 'Escape' || event.code === 'KeyP') { pause(!paused); return true; }
      if (event.code === 'KeyM') { settings.set('muted', !settings.get('muted')); return true; }
      // Hidden: with the menu open, 1 to 5 go to the five places, and in Chapter 2 1 to 6 to its six.
      const wanted = /^Digit\d$/.test(event.code) ? PLACE_KEYS[chapter][event.code.at(-1) - 1] : null;
      if (paused && wanted) { store(); canStore = false; place = wanted; restart(); return true; }
      return false;
    },
  });
  addEventListener('pointerup', () => { if (replay && !backTo) replay.skip(); if (isRead() && !paused) finish(); else sound.start(); });
  // Safari lets sound begin only shortly after a press, and a button held to fly may be let go much later.
  addEventListener('pointerdown', () => { if (!paused) sound.start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  addEventListener('pagehide', () => { if (canStore) store(); });
  // Going back in the browser would show this page as it was left, maybe dark at its end, and with an older save in mind.
  addEventListener('pageshow', ({ persisted }) => { if (persisted) { canStore = false; location.reload(); } });
  // If the browser takes the graphics card away, everything made on it is gone: on from the last save, but never in a circle.
  canvas.addEventListener('webglcontextlost', () => {
    if (measures || performance.now() < 20000) return;
    store();
    canStore = false;
    location.reload();
  });
  // Safari forgets what a site keeps if it is not used for a week, unless it grants this. Firefox would ask, so it is left alone.
  if (!measures && !/Firefox/.test(navigator.userAgent)) navigator.storage?.persist?.().catch(() => {});
  events.on('settings:changed', () => { sound.setVolumes(); menu.draw(); });

  function step(dt, draw = true) {
    if (replay) { again(Math.min(dt, LONGEST), draw); return; }
    const { state } = game;
    const moving = paused ? 0 : Math.min(dt, LONGEST);
    const typed = controls.read(moving);
    if (!paused) {
      game.step(moving, { ...(play ? play() : voyage.input ?? typed), taps: options.taps });
      time += moving;
    }
    const happened = game.events.splice(0);
    for (const event of happened) {
      if (event.type === 'line') words.line(event.id);
      if (event.type === 'lesson') words.lesson(event.id);
      if (event.type === 'learned') words.learned(event.id);
      if (event.type === 'save') store();
      if (event.type === 'echoed' && event.id !== 'slow-after' && !place && !journey.met.includes(event.id)) { journey.met.push(event.id); store(); }
      if (event.type === 'entered') words.entered(event.place);
      if (event.type === 'lights') kindle();
      if (event.type === 'over') { over = 0; sound.fadeOut(chapter === 3 ? T.last.out : T.finale.fade); }
      voyage.heard?.(event);
    }
    unsaved += moving;
    if (unsaved > 10) { unsaved = 0; store(); }
    if (over !== null) over += moving;
    words.update(moving, { area: state.area, tally: game.tally?.() ?? null, over: chapter === 3 ? null : over, telling: Boolean(two && state.echo && state.echo.id !== 'slow-after'),
      busy: state.phase === 'husk' ? state.time < T.area.first : state.phase !== 'fly' || Boolean(state.echo || state.growing),
      mouse: play ? null : controls.mouse, quiet: paused || state.phase === 'dormant',
      rest: state.rest.at && state.phase === 'fly' && !state.growing ? (state.light < game.capacity() - 0.5 ? 'filling' : 'full') : null,
      why: state.rest.nothing, choices: view.choices(state), growing: state.growing && { part: state.growing.part, first: state.growing.level === 1 && state.growing.part !== 'leaves' } });
    if (chapter === 3) words.ending(moving, paused ? null : signOf(state), two.wordsAt(state));
    bar.update(moving, state, happened.some(({ type }) => type === 'full'));
    sound.update({ state, happened, ready: game.isReady });
    unseen.push(...happened);
    undrawn += dt;
    if (draw) view.render({ state, dt: undrawn, time, happened: unseen.splice(0), ready: game.isReady, finished: game.isFinished(), shipSize: game.size(), reducedMotion: settings.get('reducedMotion') });
    if (draw) { undrawn = 0; words.names(view.names()); words.tells(tellsIn(state)); edge.show(state.cue.share, view.aside(state.cue.direction), time); }
    const { fade, wait, card, leaves } = T.finale;
    if (over !== null && over > (chapter === 3 ? T.last.out : fade + wait + card + leaves)) finish();
    voyage.frame?.(dt);
  }
  /** The last signs of the game: one key, and no word. */
  const signOf = ({ phase, end, seed }) => (phase === 'seed' ? (seed.ready && seed.part === 'asleep' ? 'W' : null)
    : phase === 'fly' && ((end.part === 'asks' && (!end.first || end.seconds > T.last.line)) || (end.part === 'gives' && !end.on && end.let > 1.2)) ? 'Space' : null);
  const tellsIn = ({ echo }) => (!echo ? null : echo.id in ECHOES ? tellsOf(ECHOES[echo.id], echo.seconds) : two?.tellsAt(echo.id, echo.seconds) ?? null);
  const replaySize = () => (replay?.clip in (two?.TALES ?? {}) ? two.sizeIn(replay.clip) : game.size());
  /** One frame of a scene that is played again. */
  function again(dt, draw) {
    const { state, past, happened, curtain } = replay.step(dt);
    time += dt;
    undrawn += dt;
    controls.read(0);
    sound.update({ state, happened, ready: () => false });
    if (draw) {
      view.render({ state, dt: undrawn, time, happened, ready: () => false, finished: game.isFinished(), shipSize: replaySize(), reducedMotion: settings.get('reducedMotion'), past, curtain });
      words.names(view.names());
      words.tells(tellsIn(state));
      undrawn = 0;
    }
    if (replay.done) lookedBack();
  }
  let bench = null;
  const loop = createLoop((frame) => { step(frame.dt); bench?.frame(frame.dt); });
  const voyage = {
    view, sound, words, settings, loop, controls, canvas,
    get game() { return game; },
    get state() { return game.state; },
    get paused() { return paused; },
    pause,
    look: (id, from) => look(createReplay([[id, from]], { two, game })),
    /** For the speed check: this place from the beginning, played so many seconds ahead by `makePlayer(game)`, which then goes on. */
    visit(id, seconds, makePlayer) {
      if (replay) lookedBack();
      place = id;
      begin(null);
      play = makePlayer(game);
      for (let t = 0; t < seconds; t += 1 / 30) { game.step(1 / 30, play()); time += 1 / 30; }
      game.events.length = 0;
      over = null;
      view.settle(game.size());
      view.cut();
    },
    get bench() { return bench; },
    lookBack: () => look(createLookBack()),
    get replay() { return replay; },
    /** Move on by hand while the loop is stopped. `draw` false only plays. */
    step,
    /** Set this to steer from outside, for the checks in tools/. */
    input: null,
  };
  globalThis.voyage = voyage;

  begin(place ? null : saves.load(chapter));
  if (params.has('autoplay')) {
    const { createAutoplay } = chapter === 3 ? { createAutoplay: two.createPlayer } : await import('./autoplay.js');
    const order = ORDER.filter((id) => (two?.COURSE ? two.COURSE.places : ['ring', 'storm', 'moon']).includes(id));
    play = createAutoplay(game, { course: two?.COURSE, order: order.length === 3 ? order : undefined });
  }
  if (params.has('fps')) {
    const shown = document.createElement('p');
    shown.className = 'rate';
    root.append(shown);
    let count = 0;
    let since = 0;
    voyage.frame = (dt) => { count += 1; since += dt; if (since >= 0.5) { shown.textContent = Math.round(count / since); count = since = 0; } };
  }
  const began = performance.now();
  sound.prepare();
  await Promise.all([styles, view.prepare()]);
  if (measures) {
    const { createBench } = await import('./bench.js');
    bench = createBench(voyage, { root, chapter, course: two?.COURSE, createPlayer: chapter === 3 ? two.createPlayer : null, goesOn: chapter > 1, only: params.get('only')?.split(','), readySeconds: (performance.now() - began) / 1000 });
  }
  controls.block(false);
  canvas.focus({ preventScroll: true });
  voyage.ready = true;
  if (!params.has('paused')) loop.start();
  // Sent here from the Memories page of another chapter, to see one of this one.
  const wantedScene = params.get('memory');
  if (wantedScene && CHAPTER_OF[wantedScene] === chapter && journey.met.includes(wantedScene)) {
    history.replaceState(null, '', `?voyage&chapter=${chapter}`);
    pause(true);
    menu.hide();
    backTo = wantedScene;
    look(createReplay([[wantedScene]], { two, game }));
  }
  // Coming from the title, sound may go on at once where the browser allows it. Otherwise it waits for a key.
  if (document.referrer.startsWith(location.origin) && !params.has('paused')) sound.start();
  return voyage;
}

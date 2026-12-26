// Starts the app and wires the systems together. Each system lives in its own
// folder and is reached only through `ctx`; see CLAUDE.md for the contracts.

import { createAtlas } from './core/atlas.js';
import { createSolarSystem } from './core/solar-system.js';
import { createEvents } from './engine/events.js';
import { createSettings } from './engine/settings.js';
import { createView } from './engine/view.js';
import { createSunlight } from './engine/sunlight.js';
import { createWork } from './engine/work.js';
import { createLoop } from './engine/loop.js';
import { createSteady, frameLimit } from './engine/frame-limit.js';
import { getQuality } from './engine/quality.js';
import { isRefiningMotion, isSharpening, refinerReport, tuning } from './engine/refine.js';
import { createHaste, createPatience } from './engine/refine-plan.js';
import { createWorlds } from './worlds/index.js';
import { createFlight } from './flight/index.js';
import { PLACES } from './galaxy/places/index.js';
import { createGalaxy } from './galaxy/index.js';
import { createJourney, journeyRequest } from './journey/index.js';
import { createUniverse } from './universe/index.js';
import { UNIVERSE_PLACES } from './universe/places/index.js';
import { createSky } from './sky/index.js';
import { createTitle, titleRequest } from './title/index.js';
import { createUI } from './ui/index.js';
import { createAudio } from './audio/index.js';

const boot = document.getElementById('boot');

/** ?date=2030-01-01T00:00:00Z overrides the device's date, for testing. */
function sessionDate(params) {
  const date = new Date(params.get('date') ?? Date.now());
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

const COOLER_RAYS = 0.6;

/** Is another window in use? Any sign of life here ends it at once. */
function watchFocus() {
  let away = false;
  addEventListener('blur', () => { away = true; });
  for (const sign of ['focus', 'pointermove', 'pointerdown', 'keydown']) addEventListener(sign, () => { away = false; }, true);
  return () => away;
}

/** ?bench=saturn,orion-nebula visits only those, for tools/bench.mjs. */
const benchOptions = (params) => ({ only: params.get('bench') ? params.get('bench').split(',') : null });

function start() {
  const params = new URLSearchParams(location.search);
  const events = createEvents();
  const settings = createSettings(events);
  const system = createSolarSystem(sessionDate(params));
  const isAway = watchFocus();
  // Clouds cost far less once they are sharp, so moving and resting are judged apart.
  const steady = { moving: createSteady(), resting: createSteady() };
  const patience = createPatience();
  const haste = createHaste();
  const pacer = () => steady[refinerReport().every(({ finished }) => finished) ? 'resting' : 'moving'];
  const chosenLimit = () => frameLimit({
    chosen: settings.get('frameLimit'), cooler: settings.get('cooler'), menu: ctx.ui?.isBehindMenu, away: isAway(),
  });
  // Low and Medium draw fewer pixels instead (engine/pace.js).
  const limit = () => Math.min(chosenLimit(), getQuality(settings).softens || isSharpening() ? Infinity : pacer().limit);
  const view = createView(document.getElementById('view'), settings, events, () => limit() < 60 || isSharpening());
  const atlas = createAtlas(system, [...PLACES, ...UNIVERSE_PLACES]);
  const sunlight = createSunlight(view, atlas);

  const ctx = { params, events, settings, system, atlas, view, sunlight, work: createWork(view.renderer.getContext()), input: { blocked: false } };
  ctx.flight = createFlight(ctx);
  ctx.worlds = createWorlds(ctx);
  ctx.sky = createSky(ctx);
  ctx.galaxy = createGalaxy(ctx);
  ctx.universe = createUniverse(ctx);
  ctx.journey = createJourney(ctx);
  /** The one label on screen: how true this place looks, or the open space around the ship. */
  ctx.accuracyOf = (place) => (!place ? ctx.universe.accuracy ?? ctx.sky.accuracy : place.galactic ? ctx.galaxy.accuracyOf(place) : ctx.worlds.accuracyOf(place));
  ctx.audio = createAudio(ctx);
  ctx.title = createTitle(ctx);
  ctx.ui = createUI(ctx, document.getElementById('ui'));

  ctx.loop = createLoop((frame) => {
    view.begin(frame);
    if (ctx.title.phase !== 'off') {
      ctx.title.update(frame); // the title sequence runs in place of the game
      ctx.audio.update(frame);
      ctx.work.run();
      return;
    }
    const sharpening = isSharpening(); // its frames are longer on purpose
    if (chosenLimit() >= 60 && !ctx.loop.unlimited && !sharpening) pacer().add(frame.dt);
    tuning.haste = haste.add(frame.dt, isRefiningMotion() && chosenLimit() >= 60);
    tuning.patience = patience.add(frame.dt, sharpening && chosenLimit() >= 60);
    ctx.journey.update(frame); // says where The Last Journey has come to
    ctx.flight.update(frame); // moves the ship, then calls view.setCamera
    sunlight.update(ctx.flight.state.telescope?.sunKm);
    ctx.worlds.update(frame);
    ctx.sky.update(frame);
    ctx.galaxy.update(frame);
    ctx.universe.update(frame);
    ctx.journey.draw(frame);
    ctx.work.run(ctx.galaxy.waiting);
    ctx.audio.update(frame);
    ctx.ui.update(frame);
    view.render(frame);
    ctx.bench?.update(frame);
  }, limit);
  const applyCooler = () => { tuning.rays = settings.get('cooler') ? COOLER_RAYS : 1; };
  applyCooler();
  events.on('settings:changed', applyCooler);

  globalThis.explorer = ctx; // for tools/ and the browser console
  boot.textContent = '';
  const opening = titleRequest(params, settings);
  if (opening) ctx.title.start(opening.mode, opening.time);
  const journey = !opening && journeyRequest(params);
  if (journey) ctx.journey.seek(journey.phase, journey.time);
  if (!params.has('paused')) ctx.loop.start();
  if (params.has('bench')) import('./bench/index.js').then(({ createBench }) => { ctx.bench = createBench(ctx, benchOptions(params)); });
}

/** ?voyage is a separate story game. Explore is not started at all, so it uses no memory meanwhile. */
function startVoyage(params) {
  const elements = { canvas: document.getElementById('view'), root: document.getElementById('ui'), boot, params };
  import('./voyage/index.js').then((voyage) => voyage.startVoyage(elements)).catch(cannotStart);
}

function cannotStart(error) {
  console.error(error);
  boot.textContent = 'Universe Explorer could not start 3D graphics. Try a current version of Chrome or Safari with hardware acceleration turned on.';
}

try {
  const params = new URLSearchParams(location.search);
  if (params.has('voyage')) startVoyage(params);
  else start();
} catch (error) {
  cannotStart(error);
}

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
import { createWorlds } from './worlds/index.js';
import { createFlight } from './flight/index.js';
import { PLACES } from './galaxy/places/index.js';
import { createGalaxy } from './galaxy/index.js';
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

function start() {
  const params = new URLSearchParams(location.search);
  const events = createEvents();
  const settings = createSettings(events);
  const system = createSolarSystem(sessionDate(params));
  const view = createView(document.getElementById('view'), settings, events);
  const atlas = createAtlas(system, PLACES);
  const sunlight = createSunlight(view, atlas);

  const ctx = { params, events, settings, system, atlas, view, sunlight, work: createWork(view.renderer.getContext()), input: { blocked: false } };
  ctx.flight = createFlight(ctx);
  ctx.worlds = createWorlds(ctx);
  ctx.sky = createSky(ctx);
  ctx.galaxy = createGalaxy(ctx);
  /** The one label on screen: how true this place looks, or the open space around the ship. */
  ctx.accuracyOf = (place) => (!place ? ctx.sky.accuracy : place.galactic ? ctx.galaxy.accuracyOf(place) : ctx.worlds.accuracyOf(place));
  ctx.audio = createAudio(ctx);
  ctx.title = createTitle(ctx);
  ctx.ui = createUI(ctx, document.getElementById('ui'));

  ctx.loop = createLoop((frame) => {
    if (ctx.title.phase !== 'off') {
      ctx.title.update(frame); // the title sequence runs in place of the game
      ctx.audio.update(frame);
      return;
    }
    ctx.flight.update(frame); // moves the ship, then calls view.setCamera
    sunlight.update();
    ctx.worlds.update(frame);
    ctx.sky.update(frame);
    ctx.galaxy.update(frame);
    ctx.audio.update(frame);
    ctx.ui.update(frame);
    view.render(frame);
  });

  globalThis.explorer = ctx; // for tools/ and the browser console
  boot.textContent = '';
  const opening = titleRequest(params, settings);
  if (opening) ctx.title.start(opening.mode, opening.time);
  if (!params.has('paused')) ctx.loop.start();
}

try {
  start();
} catch (error) {
  console.error(error);
  boot.textContent = 'Universe Explorer could not start 3D graphics. Try a current version of Chrome or Safari with hardware acceleration turned on.';
}

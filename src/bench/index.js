// The speed test, opened with ?bench. It visits every major place in the real app, turns the
// view, holds still, flies two trips, and writes down how long frames took. See report.js.

import { displacementKm, moveKm } from '../core/frames.js';
import { length, quatFromAxisAngle, quatMultiply, scale } from '../core/vec3.js';
import { refinerReport } from '../engine/refine.js';
import { h, setText } from '../ui/dom.js';
import { causesOf, summarize, writeReport } from './report.js';

const TURN_SECONDS = 3;
const STILL_SECONDS = 2; // timed once every cloud is finished
const SHARPEN_SECONDS = 10; // the longest wait for that
const SETTLE_SECONDS = 1; // after arriving, before timing starts
const PATIENCE_SECONDS = 20; // to wait for a place to be made
const TURN_DEGREES = 8; // a second
const TRIP_SECONDS = 10;
const STALL_MS = 50;
const STALLS_SHOWN = 12;

/** `inside`: how far from the middle, in radii. */
const STOPS = [
  { id: 'earth' }, { id: 'moon' }, { id: 'jupiter' }, { id: 'saturn' }, { id: 'sun' },
  { trip: 'orion-nebula', from: 'Earth' },
  { id: 'orion-nebula' }, { id: 'orion-nebula', inside: 0.3 },
  { id: 'eagle-nebula' }, { id: 'pillars-of-creation' }, { id: 'carina-nebula' }, { id: 'ring-nebula' }, { id: 'helix-nebula' },
  { id: 'crab-nebula' }, { id: 'crab-nebula', inside: 0.4 },
  { id: 'sagittarius-a' }, { id: 'betelgeuse' }, { id: 'pleiades' }, { id: 'omega-centauri' }, { id: 'milky-way' },
  { id: 'cathedral' }, { id: 'cathedral', inside: 0.3 }, { id: 'still-sea' }, { id: 'lantern' }, { id: 'lantern', inside: 0.3 },
  { trip: 'andromeda', from: 'the Lantern' },
  { id: 'andromeda' }, { id: 'large-magellanic-cloud' }, { id: 'small-magellanic-cloud' }, { id: 'cigar' }, { id: 'sombrero' }, { id: 'm87' },
  { id: 'antennae' }, { id: 'cartwheel' },
  { id: 'pale-drifter' }, { id: 'beneath-the-bell' }, { id: 'tempest' }, { id: 'tempest', inside: 0.2 }, { id: 'duel' }, { id: 'hearth' }, { id: 'domes' },
  { id: 'edge' },
  { trip: 'earth', from: 'the edge' },
];

function describeBrowser() {
  const agent = navigator.userAgent;
  const [, name, version] = /(Edg|Firefox|Chrome)\/([\d.]+)/.exec(agent) ?? /(Safari)\//.exec(agent) ?? [];
  const number = name === 'Safari' ? /Version\/([\d.]+)/.exec(agent)?.[1] : version;
  return `${name === 'Edg' ? 'Edge' : name ?? 'Unknown browser'} ${number ?? ''}, ${navigator.platform}`;
}

/** @param only ids to visit, for tools/bench.mjs, or null for all */
export function createBench(ctx, { only = null, seconds = 1 } = {}) {
  const { view, atlas, flight, settings, input, loop, work, events } = ctx;
  const { renderer } = view;
  const stops = STOPS.filter((stop) => !only || only.includes(stop.id ?? stop.trip));
  let step = null; // what is happening now: called with each frame
  let where = '';
  let before = null;
  let stalls = [];
  let mostTextures = 0;
  let cancel = false;
  let hidden = false;

  const status = h('p', { role: 'status' });
  const main = h('button.primary', { onclick: () => run() }, 'Start');
  const output = h('textarea', { hidden: true, readOnly: true, rows: 34, spellcheck: false, 'aria-label': 'Results' });
  const copy = h('button.primary', { hidden: true, onclick: copyAll }, 'Copy results');
  const intro = h('p', {}, `This makes ${stops.length} stops, trips among them, which takes about ${Math.ceil((stops.length * 13) / 60)} minutes. Make the window as large as you usually fly with, keep it in front, and leave the mouse and keyboard alone until it is done.`);
  const levels = h('span.choices', {}, ...['low', 'medium', 'high'].map((level) => h('button', { onclick: () => settings.set('quality', level), 'data-level': level }, level[0].toUpperCase() + level.slice(1))));
  const panel = h('section.bench', { 'aria-label': 'Speed test' }, h('h2', {}, 'Speed test'), intro, levels, status, output, h('div.actions', {}, main, copy));
  document.getElementById('ui').append(panel);
  const showLevel = () => { for (const button of levels.children) button.setAttribute('aria-pressed', String(button.dataset.level === settings.get('quality'))); };
  showLevel();
  events.on('settings:changed', showLevel);
  document.addEventListener('visibilitychange', () => { hidden ||= document.hidden; });

  const counts = () => {
    const { pixelRatio, width, height } = view.size;
    return { programs: renderer.info.programs.length, textures: renderer.info.memory.textures, pixels: width * height * pixelRatio ** 2, work: work.names };
  };
  /** Runs `each(ms, frame)` for every frame until it returns true. */
  const during = (each) => new Promise((resolve, reject) => {
    step = (ms, frame) => {
      if (cancel) { step = null; reject(new Error('stopped')); } else if (each(ms, frame)) { step = null; resolve(); }
    };
  });
  async function frames(howLong, each = () => {}) {
    const times = [];
    let codeMs = 0;
    let left = howLong * seconds;
    await during((ms, frame) => {
      if (times.length || ms > 0) times.push(ms);
      codeMs += loop.codeMs;
      each(frame);
      left -= ms / 1000;
      return left <= 0;
    });
    return { ...summarize(times), codeMs: codeMs / times.length };
  }
  const isReady = () => !ctx.galaxy.waiting && !work.busy;

  /** Waits for the clouds in view to finish. @returns seconds until they looked sharp and were finished, null for never, or null if there are none */
  async function sharpen() {
    if (!refinerReport().length) return null;
    const after = { sharp: null, finished: null, gaveUp: SHARPEN_SECONDS };
    let since = 0;
    await during((ms) => {
      since += ms / 1000;
      const pictures = refinerReport();
      for (const key of ['sharp', 'finished']) if (pictures.every((picture) => picture[key])) after[key] ??= since;
      return after.finished !== null || since > SHARPEN_SECONDS;
    });
    return after;
  }

  async function visit({ id, inside }) {
    const place = atlas.get(id);
    where = `${inside ? 'Inside ' : ''}${place.name}`;
    flight.jumpTo(id);
    if (inside) {
      const out = displacementKm(place.position, flight.state.position);
      flight.state.position = moveKm(place.position, scale(out, 1 / length(out)), place.radiusKm * inside);
    }
    let waited = 0;
    let readySeconds = null;
    let painting = false, painted = false; // the edge paints what lies around it
    where += ', arriving';
    await during((ms, { index }) => {
      waited += ms / 1000;
      const scene = ctx.galaxy.sceneOf(id);
      if (scene?.painted && !painting) { painting = true; scene.painted.then(() => { painting = false; painted = true; }); }
      if (index > started + 2 && isReady() && (!scene?.painted || painted)) readySeconds = waited;
      return readySeconds !== null || waited > PATIENCE_SECONDS;
    });
    await frames(SETTLE_SECONDS);
    where = where.replace(', arriving', ', turning');
    const turning = await frames(TURN_SECONDS, ({ dt }) => {
      flight.state.orientation = quatMultiply(flight.state.orientation, quatFromAxisAngle({ x: 0, y: 1, z: 0 }, (TURN_DEGREES * dt * Math.PI) / 180));
    });
    const rays = refinerReport().map((picture) => `${(picture.rays / 1e6).toFixed(2)}M`).join('+');
    where = where.replace(', turning', ', holding still');
    const sharpening = await sharpen();
    const still = await frames(STILL_SECONDS);
    const { width, height } = renderer.domElement;
    return {
      name: where.replace(', holding still', ''), turning, still, sharpening, readySeconds, codeMs: turning.codeMs,
      size: `${width}x${height}`, rays, roots: ctx.flight.ship.rootsReport,
    };
  }

  async function travel({ trip, from }) {
    where = `Trip from ${from} to ${atlas.get(trip).name}`;
    flight.setTarget(trip);
    await frames(1.5); // as a person would, after choosing
    flight.engageAutopilot({ seconds: TRIP_SECONDS });
    const turning = await frames(TRIP_SECONDS / seconds);
    const still = await frames(STILL_SECONDS);
    const { width, height } = renderer.domElement;
    return { name: where, turning, still, sharpening: null, readySeconds: null, codeMs: turning.codeMs, size: `${width}x${height}`, rays: '', roots: ctx.flight.ship.rootsReport };
  }

  let started = 0;
  async function run() {
    if (step) { cancel = true; return; }
    cancel = false;
    hidden = false;
    stalls = [];
    output.hidden = copy.hidden = levels.hidden = intro.hidden = true;
    main.textContent = 'Stop';
    main.className = '';
    panel.classList.add('is-running');
    input.blocked = true; // the ship flies itself
    loop.unlimited = true;
    const places = [];
    const textures = { start: counts().textures };
    mostTextures = textures.start;
    try {
      for (const [i, stop] of stops.entries()) {
        started = loop.frame.index;
        setText(status, `${i + 1} of ${stops.length}: ${stop.trip ? 'on the way to ' : ''}${atlas.get(stop.id ?? stop.trip).name}`);
        places.push(await (stop.trip ? travel(stop) : visit(stop)));
      }
      where = 'Earth, at the end';
      flight.jumpTo('earth');
      await frames(6);
      textures.end = counts().textures;
      textures.most = mostTextures;
      show(places, textures);
    } catch (error) {
      if (error.message !== 'stopped') throw error;
      setText(status, 'Stopped.');
      intro.hidden = levels.hidden = false;
    } finally {
      step = null;
      input.blocked = false;
      loop.unlimited = false;
      panel.classList.remove('is-running');
      main.textContent = 'Run it again';
    }
  }

  function show(places, textures) {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const { width, height } = view.size;
    const { domElement } = renderer;
    output.value = writeReport({
      date: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
      browser: describeBrowser(), card: gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      quality: settings.get('quality'), drawn: `${domElement.width}x${domElement.height}`, window: `${width}x${height}, ${devicePixelRatio} pixels a point`,
      limits: `Frame limit lifted for the test${settings.get('cooler') ? ', but Cooler and quieter is on' : ''}.${hidden ? ' The window was hidden for a while, so some times are wrong.' : ''}`,
      places, stalls: stalls.sort((a, b) => b.ms - a.ms).slice(0, STALLS_SHOWN), textures,
    });
    output.hidden = copy.hidden = false;
    setText(status, 'Done. Copy the results and paste them into the chat.');
  }
  async function copyAll() {
    try {
      await navigator.clipboard.writeText(output.value);
      copy.textContent = 'Copied';
    } catch {
      output.focus();
      output.select();
      copy.textContent = 'Press Command-C to copy';
    }
    setTimeout(() => { copy.textContent = 'Copy results'; }, 3000);
  }

  return {
    run,
    get report() { return output.value; },
    /** Called at the end of every frame. */
    update(frame) {
      const now = counts();
      mostTextures = Math.max(mostTextures, now.textures);
      const ms = frame.dt * 1000;
      // A long gap is the work of the frame before it.
      if (step && before && ms > STALL_MS) stalls.push({ ms, where, cause: causesOf(before.from, before.to) });
      before = { from: before?.to ?? now, to: now };
      step?.(ms, frame);
    },
  };
}

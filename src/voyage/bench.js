// The speed check, opened with ?voyage&bench. The game plays itself at every place of both chapters, and how
// long its frames took is written down, to be copied. The chapters are two pages, so Chapter 1 ends by
// opening Chapter 2, and its numbers wait in the browser meanwhile. Nothing is ever saved over.

import { summarize } from '../bench/report.js';
import { h, setText } from '../ui/dom.js';
import { createAutoplay } from './autoplay.js';

const SETTLE = 1.5; // seconds before timing starts
const SECONDS = 5;
const KEPT = 'universe-explorer.voyage.bench';
const SMALL = [32, 18]; // the picture is looked at this small, to say how bright it is

/** `at`: seconds into the place, played in advance. `scene`: one that is remembered there, from that second. */
export const STOPS = Object.freeze({
  1: [
    { place: 'husk', at: 6, name: 'Waking, seen from outside' }, { place: 'husk', at: 27, name: 'Leaving the shell' },
    { place: 'ring', at: 14, name: 'The ring' }, { place: 'ring', scene: 'ring-lost', at: 15, name: 'The ring, its scene' },
    { place: 'storm', at: 20, name: 'The storm' }, { place: 'storm', at: 44, name: 'The storm, deeper in' }, { place: 'storm', scene: 'storm-lost', at: 12, name: 'The storm, its scene' },
    { place: 'moon', at: 30, name: 'The Dark Moon' }, { place: 'moon', scene: 'moon-garden', at: 18, name: 'The Dark Moon, its scene' },
    { place: 'star', at: 5, name: 'The star' }, { place: 'star', at: 22, name: 'The star, its last blaze' },
  ],
  2: [
    { place: 'shore', at: 12, name: 'The shore' }, { place: 'shore', at: 42, name: 'The shore, in a beam' },
    { place: 'nursery', at: 16, name: 'The Nursery' }, { place: 'nursery', at: 35, name: 'The Nursery, in its clouds' }, { place: 'nursery', scene: 'nursery-star', at: 14, name: 'The Nursery, its scene' },
    { place: 'twins', at: 22, name: 'The Two Together' }, { place: 'twins', scene: 'twins-memory', at: 22, name: 'The Two Together, their scene' },
    { place: 'slow', at: 18, name: 'The Edge of Time' }, { place: 'slow', at: 30, name: 'The Edge of Time, near the hole' }, { place: 'slow', scene: 'slow-ship', at: 20, name: 'The Edge of Time, its scene' },
    { place: 'stay', at: 22, name: 'The dust' }, { place: 'stay', scene: 'stay-ship', at: 20, name: 'The dust, its scene' },
    { place: 'center', at: 14, name: 'The Center' }, { place: 'center', scene: 'center-heart', at: 39.5, name: 'The Center, everyone' }, { place: 'center', scene: 'center-heart', at: 56, name: 'The Center, my gift' },
  ],
  3: [
    { place: 'crossing', at: 14, name: 'The Crossing' }, { place: 'crossing', at: 60, name: 'The Crossing, with lanterns' }, { place: 'crossing', scene: 'last-petal', at: 20, name: 'The Crossing, its scene' },
    { place: 'first', at: 14, name: 'The First Husk' }, { place: 'first', scene: 'first-ship', at: 22, name: 'The First Husk, its scene' },
    { place: 'silent', at: 20, name: 'The Silent Galaxy' }, { place: 'silent', scene: 'hollow', at: 20, name: 'The Silent Galaxy, its scene' },
    { place: 'end', at: 50, name: 'The end, giving' }, { place: 'after', at: 16, name: 'The end, a star' }, { place: 'after', at: 48, name: 'The end, the seeds' }, { place: 'after', at: 84, name: 'The end, from far away' }, { place: 'seed', at: 12, name: 'The end, a seed' },
  ],
});

/** Plays this place first, whatever it would do on its own. */
export function playerFor(game, place, course = null, createPlayer = null) {
  if (createPlayer) return createPlayer(game);
  const order = [...(course?.places ?? ['ring', 'storm', 'moon'])].sort((a, b) => (b === place) - (a === place));
  return createAutoplay(game, { order, ...(course && { course }) });
}

const one = (x) => x.toFixed(1);

/** The text to copy. Pure, so Node can test it. @param pages what each chapter found, as `createBench` keeps it */
export function writeReport(pages) {
  const { about } = pages[0];
  const head = ['Place', 'fps', 'ms', 'slow ms', 'worst ms', 'over 50 ms', 'code ms', 'made', 'drawn at', 'light'];
  const rows = pages.flatMap(({ places }) => places.map(({ name, times, codeMs, made, size, light }) => [name, one(times.fps), one(times.median), one(times.slow), one(times.worst), times.late, one(codeMs), made, size, light]));
  const widths = head.map((title, i) => Math.max(title.length, ...rows.map((row) => String(row[i]).length)));
  const line = (cells) => cells.map((cell, i) => (i ? String(cell).padStart(widths[i]) : String(cell).padEnd(widths[i]))).join('  ').trimEnd();
  const problems = pages.flatMap((page) => page.problems.map((text) => `  Chapter ${page.chapter}: ${text}`));
  return [
    `Voyage speed check, ${about.date}`,
    `${about.browser}; ${about.card}`,
    `Quality: ${about.quality}. Window ${about.window}.${pages.some(({ hidden }) => hidden) ? ' The window was hidden for a while, so some times are wrong.' : ''}`,
    ...pages.map(({ chapter, readySeconds, sound }) => `Chapter ${chapter}: ready after ${one(readySeconds)} s, sound ${sound}.`),
    '',
    line(head), ...rows.map(line),
    '',
    problems.length ? 'Something went wrong:' : 'Nothing went wrong.', ...problems,
    '',
    `For looking into problems: ${about.can}`,
    '"ms": half of all frames were quicker, and "slow ms": 19 of 20 were. "code ms": the game\'s own work in each frame, without the graphics card.',
    '"made": shaders, shapes and pictures that were not ready yet. Each can hold up a frame, so it should be 0.',
    '"light": how bright the picture was on average, 0 to 255, then the share of it that was completely black.',
  ].join('\n');
}

function describe(renderer, settings) {
  const gl = renderer.getContext();
  const agent = navigator.userAgent;
  const [, name, number] = /(Edg|Firefox|Chrome)\/([\d.]+)/.exec(agent) ?? [null, 'Safari', /Version\/([\d.]+)/.exec(agent)?.[1] ?? ''];
  const has = (extension) => `${extension} ${gl.getExtension(extension) ? 'yes' : 'NO'}`;
  return {
    date: `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    browser: `${name === 'Edg' ? 'Edge' : name} ${number}, ${navigator.platform}`,
    card: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
    quality: settings.get('quality'), window: `${innerWidth}x${innerHeight}, ${devicePixelRatio} pixels a point`,
    can: [...['EXT_color_buffer_float', 'OES_texture_float_linear', 'KHR_parallel_shader_compile'].map(has), `largest texture ${gl.getParameter(gl.MAX_TEXTURE_SIZE)}`].join(', '),
  };
}

/** @param voyage see index.js @param chapter which this page plays @param only names of places, for tools/voyage-bench.mjs */
export function createBench(voyage, { root, chapter, course = null, createPlayer = null, goesOn = false, only = null, readySeconds = 0 }) {
  const { view, settings, loop, sound } = voyage;
  const stops = (k) => STOPS[k].filter(({ place }) => !only || only.includes(place));
  const count = stops(1).length + stops(2).length + stops(3).length;
  const problems = [];
  const note = (text) => { if (problems.length < 8 && !problems.includes(text)) problems.push(text); };
  let step = null; // called with each frame
  let hidden = false;
  let report = '';
  addEventListener('error', ({ message }) => note(message));
  addEventListener('unhandledrejection', ({ reason }) => note(String(reason)));
  voyage.canvas.addEventListener('webglcontextlost', () => note('The browser took the graphics card away.'));
  for (const kind of ['error', 'warn']) { const was = console[kind]; console[kind] = (...all) => { note(all.map(String).join(' ').slice(0, 300)); was.apply(console, all); }; }

  const levels = h('span.choices', {}, ...['low', 'medium', 'high'].map((level) => h('button', { type: 'button', onclick: () => { settings.set('quality', level); show(); }, 'data-level': level }, level[0].toUpperCase() + level.slice(1))));
  const show = () => { for (const button of levels.children) button.setAttribute('aria-pressed', String(button.dataset.level === settings.get('quality'))); };
  show();
  const intro = h('p', {}, `Voyage plays itself at ${count} moments of all three chapters, which takes about ${Math.ceil((count * (SETTLE + SECONDS + 1)) / 60)} minutes. Make the window as large as you usually play with, keep it in front, and leave the mouse and keyboard alone until it is done. Your saves are not touched.`);
  const status = h('p', { role: 'status' });
  const main = h('button.primary', { type: 'button', onclick: () => (step ? leave() : run()) }, 'Start');
  const copy = h('button.primary', { type: 'button', hidden: true, onclick: copyAll }, 'Copy results');
  const output = h('textarea', { hidden: true, readOnly: true, rows: 42, spellcheck: false, 'aria-label': 'Results' });
  const panel = h('section.bench', { 'aria-label': 'Speed check' }, h('h2', {}, 'Voyage speed check'), intro, levels, status, output, h('div.actions', {}, main, copy));
  root.append(panel);
  for (const name of ['pointerdown', 'pointerup']) panel.addEventListener(name, (event) => event.stopPropagation()); // the game listens for these
  const leave = () => { forget(); location.search = '?voyage&bench'; };
  const forget = () => { try { sessionStorage.removeItem(KEPT); } catch { /* nothing kept */ } };
  document.addEventListener('visibilitychange', () => { if (!step) return; hidden = true; if (!document.hidden) voyage.pause(false); });

  const during = (seconds) => new Promise((resolve) => {
    const times = [];
    let left = seconds * 1000;
    let code = 0;
    step = (ms) => {
      times.push(ms);
      code += loop.codeMs;
      left -= ms;
      if (left <= 0) resolve({ times: summarize(times), codeMs: code / times.length });
    };
  });
  /** The picture just drawn, made small: how bright it is, and how much of it is black. */
  const small = Object.assign(document.createElement('canvas'), { width: SMALL[0], height: SMALL[1] });
  const pen = small.getContext('2d', { willReadFrequently: true });
  const light = () => new Promise((resolve) => {
    step = () => { // only while the frame is being drawn can it be read
      pen.drawImage(voyage.canvas, 0, 0, ...SMALL);
      const { data } = pen.getImageData(0, 0, ...SMALL);
      let sum = 0, black = 0;
      for (let i = 0; i < data.length; i += 4) { const all = data[i] + data[i + 1] + data[i + 2]; sum += all / 3; black += all === 0; }
      const pixels = data.length / 4;
      resolve(`${Math.round(sum / pixels)}, ${Math.round((100 * black) / pixels)}%`);
    };
  });

  const things = () => { const { programs, memory } = view.renderer.info; return programs.length + memory.geometries + memory.textures; };
  async function run(before = []) {
    main.textContent = 'Stop';
    main.className = '';
    intro.hidden = levels.hidden = output.hidden = copy.hidden = true;
    panel.classList.add('is-running');
    step = () => {};
    if (!before.length) sound.start();
    const places = [];
    await during(0); // the very first picture makes a thing or two
    for (const [i, { place, at, scene, name }] of stops(chapter).entries()) {
      setText(status, `${i + 1 + before.reduce((sum, page) => sum + page.places.length, 0)} of ${count}: ${name}`);
      const ready = things();
      voyage.visit(place, scene ? 0 : at, (game) => playerFor(game, place, course, createPlayer));
      if (scene) voyage.look(scene, at);
      await during(SETTLE);
      const { times, codeMs } = await during(SECONDS);
      const { width, height } = view.renderer.domElement;
      places.push({ name, times, codeMs, made: things() - ready, size: `${width}x${height}`, light: await light() });
      step = () => {};
    }
    const pages = [...before, { chapter, about: describe(view.renderer, settings), places, problems, hidden, readySeconds, sound: sound.running ? 'on' : 'off' }];
    if (chapter < 3) {
      sessionStorage.setItem(KEPT, JSON.stringify(pages));
      setText(status, `On to Chapter ${chapter + 1} …`);
      const next = new URLSearchParams(location.search);
      next.set('bench', String(chapter + 1));
      location.search = String(next);
      return;
    }
    forget();
    report = output.value = writeReport(pages);
    step = null;
    voyage.pause(true);
    root.classList.add('is-measured'); // the pause menu stays away
    panel.classList.remove('is-running');
    output.hidden = copy.hidden = false;
    main.textContent = 'Run it again';
    main.onclick = leave;
    setText(status, 'Done. Copy the results and paste them into the chat.');
  }
  async function copyAll() {
    try {
      await navigator.clipboard.writeText(report);
      copy.textContent = 'Copied';
    } catch {
      output.focus();
      output.select();
      copy.textContent = 'Press Command-C to copy';
    }
    setTimeout(() => { copy.textContent = 'Copy results'; }, 3000);
  }

  if (goesOn) {
    let before = null;
    try { before = JSON.parse(sessionStorage.getItem(KEPT)); } catch { /* it starts anew */ }
    if (before?.length) run(before); else leave();
  }
  return { run, get report() { return report; }, /** At the end of every frame. */ frame: (dt) => step?.(dt * 1000) };
}

// The Memories page: everyone I have met, alive in the night, and lines of light where their stories connect. Whoever is
// pointed at comes forward, says its line and lets its music be heard, and any of its scenes can be seen again.
//
// The names and buttons are ordinary parts of the page; a canvas behind them draws the night, the ships (pictures taken by
// tools/voyage-portraits.mjs, added to the dark as light) and the lines. It draws only while the page is open.

import { cssOf, lightOfName, make, pictureOf } from './page.js';
import { clamp, createRandom, smooth, toward } from './rules/math.js';
import { BLOSSOMS, MEMORIES, NAMES, VOICES } from './story.js';

const IDS = Object.keys(MEMORIES.ships);
const LONGEST = 0.1;

/** A ship on black, with its edge dissolved, so that no frame can be seen. */
function soften(image) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = image.naturalWidth;
  const paint = canvas.getContext('2d');
  const half = canvas.width / 2;
  paint.drawImage(image, 0, 0);
  const edge = paint.createRadialGradient(half, half, half * 0.62, half, half, half);
  edge.addColorStop(0, 'rgb(0 0 0 / 1)');
  edge.addColorStop(1, 'rgb(0 0 0 / 0)');
  paint.globalCompositeOperation = 'destination-in';
  paint.fillStyle = edge;
  paint.fillRect(0, 0, canvas.width, canvas.width);
  return canvas;
}

/**
 * @param met the scenes seen so far @param replay called with the id of a scene
 * @param listen called with the ship that is pointed at, or null when the page closes @param calm less motion?
 */
export function createMemoriesPage(root, { met, replay, back, listen = () => {}, calm = () => false }) {
  const page = make('div', 'memories');
  page.hidden = true;
  page.setAttribute('role', 'dialog');
  page.setAttribute('aria-label', 'Memories');
  const canvas = make('canvas', '');
  canvas.setAttribute('aria-hidden', 'true');
  const paint = canvas.getContext('2d');
  const sky = make('div', 'ships');
  const told = make('div', 'told');
  const leave = make('button', 'leave', 'Back');
  leave.type = 'button';
  leave.addEventListener('click', back);
  page.append(canvas, make('h2', '', 'Memories'), sky, told, leave);
  root.append(page);

  const pictures = {}; // by id, once they are there
  const wantPicture = (id) => { if (id in pictures) return; pictures[id] = null; const image = new Image(); image.src = pictureOf(id); image.decode().then(() => { pictures[id] = soften(image); }, () => {}); };
  let nodes = []; // { id, at, rgb, names, scenes, button, shown, chosen }, and `dim` for somebody I have not met
  let links = [];
  let chosen = null;
  let drawing = 0;
  let last = 0;
  let clock = 0;
  const random = createRandom(5);
  const stars = Array.from({ length: 420 }, () => ({ x: random(), y: random(), size: 0.4 + 1.5 * random() ** 6, light: 0.12 + 0.6 * random() ** 3, phase: random() * 6.3, warm: random() })).filter(({ x, y }) => y < 0.73 || Math.abs(x - 0.5) > 0.32); // none behind the words

  const isTall = () => innerHeight > innerWidth * 1.05;
  const placeOf = ({ at, tall }) => (isTall() ? tall ?? at : at);
  const sizeOf = () => (isTall() ? Math.min(innerWidth * 0.42, innerHeight * 0.23) : Math.min(innerWidth * 0.235, innerHeight * 0.41));

  function choose(node, quietly = false) {
    if (chosen === node) return;
    chosen = node;
    for (const one of nodes) one.button?.classList.toggle('is-chosen', one === node);
    told.replaceChildren();
    if (!node) return;
    told.style.setProperty('--light', node.css);
    const seen = met();
    const scenes = node.scenes.filter(([id]) => seen.includes(id));
    if (node.names.length) told.append(make('strong', '', node.names.join('  ·  ')));
    const lines = scenes.flatMap(([, , voice]) => (voice ? [VOICES[voice]] : []));
    if (lines.length) { const said = make('p', ''); said.append(...lines.map((line) => make('q', '', line))); told.append(said); }
    const row = make('div', 'scenes');
    for (const [id, text] of scenes) {
      const button = make('button', '', text);
      button.type = 'button';
      button.dataset.scene = id;
      button.setAttribute('aria-label', [...node.names.slice(-1), text].join(': '));
      button.addEventListener('click', () => replay(id));
      row.append(button);
    }
    told.append(row);
    if (!quietly) listen(node.id);
  }

  function build() {
    const seen = met();
    const has = (id) => MEMORIES.ships[id].scenes.some(([scene]) => seen.includes(scene));
    const together = seen.includes('center-heart');
    chosen = null;
    told.replaceChildren();
    nodes = IDS.filter((id) => !MEMORIES.ships[id].later || has(id)).map((id) => {
      const { at, tall, color, becomes, scenes } = MEMORIES.ships[id];
      if (!has(id)) return { id, at, tall, dim: true, shown: 0, chosen: 0 };
      const later = becomes && seen.includes(scenes.at(-1)[0]);
      return { id: later ? becomes : id, first: id, at, tall, names: id === 'carried' && !seen.includes('hollow') ? [] : [NAMES[id]], scenes, css: lightOfName(id), rgb: BLOSSOMS[color], shown: 0, chosen: 0 };
    });
    if (together || seen.includes('hollow')) nodes.push({ id: 'all', first: 'all', ...MEMORIES.all, names: [], css: cssOf(BLOSSOMS.mine), rgb: BLOSSOMS.mine, shown: 0, chosen: 0, all: true });
    const by = (id) => nodes.find((one) => one.first === id);
    links = MEMORIES.links.filter(([a, b]) => by(a) && by(b)).map(([a, b]) => ({ from: by(a), to: by(b), strong: 1 }));
    if (together) links.push(...IDS.filter((id) => !MEMORIES.ships[id].later).map(by).filter(Boolean).map((one) => ({ from: one, to: by('all'), strong: 0.5 })));
    sky.replaceChildren(...nodes.filter(({ dim }) => !dim).map((node) => {
      const button = node.button = make('button', node.all ? 'ship all' : 'ship');
      button.type = 'button';
      button.style.setProperty('--light', node.css);
      button.setAttribute('aria-label', node.names.at(-1) ?? node.scenes[0][1]);
      button.append(make('b', '', node.names.at(-1) ?? ''));
      button.addEventListener('focus', () => choose(node));
      button.addEventListener('pointerenter', () => { if (!told.contains(document.activeElement) || chosen !== node) button.focus({ preventScroll: true }); });
      // A second press plays its latest scene.
      button.addEventListener('click', () => { const latest = told.querySelector('.scenes button:last-child'); if (chosen === node && node.ready && latest) replay(latest.dataset.scene); node.ready = chosen === node; });
      if (!node.all) wantPicture(node.id);
      return button;
    }));
    if (nodes.every(({ dim }) => dim)) told.append(make('p', 'none', 'No ship has told you its story yet.'));
    place();
  }
  function place() {
    const size = sizeOf();
    for (const node of nodes) {
      const [x, y] = placeOf(node);
      Object.assign(node, { x: (x / 100) * innerWidth, y: (y / 100) * innerHeight });
      if (node.button) Object.assign(node.button.style, { left: `${x}%`, top: `${y}%`, width: `${(size * (node.all ? 0.42 : 0.86)).toFixed(0)}px`, height: `${(size * (node.all ? 0.42 : 0.7)).toFixed(0)}px` });
    }
  }

  // The picture ------------------------------------------------------------------------
  /** A point on the line between two, which hangs a little, as a branch does. */
  const along = ({ from, to }, t) => {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const bend = 4 * t * (1 - t) * 0.13;
    return [from.x + dx * t - dy * bend * Math.sign(dx || 1), from.y + dy * t + Math.abs(dx) * bend];
  };
  function glow(x, y, r, css, strength) {
    const light = paint.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, `rgb(${css} / ${strength.toFixed(3)})`);
    light.addColorStop(0.35, `rgb(${css} / ${(strength * 0.3).toFixed(3)})`);
    light.addColorStop(1, `rgb(${css} / 0)`);
    paint.fillStyle = light;
    paint.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function draw(now) {
    drawing = requestAnimationFrame(draw);
    const dt = Math.min(LONGEST, (now - last) / 1000);
    last = now;
    clock += calm() ? 0 : dt;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const [wide, high] = [innerWidth, innerHeight];
    if (canvas.width !== Math.round(wide * ratio) || canvas.height !== Math.round(high * ratio)) { canvas.width = Math.round(wide * ratio); canvas.height = Math.round(high * ratio); place(); }
    paint.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint.globalCompositeOperation = 'source-over';
    paint.globalAlpha = 1;
    paint.fillStyle = '#020207';
    paint.fillRect(0, 0, wide, high);
    paint.globalCompositeOperation = 'lighter';
    const size = sizeOf();
    for (const node of nodes) {
      node.shown += ((node.dim || node.all || pictures[node.id] ? 1 : 0) - node.shown) * toward(dt, 2.2);
      node.chosen += ((node === chosen ? 1 : 0) - node.chosen) * toward(dt, 6);
    }
    const heeds = Math.max(0, ...nodes.map((node) => node.chosen)); // somebody has the word: the others step back
    // Each ship lights the air around it in its own color.
    for (const { x, y, css, dim, shown, chosen: near } of nodes) if (!dim) glow(x, y, size * (1.35 + 0.5 * near), css, shown * (0.1 + 0.13 * near));
    for (const { x, y, size: wideness, light, phase, warm } of stars) {
      paint.globalAlpha = light * (0.75 + 0.25 * Math.sin(clock * 0.9 + phase));
      paint.fillStyle = warm > 0.7 ? '#ffd9b0' : warm < 0.25 ? '#b9ccff' : '#fff';
      paint.beginPath();
      paint.arc(x * wide, y * high, wideness, 0, 7);
      paint.fill();
    }
    paint.globalAlpha = 1;
    paint.lineCap = 'round';
    for (const link of links) {
      const { from, to, strong } = link;
      const near = Math.max(from.chosen, to.chosen);
      const shown = Math.min(from.shown, to.shown) * strong * (0.55 + 0.75 * near - 0.2 * heeds * (1 - near));
      const color = paint.createLinearGradient(from.x, from.y, to.x, to.y);
      // It begins and ends in the ships themselves, not at their edge.
      for (const [t, css, share] of [[0, from.css, 0], [0.2, from.css, 1], [0.8, to.css, 1], [1, to.css, to.all ? 1 : 0]]) color.addColorStop(t, `rgb(${css} / ${share})`);
      paint.strokeStyle = color;
      for (const [width, light] of [[15, 0.05], [6, 0.12], [1.5, 0.8]]) {
        paint.lineWidth = width;
        paint.globalAlpha = clamp(light * shown);
        paint.beginPath();
        for (let i = 0; i <= 32; i++) paint.lineTo(...along(link, i / 32));
        paint.stroke();
      }
      paint.globalAlpha = 1;
      // Light goes over from the one to the other.
      for (let i = 0; i < 4; i++) {
        const t = (clock * 0.11 + i / 4) % 1;
        const [x, y] = along(link, t);
        glow(x, y, 9 + 5 * near, t < 0.5 ? from.css : to.css, clamp(shown * smooth(0.08, 0.26, t) * (1 - smooth(0.76, 0.94, t))));
      }
    }
    nodes.forEach((node, i) => {
      const { x, y, dim, all, shown, css, chosen: near } = node;
      const lift = 0.02 * size * Math.sin(clock * 0.7 + i * 1.9);
      const step = 1 - 0.42 * heeds * (1 - near);
      if (dim) { // somebody is there, asleep
        glow(x, y + lift, 0.1 * size, '150 160 190', 0.2 + 0.1 * Math.sin(clock * 1.2 + i));
        return;
      }
      if (all) { // the place that is still free
        const r = 0.13 * size * (1 + 0.05 * Math.sin(clock * 1.1));
        for (const [width, light] of [[9, 0.12], [2, 0.85]]) { paint.strokeStyle = `rgb(${css} / ${light * step * shown})`; paint.lineWidth = width; paint.beginPath(); paint.arc(x, y + lift, r, 0, 7); paint.stroke(); }
        return;
      }
      const picture = pictures[node.id];
      if (!picture) return;
      const large = size * (1 + 0.14 * near) * (0.94 + 0.06 * shown);
      paint.globalCompositeOperation = 'screen';
      paint.globalAlpha = shown * step;
      paint.drawImage(picture, x - large / 2, y - large / 2 + lift, large, large);
      paint.globalAlpha = 1;
      paint.globalCompositeOperation = 'lighter';
    });
  }

  // Keys: left and right among the ships, down to its scenes, up again.
  page.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const here = document.activeElement;
    const scenes = [...told.querySelectorAll('button')];
    const ships = nodes.filter(({ button }) => button).sort((a, b) => a.x - b.x).map(({ button }) => button);
    if (step) {
      const row = scenes.includes(here) ? scenes : ships;
      if (!row.length) return;
      row[row.includes(here) ? (row.indexOf(here) + step + row.length) % row.length : 0].focus();
    } else if (event.key === 'ArrowDown') (scenes.includes(here) ? leave : scenes.at(-1) ?? leave).focus();
    else if (event.key === 'ArrowUp') (here === leave && scenes.length ? scenes.at(-1) : chosen?.button ?? ships[0] ?? leave).focus();
    else return;
    event.preventDefault();
  });
  return {
    get open() { return !page.hidden; },
    /** @param focused the scene that was just seen again */
    show(focused = null) {
      build();
      page.hidden = false;
      last = performance.now();
      cancelAnimationFrame(drawing);
      drawing = requestAnimationFrame(draw);
      const node = nodes.find(({ button, scenes }) => button && focused && scenes.some(([id]) => id === focused)) ?? nodes.findLast(({ button, all }) => button && !all) ?? null;
      if (node) choose(node, true);
      const button = focused && node ? told.querySelector(`[data-scene="${focused}"]`) : node?.button;
      (button ?? leave).focus({ preventScroll: true });
      if (node) listen(node.id);
    },
    hide() {
      if (page.hidden) return;
      page.hidden = true;
      cancelAnimationFrame(drawing);
      listen(null);
    },
  };
}

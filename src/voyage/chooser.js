// The quiet screen that asks which chapter to play, and the page with every ship I have met.

import { BLOSSOMS, CHAPTERS, MEMORIES, NAMES, VOICES } from './story.js';

const make = (tag, className, text = '') => { const one = document.createElement(tag); one.className = className; one.textContent = text; return one; };
const css = ([r, g, b]) => `rgb(${[r, g, b].map((c) => Math.round(255 * Math.min(1, c) ** 0.45)).join(' ')})`;

/** Asks for a chapter. @param journey from saves.js @param begun is there a save of this chapter to go on with? */
export function chooseChapter(root, { journey, begun }) {
  return new Promise((resolve) => {
    const panel = make('div', 'chapters');
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Choose a chapter');
    const buttons = [1, 2].map((chapter) => {
      const button = make('button', '');
      button.type = 'button';
      button.append(make('b', '', CHAPTERS[chapter]), make('span', '', begun(chapter) ? CHAPTERS.on : journey.ended.includes(chapter) ? CHAPTERS.again : CHAPTERS.begin));
      button.addEventListener('click', () => { panel.remove(); resolve(chapter); });
      return button;
    });
    panel.append(...buttons);
    panel.addEventListener('keydown', (event) => {
      if (!event.key.startsWith('Arrow')) return;
      event.preventDefault();
      buttons[['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : 0].focus();
    });
    root.append(panel);
    const next = begun(journey.last) ? journey.last : journey.ended.includes(1) && !journey.ended.includes(2) ? 2 : journey.last;
    buttons[next - 1].focus({ preventScroll: true });
  });
}

/**
 * Every ship I have met, and lines of light where their stories connect.
 * @param met the scenes seen so far @param replay called with the id of a scene
 */
export function createMemoriesPage(root, { met, replay, back }) {
  const page = make('div', 'memories');
  page.hidden = true;
  page.setAttribute('role', 'dialog');
  page.setAttribute('aria-label', 'Memories');
  root.append(page);
  const svg = (tag, values) => { const one = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [key, value] of Object.entries(values)) one.setAttribute(key, value); return one; };
  function draw() {
    const seen = met();
    const lines = svg('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    page.replaceChildren(make('h2', '', 'Memories'), lines);
    const has = (id) => MEMORIES.ships[id].scenes.some(([scene]) => seen.includes(scene));
    const together = seen.includes('center-heart');
    const link = ([ax, ay], [bx, by], rgb) => {
      for (const [className, wide] of [['glow', 7], ['', 1.4]]) lines.append(svg('line', { x1: ax, y1: ay, x2: bx, y2: by, stroke: rgb, 'stroke-width': wide, class: className, 'vector-effect': 'non-scaling-stroke' }));
    };
    for (const [a, b] of MEMORIES.links) if (has(a) && has(b)) link(MEMORIES.ships[a].at, MEMORIES.ships[b].at, css(BLOSSOMS[MEMORIES.ships[a].color]));
    if (together) for (const { at, color } of Object.values(MEMORIES.ships)) link(at, MEMORIES.all.at, css(BLOSSOMS[color]));
    const node = ([x, y], names, rgb, scenes) => {
      const one = make('div', 'ship');
      one.style.left = `${x}%`;
      one.style.top = `${y}%`;
      one.style.setProperty('--light', rgb);
      one.append(make('i', ''), ...names.map((name) => make('b', '', name)));
      for (const [id, text, voice] of scenes) {
        if (!seen.includes(id)) continue;
        if (voice) one.append(make('q', '', VOICES[voice]));
        const button = make('button', '', text);
        button.type = 'button';
        button.dataset.scene = id;
        button.setAttribute('aria-label', [...names.slice(-1), text].join(': '));
        button.addEventListener('click', () => replay(id));
        one.append(button);
      }
      page.append(one);
    };
    for (const [id, { at, color, becomes, scenes }] of Object.entries(MEMORIES.ships)) {
      if (!has(id)) continue;
      const later = becomes && seen.includes(scenes.at(-1)[0]);
      node(at, (later ? [id, becomes] : [id]).map((name) => NAMES[name]), css(BLOSSOMS[color]), scenes);
    }
    if (together) node(MEMORIES.all.at, [], css([1, 0.85, 0.6]), MEMORIES.all.scenes);
    if (!seen.length) page.append(make('p', 'none', 'No ship has told you its story yet.'));
    const leave = make('button', 'leave', 'Back');
    leave.type = 'button';
    leave.addEventListener('click', back);
    page.append(leave);
  }
  page.addEventListener('keydown', (event) => {
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    const all = [...page.querySelectorAll('button')];
    all[(all.indexOf(document.activeElement) + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + all.length) % all.length].focus();
  });
  return {
    get open() { return !page.hidden; },
    show(focused = null) { draw(); page.hidden = false; (page.querySelector(focused ? `[data-scene="${focused}"]` : 'button') ?? page.querySelector('button')).focus({ preventScroll: true }); },
    hide() { page.hidden = true; },
  };
}

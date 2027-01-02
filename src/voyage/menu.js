// The pause menu. A few quiet choices, by mouse or keyboard, and the keys to look up.

import { KEYS } from './story.js';

const button = (text, act) => {
  const made = document.createElement('button');
  made.type = 'button';
  made.textContent = text;
  made.addEventListener('click', act);
  return made;
};
const QUALITY_NAMES = { low: 'Low', medium: 'Medium', high: 'High' };

export function createMenu(root, { settings, resume, memories, chapters, startOver, leave, has = () => true, ending = null }) {
  const panel = document.createElement('div');
  panel.className = 'voyage-menu';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Paused');
  root.append(panel);
  const list = document.createElement('div');
  list.className = 'list';
  // The volumes stay in the page while the rest is drawn anew, or a slider would be lost while it moves.
  const volumes = document.createElement('div');
  volumes.className = 'volumes';
  const sliders = [['musicVolume', 'Music'], ['effectsVolume', 'Sounds']].map(([key, name]) => {
    const label = document.createElement('label');
    const slider = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 1, step: 0.05 });
    slider.addEventListener('input', () => settings.set(key, Number(slider.value)));
    label.append(name, slider);
    volumes.append(label);
    return { key, slider };
  });
  const keys = document.createElement('div');
  keys.className = 'keys';
  panel.append(list, volumes, keys);
  let sure = false;

  function draw() {
    const { muted, reducedMotion, quality } = settings.all();
    const again = document.activeElement?.dataset?.name;
    const levels = Object.keys(QUALITY_NAMES);
    const entries = [
      ['resume', 'Go on', resume],
      ['memories', 'Memories', memories],
      ['sound', muted ? 'Sound: off' : 'Sound: on', () => settings.set('muted', !muted)],
      ['motion', reducedMotion ? 'Motion: less' : 'Motion: full', () => settings.set('reducedMotion', !reducedMotion)],
      ...(ending ? [['ending', ending.taps ? 'At the end: tap Space' : 'At the end: hold Space', () => { ending.taps = !ending.taps; }]] : []),
      ['quality', `Picture: ${QUALITY_NAMES[quality]}`, () => settings.set('quality', levels[(levels.indexOf(quality) + 1) % levels.length])],
      ['over', sure ? (ending ? 'Begin again? All you have done is lost' : 'Begin again? All growth is lost') : 'Begin again', () => { if (sure) startOver(); else { sure = true; draw(); } }],
      ['chapters', 'Chapters', chapters],
      ['leave', 'Back to the title', leave],
    ];
    list.replaceChildren(...entries.map(([name, text, act]) => {
      const made = button(text, () => { act(); if (!panel.hidden) draw(); });
      made.dataset.name = name;
      return made;
    }));
    [...list.children].find((child) => child.dataset.name === again)?.focus();
    for (const { key, slider } of sliders) slider.value = settings.get(key);
    keys.replaceChildren(...KEYS.filter(([, , part]) => !part || has(part)).flatMap(([key, what]) => {
      const cap = document.createElement('kbd');
      cap.textContent = key;
      const text = document.createElement('span');
      text.textContent = what;
      return [cap, text];
    }));
  }
  panel.addEventListener('keydown', (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const all = [...panel.querySelectorAll('button, input')];
    all[(all.indexOf(document.activeElement) + step + all.length) % all.length].focus();
  });

  return {
    get open() { return !panel.hidden; },
    show() { sure = false; panel.hidden = false; draw(); list.children[0].focus({ preventScroll: true }); },
    hide() { panel.hidden = true; },
    draw() { if (!panel.hidden) draw(); },
  };
}

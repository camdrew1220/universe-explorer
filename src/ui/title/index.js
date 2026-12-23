// The words over the title sequence: the title, the line below it, Begin, the
// sound button and the Imagined label. How visible each one is comes from
// `title.text`; see src/title/timeline.js.

import { h, setHidden, setText, truthMark } from '../dom.js';

const TITLE = 'Explore Our Universe';
const LINE = 'All this light, and most of it still unseen.';
const OPENING_SECONDS = 1.4; // on return visits the words are there at once, but not with a snap
const WAIT_SECONDS = 1.5; // how long a hold lasts before it is explained
const STILL_MS = 3000; // the pointer hides when it has not moved for this long

const smooth = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

/** The title in letters, so light can reach the middle first and spread to both ends. */
function titleLetters() {
  const middle = (TITLE.length - 1) / 2;
  let index = 0;
  const words = TITLE.split(' ').map((word) => {
    const letters = [...word].map((letter) => {
      const node = h('span', {}, letter);
      node.style.setProperty('--away', (Math.abs(index++ - middle) / middle).toFixed(3));
      return node;
    });
    index += 1; // the space
    return h('span.word', {}, ...letters);
  });
  return h('h1', { 'aria-label': TITLE }, ...words.flatMap((word) => [word, ' ']));
}

/** Draws the text at the opacities in `title.text`. `root` is the #title element. */
export function createTitleScreen({ title, audio, settings, events }, root) {
  const name = titleLetters();
  const line = h('p', {}, LINE);
  const words = h('div.words', {}, name, line);
  const begin = h('button.begin', { onclick: () => start() }, 'Begin');
  const imagined = truthMark('imagined');
  const soundText = h('span', {});
  const sound = h('button.sound', { onclick: () => toggleSound() }, h('i', { 'aria-hidden': 'true' }), soundText);
  const wait = h('p.wait', { role: 'status' });
  root.append(words, begin, imagined, sound, wait);

  // Begin and sound ----------------------------------------------------------
  const isPlaying = () => Boolean(audio?.running) && !settings.get('muted');

  function start() {
    if (title.phase !== 'playing' || title.begun) return;
    audio?.start(); // this press is the browser's leave to make sound
    title.begin();
  }
  function toggleSound() {
    if (isPlaying()) settings.set('muted', true);
    else {
      settings.set('muted', false);
      audio?.start();
    }
  }
  // A click anywhere begins, except on the sound button.
  root.addEventListener('click', (event) => { if (!sound.contains(event.target)) start(); });
  addEventListener('keydown', (event) => {
    if (title.phase === 'off' || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (event.code === 'KeyM') toggleSound();
    if (!['Enter', 'NumpadEnter', 'Space'].includes(event.code) || event.target === sound) return;
    event.preventDefault(); // or Begin would also be clicked
    start();
  });

  let stillTimer = 0;
  function stir() {
    root.classList.remove('is-still');
    clearTimeout(stillTimer);
    stillTimer = setTimeout(() => root.classList.add('is-still'), STILL_MS);
  }
  root.addEventListener('pointermove', stir);

  // Drawing --------------------------------------------------------------------
  const shown = new Map();
  /** Writes an opacity only when it changes, and takes unseen text out of the page's way. */
  function fade(node, value, property = 'opacity') {
    const opacity = Math.round(value * 200) / 200;
    if (shown.get(node) === opacity) return;
    shown.set(node, opacity);
    node.style.setProperty(property, opacity);
    node.style.visibility = opacity ? '' : 'hidden';
  }
  let waited = 0;
  events.on('title:started', () => { waited = 0; stir(); });

  return {
    update({ dt }) {
      const { text, mode, loops, ambient } = title;
      const opening = mode !== 'intro' && loops === 0 ? smooth(ambient / OPENING_SECONDS) : 1;
      fade(name, text.title * opening, '--light');
      fade(line, text.line * opening);
      fade(begin, text.prompt * opening);
      fade(imagined, text.imagined * opening);
      setText(soundText, isPlaying() ? 'Sound off' : 'Sound on');
      root.classList.toggle('is-playing', isPlaying());
      root.classList.toggle('is-begun', title.begun);
      waited = title.begun && title.phase === 'playing' ? waited + dt : 0;
      setText(wait, waited > WAIT_SECONDS ? 'Bringing your ship to Earth' : '');
      setHidden(wait, !title.begun);
    },
  };
}

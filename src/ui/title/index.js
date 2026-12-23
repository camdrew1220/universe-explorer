// The words over the title sequence: the title, the line below it, Skip and Begin, the
// button that plays it again, the sound button and the Imagined label. How visible each one is comes from
// `title.text`; see src/title/timeline.js.

import { h, setHidden, setText, truthMark } from '../dom.js';

const TITLE = 'Explore Our Universe';
const LINE = 'All this light, and most of it still unseen.';
const OPENING_SECONDS = 1.4; // on return visits the words are there at once, but not with a snap
const WAIT_SECONDS = 1.5; // how long a hold lasts before it is explained
const AGAIN_LIGHT = 0.72; // quieter than Begin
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
  // Both start the game from wherever the film is. Skip says that there is more to see.
  const skip = h('button.skip', { onclick: () => start() }, 'Skip');
  const begin = h('button.begin', { onclick: () => start() }, 'Begin');
  const imagined = truthMark('imagined');
  const soundText = h('span', {});
  const sound = h('button.sound', { onclick: () => toggleSound() }, h('i', { 'aria-hidden': 'true' }), soundText);
  const again = h('button.again', { onclick: () => title.playAgain() }, h('i', { 'aria-hidden': 'true' }, '↺'), 'Play from the beginning');
  const wait = h('p.wait', { role: 'status' });
  root.append(words, skip, begin, imagined, again, sound, wait);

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
  // A click anywhere begins, except on the buttons that do something else.
  const others = [sound, again];
  root.addEventListener('click', (event) => { if (!others.some((button) => button.contains(event.target))) start(); });
  addEventListener('keydown', (event) => {
    if (title.phase === 'off' || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (event.code === 'KeyM') toggleSound();
    if (!['Enter', 'NumpadEnter', 'Space'].includes(event.code) || others.includes(event.target)) return;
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
      const { text, mode, ambient, rewind } = title;
      const opening = (mode !== 'intro' ? smooth(ambient / OPENING_SECONDS) : 1) * (1 - rewind);
      fade(name, text.title * opening, '--light');
      fade(line, text.line * opening);
      fade(skip, text.skip * opening);
      fade(begin, text.begin * opening);
      fade(imagined, text.imagined * opening);
      fade(again, text.again * opening * AGAIN_LIGHT);
      setText(soundText, isPlaying() ? 'Sound off' : 'Sound on');
      root.classList.toggle('is-playing', isPlaying());
      root.classList.toggle('is-begun', title.begun);
      waited = title.begun && title.phase === 'playing' ? waited + dt : 0;
      setText(wait, waited > WAIT_SECONDS ? 'Bringing your ship to Earth' : '');
      setHidden(wait, !title.begun);
    },
  };
}

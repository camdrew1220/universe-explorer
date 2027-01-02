// The words over the title sequence: the title, the line below it, Skip and Begin, the choice
// between Explore and Voyage that follows them, the
// button that plays it again, the sound button and the Imagined label. How visible each one is comes from
// `title.text`; see src/title/timeline.js.

import { h, setHidden, setText, truthMark } from '../dom.js';

const TITLE = 'Explore Our Universe';
const LINE = 'All this light, and most of it still unseen.';
const OPENING_SECONDS = 1.4; // on return visits the words are there at once, but not with a snap
const WAIT_SECONDS = 1.5; // how long a hold lasts before it is explained
const AGAIN_LIGHT = 0.72; // quieter than Begin
const CHOICE_SECONDS = 0.7; // for the choice to appear, and Begin to make way for it
const LEAVE_SECONDS = 1.5; // fading to black on the way to Voyage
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

/** Whoever has finished Voyage became a star: one small orange light beside its name for each time. */
function keptStars() {
  let many = 0;
  try { many = Number(JSON.parse(localStorage.getItem('universe-explorer.voyage.journey'))?.game?.stars) || 0; } catch { /* nothing is kept here */ }
  return many > 0 ? [h('em.stars', { 'aria-hidden': 'true' }, ...Array.from({ length: Math.min(many, 7) }, () => h('i', {})))] : [];
}

/** Draws the text at the opacities in `title.text`. `root` is the #title element. */
export function createTitleScreen({ title, audio, settings, events }, root, go = (search) => { location.search = search; }) {
  const name = titleLetters();
  const line = h('p', {}, LINE);
  const words = h('div.words', {}, name, line);
  // Both start the game from wherever the film is. Skip says that there is more to see.
  const skip = h('button.skip', { onclick: () => choose() }, 'Skip');
  const begin = h('button.begin', { onclick: () => choose() }, 'Begin');
  const choice = (name, about, act) => h('button.choice', { onclick: act }, h('b', {}, name), h('span', {}, about));
  const explore = choice('Explore', 'The real universe, at its true size.', () => startExplore());
  const voyage = choice('Voyage', 'A story about a small ship and its light.', () => startVoyage());
  voyage.append(...keptStars());
  const choices = h('div.choices', { role: 'group', 'aria-label': 'What to play' }, explore, voyage);
  const imagined = truthMark('imagined');
  const soundText = h('span', {});
  const sound = h('button.sound', { onclick: () => toggleSound() }, h('i', { 'aria-hidden': 'true' }), soundText);
  const again = h('button.again', { onclick: () => { choosing = false; title.playAgain(); } }, h('i', { 'aria-hidden': 'true' }, '↺'), 'Play from the beginning');
  const wait = h('p.wait', { role: 'status' });
  const veil = h('div.veil', {});
  root.append(words, skip, begin, choices, imagined, again, sound, wait, veil);

  // Begin and sound ----------------------------------------------------------
  const isPlaying = () => Boolean(audio?.running) && !settings.get('muted');

  let choosing = false; // Begin was pressed, and Explore and Voyage are on offer
  let offered = 0; // how clearly they show
  let leaving = null; // seconds since Voyage was chosen
  let focusNext = false;
  const canChoose = () => title.phase === 'playing' && !title.begun && leaving === null;

  function choose() {
    if (!canChoose() || choosing) return;
    audio?.start(); // this press is the browser's leave to make sound
    choosing = focusNext = true;
  }
  function startExplore() {
    if (!canChoose() || !choosing) return;
    choosing = false;
    title.begin();
  }
  /** Voyage is a page of its own, so Explore's memory is free again. */
  function startVoyage() {
    if (!canChoose() || !choosing) return;
    leaving = 0;
    settings.set('introSeen', true);
    audio?.fadeOut(LEAVE_SECONDS);
  }
  // Coming back with the browser's Back button may bring this page back as it was left: dark.
  addEventListener('pageshow', (event) => { if (event.persisted && leaving !== null) location.reload(); });
  function toggleSound() {
    if (isPlaying()) settings.set('muted', true);
    else {
      settings.set('muted', false);
      audio?.start();
    }
  }
  // A click anywhere begins, except on the buttons that do something else.
  const others = [sound, again];
  root.addEventListener('click', (event) => { if (![...others, choices].some((button) => button.contains(event.target))) choose(); });
  addEventListener('keydown', (event) => {
    if (title.phase === 'off' || event.metaKey || event.ctrlKey || event.altKey) return;
    const at = [explore, voyage].indexOf(event.target);
    if (event.repeat) { if (at >= 0) event.preventDefault(); return; } // a key held since Begin chooses nothing
    if (choosing) {
      if (event.code === 'Escape') { choosing = false; return; }
      if (event.code.startsWith('Arrow')) { event.preventDefault(); (['ArrowRight', 'ArrowDown'].includes(event.code) ? voyage : explore).focus(); return; }
      if (at >= 0 && event.code !== 'KeyM') return; // the button answers by itself
    }
    if (event.code === 'KeyM') toggleSound();
    if (!['Enter', 'NumpadEnter', 'Space'].includes(event.code) || others.includes(event.target)) return;
    event.preventDefault(); // or Begin would also be clicked
    if (choosing) focusNext = true; else choose();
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
  events.on('title:started', () => { waited = offered = 0; choosing = false; stir(); });

  return {
    update({ dt }) {
      const { text, mode, ambient, rewind } = title;
      const opening = (mode !== 'intro' ? smooth(ambient / OPENING_SECONDS) : 1) * (1 - rewind);
      fade(name, text.title * opening, '--light');
      fade(line, text.line * opening);
      offered = Math.min(1, Math.max(0, offered + (choosing ? dt : -dt) / CHOICE_SECONDS));
      // First Begin goes, and then the two come.
      const makesWay = title.begun ? 0 : 1 - smooth(offered * 2);
      fade(skip, text.skip * opening * makesWay);
      fade(begin, text.begin * opening * makesWay);
      fade(choices, smooth(offered * 2 - 1) * (1 - rewind));
      if (focusNext && offered > 0.6) { focusNext = false; explore.focus({ preventScroll: true }); }
      if (leaving !== null) {
        const before = leaving;
        leaving += dt;
        if (before < LEAVE_SECONDS && leaving >= LEAVE_SECONDS) go('?voyage');
      }
      fade(veil, leaving === null ? 0 : smooth(leaving / LEAVE_SECONDS));
      fade(imagined, text.imagined * opening);
      fade(again, text.again * opening * AGAIN_LIGHT);
      setText(soundText, isPlaying() ? 'Sound off' : 'Sound on');
      root.classList.toggle('is-playing', isPlaying());
      root.classList.toggle('is-begun', title.begun);
      root.classList.toggle('is-choosing', choosing);
      waited = title.begun && title.phase === 'playing' ? waited + dt : 0;
      setText(wait, waited > WAIT_SECONDS ? 'Bringing your ship to Earth' : '');
      setHidden(wait, !title.begun);
    },
  };
}

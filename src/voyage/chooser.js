// The quiet screen that asks which chapter to play: one picture of each, side by side. tools/voyage-portraits.mjs takes them.

import { make, pictureOf } from './page.js';
import { CHAPTERS } from './story.js';

/** @param journey from saves.js @param begun is there a save of this chapter to go on with? */
export function chooseChapter(root, { journey, begun }) {
  return new Promise((resolve) => {
    const panel = make('div', 'chapters');
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Choose a chapter');
    const buttons = [1, 2, 3].map((chapter) => {
      const button = make('button', '');
      button.type = 'button';
      const picture = make('img', '');
      Object.assign(picture, { alt: '', src: pictureOf(`chapter-${chapter}`) });
      picture.decode().then(() => picture.classList.add('is-ready'), () => {});
      const words = make('span', 'words');
      words.append(make('b', '', CHAPTERS[chapter]), make('span', '', begun(chapter) ? CHAPTERS.on : journey.ended.includes(chapter) ? CHAPTERS.again : CHAPTERS.begin));
      button.append(picture, words);
      button.addEventListener('click', () => { panel.remove(); resolve(chapter); });
      button.addEventListener('pointerenter', () => button.focus({ preventScroll: true }));
      return button;
    });
    panel.append(...buttons);
    panel.addEventListener('keydown', (event) => {
      if (!event.key.startsWith('Arrow')) return;
      event.preventDefault();
      const here = Math.max(0, buttons.indexOf(document.activeElement));
      buttons[Math.min(2, Math.max(0, here + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1)))].focus();
    });
    root.append(panel);
    const following = journey.last + 1;
    const next = !begun(journey.last) && journey.ended.includes(journey.last) && following <= 3 && !journey.ended.includes(following) ? following : journey.last;
    buttons[next - 1].focus({ preventScroll: true });
  });
}

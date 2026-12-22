// Photo mode: hides the interface and saves exactly what the 3D view shows.

import { h, key, setText, setTruth, truthMark } from './dom.js';
import { photoName } from './format.js';
import { currentPlace } from './place.js';

const REST_MS = 2500; // the bar fades when the mouse is still

export function createPhoto(ctx, root, { close, say }) {
  const { flight, system, view, worlds } = ctx;
  const here = () => currentPlace(flight.state, system).body;
  const place = h('span', {});
  const truth = truthMark('modeled');
  const save = h('button.primary', { onclick: () => take() }, 'Save photo', key('Enter'));
  const bar = h('div.photo-bar', { role: 'group', 'aria-label': 'Photo mode' }, place, truth, save,
    h('button', { onclick: close }, 'Done', key('P')));
  let isOpen = false;
  let resting = 0;

  function wake() {
    bar.classList.remove('is-resting');
    clearTimeout(resting);
    if (isOpen) resting = setTimeout(() => bar.classList.add('is-resting'), REST_MS);
  }
  addEventListener('pointermove', () => { if (isOpen) wake(); });
  bar.addEventListener('focusin', wake);

  async function take() {
    if (save.disabled) return;
    save.disabled = true;
    try {
      const blob = await view.capture(ctx.loop.frame);
      const link = h('a', { href: URL.createObjectURL(blob), download: photoName(here().name, new Date()) });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      say('Photo saved to your downloads.');
    } catch {
      say('The photo could not be saved. Try again, or lower the quality in Settings.');
    } finally {
      save.disabled = false;
      wake();
    }
  }

  return {
    bar,
    take,
    open() { isOpen = true; root.classList.add('is-photo'); wake(); },
    close() { isOpen = false; root.classList.remove('is-photo'); clearTimeout(resting); },
    draw() {
      const nearest = here();
      setText(place, nearest.name);
      setTruth(truth, worlds.accuracyOf(nearest).label);
    },
    get isOpen() { return isOpen; },
  };
}

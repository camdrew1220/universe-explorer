// The notice shown on entering a region we made up, so nobody mistakes it for a real place.

import { h, truthMark } from './dom.js';
import { currentPlace } from './place.js';

const SHOWN_MS = 11000;

/** Notices when the ship enters or leaves an Imagined region. Pure. */
export function createCrossingWatch() {
  let inside = null;
  return (here) => {
    const now = here.near && here.body.galactic && here.body.group === 'imagined' ? here.body.id : null;
    if (now === inside) return null;
    const left = inside;
    inside = now;
    return now ? { entered: now } : { left };
  };
}

export function createCrossing({ flight, atlas }, { say }) {
  const watch = createCrossingWatch();
  const name = h('h2', {});
  const text = h('p', {}, 'We made this place up. It is based on real things telescopes have seen elsewhere, but nobody knows what is really here.');
  const card = h('section.crossing', { role: 'status', 'aria-label': 'Entering an Imagined place' }, truthMark('imagined'), name, text);
  let timer = 0;
  const hide = () => card.classList.remove('is-on');

  return {
    card,
    hide,
    draw() {
      const change = watch(currentPlace(flight.state, atlas));
      if (!change) return;
      clearTimeout(timer);
      if (change.left) {
        hide();
        say(`Leaving ${atlas.get(change.left).name}. The galaxy around you is Modeled again.`);
        return;
      }
      name.textContent = `Entering ${atlas.get(change.entered).name}`;
      card.classList.add('is-on');
      timer = setTimeout(hide, SHOWN_MS);
    },
  };
}

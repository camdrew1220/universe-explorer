// The notice shown on entering a region we made up, so nobody mistakes it for a real place.

import { h, truthMark } from './dom.js';
import { currentPlace } from './place.js';

const SHOWN_MS = 11000;

/** Notices when the ship enters or leaves an Imagined region or galaxy. Moving about inside one is not news. Pure. */
export function createCrossingWatch() {
  let inside = null;
  return (here) => {
    const { id, parent, group, galactic } = here.body;
    const now = here.near && galactic && group === 'imagined' ? parent ?? id : null;
    if (now === inside) return null;
    const left = inside;
    inside = now;
    return now ? { entered: id } : { left };
  };
}

export function createCrossing({ flight, atlas, accuracyOf }, { say }) {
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
        const { name: place, extragalactic } = atlas.get(change.left);
        const around = accuracyOf(null).label === 'real' ? 'measured' : 'Modeled';
        say(`Leaving ${place}. ${extragalactic ? `The galaxies around you are ${around}` : 'The galaxy around you is Modeled'} again.`);
        return;
      }
      name.textContent = `Entering ${atlas.get(change.entered).name}`;
      card.classList.add('is-on');
      timer = setTimeout(hide, SHOWN_MS);
    },
  };
}

// What the telescope is aimed at: its name, how far it is, and a way to fly there.

import { formatDistance } from '../core/units.js';
import { distanceKm } from '../core/frames.js';
import { kindOf } from './body-facts.js';
import { h, key, setHidden, setText, setTruth, truthMark } from './dom.js';

/** "9.5×", "570×", "3,700×". */
export const formatPower = (power) => `${(power < 10 ? Math.round(power * 10) / 10 : Number(power.toPrecision(2))).toLocaleString('en-US')}×`;

export function createTelescopeView({ flight, system, atlas, settings, accuracyOf }) {
  const { state } = flight;
  const name = h('h2', {});
  const truth = truthMark('real');
  const about = h('p.dim', {});
  const flyButton = h('button.primary', { onclick: () => flight.flyTo(state.telescope.placeId) }, 'Fly there', key('G'));
  const jumpButton = h('button', { title: 'Skip the trip and appear there', onclick: () => { const { placeId } = state.telescope; flight.setTelescope(false); flight.jumpTo(placeId); } }, 'Jump', key('J'));
  const found = h('div.scope-found', {}, h('div', {}, h('div.scope-name', {}, name, truth), about), flyButton, jumpButton);
  const power = h('p.scope-power', {});
  const card = h('section.panel.scope', { hidden: true, 'aria-label': 'Telescope' }, found, power);
  const mark = h('i.scope-mark', { hidden: true, 'aria-hidden': 'true' }); // the middle of the picture, until something is found there

  return {
    card,
    mark,
    /** Names and numbers. Ten times a second. */
    draw() {
      const { telescope } = state;
      const isOn = Boolean(telescope?.isOn);
      setHidden(card, !isOn);
      setHidden(mark, !isOn || Boolean(telescope.placeId));
      if (!isOn) return;
      const place = telescope.placeId ? atlas.get(telescope.placeId) : null;
      setHidden(found, !place);
      setText(power, `${formatPower(telescope.power)} closer${place ? '' : '. Drag to aim, scroll to zoom.'}`);
      if (!place) return;
      setText(name, place.name);
      setTruth(truth, accuracyOf(place).label);
      setText(about, `${kindOf(place, system)}, ${formatDistance(distanceKm(state.position, place.position), settings.get('units'))} away`);
      setHidden(flyButton, state.trip?.targetId === place.id);
    },
  };
}

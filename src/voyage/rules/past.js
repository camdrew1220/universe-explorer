// Chapter 1 as it is when everything in it is done, to see one of its scenes again: from the
// Memories page, and in Chapter 2 when a ship returns. Nothing here touches the game being played.

import { addScaled, normalize, sub } from '../../core/vec3.js';
import { ECHOES } from './echoes.js';
import { createGame } from './game.js';
import { CENTERS, THINGS } from './map.js';

/** The scenes of Chapter 1 that are watched from outside. */
export const PAST = Object.freeze(Object.keys(ECHOES).filter((id) => !ECHOES[id].present));

export function createPast() {
  const { state } = createGame({ start: 'star' });
  for (const now of Object.values(state.things)) Object.assign(now, { awake: true, hidden: false, since: 1000 });
  for (const id of ['moon-seed-1', 'moon-seed-2']) state.things[id].still = true;
  state.things.star.awake = false;
  state.gleam.strength = 0;
  state.motes.forEach((mote) => { mote.gone = 1e6; });
  /** The state with this scene at this second. @param names shown instead of its own @param glow how brightly the two seeds shine, where another scene thinks of them */
  return (id, seconds, names = undefined, glow = 0) => {
    const { place, position } = THINGS.find((thing) => thing.id === id);
    state.echo = { id, seconds, first: false, names, glow };
    state.place = state.inPlace = place;
    // My ship waits outside the place, unseen.
    state.ship.position = addScaled(position, normalize(sub(position, CENTERS[place])), 90);
    state.weather.storm = place === 'storm' ? 0.3 : 0;
    return state;
  };
}

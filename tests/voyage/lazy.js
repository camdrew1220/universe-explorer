// A lazy player: it holds W and Shift all the time, flies straight at whatever is to be reached next, and
// gives light once it is there. Nothing in Chapter 2 may be finished that way (VOYAGE.md, “How it plays”).

import { addScaled, distance, sub } from '../../src/core/vec3.js';
import { clamp, pitchOf, turnTo, yawOf } from '../../src/voyage/rules/math.js';
import { at, THINGS } from '../../src/voyage/two/map.js';

const SCENES = { shore: 'shore-shelter', nursery: 'nursery-star', twins: 'twins-memory', slow: 'slow-ship', stay: 'stay-ship', center: 'center-heart' };
const IS_THING = new Set(THINGS.map(({ id }) => id));

/** @param hops false: only ever straight at the end of the place. true: straight at each still thing on the way, one after the other */
export function createLazy(game, place, { hops = false } = {}) {
  return () => {
    const { ship, give } = game.state;
    const step = hops ? game.nextStep(place)?.id : null;
    const goal = at(IS_THING.has(step) ? step : SCENES[place]);
    const to = sub(goal, addScaled(ship.position, ship.velocity, 0.25));
    return {
      steerX: clamp(-turnTo(ship.yaw, yawOf(to)) * 2.4, -1, 1), steerY: clamp((pitchOf(to) - ship.pitch) * 2.4, -1, 1),
      thrust: true, burst: true, give: Boolean(give.target),
    };
  };
}
/** Has everything there is to do in a place been done? */
export const isThrough = ({ state }, place) => state.things[SCENES[place]].awake && (place !== 'twins' || state.done.twins || state.dance?.over === true);
export const farFrom = (game, place) => distance(game.state.ship.position, at(SCENES[place]));

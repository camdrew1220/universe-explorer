// What comes next in Chapter 3. The gleam, the glow of the next thing and the automatic player follow this.

import { addScaled, distance, normalize, sub } from '../../core/vec3.js';
import { clamp } from '../rules/math.js';
import { FIRST_HUSK, GROUPS, LAST_PETAL, PETALS, SILENT, THINGS } from './map.js';
import { darkPetal, isPathDone } from './lanterns.js';
import { caughtAll, waitFor } from './stones.js';
import { isWoven, nearestGroup } from './cradle.js';

const BY_ID = new Map(THINGS.map((thing) => [thing.id, thing]));
const spot = (id, kind, position) => ({ id, kind, position });

/** The nearest place over the world where its shield can be given: where I am, but near enough. */
const overWorld = ({ ship }) => { const away = sub(ship.position, FIRST_HUSK.center); return addScaled(FIRST_HUSK.center, normalize(away), 800); };

export function goalOf(state) {
  const { done } = state;
  if (!done.crossing) {
    if (isPathDone(state)) return BY_ID.get('last-petal');
    const dark = darkPetal(state);
    return dark === null ? spot('petal', 'mark', LAST_PETAL) : spot('petal', 'mark', PETALS[dark]);
  }
  if (!done.first) {
    if (distance(state.ship.position, FIRST_HUSK.center) > 1900) return spot('world', 'mark', FIRST_HUSK.center);
    if (!caughtAll(state)) return state.stones.now ? spot('stone', 'mark', waitFor(state.stones.now.i)) : null;
    return state.stones.veil < 1 ? spot('world', 'mark', overWorld(state)) : BY_ID.get('first-ship');
  }
  if (!done.silent) {
    if (isWoven(state)) return BY_ID.get('hollow');
    const { thread } = state.cradle;
    return thread ? spot('knot', 'mark', thread.points[0]) : spot(nearestGroup(state).id, 'mark', GROUPS[nearestGroup(state).i].center);
  }
  return state.end.sunk ? null : spot('gleam', 'mark', SILENT.center);
}
/** In the middle of what there is to do, so that no sign shows the way. */
export const isBusy = (state) => Boolean(state.cradle.thread && state.cradle.thread.around < 0.7) || state.end.part !== 'far' || clamp(state.path.pour) > 0;

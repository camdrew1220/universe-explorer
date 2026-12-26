// What comes next. The gleam in the distance follows this, and so does the automatic
// player in the tests, so if it can finish the chapter, so can anyone who follows the light.

import { distance, dot, normalize, sub } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { PLACES, REACH, CENTERS, THINGS } from './map.js';
import { facing } from './math.js';

const BY_ID = new Map(THINGS.map((thing) => [thing.id, thing]));

/** The next thing to do in a place, or null when it is finished. */
export function nextStep(state, place) {
  const awake = (id) => state.things[id].awake;
  const first = (...ids) => ids.find((id) => !awake(id));
  let id = null;
  if (place === 'husk') id = first('husk-shelter') ?? null;
  else if (place === 'star') id = state.phase === 'fly' ? first('star-shelter') ?? 'star' : null;
  else if (state.done[place]) return null;
  else if (place === 'ring') {
    const blossoms = ['ring-1', 'ring-2', 'ring-3', 'ring-4', 'ring-5'];
    const woken = blossoms.filter(awake).length;
    id = first('ring-shelter') ?? (woken < T.ring.blossomsNeeded ? first(...blossoms) : 'ring-lost');
  } else if (place === 'storm') id = first('storm-1', 'storm-2', 'storm-3') ?? 'storm-lost';
  else if (place === 'moon') id = first('moon-shelter', 'moon-garden', 'moon-seed-1', 'moon-seed-2') ?? null;
  return id && BY_ID.get(id);
}

/** Where the gleam leads now: on in this place if there is more, or else to the place the ship is facing. */
export function goalOf(state, allDone) {
  if (state.phase === 'husk') return BY_ID.get('star');
  const { ship } = state;
  if (!state.things['husk-shelter'].awake && !PLACES.some((place) => state.done[place])
    && distance(ship.position, CENTERS.husk) < REACH.husk * 1.6) return BY_ID.get('husk-shelter');
  if (allDone) return nextStep(state, 'star');
  const open = PLACES.filter((place) => !state.done[place]);
  const here = open.find((place) => distance(ship.position, CENTERS[place]) < REACH[place]);
  // Between seeds going still and the ship growing there is nothing to point at.
  if (here) return nextStep(state, here);
  const ahead = facing(ship.yaw, ship.pitch);
  let best = null;
  for (const place of open) {
    const goal = nextStep(state, place);
    if (!goal) continue;
    const away = sub(goal.position, ship.position);
    // Facing it counts most, then being near. The one already shown is kept unless another is clearly better.
    const score = dot(normalize(away), ahead) - distance(goal.position, ship.position) / 9000 + (state.gleam.goal === goal.id ? 0.12 : 0);
    if (!best || score > best.score) best = { goal, score };
  }
  return best?.goal ?? null;
}

export const isOver = (state) => state.phase === 'end';

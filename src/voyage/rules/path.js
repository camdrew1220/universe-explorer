// What comes next. The gleam in the distance follows this, and so does the automatic
// player in the tests, so if it can finish the chapter, so can anyone who follows the light.

import { distance, dot, normalize, sub } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { PLACES, REACH, CENTERS, RUNS, THINGS } from './map.js';
import { facing } from './math.js';
import { aimOf, endOf, GARDEN, isDark, linksOf, nextShard, ROUTE } from './glass.js';
import { isRacing, nextRun, startOf, wayOn } from './race.js';

const BY_ID = new Map(THINGS.map((thing) => [thing.id, thing]));

const FLOWERS = ['ring-1', 'ring-2', 'ring-3', 'ring-4', 'ring-5'];
/** The frozen blossoms that the lost ship in the rings waits for: which still sleep, and how many more it needs. */
export function flowersOf(state) {
  const asleep = FLOWERS.filter((id) => !state.things[id].awake);
  const woken = Math.min(T.ring.blossomsNeeded, FLOWERS.length - asleep.length);
  return { asleep, woken, missing: T.ring.blossomsNeeded - woken };
}

/** The next thing to do in a place, or null when it is finished. */
export function nextStep(state, place) {
  const awake = (id) => state.things[id].awake;
  const first = (...ids) => ids.find((id) => !awake(id));
  let id = null;
  if (place === 'husk') id = first('husk-shelter') ?? null;
  else if (place === 'star') id = state.phase === 'fly' ? first('star-shelter') ?? 'star' : null;
  else if (state.done[place]) return null;
  else if (place === 'ring') {
    const { missing, asleep } = flowersOf(state);
    const near = (list) => list.slice().sort((a, b) => distance(state.ship.position, BY_ID.get(a).position) - distance(state.ship.position, BY_ID.get(b).position))[0];
    id = missing === 0 ? 'ring-lost' : first('ring-shelter') && !inRings(state) ? 'ring-shelter' : near(asleep);
  } else if (place === 'storm') {
    id = first('storm-1', ...RUNS.map(({ to }) => to)) ?? 'storm-lost';
    if (awake('storm-3')) id = 'storm-lost';
    const from = isRacing(state) ? RUNS[state.race.run].from : startOf(state, id);
    if (from && awake(from)) { // through the canyon, or back to where it begins
      const by = wayOn(state);
      return by ? { ...BY_ID.get(id), by } : BY_ID.get(from);
    }
  }
  else if (place === 'moon') id = first('moon-shelter') ?? (isDark(state) && endOf(state) !== GARDEN ? nextShard(state) : first(GARDEN, 'moon-seed-1', 'moon-seed-2') ?? null);
  return id && BY_ID.get(id);
}

/** Once among the ice, the blossoms matter more than the shelter at its edge. */
const inRings = (state) => FLOWERS.some((id) => state.things[id].awake || distance(state.ship.position, BY_ID.get(id).position) < 260);

/** How far I am with what there is to do here, `{ done, of }`, or null. */
export function tallyOf(state) {
  if (state.phase !== 'fly' || state.echo || state.growing) return null;
  if (state.inPlace === 'storm' && state.things['storm-1'].awake && nextRun(state) !== null) return { done: nextRun(state), of: RUNS.length };
  if (state.inPlace === 'moon' && state.things['moon-shelter'].awake && isDark(state)) return { done: linksOf(state), of: ROUTE.length - 1 };
  return null;
}

/** Where the gleam leads now: on in this place if there is more, or else to the place the ship is facing. */
export function goalOf(state, allDone) {
  const goal = whereTo(state, allDone);
  return goal?.by ? { ...goal, position: goal.by } : goal;
}
function whereTo(state, allDone) {
  if (state.phase === 'husk') return BY_ID.get('star');
  const { ship } = state;
  if (!state.things['husk-shelter'].awake && !PLACES.some((place) => state.done[place])
    && distance(ship.position, CENTERS.husk) < REACH.husk * 1.6) return BY_ID.get('husk-shelter');
  if (allDone) return nextStep(state, 'star');
  const open = PLACES.filter((place) => !state.done[place]);
  const here = open.find((place) => distance(ship.position, CENTERS[place]) < REACH[place]);
  // Between seeds going still and the ship growing there is nothing to point at.
  if (here) {
    const step = nextStep(state, here);
    // Beside the glass that shines, what comes next is the one that its light has to reach.
    const isBeside = step?.kind === 'shard' && state.things[step.id].awake && distance(ship.position, step.position) < T.glass.range;
    return isBeside ? BY_ID.get(aimOf(step.id)) : step;
  }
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

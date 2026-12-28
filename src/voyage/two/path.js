// What comes next in Chapter 2. As in Chapter 1, the gleam and the automatic player both follow this.

import { addScaled, distance, dot, normalize, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, facing, smooth } from '../rules/math.js';
import { CENTER, CENTERS, danceAt, GATES, OPEN, REACH, THINGS } from './map.js';
import { nextOf, rideAim } from './beams.js';
import { isMyTurn, isSung, nextNote, STAND } from './song.js';
import { holdsMe, isPrepared, nearestOf, ROOTS, runAt, SEEDS, wayIn, wayOut } from './play.js';

const BY_ID = new Map(THINGS.map((thing) => [thing.id, thing]));
/** Out of the galaxy, past them: away from everything I came through. */
export const AWAY = Object.freeze({ id: 'away', kind: 'away', position: addScaled(CENTER.center, vec(0, 0.05, -1), 2600) });

const REST = BY_ID.get('twins-memory').position;
/** Where the two lights are. `u` from 0 to 1 is the way in, over the stars and down between them; from 1 to 2 their figure of eight. */
export function lightsAt(u, turned) {
  if (u >= 1) return danceAt(Math.min(1, u - 1), turned);
  const to = danceAt(0, turned);
  const p = addScaled(REST, sub(to, REST), smooth(0, 1, u) * 0.4 + u * 0.6);
  p.y += 270 * Math.sin(Math.PI * clamp(u)) ** 1.3;
  return p;
}
/** Moves them on. They keep a little ahead of me, and wait when I fall behind. */
export function leadOn(state, dt) {
  const { dance, ship } = state;
  const W = T.twins;
  const far = distance(dance.position, ship.position);
  const speed = W.speed * (1 - smooth(W.waits * 0.5, W.waits, far)) * (far < W.ahead ? 1.5 : 1);
  const step = 1e-3;
  const long = distance(lightsAt(dance.u, state.turned), lightsAt(dance.u + step, state.turned)) / step;
  dance.u = Math.min(2, dance.u + (speed * dt) / Math.max(200, long));
  dance.position = lightsAt(dance.u, state.turned);
  dance.far = far;
}

/** The next thing to do in a place, or null when it is finished. `by`: on the way there, fly through this point first (for the automatic player). */
export function nextStep(state, place) {
  if (holdsMe(state)) return wayOut(state); // whatever comes next, I have to get away first
  const awake = (id) => state.things[id].awake;
  const first = (...ids) => ids.find((id) => !awake(id));
  const near = (id, far) => distance(state.ship.position, BY_ID.get(id).position) < far;
  if (place === 'shore') return awake('shore-shelter') ? null : { ...BY_ID.get(nextOf(state) ?? 'shore-shelter'), by: rideAim(state) };
  if (place === 'center') return state.done.center ? AWAY : isSung(state) ? BY_ID.get('center-heart') : isMyTurn(state) ? BY_ID.get(nextNote(state)) : { id: 'song', kind: 'song', position: distance(state.ship.position, CENTER.center) < T.song.stands + 20 ? STAND : CENTER.center };
  if (state.done[place]) return null;
  if (place === 'twins') {
    if (awake('twins-memory')) return { ...BY_ID.get('twins-memory'), position: state.dance.position };
    return BY_ID.get(near('twins-memory', 330) ? 'twins-memory' : first('twins-shelter', 'twins-memory'));
  }
  const goal = { nursery: 'nursery-star', slow: 'slow-ship', stay: 'stay-ship' }[place];
  const begun = { nursery: state.flock.length, slow: state.gates, stay: ROOTS.some(awake) }[place];
  const shelter = first(`${place}-shelter`);
  if (shelter && !begun && !near(goal, 620)) return BY_ID.get(shelter);
  const runs = place === 'nursery' && state.flock.find(({ run }) => run);
  if (runs) return { ...BY_ID.get(runs.id), id: 'run', kind: 'gate', position: distance(runs.position, state.ship.position) > 60 ? runAt(runs.id, runs.run.u + 0.015) : runs.position };
  if (place === 'slow' && state.gates < GATES.length) return wayIn(state);
  return BY_ID.get(isPrepared(state, goal) ? goal : nearestOf(state, place === 'nursery' ? SEEDS : ROOTS) ?? goal);
}

/** Which place comes next: the shore, then the one that the ship is in or faces, then the last two. */
export function goalOf(state) {
  const { ship, done } = state;
  if (holdsMe(state)) return nextStep(state);
  if (!state.things['shore-shelter'].awake && !OPEN.some((place) => done[place] || state.place === place)) return nextStep(state, 'shore');
  const open = OPEN.filter((place) => !done[place]);
  // Which place of the song comes next nobody may be told: only where to look for them.
  if (!open.length && done.stay && !isSung(state)) return { id: 'song', kind: 'song', position: CENTER.center };
  if (!open.length) return nextStep(state, done.stay ? 'center' : 'stay');
  const here = open.find((place) => distance(ship.position, CENTERS[place]) < REACH[place]);
  if (here) return nextStep(state, here);
  const ahead = facing(ship.yaw, ship.pitch);
  let best = null;
  for (const place of open) {
    const goal = nextStep(state, place);
    const away = sub(goal.position, ship.position);
    const score = dot(normalize(away), ahead) - distance(goal.position, ship.position) / 9000 + (state.gleam.goal === goal.id ? 0.12 : 0);
    if (!best || score > best.score) best = { goal, score };
  }
  return best.goal;
}

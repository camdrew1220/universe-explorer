// The automatic player of Chapter 3. It follows the same list of steps as the gleam (path.js), and is told where a
// flower does well. That the chapter can be done by somebody who knows only what can be seen is for the tests to show.

import { add, addScaled, cross, distance, dot, length, normalize, sub } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, pitchOf, turnTo, yawOf } from '../rules/math.js';
import { ARCH } from './seed.js';
import { FIRST_HUSK, FRIENDS, HUSK_AT, SHAPES, SILENT } from './map.js';
import { finishedPath, isPathDone } from './lanterns.js';
import { caughtAll, waitFor } from './stones.js';
import { aroundAim, groupBeside, isWoven, nearestGroup } from './cradle.js';
import { HOLLOW, LAST_PETAL } from './map.js';

const NOTHING = { steerX: 0, steerY: 0, thrust: false, brake: false, give: false, burst: false, pulse: false };
const SOLID = [...SHAPES, { center: FIRST_HUSK.center, radius: FIRST_HUSK.radius + 20 }, { center: HUSK_AT, radius: 20 }];
/** A way around whatever stands between here and there. */
export function around(from, to, solids = SOLID) {
  const away = sub(to, from);
  const far = length(away);
  const ahead = normalize(away);
  let first = null;
  for (const { center, radius } of solids) {
    const along = dot(sub(center, from), ahead);
    if (along <= 0 || along > far) continue;
    const beside = sub(addScaled(from, ahead, along), center);
    if (length(beside) < radius + 50 && (!first || along < first.along)) first = { along, center, radius, beside };
  }
  if (!first) return to;
  const out = length(first.beside) < 1 ? cross(ahead, { x: 0.3, y: 1, z: 0.1 }) : first.beside;
  return addScaled(first.center, normalize(out), (first.radius + 60) * 1.1);
}
/** The keys that fly to `goal` and stop `near` it. */
export function flyTo(state, goal, near = 25, { stop = true, solids } = {}) {
  const { ship } = state;
  const aim = around(ship.position, goal, solids);
  const to = sub(aim, addScaled(ship.position, ship.velocity, 0.3));
  const across = turnTo(ship.yaw, yawOf(to));
  const up = pitchOf(to) - ship.pitch;
  const far = distance(goal, ship.position);
  const faces = Math.abs(across) < 0.6 && Math.abs(up) < 0.6;
  const slows = stop && aim === goal && far - near < ship.speed / T.flight.brake + 3;
  return { ...NOTHING, steerX: clamp(-across * 2.4, -1, 1), steerY: clamp(up * 2.4, -1, 1), thrust: !slows && (faces || ship.speed < 12), brake: slows && ship.speed > 3 };
}

export function createPlayer(game, { taps = false } = {}) {
  let asked = -9;
  return () => {
    const { state } = game;
    const { ship, done, end } = state;
    if (state.phase === 'seed') return state.seed.part === 'asleep' ? { ...NOTHING, thrust: state.seed.seconds > T.last.stirs + 3 } : flyTo(state, ARCH.position, 30, { solids: [{ center: SILENT.center, radius: 200 }] });
    if (state.phase !== 'fly' || state.echo) return { ...NOTHING, brake: true };
    if (!done.crossing) {
      if (isPathDone(state)) return wakes(state, LAST_PETAL, 'last-petal');
      const goal = finishedPath()[state.path.lanterns.length].position;
      const input = flyTo(state, goal, 20);
      return { ...input, give: !state.path.spent && distance(goal, ship.position) < 60 && state.path.lanterns.length < FRIENDS.length };
    }
    if (!done.first) {
      if (distance(ship.position, FIRST_HUSK.center) > 1700) return flyTo(state, FIRST_HUSK.center, 1400);
      if (caughtAll(state)) return state.stones.veil < 1 ? { ...NOTHING, brake: true, give: !state.stones.spent } : wakes(state, HUSK_AT, 'first-ship', 60);
      if (!state.stones.now) return { ...NOTHING, brake: true };
      const goal = waitFor(state.stones.now.i);
      return { ...flyTo(state, goal, 30), give: state.stones.now.part === 'falls' && distance(goal, ship.position) < 110 };
    }
    if (!done.silent) {
      if (isWoven(state)) return wakes(state, HOLLOW, 'hollow', 90);
      if (state.cradle.thread) return flyTo(state, aroundAim(state), 5, { stop: false });
      const group = nearestGroup(state);
      const near = groupBeside(state);
      if (near?.i === group.i && near.far < T.cradle.circles + 30) return { ...NOTHING, brake: true, give: !state.cradle.spent };
      return flyTo(state, add(group.center, { x: 0, y: 0, z: 0 }), T.cradle.circles);
    }
    if (end.part === 'asks' || end.part === 'gives') {
      const ready = !end.first || end.seconds > T.last.line + 2 || end.part === 'gives';
      if (!taps) return { ...NOTHING, give: ready };
      const tap = ready && !end.on && state.time - asked > 1.5;
      if (tap) asked = state.time;
      return { ...NOTHING, give: tap };
    }
    return flyTo(state, SILENT.center, 20);
  };
}
function wakes(state, goal, id, near = 70) {
  return { ...flyTo(state, goal, near), give: state.give.target === id && !state.give.spent };
}

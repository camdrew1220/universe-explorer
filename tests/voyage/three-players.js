// Two players for Chapter 3. The lazy one holds W and Shift, flies straight, and gives whenever it can: nothing may be
// finished that way. The other knows only what can be seen: the next pale petal, whether the thread to a lantern still
// holds, where a stone comes from, and the seeds.

import { add, addScaled, cross, distance, normalize, scale, sub } from '../../src/core/vec3.js';
import { clamp, pitchOf, turnTo, yawOf } from '../../src/voyage/rules/math.js';
import { TUNING as T } from '../../src/voyage/tuning.js';
import { flyTo } from '../../src/voyage/three/player.js';
import { CENTERS, FIRST_HUSK, GROUPS, LAST_PETAL, PETALS, SILENT } from '../../src/voyage/three/map.js';
import { groupBeside, isWoven, nearestGroup } from '../../src/voyage/three/cradle.js';
import { refusal } from '../../src/voyage/three/lanterns.js';
import { caughtAll } from '../../src/voyage/three/stones.js';

const ENDS = { crossing: LAST_PETAL, first: CENTERS.first, silent: SILENT.center };
/** @param hops straight at whatever comes next, instead of at the end of the place @param gives holds Space all the time too */
export function createLazy(game, place, { hops = false, gives = false } = {}) {
  return () => {
    const { ship, time } = game.state;
    const goal = (hops && game.nextStep()?.position) || ENDS[place];
    const to = sub(goal, addScaled(ship.position, ship.velocity, 0.25));
    return { steerX: clamp(-turnTo(ship.yaw, yawOf(to)) * 2.4, -1, 1), steerY: clamp((pitchOf(to) - ship.pitch) * 2.4, -1, 1), thrust: true, brake: false, burst: true, give: gives && time % 4 < 3.7 };
  };
}

/** Knows only what can be seen. */
export function createSeeing(game) {
  let held = null; // where the thread last held well
  let around = null;
  return () => {
    const { state } = game;
    const { ship, path, stones, cradle, done } = state;
    const still = { steerX: 0, steerY: 0, thrust: false, brake: true, give: false, burst: false, pulse: false };
    if (state.phase !== 'fly' || state.echo) return still;
    const next = game.nextStep(); // what glows: the next petal, the place under a stone, a group of seeds
    if (!done.crossing) {
      if (next.id === 'last-petal') return { ...flyTo(state, next.position, 70), give: state.give.target === 'last-petal' && !state.give.spent };
      if (path.pour > 0 && !path.spent && !path.refused) return { ...still, give: true };
      // Every petal is lit, and a flower is left: it goes beside the last one, or as near as others allow.
      if (path.reached === PETALS.length) return distance(ship.position, LAST_PETAL) < 150 && !path.spent && refusal(state) !== 'near' ? { ...still, give: true } : refusal(state) === 'near' && distance(ship.position, LAST_PETAL) < 300 ? { ...flyTo(state, add(LAST_PETAL, { x: 300, y: 200, z: -200 }), 20), give: distance(ship.position, LAST_PETAL) > 120 } : flyTo(state, LAST_PETAL, 60);
      // The thread grows thin toward its end: there, on the way to the next petal, a flower does best.
      const { thread } = path;
      const thin = thread && thread.share === 1 && distance(thread.from, ship.position) > T.lantern.reach * 0.86;
      if (thread?.share === 1) held = { ...ship.position };
      if (!thread && held) around = held; // it broke: back to where it still held, and give it there
      if (around) {
        if (distance(around, ship.position) > 25) return flyTo(state, around, 10);
        if (!refusal(state)) { const give = !path.spent; if (path.spent) around = null; return { ...still, give }; }
        around = null;
      }
      if (thin && !path.spent) return { ...still, give: true };
      return flyTo(state, next.position, 10, { stop: false });
    }
    if (!done.first) {
      if (distance(ship.position, FIRST_HUSK.center) > 1700) return flyTo(state, FIRST_HUSK.center, 1400);
      if (caughtAll(state)) return stones.veil < 1 ? { ...still, give: !stones.spent } : { ...flyTo(state, next.position, 60), give: state.give.target === 'first-ship' && !state.give.spent };
      return next ? { ...flyTo(state, next.position, 50), give: distance(next.position, ship.position) < 120 && stones.now.part === 'falls' } : still;
    }
    if (isWoven(state)) return { ...flyTo(state, next.position, 90), give: state.give.target === 'hollow' && !state.give.spent };
    const group = cradle.thread ? GROUPS[cradle.thread.i] : nearestGroup(state);
    if (!cradle.thread) return groupBeside(state) && distance(ship.position, group.center) < 380 ? { ...still, give: !cradle.spent } : flyTo(state, group.center, 340);
    // Keep the seeds on the left, until the knot is ahead again.
    if (cradle.thread.around > 0.72) return flyTo(state, cradle.thread.points[0], 5, { stop: false });
    const out = normalize(sub(ship.position, group.center));
    const on = normalize(cross(out, normalize({ x: 0.1, y: 1, z: 0.2 })));
    return flyTo(state, add(group.center, scale(normalize(add(out, scale(on, 0.7))), 330)), 5, { stop: false });
  };
}

// The lazy player in Chapter 1: it holds W and Shift and flies straight, at the end of the place or from one thing to
// the next. In the storm and on the Dark Moon it must never get through (VOYAGE.md, “How it plays”).
import assert from 'node:assert/strict';
import test from 'node:test';
import { addScaled, sub } from '../../src/core/vec3.js';
import { createGame } from '../../src/voyage/rules/game.js';
import { THINGS } from '../../src/voyage/rules/map.js';
import { clamp, pitchOf, turnTo, yawOf } from '../../src/voyage/rules/math.js';

const at = (id) => THINGS.find((thing) => thing.id === id).position;
const ENDS = { storm: 'storm-lost', moon: 'moon-garden' };

for (const [place, end] of Object.entries(ENDS)) for (const hops of [false, true]) for (const roots of [0, 2]) {
  test(`straight ahead is not enough: ${place}, ${hops ? 'from one thing to the next' : 'straight at its end'}, roots ${roots}`, () => {
    const game = createGame({ start: place });
    const { state } = game;
    state.grown.roots = roots;
    const ways = THINGS.filter((thing) => thing.place === place && thing.kind === 'shelter').map(({ id }) => id);
    let k = 0;
    while (state.time < 200) {
      if (hops && state.things[ways[k]]?.awake) k += 1;
      const goal = at(hops ? ways[k] ?? end : end);
      const { ship, give } = state;
      const to = sub(goal, addScaled(ship.position, ship.velocity, 0.25));
      game.step(1 / 30, {
        steerX: clamp(-turnTo(ship.yaw, yawOf(to)) * 2.4, -1, 1), steerY: clamp((pitchOf(to) - ship.pitch) * 2.4, -1, 1),
        thrust: true, burst: true, give: Boolean(give.target),
      });
      game.events.length = 0;
    }
    assert.ok(!state.things[end].awake);
    if (place === 'storm') assert.ok(!state.things['storm-2'].awake, 'not even the first run');
  });
}

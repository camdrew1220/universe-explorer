// The one sign of where to go: a light on the edge of the picture, while what comes next is out of view.
import assert from 'node:assert/strict';
import test from 'node:test';
import { addScaled, vec } from '../../src/core/vec3.js';
import { edgeAt } from '../../src/voyage/rules/cue.js';
import { createGame as createFirst } from '../../src/voyage/rules/game.js';
import { yawOf } from '../../src/voyage/rules/math.js';
import { createGame } from '../../src/voyage/two/game.js';
import { at } from '../../src/voyage/two/map.js';

const still = { steerX: 0, steerY: 0 };
const run = (game, seconds, each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 30) { each(game.state); game.step(1 / 30, still); } };

test('it lies on the side to turn to, and only for what is out of view', () => {
  assert.equal(edgeAt({ x: 0.1, y: 0.1, z: -1 }, 0.9, 0.5).out, 0);
  const right = edgeAt({ x: 1, y: 0.1, z: -0.3 }, 0.9, 0.5);
  assert.equal(right.x, 1);
  assert.equal(right.out, 1);
  assert.ok(Math.abs(right.y) < 0.4);
  assert.equal(edgeAt({ x: -0.2, y: 0.1, z: 1 }, 0.9, 0.5).x, -1); // behind me: around by the nearer side
  assert.equal(edgeAt({ x: 0.02, y: 1, z: -0.2 }, 0.9, 0.5).y, 1);
});

for (const [name, create] of [['Chapter 1', () => createFirst({ start: 'ring' })], ['Chapter 2', () => createGame({ start: 'slow' })]]) {
  test(`it comes when I look away, and goes when I turn back: ${name}`, () => {
    const game = create();
    const { state } = game;
    const turned = (by) => (now) => { const d = now.cue.direction; Object.assign(now.ship, { yaw: yawOf(d) + by, pitch: 0 }); };
    state.rest.at = null;
    if (name === 'Chapter 2') state.ship.position = addScaled(at('slow-shelter'), vec(0, 0, -1), 200); // inside a place, so that looking around does not change what comes next
    run(game, 4, turned(0));
    assert.ok(state.cue.share < 0.05);
    run(game, 7, turned(Math.PI / 2));
    assert.ok(state.cue.share > 0.7, `${state.cue.share}`);
    run(game, 3, turned(0));
    assert.ok(state.cue.share < 0.05);
  });
}

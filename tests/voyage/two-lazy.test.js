// The lazy player (lazy.js) holds W and Shift and flies straight. No place of Chapter 2 may let it through:
// Cameron once went through the whole chapter that way, and that must never be possible again.
import assert from 'node:assert/strict';
import test from 'node:test';
import { addScaled, normalize, sub } from '../../src/core/vec3.js';
import { createAutoplay } from '../../src/voyage/autoplay.js';
import { TUNING as T } from '../../src/voyage/tuning.js';
import { CHAINS } from '../../src/voyage/two/beams.js';
import { COURSE } from '../../src/voyage/two/course.js';
import { createGame } from '../../src/voyage/two/game.js';
import { at } from '../../src/voyage/two/map.js';
import { createLazy, isThrough } from './lazy.js';

for (const place of ['shore', 'nursery', 'twins', 'slow', 'stay', 'center']) {
  test(`straight ahead is not enough: ${place}`, () => {
    for (const hops of [false, true]) {
      const game = createGame({ start: place === 'shore' ? null : place });
      const play = createLazy(game, place, { hops });
      while (game.state.time < 180) { game.step(1 / 30, play()); game.events.length = 0; }
      assert.ok(!isThrough(game, place), hops ? 'from one thing to the next' : 'straight at the end');
    }
  });
}

/** Beside a star or ring that was just lit, facing the next, with everything before it done. */
function atLink(place, k) {
  const chain = CHAINS[place];
  const next = chain[k + 1] ?? 'shore-shelter';
  const game = createGame({ start: place === 'center' ? place : null });
  const { state } = game;
  state.phase = 'fly';
  for (let i = 0; i <= k; i++) Object.assign(state.things[chain[i]], { awake: true, given: 9, since: i === k ? 0 : 50 });
  if (chain[k] === 'center-blue') state.things['center-green'].awake = true;
  if (chain[k] === 'shore-4') state.passes = { id: 'shore-5', seconds: T.ride.opens + 1.2 };
  Object.assign(state.ship, { position: addScaled(at(chain[k]), normalize(sub(at(next), at(chain[k]))), place === 'center' ? 90 : 75), velocity: { x: 0, y: 0, z: 0 } });
  return { game, next };
}
for (const [place, links] of [['shore', 4], ['center', 6]]) {
  test(`no single beam lets a straight flier through, whenever they leave: ${place}`, () => {
    for (let k = 0; k < links; k++) {
      for (const waits of [0, 9, 18, 27]) {
        const { game, next } = atLink(place, k);
        const from = { ...game.state.ship.position };
        const play = createLazy(game, place, { hops: true });
        for (let t = 0; t < waits; t += 1 / 30) { game.step(1 / 30, { steerX: 0, steerY: 0 }); Object.assign(game.state.ship, { position: { ...from }, velocity: { x: 0, y: 0, z: 0 } }); }
        for (let t = 0; t < 20; t += 1 / 30) game.step(1 / 30, play());
        assert.ok(!game.state.things[next].awake, `${CHAINS[place][k]} after ${waits} s`);
      }
      const { game, next } = atLink(place, k); // and one who turns with it gets there
      const bot = createAutoplay(game, { course: COURSE, order: ['nursery', 'twins', 'slow'] });
      for (let t = 0; t < 45 && !game.state.things[next].awake; t += 1 / 30) game.step(1 / 30, bot());
      assert.ok(game.state.things[next].awake, `${CHAINS[place][k]} can be ridden`);
    }
  });
}

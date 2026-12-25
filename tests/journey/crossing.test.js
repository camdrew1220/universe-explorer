import test from 'node:test';
import assert from 'node:assert/strict';
import { MOMENTS } from '../../src/journey/timeline.js';
import { REST_DEPTH, THICK, depthAt, gapAt } from '../../src/journey/visuals/crossing.js';

test('the ship passes through the wall once each way, and never turns back in it', () => {
  for (const [phase, from, to, way] of [['out', 52, 95, -1], ['home', 0, 12.5, 1]]) {
    for (let time = from; time < to; time += 0.05) assert.ok((depthAt(phase, time + 0.05) - depthAt(phase, time)) * way >= 0, `${phase} ${time}`);
  }
  const { out, home } = MOMENTS;
  const middle = depthAt('out', out.opens);
  assert.ok(depthAt('out', 54) > THICK && depthAt('out', out.wallFills) < THICK && middle > 0 && middle < THICK / 2);
  assert.ok(depthAt('out', out.turns) < -10 && depthAt('home', home.dark) > THICK);
  assert.deepEqual([depthAt('out', 95), depthAt('still', 40), depthAt('home', 0)], [REST_DEPTH, REST_DEPTH, REST_DEPTH]);
});

test('the gap around home is open when the ship faces it, closed once home is gone, and opens again', () => {
  const { out, still } = MOMENTS;
  assert.ok(gapAt('out', out.facesHome) > 14 && gapAt('out', out.gone) < 0 && gapAt('out', 60) === 0);
  for (let time = out.reddens; time < 95; time += 0.1) assert.ok(gapAt('out', time + 0.1) <= gapAt('out', time));
  for (const [a, b] of [[gapAt('out', 95), gapAt('still', 0)], [gapAt('still', still.homeIsBack), gapAt('home', 0)]]) assert.ok(Math.abs(a - b) < 1e-6);
});

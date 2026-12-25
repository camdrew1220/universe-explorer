import test from 'node:test';
import assert from 'node:assert/strict';
import { createAtlas } from '../../../src/core/atlas.js';
import { OLDEST_LIGHT_LY } from '../../../src/core/cosmology.js';
import { distanceKm, moveKm } from '../../../src/core/frames.js';
import { viewingDistanceKm } from '../../../src/core/navigation.js';
import { createSolarSystem } from '../../../src/core/solar-system.js';
import { dot, length } from '../../../src/core/vec3.js';
import { PLACES } from '../../../src/galaxy/places/index.js';
import { luck, WEB_BLOCK_MPC } from '../../../src/universe/catalog.js';
import { createEnding } from '../../../src/universe/ending/index.js';
import { neighbors } from '../../../src/universe/ending/neighbors.js';
import { COLUMNS, findThreads, joinUp, largestThreads, threadsAround } from '../../../src/universe/ending/threads.js';
import { EDGE_AXES } from '../../../src/universe/places/edge.js';
import { UNIVERSE_PLACES } from '../../../src/universe/places/index.js';

const atlas = createAtlas(createSolarSystem(new Date('2026-12-23T19:00:00Z')), [...PLACES, ...UNIVERSE_PLACES]);
const edge = atlas.get('edge');
const finish = (steps) => {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
};
const COUNT = 6000;
const WEB = {
  count: COUNT, ...Object.fromEntries(['x', 'y', 'z'].map((axis, k) => [axis, Float32Array.from({ length: COUNT }, (_, i) => luck(i, k) * 120)])),
  bright: Uint8Array.from({ length: COUNT }, (_, i) => luck(i, 5) * 255),
};

test('the edge lies where the oldest light we see comes from', () => {
  assert.ok(Math.abs(atlas.lyFromHome(edge.position) / OLDEST_LIGHT_LY - 1) < 1e-6);
  const { right, up, back } = EDGE_AXES;
  for (const [a, b] of [[right, up], [up, back], [back, right]]) assert.ok(Math.abs(dot(a, b)) < 1e-12 && Math.abs(length(a) - 1) < 1e-12);
  assert.ok(viewingDistanceKm(edge) < edge.radiusKm, 'the ship stops among the galaxies, not outside them');
});

test('nothing stands in front of home, or on top of the ship', () => {
  const all = neighbors();
  assert.equal(all.length, 365);
  for (const { x, y, z, radius } of all) {
    const mpc = Math.hypot(x, y, z);
    assert.ok(mpc >= 0.25 && radius / mpc < 0.15);
    assert.ok(Math.acos(z / mpc) - Math.asin(radius / mpc) > (20 * Math.PI) / 180);
  }
});

test('every thread runs to the nearest brighter galaxy, and none runs in a circle', () => {
  const joined = finish(joinUp(WEB));
  const gap = (i, j) => Math.hypot(...['x', 'y', 'z'].map((axis) => WEB[axis][i] - WEB[axis][j]));
  for (let i = 0; i < COUNT; i += 97) {
    let nearest = Infinity;
    for (let j = 0; j < COUNT; j++) if (WEB.bright[j] > WEB.bright[i] || (WEB.bright[j] === WEB.bright[i] && j > i)) nearest = Math.min(nearest, gap(i, j));
    if (joined[i] < 0) assert.ok(nearest >= 17);
    else assert.ok(Math.abs(gap(i, joined[i]) - nearest) < 1e-4);
  }
  for (let i = 0; i < COUNT; i++) if (joined[i] >= 0) assert.ok(WEB.bright[joined[i]] > WEB.bright[i] || joined[i] > i);
});

test('threads grow as they join, and the copies around the ship line up with the web', () => {
  const threads = finish(findThreads(WEB));
  assert.ok(threads.length > COLUMNS * 500);
  for (let at = 0; at < threads.length; at += COLUMNS) assert.ok(threads[at + 7] === 0 || threads[at + 7] > threads[at + 3]);
  const large = largestThreads(threads, 10);
  assert.ok(large.length > 0 && large.length < threads.length && large.length % COLUMNS === 0);

  const eye = [1000.5, -333, 20];
  const around = finish(threadsAround(large, eye, [10, 300]));
  assert.ok(around.length > large.length);
  const starts = new Set(Array.from({ length: large.length / COLUMNS }, (_, i) => Math.round(large[i * COLUMNS] * 10) / 10));
  for (let at = 0; at < around.length; at += COLUMNS * 11) {
    const far = Math.hypot(around[at], around[at + 1], around[at + 2]);
    assert.ok(far > 9.99 && far < 300.01);
    const x = (((around[at] + eye[0]) % WEB_BLOCK_MPC) + WEB_BLOCK_MPC) % WEB_BLOCK_MPC;
    assert.ok([-0.1, 0, 0.1].some((off) => starts.has(Math.round((x + off) * 10) / 10)));
  }
});

test('it grows quiet on arrival, and the display stays away until the Sun rises at home', () => {
  const state = { position: moveKm(edge.position, EDGE_AXES.back, edge.radiusKm * 50), trip: null };
  const ending = createEnding({ atlas, flight: { state } });
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.05) ending.update({ dt: 0.05 }); };
  run(5);
  assert.deepEqual([ending.calm, ending.hush, ending.seconds], [0, 0, 0]);
  state.position = moveKm(edge.position, EDGE_AXES.back, edge.radiusKm * 0.03);
  assert.ok(distanceKm(state.position, edge.position) < edge.radiusKm);
  run(3);
  assert.ok(ending.calm > 0 && ending.calm < 1 && ending.hush > ending.calm);
  run(8);
  assert.deepEqual([ending.calm, ending.hush], [1, 1]);
  state.trip = { targetId: 'earth', skippable: true, remainingSeconds: 30 };
  run(5);
  assert.deepEqual([ending.calm, ending.hush], [0, 1]);
  state.position = atlas.get('earth').position;
  state.trip.remainingSeconds = 4;
  run(5);
  assert.equal(ending.hush, 0);
});

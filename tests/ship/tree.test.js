import test from 'node:test';
import assert from 'node:assert/strict';
import { cabinPoint, OPENING, rimAt } from '../../src/ship/tree/cabin.js';
import { createRandom, HULL, hullPoint } from '../../src/ship/tree/growth.js';
import { growRoots, poseRoots, ROOT_STEPS } from '../../src/ship/tree/root-motion.js';
import { createWoodBuilder, growCrown, growHull, growHusk, growVines, placeFoliage } from '../../src/ship/tree/wood.js';

const STRIDE = (ROOT_STEPS + 1) * 4;
const calm = { spread: 0, curl: 0, sway: 0.3, clock: 2, bendX: 0, bendY: 0 };
const roots = growRoots();
const pose = (change) => poseRoots(roots, { ...calm, ...change }, new Float32Array(roots.length * STRIDE));
const point = (table, row, step) => [...table.slice(row * STRIDE + step * 4, row * STRIDE + step * 4 + 3)];
const away = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
const mean = (list) => list.reduce((sum, x) => sum + x, 0) / list.length;
const main = roots.filter((root) => root.parent < 0);

test('the ship grows the same way every time', () => {
  assert.deepEqual(growRoots(), growRoots());
  assert.notDeepEqual(growRoots(1), growRoots(2));
});

test('roots never stretch, in any pose', () => {
  for (const change of [{}, { spread: 1 }, { curl: 1 }, { curl: 0.5, spread: 0.5, clock: 50 }]) {
    const table = pose(change);
    roots.forEach((root, row) => {
      for (let i = 1; i <= ROOT_STEPS; i++) {
        assert.ok(Math.abs(away(point(table, row, i), point(table, row, i - 1)) - root.length / ROOT_STEPS) < 1e-4);
      }
    });
  }
});

test('side roots stay joined to their main root', () => {
  for (const change of [{}, { spread: 1, bendX: 2, bendY: -1 }, { curl: 1 }]) {
    const table = pose(change);
    roots.forEach((root, row) => {
      if (root.parent < 0) return;
      const joint = point(table, root.parent, Math.round(root.fork * ROOT_STEPS));
      assert.ok(away(point(table, row, 0), joint) < 1e-5);
    });
  }
});

test('roots spread with speed, and curl forward in reverse', () => {
  const tips = (table) => main.map((_, row) => point(table, row, ROOT_STEPS));
  const width = (table) => mean(tips(table).map(([x, y]) => Math.hypot(x, y)));
  const reach = (table) => mean(tips(table).map(([, , z]) => z));
  assert.ok(width(pose({ spread: 1 })) > width(pose()) * 1.3);
  assert.ok(reach(pose({ curl: 1 })) < reach(pose()) - 4);
});

test('the wood has no broken points', () => {
  const random = createRandom(2026);
  const wood = createWoodBuilder();
  growHull(wood);
  growHusk(wood);
  const { leaves, blossoms } = placeFoliage(growCrown(wood, random), growVines(wood, random), random);
  for (const list of Object.values(wood.data)) assert.ok(list.every(Number.isFinite));
  assert.ok(Math.max(...wood.index.slice(0, 1000)) < wood.data.position.length / 3);
  assert.ok(leaves.length > 1500 && leaves.length < 6000, `${leaves.length} leaves`);
  assert.ok(blossoms.length > 20 && blossoms.length < 90, `${blossoms.length} blossoms`);
  for (const { axis, normal } of leaves) assert.ok([...axis, ...normal].every(Number.isFinite));
});

test('the hull is long and closed around its grain', () => {
  const widest = Math.max(...Array.from({ length: 60 }, (_, i) => Math.hypot(...hullPoint(HULL.front + i * 0.2, 1).point.slice(0, 2))));
  assert.ok((HULL.back - HULL.front) / (2 * widest) > 2.8);
  const a = hullPoint(1, 0.4).point;
  assert.ok(away(a, hullPoint(1, 0.4 + 2 * Math.PI).point) < 1e-9);
});

test('the pilot has a clear view ahead', () => {
  // A planet at the arrival distance reaches 0.23 from the center, one meter ahead.
  assert.ok(Math.min(OPENING.side, OPENING.top, OPENING.bottom) > 0.23);
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2;
    const [x, y] = rimAt(angle);
    assert.ok(Math.hypot(x, y) > 0.24);
    for (let k = 0; k <= 1; k += 0.05) assert.ok(cabinPoint(angle, k).point.every(Number.isFinite));
  }
});

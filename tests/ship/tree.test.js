import test from 'node:test';
import assert from 'node:assert/strict';
import { cabinPoint, OPENING, rimAt } from '../../src/ship/tree/cabin.js';
import { createRandom, HULL, hullPoint } from '../../src/ship/tree/growth.js';
import { END_FLOATS, growRoots, mendPose, poseRoots, rootEnds, ROOT_STEPS } from '../../src/ship/tree/root-motion.js';
import { createRootJudge } from '../../src/ship/tree/watch.js';
import { STIR_M, createWaking } from '../../src/ship/tree/waking.js';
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

test('what the graphics card gets joins up all along every root', () => {
  const table = pose({ curl: 0.4, spread: 0.6 });
  const ends = rootEnds(table, roots.length, new Float32Array(roots.length * ROOT_STEPS * END_FLOATS));
  assert.ok(ends.every(Number.isFinite));
  const piece = (row, i) => ends.slice((row * ROOT_STEPS + i) * END_FLOATS, (row * ROOT_STEPS + i + 1) * END_FLOATS);
  roots.forEach((_, row) => {
    assert.deepEqual([...piece(row, 0).slice(0, 3)], point(table, row, 0));
    assert.deepEqual([...piece(row, ROOT_STEPS - 1).slice(4, 7)], point(table, row, ROOT_STEPS));
    for (let i = 1; i < ROOT_STEPS; i++) {
      const [before, here] = [piece(row, i - 1), piece(row, i)];
      assert.deepEqual(before.slice(4, 8), here.slice(0, 4));
      assert.deepEqual(before.slice(11, 14), here.slice(8, 11));
      assert.ok(Math.abs(Math.hypot(...here.slice(8, 11)) - 1) < 1e-5);
    }
  });
});

test('one bad number does not stay in the roots', () => {
  assert.ok(!pose({ bendX: NaN }).every(Number.isFinite), 'it would break them');
  const mended = mendPose({ ...calm, bendX: NaN, clock: Infinity });
  assert.deepEqual([mended.bendX, mended.clock, mended.sway], [0, 0, calm.sway]);
  assert.ok(pose(mended).every(Number.isFinite));
});

test('roots that vanish are noticed and made again, but not because of one look or the wrong view', () => {
  const judge = createRootJudge();
  assert.equal(judge.report.seen, null);
  assert.deepEqual([judge.add(false, false), judge.add(true, true), judge.add(true, false), judge.add(true, true)], ['wait', 'ok', 'wait', 'ok']);
  assert.equal(judge.report.lost, 0);
  assert.deepEqual([1, 2, 3, 4].map(() => judge.add(true, false)), ['wait', 'data', 'wait', 'shader']);
  assert.deepEqual(judge.report, { seen: false, lost: 2 });
  assert.equal(judge.add(true, true), 'ok');
  assert.equal(judge.add(true, false), 'wait');
  assert.equal(judge.add(true, false), 'data', 'it starts again from the mildest cure');
  const tired = Array.from({ length: 40 }, () => judge.add(true, false));
  assert.equal(tired.at(-1), 'give up');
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

test('blossoms wake one by one, evenly, however unevenly they grow', () => {
  const random = createRandom(2026);
  const wood = createWoodBuilder();
  growHull(wood);
  growHusk(wood);
  const { blossoms } = placeFoliage(growCrown(wood, random), growVines(wood, random), random);
  const points = blossoms.map((one) => one.point);
  const { reach } = createWaking(points, points[0]);
  const stirring = (share) => points.filter((at) => away(at, points[0]) < reach(share)).length;
  assert.equal(stirring(0), 0);
  for (const share of [0.25, 0.5, 0.75]) assert.ok(Math.abs(stirring(share) / points.length - share) < 0.03, `${share}`);
  assert.ok(points.every((at) => reach(1) - away(at, points[0]) >= STIR_M - 1e-9), 'in the end all are wide awake');
  for (let share = 0.01; share <= 1; share += 0.01) assert.ok(reach(share) >= reach(share - 0.01));
});

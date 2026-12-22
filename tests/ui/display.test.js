import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { LIGHT_SPEED_KM_S } from '../../src/core/units.js';
import { sunlitPoint } from '../../src/core/navigation.js';
import { currentPlace } from '../../src/ui/place.js';
import { summarize } from '../../src/ui/frame-rate.js';
import { edgeArrow, isCovered, labelSpots, placeLabels, ringCover } from '../../src/ui/label-layout.js';
import { parseInline, parseMarkdown } from '../../src/ui/markdown.js';
import { cruiseTopSpeed, isMovingAway, tripReadout } from '../../src/ui/trip-readout.js';

const system = createSolarSystem(new Date('2026-12-22T19:00:00Z'));
const sun = system.get('sun');

test('trip times agree at light speed and scale exactly with speed', () => {
  const state = { position: sunlitPoint(system.get('earth'), sun), speedKmS: 0, trip: null };
  const at = (kmPerSecond) => tripReadout(state, system.get('saturn'), kmPerSecond);
  assert.equal(at(LIGHT_SPEED_KM_S).arriveSeconds, at(LIGHT_SPEED_KM_S).lightSeconds);
  assert.ok(Math.abs(at(LIGHT_SPEED_KM_S / 2).arriveSeconds / at(1).lightSeconds - 2) < 1e-12);
  assert.equal(tripReadout({ ...state, speedKmS: 8 }, system.get('saturn'), 192).speedKmS, 8, 'moving uses the real speed');
  assert.ok(tripReadout(state, system.get('earth'), 8).here, 'already at Earth');
});

test('during autopilot the numbers come from the trip itself', () => {
  const trip = { targetId: 'mars', elapsedSeconds: 30, totalSeconds: 120, remainingSeconds: 90, remainingKm: 90 * LIGHT_SPEED_KM_S };
  const readout = tripReadout({ position: sunlitPoint(system.get('earth'), sun), speedKmS: LIGHT_SPEED_KM_S, trip }, system.get('mars'), LIGHT_SPEED_KM_S);
  assert.deepEqual([readout.arriveSeconds, readout.lightSeconds, readout.progress], [90, 90, 0.25]);
});

test('the place named is the world you are visiting', () => {
  for (const body of system.bodies) {
    const place = currentPlace({ position: sunlitPoint(body, sun) }, system);
    assert.equal(place.body.id, body.id);
    assert.ok(place.near);
  }
  const out = currentPlace({ position: { x: 0, y: 0, z: 5e8, frame: 'solar' } }, system);
  assert.equal(out.near, false);
  assert.notEqual(out.body.kind, 'moon');
});

test('names never overlap, and the most important one wins', () => {
  const item = (priority, x) => ({ x, y: 200, radiusPx: 1, width: 80, height: 20, priority });
  const kept = placeLabels([item(1, 200), item(5, 201), item(2, 202), item(3, 203), item(4, 204), item(0, 205)], { width: 800, height: 400 });
  assert.equal(kept[0].priority, 5);
  assert.ok(kept.length < 6);
  for (const a of kept) {
    for (const b of kept) {
      if (a === b) continue;
      assert.ok(a.left + a.width <= b.left || b.left + b.width <= a.left || a.top + a.height <= b.top || b.top + b.height <= a.top);
    }
  }
});

test('names stay close to their world at any size', () => {
  for (const radiusPx of [0.5, 5, 40, 176, 400]) {
    for (const frame of [0, Math.max(13, radiusPx + Math.min(radiusPx * 0.1, 10))]) {
      for (const [left, top] of labelSpots({ x: 0, y: 0, radiusPx, width: 50, height: 20, frame })) {
        const nearX = Math.max(left, Math.min(0, left + 50));
        const nearY = Math.max(top, Math.min(0, top + 20));
        const gap = Math.hypot(nearX, nearY) - radiusPx;
        assert.ok(gap > 3 && gap < 32, `${gap} px from a disk of ${radiusPx}`);
      }
    }
  }
});

test('names avoid the face of another world when they can', () => {
  const disk = { x: 400, y: 200, radiusPx: 100 };
  const [name] = placeLabels([{ x: 295, y: 200, radiusPx: 1, width: 60, height: 20, priority: 1 }], { width: 800, height: 400 }, [], [disk]);
  assert.ok(name.left + 60 < 300, `${name.left}`);
});

test('a Cruise shows its chosen length, and a true top speed', () => {
  const state = { position: sunlitPoint(system.get('earth'), sun), speedKmS: 0, trip: null };
  const saturn = system.get('saturn');
  const readout = tripReadout(state, saturn, 8, 20);
  assert.equal(readout.arriveSeconds, 20);
  assert.ok(cruiseTopSpeed(state, saturn, system.bodies, 20) > readout.remainingKm / 20, 'faster than the average');
  assert.equal(tripReadout({ ...state, speedKmS: 8 }, saturn, 8, 20).arriveSeconds, readout.remainingKm / 8, 'by hand, the real speed');
});

test('backing toward a world counts as getting closer', () => {
  const target = { position: { x: 0, y: 0, z: -100 } };
  const state = { position: { x: 0, y: 0, z: 0 }, orientation: { x: 0, y: 0, z: 0, w: 1 }, speedKmS: 1, trip: null };
  assert.equal(isMovingAway({ ...state, reverse: false }, target), false);
  assert.equal(isMovingAway({ ...state, reverse: true }, target), true);
  assert.equal(isMovingAway({ ...state, reverse: true, speedKmS: 0 }, target), false);
});

test('a world behind a nearer disk is covered', () => {
  const planet = { x: 100, y: 100, radiusPx: 50, distanceKm: 10, inFront: true };
  assert.ok(isCovered({ x: 120, y: 100, radiusPx: 1, distanceKm: 20, inFront: true }, [planet]));
  assert.ok(!isCovered({ x: 120, y: 100, radiusPx: 1, distanceKm: 5, inFront: true }, [planet]), 'in front of the disk');
  assert.ok(!isCovered({ x: 160, y: 100, radiusPx: 1, distanceKm: 20, inFront: true }, [planet]), 'beside the disk');
  assert.ok(!isCovered(planet, [planet]));
});

test('the arrow sits on the edge, toward the target', () => {
  const area = { left: 0, right: 200, top: 0, bottom: 100 };
  assert.deepEqual(edgeArrow({ x: 1100, y: 50 }, area), { x: 200, y: 50, angle: 0 });
  const down = edgeArrow({ x: 100, y: 50 }, area);
  assert.deepEqual([down.x, down.y], [100, 100]);
});

test('credits Markdown becomes plain data with safe links only', () => {
  const blocks = parseMarkdown('# Title\n\n- **Name**, by A\n  and B. https://a.org/x_y_z/.\n- [Site](https://b.org) and [bad](javascript:alert(1))\n\n_Nothing yet._\n');
  assert.deepEqual(blocks.map(({ kind }) => kind), ['heading', 'item', 'item', 'paragraph']);
  assert.deepEqual(blocks[1].parts.map(({ kind }) => kind), ['strong', 'text', 'link', 'text']);
  assert.equal(blocks[1].parts[2].href, 'https://a.org/x_y_z/');
  assert.deepEqual(blocks[2].parts.filter(({ kind }) => kind === 'link').map(({ href }) => href), ['https://b.org']);
  assert.deepEqual(parseInline('_Nothing yet._'), [{ kind: 'em', text: 'Nothing yet.' }]);
});

test('a name keeps off bright rings around its own world', () => {
  // Saturn from autopilot's viewpoint, seen from below its rings.
  const rings = ringCover({
    north: { x: -0.128, y: 0.961, z: -0.245 }, center: { x: 0, y: 0, z: -410325 }, outerKm: 136775, focal: 772, x: 640, y: 360,
  });
  assert.ok(rings(700, 290) && !rings(700, 420), 'the near side of the rings crosses above the middle');
  const saturn = { x: 640, y: 360, radiusPx: 115, width: 47, height: 20, priority: 1 };
  const box = ({ left, top }) => [left + 23, top + 10];
  const [bare] = placeLabels([saturn], { width: 1280, height: 720 });
  assert.ok(rings(...box(bare)), 'without the rule it would sit on them');
  const [name] = placeLabels([{ ...saturn, rings }], { width: 1280, height: 720 });
  assert.ok(!rings(...box(name)));
});

test('the frame rate counts whole frames and names the slow ones', () => {
  assert.deepEqual(summarize(Array(120).fill(1 / 60)), { fps: 60, slowMs: 17 });
  assert.equal(summarize([...Array(95).fill(1 / 60), ...Array(5).fill(0.05)]).slowMs, 50);
});

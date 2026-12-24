import test from 'node:test';
import assert from 'node:assert/strict';
import { createIdleClock } from '../../src/ui/idle.js';
import { labelSpots } from '../../src/ui/label-layout.js';
import { circleBox } from '../../src/ui/outline.js';
import { isInside, namesAllowed } from '../../src/ui/visiting.js';

test('the display fades only after four quiet seconds, and never while it is in use', () => {
  const clock = createIdleClock();
  assert.equal(clock.check(1000, false), false, 'the first look starts the clock');
  assert.equal(clock.check(4900, false), false);
  assert.equal(clock.check(5000, false), true);
  clock.touch(5100);
  assert.equal(clock.check(5200, false), false);
  assert.equal(clock.check(60000, true), false, 'something is open');
  assert.equal(clock.check(63000, false), false, 'the wait starts when it closes');
  assert.equal(clock.check(64000, false), true);
});

test('at a nebula only its own names show, and the target', () => {
  const crab = { id: 'crab-nebula', group: 'nebulae', parent: null };
  const pulsar = { id: 'crab-pulsar', group: 'nebulae', parent: 'crab-nebula' };
  const vega = { id: 'vega', group: 'stars', parent: null };
  const at = (body, near = true, target = null) => namesAllowed({ body, near }, target);
  assert.deepEqual([crab, pulsar, vega].map(at(crab)), [true, true, false]);
  assert.deepEqual([crab, pulsar, vega].map(at(pulsar)), [true, true, false]);
  assert.equal(at(crab, true, 'vega')(vega), true, 'the target');
  assert.equal(at(crab, false)(vega), true, 'from far away');
  assert.equal(at(vega)(crab), true, 'at a star');
});

test('names touch the edge of something wider than it is tall', () => {
  const [top, , right] = labelSpots({ x: 500, y: 300, radiusPx: 999, rx: 200, ry: 60, width: 80, height: 20, frame: 210, frameY: 66 });
  assert.deepEqual(top, [460, 300 - 66 - 6 - 20]);
  assert.deepEqual(right, [500 + 210 + 6, 290]);
});

test('the box around rings follows their tilt', () => {
  const flat = ({ x, y, z }) => ({ x: x, y: -z, inFront: y > -500 }); // seen along y
  const box = circleBox(flat, { x: 0, y: 0, z: 0, frame: 'solar' }, { x: 0, y: 0.6, z: 0.8 }, 100);
  assert.ok(Math.abs(box.right - 100) < 1 && Math.abs(box.left + 100) < 1);
  assert.ok(Math.abs(box.bottom - 60) < 1 && Math.abs(box.top + 60) < 1);
  assert.equal(circleBox(() => ({ x: 0, y: 0, inFront: false }), { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, 1), null);
});

test('no brackets around a place the ship is inside', () => {
  const at = (x) => ({ x, y: 0, z: 0 });
  const cloud = { solid: false, kind: 'nebula', radiusKm: 100, position: at(0) };
  assert.equal(isInside(at(99), cloud, null), true);
  assert.equal(isInside(at(101), cloud, null), false);
  assert.equal(isInside(at(150), cloud, { position: at(20), wide: 200, high: 140 }), true, 'what can be seen reaches farther');
  assert.equal(isInside(at(170), cloud, { position: at(20), wide: 200, high: 140 }), false);
  assert.equal(isInside(at(150), { ...cloud, kind: 'cluster', seenLy: 1 }, null), true);
  assert.equal(isInside(at(99), { ...cloud, kind: 'planet', solid: undefined }, null), false, 'never inside a world');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createStillness, framesToFinish, movedPx, shiftAt, smallSize, wholePixels } from '../../src/engine/refine-plan.js';

const pose = (yaw = 0, x = 0) => ({
  eye: [x, 0, 0], turn: [Math.cos(yaw), Math.sin(yaw), 0, -Math.sin(yaw), Math.cos(yaw), 0, 0, 0, 1], spread: [0.8, 0.45], height: 1000,
});

test('rays land all over each large pixel, in any run of frames', () => {
  for (const from of [0, 7, 40]) {
    const quarters = new Set();
    for (let i = from; i < from + 9; i++) {
      const [x, y] = shiftAt(i);
      assert.ok(Math.abs(x) <= 0.5 && Math.abs(y) <= 0.5);
      quarters.add(`${x > 0}${y > 0}`);
    }
    assert.equal(quarters.size, 4);
  }
});

test('the budget caps the rays and a small picture gets one for every pixel', () => {
  const [w, h] = smallSize(3024, 1720, 0.8e6);
  assert.ok(Math.abs(w * h - 0.8e6) < 3000);
  assert.ok(Math.abs(w / h - 3024 / 1720) < 0.01);
  assert.deepEqual(smallSize(300, 200, 0.8e6), [300, 200]);
});

test('a still picture is finished within about two seconds at 30 frames a second', () => {
  const frames = framesToFinish(0.8e6, 3024 * 1720);
  assert.ok(frames > 30 && frames <= 62, `${frames}`);
  assert.ok(framesToFinish(1e6, 1000) < 12);
});

test('part of the screen is grown to whole pixels and never leaves the screen', () => {
  assert.deepEqual(wholePixels([-1, -1, 1, 1], 640, 400), [0, 0, 640, 400]);
  assert.deepEqual(wholePixels([-0.001, -0.001, 0.001, 0.001], 640, 400), [319, 199, 2, 2]);
  const [x, y, w, h] = wholePixels([0.9999, 0.9999, 1, 1], 640, 400);
  assert.ok(x + w <= 640 && y + h <= 400 && w >= 1 && h >= 1);
});

test('movement is measured in pixels', () => {
  const pixel = 0.45 / 500;
  assert.ok(Math.abs(movedPx(pose(), pose(pixel), 1) - 1) < 0.01);
  assert.ok(Math.abs(movedPx(pose(), pose(0, pixel * 10), 10) - 1) < 0.01);
});

test('standing still is counted, and a slow drift is noticed in the end', () => {
  const stillness = createStillness();
  assert.equal(stillness.add(pose(), 1), false);
  for (let i = 1; i <= 5; i++) assert.equal(stillness.add(pose(), 1), true);
  assert.equal(stillness.frames, 5);
  let noticed = false;
  for (let i = 1; i < 20; i++) noticed ||= !stillness.add(pose(i * 2e-6), 1); // far under what can be seen each time
  assert.ok(noticed);
});

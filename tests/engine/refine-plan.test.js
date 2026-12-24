import test from 'node:test';
import assert from 'node:assert/strict';
import { createHaste, createPatience, createSharpening, createStillness, movedPx, shiftAt, smallSize, wholePixels, windmill } from '../../src/engine/refine-plan.js';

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

test('the five parts are equal, cover every pixel once, and begin in the middle', () => {
  const [width, height] = [301, 172];
  const seen = new Uint8Array(width * height);
  const parts = windmill(width, height);
  for (const [x, y, w, h] of parts) {
    assert.ok(Math.abs(w * h - (width * height) / 5) < 300, `${w} x ${h}`);
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) seen[j * width + i] += 1;
  }
  assert.ok(seen.every((count) => count === 1));
  const [x, y, w, h] = parts[0];
  assert.ok(Math.abs(x + w / 2 - width / 2) <= 1 && Math.abs(y + h / 2 - height / 2) <= 1);
});

test('a still picture is sharp in the middle first, then all over, and then finished', () => {
  const [width, height, rays] = [3024, 1720, 0.75e6]; // a MacBook's screen, inside a cloud on High
  const plan = createSharpening();
  plan.start(width, height, rays);
  let frames = 0;
  let middle = 0;
  let sharpAt = 0;
  while (!plan.finished && frames < 200) {
    const jobs = plan.next(rays, 4);
    assert.ok(jobs.reduce((sum, { size: [w, h] }) => sum + w * h, 0) < rays * 1.01);
    if (jobs[0].rect[0] > 0 && jobs[0].rect[1] > 0 && frames === middle) middle += 1;
    frames += 1;
    if (plan.sharp && !sharpAt) sharpAt = frames;
  }
  assert.ok(middle >= 4 && middle <= 6, `the middle takes ${middle} frames`);
  assert.ok(sharpAt <= 26, `sharp after ${sharpAt} frames`);
  assert.ok(frames <= 95, `finished after ${frames}`);
});

test('a small picture gets several looks in a frame, and never more than are asked for', () => {
  const plan = createSharpening();
  plan.start(500, 400, 1e6);
  assert.equal(plan.next(1e6, 4).length, 4);
  plan.start(500, 400, 1e6);
  assert.equal(plan.next(1e6, 1).length, 1);
  assert.deepEqual(plan.next(1e6, 1)[0], { rect: [0, 0, 500, 400], size: [500, 400], turn: 1 });
});

test('a still camera gets longer frames only while they are quick enough', () => {
  const patience = createPatience();
  assert.equal(patience.add(0.02, false), 1);
  let share = 1;
  for (let i = 0; i < 20; i++) share = patience.add(0.02, true);
  assert.equal(share, 2.5);
  assert.equal(patience.add(0.05, true), 2.5, 'long enough');
  assert.equal(patience.add(0.09, true), 2, 'too long');
  assert.equal(patience.add(0.02, false), 1, 'moving again');
  for (let i = 0; i < 20; i++) share = patience.add(0.06, true);
  assert.equal(share, 1, 'a heavy place is left as it is');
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
  for (let i = 1; i < 20; i++) noticed ||= !stillness.add(pose(i * 5e-6), 1); // far under what can be seen each time
  assert.ok(noticed);
});

test('very slow frames follow fewer rays while the view moves, but never too few', () => {
  const haste = createHaste();
  const run = (count, dt, moving = true) => { let share; for (let i = 0; i < count; i++) share = haste.add(dt, moving); return share; };
  assert.equal(run(100, 0.033), 1, '30 a second is even, so nothing changes');
  assert.equal(run(80, 0.06), 0.6);
  assert.equal(run(80, 0.033), 0.6, 'and it stays there, or it would go back and forth');
  assert.equal(run(80, 0.06, false), 0.6);
  assert.equal(run(80, 0.016), 1);
});

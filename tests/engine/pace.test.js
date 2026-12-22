import test from 'node:test';
import assert from 'node:assert/strict';
import { createPace } from '../../src/engine/pace.js';

/** Runs a pretend computer: `frameTime(scale)` gives seconds per frame. */
function run(pace, frames, frameTime) {
  let changes = 0;
  for (let i = 0; i < frames; i++) if (pace.add(frameTime(pace.scale))) changes += 1;
  return changes;
}
/** Screens show frames only on their own beat. */
const vsync = (seconds) => Math.ceil(seconds * 60 - 1e-6) / 60;

test('a fast computer always draws every pixel', () => {
  const pace = createPace();
  assert.equal(run(pace, 5000, () => 1 / 60), 0);
  assert.equal(pace.scale, 1);
});

test('a slow graphics card gets fewer pixels until flying is smooth', () => {
  const pace = createPace();
  run(pace, 2000, (scale) => vsync(0.024 * scale ** 2));
  assert.ok(pace.scale < 1);
  assert.equal(vsync(0.024 * pace.scale ** 2), 1 / 60);
});

test('a gain that only shows after two steps is still found', () => {
  const pace = createPace();
  run(pace, 400, (scale) => vsync(0.031 * scale ** 2)); // 0.8 is still over one beat
  assert.equal(pace.scale, 0.65);
});

test('a screen capped at 30 frames a second keeps its full picture', () => {
  const pace = createPace();
  const changes = run(pace, 20000, () => 1 / 30);
  assert.equal(pace.scale, 1);
  assert.ok(changes <= 3, `${changes} changes`);
});

test('full sharpness returns after a heavy view, without flipping back and forth', () => {
  const pace = createPace();
  run(pace, 1000, (scale) => vsync(0.024 * scale ** 2));
  run(pace, 3000, () => 1 / 60);
  assert.equal(pace.scale, 1);
  const steady = createPace();
  const changes = run(steady, 36000, (scale) => vsync(0.024 * scale ** 2)); // ten minutes
  assert.ok(changes < 16, `${changes} changes`);
});

test('pauses and hidden tabs are ignored', () => {
  const pace = createPace();
  assert.equal(run(pace, 1000, () => 0), 0);
  assert.equal(run(pace, 1000, () => 5), 0);
});

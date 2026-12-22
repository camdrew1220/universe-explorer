import test from 'node:test';
import assert from 'node:assert/strict';
import { createThrottle } from '../../src/flight/throttle.js';

test('holding S slows the ship, passes zero and backs up, with no jump', () => {
  const throttle = createThrottle();
  throttle.go();
  let last = throttle.value;
  for (let i = 0; i < 180; i++) {
    throttle.update(-1, 1 / 60);
    assert.ok(last - throttle.value <= 0.9 / 60 + 1e-9);
    assert.equal(throttle.backward, throttle.value < 0 || (throttle.value === 0 && last < 0));
    last = throttle.value;
  }
  assert.equal(throttle.value, -1);
});

test('flipping glides through zero to the same power the other way', () => {
  const throttle = createThrottle();
  throttle.set(0.6);
  throttle.flip();
  assert.equal(throttle.value, 0.6, 'nothing jumps at the key press');
  const seen = [];
  for (let i = 0; i < 60; i++) { throttle.update(0, 1 / 60); seen.push(throttle.value); }
  assert.ok(seen.some((value) => value > 0) && seen.some((value) => value < 0));
  assert.equal(throttle.value, -0.6);
  throttle.flip();
  throttle.update(0, 1 / 60);
  throttle.flip(); // changed their mind
  for (let i = 0; i < 60; i++) throttle.update(0, 1 / 60);
  assert.equal(throttle.value, -0.6);
});

test('from a stop, a flip sets the way "go" flies; a full stop sets it forward', () => {
  const throttle = createThrottle();
  throttle.flip();
  assert.deepEqual([throttle.value, throttle.backward], [0, true]);
  throttle.go();
  assert.equal(throttle.value, -1);
  throttle.pause();
  throttle.go();
  assert.equal(throttle.value, -1, 'a pause remembers the direction');
  throttle.reset();
  throttle.go();
  assert.equal(throttle.value, 1);
});

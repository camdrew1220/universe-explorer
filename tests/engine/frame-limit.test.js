import test from 'node:test';
import assert from 'node:assert/strict';
import { createSteady, frameLimit, isDue } from '../../src/engine/frame-limit.js';

/** Seconds and frames drawn on a screen that refreshes `hz` times a second. */
function run(hz, limit, seconds = 2) {
  const gaps = [];
  let last = 0;
  for (let i = 1; i <= hz * seconds; i++) {
    const now = Math.round((i * 1000) / hz); // Safari's clock only has whole milliseconds
    if (!isDue(now - last, limit)) continue;
    gaps.push(now - last);
    last = now;
  }
  return { rate: gaps.length / seconds, spread: Math.max(...gaps) - Math.min(...gaps), total: gaps.reduce((a, b) => a + b, 0) };
}

test('60 draws every frame of a 60 Hz screen and every second one at 120 Hz', () => {
  for (const hz of [59.94, 60, 120]) {
    const { rate, spread } = run(hz, 60);
    assert.ok(Math.abs(rate - 60) < 1, `${hz} Hz gives ${rate}`);
    assert.ok(spread <= 1, 'evenly spaced');
  }
});

test('30 draws half as many, and unlimited draws all', () => {
  assert.equal(run(60, 30).rate, 30);
  assert.ok(run(60, 30).spread <= 1);
  assert.equal(run(120, Infinity).rate, 120);
});

test('no time is lost between frames, so trips stay exact', () => {
  for (const limit of [60, 30, 20, Infinity]) assert.ok(2000 - run(60, limit).total < 1000 / limit + 17);
});

test('the lowest reason to slow down wins', () => {
  assert.equal(frameLimit({}), 60);
  assert.equal(frameLimit({ chosen: 0 }), Infinity);
  assert.equal(frameLimit({ chosen: 0, cooler: true }), 30);
  assert.equal(frameLimit({ chosen: 60, menu: true }), 30);
  assert.equal(frameLimit({ chosen: 30, menu: true, away: true }), 20);
});

test('uneven frames in a heavy place settle at an even 30, and quick or even ones are left alone', () => {
  const feed = (pattern) => {
    const steady = createSteady();
    for (let i = 0; i < 45; i++) steady.add(pattern[i % pattern.length] / 1000);
    return steady;
  };
  assert.equal(feed([16.7, 16.7]).limit, Infinity);
  assert.equal(feed([33.3, 33.3]).limit, Infinity);
  assert.equal(feed([25, 25]).limit, Infinity); // three refreshes of a 120 Hz screen
  const heavy = feed([16.7, 33.3]);
  assert.equal(heavy.limit, 30);
  for (let i = 0; i < 121; i++) heavy.add(1 / 30);
  assert.equal(heavy.limit, Infinity, 'after a while it tries for more');
});

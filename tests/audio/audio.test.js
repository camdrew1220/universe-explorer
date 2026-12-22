import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { MOODS, createScore, frequency, moodFor, scaleNote } from '../../src/audio/score.js';
import { engineEffort } from '../../src/audio/ship.js';

/** Repeatable random numbers (mulberry32). */
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

test('every note stays in its scale and in a comfortable range', () => {
  for (const [name, mood] of Object.entries(MOODS)) {
    const score = createScore(seeded(7));
    for (let i = 0; i < 60; i++) {
      const { seconds, notes, bells } = score.next(mood);
      assert.ok(seconds >= 16 && seconds <= 24);
      for (const note of [...notes, ...bells.map((bell) => bell.note)]) {
        assert.ok(mood.scale.includes((((note - mood.root) % 12) + 12) % 12), `${name}: ${note} is out of key`);
        assert.ok(frequency(note) > 50 && frequency(note) < 2100, `${name}: ${frequency(note)} Hz`);
      }
      assert.ok(bells.every(({ after }) => after > 0 && after < seconds));
    }
  }
});

test('notes and scales', () => {
  assert.equal(frequency(69), 440);
  assert.equal(scaleNote(MOODS.earth, 7), MOODS.earth.root + 12);
  assert.equal(scaleNote(MOODS.earth, -7), MOODS.earth.root - 12);
});

test('every planet has its own mood, and open space has another', () => {
  const { bodies } = createSolarSystem(new Date('2026-12-22T19:00:00Z'));
  for (const { id, kind, radiusKm } of bodies) {
    if (kind !== 'moon') assert.equal(moodFor(id, 1000, radiusKm), MOODS[id], id);
  }
  assert.equal(moodFor('earth', 1e8, 6378), MOODS.deep);
});

test('engine effort rises with speed and stays between 0 and 1', () => {
  const efforts = [0, 0.05, 8, 192, 299792.458, 299792458].map(engineEffort);
  assert.equal(efforts[0], 0);
  for (let i = 1; i < efforts.length; i++) assert.ok(efforts[i] > efforts[i - 1]);
  assert.ok(efforts.at(-1) <= 1);
});

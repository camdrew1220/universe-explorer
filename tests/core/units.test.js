import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDistance, formatDuration, formatSpeed } from '../../src/core/units.js';
import { LIGHT_SPEED_KM_S } from '../../src/core/units.js';

test('distances and speeds default to miles', () => {
  assert.equal(formatDistance(1609.344), '1,000 mi');
  assert.equal(formatDistance(1609.344, 'km'), '1,609 km');
  assert.equal(formatDistance(149597870.7), '93.0 million mi');
  assert.equal(formatDistance(5.9e9, 'km'), '5.90 billion km');
  assert.equal(formatSpeed(LIGHT_SPEED_KM_S), '186,282 mi/s');
  assert.equal(formatSpeed(LIGHT_SPEED_KM_S, 'km'), '299,792 km/s');
  assert.equal(formatSpeed(0.05, 'km'), '0.05 km/s');
});

test('durations read like a clock', () => {
  assert.equal(formatDuration(499.9), '8:19');
  assert.equal(formatDuration(3723), '1:02:03');
  assert.equal(formatDuration(86400 * 2 + 3600 * 5), '2 days 5 hr');
  assert.equal(formatDuration(86400 * 365.25 * 2.5), '2.5 years');
  assert.equal(formatDuration(Infinity), '—');
});

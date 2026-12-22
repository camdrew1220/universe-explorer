import test from 'node:test';
import assert from 'node:assert/strict';
import { formatGravity, formatPeriod, formatShipSpeed, formatTemperature, formatTripTime, formatTrueSpeed, photoName, splitUnit } from '../../src/ui/format.js';
import { SPEEDS, FINE_SPEEDS } from '../../src/core/speeds.js';

test('slow speeds are shown per hour and fast ones per second', () => {
  assert.deepEqual(FINE_SPEEDS.map(({ kmPerSecond }) => formatShipSpeed(kmPerSecond)), ['112 mph', '1,118 mph', '1.24 mi/s']);
  assert.equal(formatShipSpeed(0.05, 'km'), '180 km/h');
  assert.equal(formatShipSpeed(0), '0 mi/s');
  assert.equal(formatShipSpeed(SPEEDS.find(({ id }) => id === 'c1').kmPerSecond), '186,282 mi/s');
});

test('speeds above 1x read as multiples of light speed', () => {
  const c = 299792.458;
  assert.deepEqual(formatTrueSpeed(870 * c), ['870×', 'light speed']);
  assert.deepEqual(formatTrueSpeed(c), ['186,282', 'mi/s']);
  assert.deepEqual(formatTrueSpeed(1.001 * c), ['1.1×', 'light speed']);
  assert.deepEqual(formatTrueSpeed(1000 * c), ['1,000×', 'light speed']);
  assert.deepEqual(formatTrueSpeed(10 * c), ['10×', 'light speed']);
});

test('facts read naturally in both unit systems', () => {
  assert.equal(formatTemperature([-180, 430]), '−292°F to 806°F');
  assert.equal(formatTemperature([-179], 'km'), '−179°C');
  assert.equal(formatGravity(3.71), '38% of Earth’s');
  assert.equal(formatGravity(9.8), '1 g');
  assert.equal(formatGravity(24.79), '2.5 times Earth’s');
  assert.equal(formatGravity(0.0058), '1/1,700 of Earth’s');
  assert.equal(formatPeriod(0.41354), '9 hr 55 min');
  assert.equal(formatPeriod(27.32), '27.3 days');
  assert.equal(formatPeriod(60190), '165 years');
  assert.equal(formatTripTime(0.4), 'under 1 sec');
});

test('small helpers', () => {
  assert.deepEqual(splitUnit('93.0 million mi'), ['93.0', 'million mi']);
  assert.equal(photoName('Saturn', new Date(2026, 11, 22, 9, 5, 7)), 'universe-explorer-saturn-2026-12-22-090507.png');
});

// How the black hole bends light, against results anyone can look up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAPTURE, bendingTable, orbitSeconds, shadowAngle, sweep } from '../../../src/galaxy/black-hole/lens.js';
import { LIGHT_SPEED_KM_S as C } from '../../../src/core/units.js';
import { NEBULAE } from '../../../src/galaxy/places/nebulae.js';

const near = (value, expected, part, what) => assert.ok(Math.abs(value / expected - 1) < part, `${what}: ${value} instead of ${expected}`);

test('the shadow is 2.6 times as wide as the event horizon from far away', () => {
  near(CAPTURE, 2.598, 1e-3, 'capture');
  near(shadowAngle(1000) * 1000, 2.598, 2e-3, 'from far away');
  // At 1.5 radii light can circle the hole, so the shadow fills half the sky.
  near(shadowAngle(1.5), Math.PI / 2, 1e-6, 'at the photon sphere');
  assert.ok(shadowAngle(1.1) > Math.PI / 2);
});

test('light that passes far from the hole bends by 2 radii over its distance', () => {
  const r = 20000;
  for (const b of [60, 200, 1000]) {
    const angle = Math.asin(b / r);
    near(sweep(r, angle) - (Math.PI - angle), 2 / b, 0.04, `at ${b}`);
  }
});

test('light aimed at the shadow never comes from the sky, and light at its edge goes around', () => {
  assert.equal(sweep(10, shadowAngle(10) * 0.99), Infinity);
  assert.ok(sweep(10, shadowAngle(10) * 1.0001) > 2 * Math.PI);
  const table = bendingTable(20, 64);
  for (let i = 1; i < table.length; i++) assert.ok(table[i] <= table[i - 1] + 1e-6, `entry ${i}`);
  assert.ok(Math.abs(table.at(-1)) < 0.01);
});

test('gas at the innermost steady orbit of Sagittarius A* goes around in about half an hour', () => {
  const { radiusKm } = NEBULAE.find(({ id }) => id === 'sagittarius-a');
  near(orbitSeconds(3, radiusKm / C) / 60, 31.5, 0.03, 'minutes');
});

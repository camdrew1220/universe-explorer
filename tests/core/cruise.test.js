import test from 'node:test';
import assert from 'node:assert/strict';
import { CRUISE_SECONDS, createCruise } from '../../src/core/cruise.js';
import { SPEEDS, speedEffort } from '../../src/core/speeds.js';

const trips = [
  ['Earth to the Moon', 350000, 28000, 7800],
  ['Earth to Saturn', 1.4e9, 28000, 420000],
  ['Mars to Phobos', 12000, 15000, 50],
  ['Sun to Pluto', 5.2e9, 3.1e6, 5300],
];

test('a cruise arrives exactly on time, starts and ends at rest, and never backs up', () => {
  for (const [name, distanceKm, startScaleKm, endScaleKm] of trips) {
    for (const seconds of CRUISE_SECONDS) {
      const cruise = createCruise({ distanceKm, seconds, startScaleKm, endScaleKm });
      assert.deepEqual(cruise.at(seconds), { traveledKm: distanceKm, remainingKm: 0, speedKmS: 0 }, name);
      assert.ok(cruise.at(0).traveledKm < distanceKm * 1e-9 && cruise.at(0).speedKmS === 0, name);
      assert.ok(cruise.at(seconds * 0.999).remainingKm > 0, `${name}: not early`);
      let last = -1;
      for (let i = 0; i <= 2000; i++) {
        const { traveledKm, remainingKm, speedKmS } = cruise.at((seconds * i) / 2000);
        assert.ok(traveledKm >= last && speedKmS >= 0 && speedKmS <= cruise.topSpeedKmS * 1.001, name);
        assert.ok(Math.abs(traveledKm + remainingKm - distanceKm) < distanceKm * 1e-12 + 1e-6, name);
        last = traveledKm;
      }
    }
  }
});

test('the speed shown is the speed flown', () => {
  for (const [name, distanceKm, startScaleKm, endScaleKm] of trips) {
    const cruise = createCruise({ distanceKm, seconds: 20, startScaleKm, endScaleKm });
    let flown = 0;
    const steps = 40000;
    for (let i = 0; i < steps; i++) flown += cruise.at((20 * (i + 0.5)) / steps).speedKmS * (20 / steps);
    assert.ok(Math.abs(flown / distanceKm - 1) < 1e-5, `${name}: ${flown / distanceKm}`);
  }
});

test('worlds at both ends grow and shrink gently', () => {
  for (const [name, distanceKm, startScaleKm, endScaleKm] of trips) {
    const cruise = createCruise({ distanceKm, seconds: 20, startScaleKm, endScaleKm });
    for (let i = 1; i <= 1200; i++) {
      const before = cruise.at((i - 1) / 60);
      const after = cruise.at(i / 60);
      const growth = (before.remainingKm + endScaleKm) / (after.remainingKm + endScaleKm);
      const shrink = (after.traveledKm + startScaleKm) / (before.traveledKm + startScaleKm);
      assert.ok(growth < 1.12 && shrink < 1.12, `${name}: ${growth} and ${shrink} in one frame`);
    }
  }
});

test('a cruise can start already moving, without a jump in speed', () => {
  const startKmS = 299792.458;
  const cruise = createCruise({ distanceKm: 1e9, seconds: 20, startScaleKm: 5e7, endScaleKm: 4e5, startKmS });
  assert.ok(Math.abs(cruise.at(0).speedKmS / startKmS - 1) < 1e-9);
  let last = -1;
  for (let i = 0; i <= 2000; i++) {
    const { traveledKm } = cruise.at(i / 100);
    assert.ok(traveledKm >= last);
    last = traveledKm;
  }
  const fast = createCruise({ distanceKm: 1e6, seconds: 60, startScaleKm: 1e5, endScaleKm: 1e5, startKmS: 1e9 });
  for (let i = 0; i <= 600; i++) assert.ok(fast.at(i / 10).traveledKm <= 1e6);
});

test('effort climbs evenly from rest to top speed', () => {
  assert.equal(speedEffort(0), 0);
  assert.equal(speedEffort(299792.458e10), 1);
  assert.equal(speedEffort(1e30), 1);
  const efforts = SPEEDS.map(({ kmPerSecond }) => speedEffort(kmPerSecond));
  for (let i = 1; i < efforts.length; i++) assert.ok(efforts[i] > efforts[i - 1] + 0.02, SPEEDS[i].id); // each one can be felt
  const light = 299792.458;
  assert.ok(Math.abs(speedEffort(light * (1 + 1e-9)) - speedEffort(light)) < 1e-6, 'no step at light speed');
});

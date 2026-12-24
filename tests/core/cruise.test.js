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

test('a trip between galaxies shows our own shrinking, and stays exact at both ends', () => {
  const ly = 9.4607304725808e12;
  for (const [far, least] of [[2.5e6, 8], [4.35e8, 5], [4.5e10, 4]]) {
    const leaving = { distanceKm: far * ly, seconds: 30, startScaleKm: 2.8e4, endScaleKm: 3e5 * ly, clouds: { end: true }, home: { start: true }, galaxy: { start: true } };
    const back = { ...leaving, startScaleKm: 3e5 * ly, endScaleKm: 2.8e4, clouds: { start: true }, home: { end: true }, galaxy: { end: true } };
    for (const [name, trip, side] of [['out', leaving, 'traveledKm'], ['back', back, 'remainingKm']]) {
      const cruise = createCruise(trip);
      let seconds = 0;
      for (let t = 0; t < 30; t += 0.05) {
        const km = cruise.at(t)[side];
        if (km > 4e4 * ly && km < Math.min(1e7, far * 0.9) * ly) seconds += 0.05;
      }
      assert.ok(seconds > least, `${far} ${name}: ${seconds}`);
      assert.ok(cruise.at(0.5)[side === 'traveledKm' ? side : 'traveledKm'] > 0);
      assert.equal(cruise.at(30).remainingKm, 0);
      assert.ok(cruise.at(29.99).remainingKm < 0.01 * trip.endScaleKm, `${far} ${name} arrives gently`);
    }
    // The first second out of Earth covers a few thousand km at most, not a jump into space.
    assert.ok(createCruise(leaving).at(1).traveledKm < 1e4);
  }
});

test('effort climbs evenly from rest to top speed', () => {
  assert.equal(speedEffort(0), 0);
  assert.equal(speedEffort(299792.458e15), 1);
  assert.equal(speedEffort(1e30), 1);
  const efforts = SPEEDS.map(({ kmPerSecond }) => speedEffort(kmPerSecond));
  for (let i = 1; i < efforts.length; i++) assert.ok(efforts[i] > efforts[i - 1] + 0.019, SPEEDS[i].id); // each one can be felt
  const light = 299792.458;
  assert.ok(Math.abs(speedEffort(light * (1 + 1e-9)) - speedEffort(light)) < 1e-6, 'no step at light speed');
});

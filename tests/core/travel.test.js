import test from 'node:test';
import assert from 'node:assert/strict';
import { FINE_SPEEDS, SPEEDS, getSpeed, speedsFor } from '../../src/core/speeds.js';
import { createTrip, lightTimeSeconds, travelTimeSeconds } from '../../src/core/travel.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { clearanceRadiusKm, distanceToSphere, sweep } from '../../src/core/collision.js';
import { arrivalPoint, nearestBody, sunlitPoint, viewingDistanceKm } from '../../src/core/navigation.js';
import { formatDuration } from '../../src/core/units.js';
import { distance, normalize, sub, vec } from '../../src/core/vec3.js';

const C = 299792.458;
const system = createSolarSystem(new Date('2026-12-22T19:00:00Z'));

test('speed presets are exact', () => {
  assert.deepEqual(SPEEDS.map((speed) => speed.kmPerSecond),
    [8, 192, C * 0.01, C * 0.1, C * 0.5, C, C * 10, C * 100, C * 1000, C * 1e6, C * 1e8, C * 1e10, C * 1e12, C * 1e15]);
  assert.deepEqual(SPEEDS.filter((speed) => speed.fasterThanLight).map((speed) => speed.id), ['c10', 'c100', 'c1000', 'c1e6', 'c1e8', 'c1e10', 'c1e12', 'c1e15']);
  assert.ok(FINE_SPEEDS.every((speed) => speed.kmPerSecond < 8));
  assert.throws(() => getSpeed('warp'));
});

test('only the speeds that make sense for a place are offered', () => {
  const ids = (options) => speedsFor(options).filter(({ id }) => !id.startsWith('fine')).map(({ id }) => id);
  const LY = 9460730472580.8;
  assert.deepEqual(ids({ realm: 'worlds' }), ['orbital', 'probe', 'c001', 'c010', 'c050', 'c1', 'c10', 'c100', 'c1000']);
  for (const realm of ['worlds', 'stars', 'galaxies']) {
    for (let far = 1e3; far < 5e10 * LY; far *= 3) {
      const shown = ids({ realm, targetKm: far, selectedId: 'c1' });
      assert.ok(shown.length <= 12, 'one number key for each');
      if (far < 0.01 * LY) continue;
      const best = Math.min(...shown.map((id) => far / getSpeed(id).kmPerSecond).filter((s) => s >= 0.03));
      assert.ok(best < 86400, `${realm} ${far / LY}: ${best} s`);
      assert.ok(ids({ realm, targetKm: far, selectedId: 'orbital' }).includes('orbital'));
    }
  }
  assert.ok(ids({ realm: 'worlds', targetKm: 2.5e6 * LY }).includes('c1e12'));
  assert.ok(speedsFor({ realm: 'worlds' })[0].id.startsWith('fine') && !speedsFor({ realm: 'galaxies' })[0].id.startsWith('fine'));
});

test('light-speed travel time is distance divided by the speed of light', () => {
  const earth = system.get('earth').position;
  for (const body of system.bodies) {
    const km = distance(earth, body.position);
    assert.equal(lightTimeSeconds(km), km / C);
    assert.equal(travelTimeSeconds(km, getSpeed('c1').kmPerSecond), km / C);
  }
  assert.equal(travelTimeSeconds(C, C), 1);
  assert.equal(travelTimeSeconds(10, 0), Infinity);
});

test('Earth to the Sun at light speed is 8:10 to 8:27 on every day of the year', () => {
  let shortest = Infinity;
  let longest = 0;
  for (const year of [1950, 2026, 2049]) {
    for (let day = 0; day < 366; day++) {
      const sky = createSolarSystem(new Date(Date.UTC(year, 0, 1 + day)));
      const seconds = lightTimeSeconds(distance(sky.get('earth').position, sky.get('sun').position));
      shortest = Math.min(shortest, seconds);
      longest = Math.max(longest, seconds);
    }
  }
  assert.equal(formatDuration(shortest), '8:10');
  assert.equal(formatDuration(longest), '8:27');
});

test('a trip arrives at the same time at any frame rate, and never overshoots', () => {
  const from = sunlitPoint(system.get('earth'), system.get('sun'));
  const to = arrivalPoint(from, system.get('pluto'));
  const trip = createTrip(from, to, C);
  assert.equal(trip.totalSeconds, distance(from, to) / C);
  for (const step of [1 / 144, 1 / 60, 0.7]) {
    // Jump near the end, then step through the arrival.
    const before = Math.floor((trip.totalSeconds - 2) / step) * step;
    assert.equal(trip.at(before).arrived, false);
    assert.ok(Math.abs(distance(from, trip.at(before).position) - before * C) < 1e-3);
    assert.equal(trip.at(before + 3).arrived, true);
  }
  assert.deepEqual(trip.at(1e9).position, { x: to.x, y: to.y, z: to.z, frame: 'solar' });
  const oneSecond = distance(trip.at(100).position, trip.at(101).position);
  assert.ok(Math.abs(oneSecond - C) < 1e-3, 'covers 299,792.458 km each second');
});

test('no step can pass through a body, even at 1,000 times light speed', () => {
  const step = C * 1000 * 5; // a five-second stall
  for (const body of system.bodies) {
    const origin = { x: body.position.x + 4e8, y: body.position.y - 3e8, z: body.position.z + 1e8 };
    const direction = normalize(sub(body.position, origin));
    const { position, hit } = sweep(origin, direction, step, [body]);
    assert.equal(hit, body, body.id);
    assert.ok(Math.abs(distance(position, body.position) - clearanceRadiusKm(body)) < 0.01, body.id);
  }
});

test('a miss is a miss, and a ship at the limit can leave', () => {
  const center = vec(5e9, 0, 0);
  assert.equal(distanceToSphere(vec(), normalize(vec(5e9, 1200, 0)), center, 1199), Infinity);
  assert.ok(distanceToSphere(vec(), normalize(vec(5e9, 1200, 0)), center, 1201) < 5e9);
  assert.equal(distanceToSphere(vec(1), vec(1), vec(), 1), Infinity);
  assert.equal(distanceToSphere(vec(1), vec(-1), vec(), 1), 0);
});

test('viewing distances are safe and arrival faces the approach side', () => {
  const from = system.get('earth').position;
  for (const body of system.bodies) {
    assert.ok(viewingDistanceKm(body) > clearanceRadiusKm(body) * 1.4, body.id);
    if (body.rings) assert.ok(viewingDistanceKm(body) > body.rings.outerKm, body.id);
    if (body.id === 'earth') continue;
    const stop = arrivalPoint(from, body);
    assert.ok(distance(from, stop) < distance(from, body.position));
    assert.ok(Math.abs(distance(stop, body.position) / viewingDistanceKm(body) - 1) < 1e-6);
    const near = nearestBody(sunlitPoint(body, system.get('sun')), system.bodies);
    assert.ok(near.altitudeKm > clearanceRadiusKm(near.body) - near.body.radiusKm, `jump to ${body.id} is clear`);
  }
});

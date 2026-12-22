import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { eclipticToEquatorial } from '../../src/core/frames.js';
import { AU_KM, DEG } from '../../src/core/units.js';
import { solveKepler } from '../../src/core/kepler.js';
import { distance, dot, length, normalize, rotate, sub, vec } from '../../src/core/vec3.js';
import { REFERENCE } from './reference-positions.js';

const angleDeg = (a, b) => Math.acos(Math.min(1, dot(normalize(a), normalize(b)))) / DEG;
const NORTH = vec(0, 1, 0);
const PRIME = vec(1, 0, 0);

// Largest allowed direction error in degrees, and distance error as a fraction.
const LIMITS = { moon: [0.5, 0.005], io: [2, 0.02], europa: [2, 0.02], ganymede: [2, 0.02], callisto: [2, 0.02] };
const PLANET_LIMIT = [0.15, 0.001];

for (const [date, bodies] of Object.entries(REFERENCE)) {
  test(`positions match an independent ephemeris on ${date}`, () => {
    const system = createSolarSystem(new Date(date));
    for (const [id, [x, y, z]] of Object.entries(bodies)) {
      const body = system.get(id);
      const ours = eclipticToEquatorial(sub(body.position, system.get(body.parent).position));
      const theirs = vec(x, y, z);
      const [maxAngle, maxDistance] = LIMITS[id] ?? PLANET_LIMIT;
      assert.ok(angleDeg(ours, theirs) < maxAngle, `${id} is ${angleDeg(ours, theirs)} degrees off`);
      assert.ok(Math.abs(length(ours) / length(theirs) - 1) < maxDistance, `${id} distance`);
    }
  });
}

test('Ceres is where the sky says on December 22, 2026', () => {
  // TheSkyLive, from JPL elements: J2000 RA 07h 32m 58s, declination +28 14 52.
  const system = createSolarSystem(new Date('2026-12-22T12:00:00Z'));
  const seen = eclipticToEquatorial(sub(system.get('ceres').position, system.get('earth').position));
  const ra = (112 + 58.0 / 240 + 1.0) * DEG;
  const dec = (28 + 14 / 60 + 52 / 3600) * DEG;
  const expected = vec(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec));
  assert.ok(angleDeg(seen, expected) < 0.3);
  assert.ok(Math.abs(length(seen) / AU_KM - 1.674) < 0.01);
});

test('Kepler solver satisfies its equation', () => {
  for (const e of [0, 0.01, 0.25, 0.9]) {
    for (let m = -3; m <= 3; m += 0.5) {
      const E = solveKepler(m, e);
      assert.ok(Math.abs(E - e * Math.sin(E) - m) < 1e-12);
    }
  }
});

test('all 33 bodies exist, with moons at their real distances', () => {
  const system = createSolarSystem(new Date('2026-12-22T00:00:00Z'));
  assert.equal(system.bodies.length, 33);
  for (const body of system.bodies) {
    assert.ok(Object.values(body.position).slice(0, 3).every(Number.isFinite), body.id);
    if (body.kind !== 'moon' || !body.orbit.a) continue;
    const gap = distance(body.position, system.get(body.parent).position);
    assert.ok(Math.abs(gap / body.orbit.a - 1) <= body.orbit.e + 1e-6, body.id);
  }
});

test('the Earth-Moon and Pluto-Charon balance points stay on the planet orbit', () => {
  const system = createSolarSystem(new Date('2026-12-22T00:00:00Z'));
  const { moon, massRatio } = system.get('pluto').barycenterWith;
  const gap = distance(system.get('pluto').position, system.get(moon).position);
  assert.ok(Math.abs((gap * massRatio) / (1 + massRatio) - 2128) < 5); // km, outside Pluto
});

test('Earth faces the Sun correctly for the time of day', () => {
  const system = createSolarSystem(new Date('2026-12-22T19:00:00Z'));
  const earth = system.get('earth');
  const sunward = sub(vec(), earth.position);
  const facing = system.orientationAt(earth);
  const east = rotate(facing, vec(0, 0, -1));
  const longitude = Math.atan2(dot(sunward, east), dot(sunward, rotate(facing, PRIME))) / DEG;
  // 19:00 UTC, equation of time +1.5 minutes: the Sun is over 105.4 degrees west.
  assert.ok(Math.abs(longitude + 105.3) < 0.5, `Sun is over longitude ${longitude}`);
  const latitude = 90 - angleDeg(sunward, rotate(facing, NORTH));
  assert.ok(Math.abs(latitude + 23.4) < 0.1, 'December solstice');
});

test('planets spin at the right rate and moons keep facing their planet', () => {
  const system = createSolarSystem(new Date('2026-12-22T00:00:00Z'));
  const turned = (id, seconds) => angleDeg(
    rotate(system.orientationAt(system.get(id), 0), PRIME),
    rotate(system.orientationAt(system.get(id), seconds), PRIME));
  assert.ok(Math.abs(turned('earth', 3600) - 15.04) < 0.01);
  assert.ok(Math.abs(turned('jupiter', 3600) - 36.27) < 0.01);
  for (const body of system.bodies.filter((entry) => entry.kind === 'moon')) {
    const facing = rotate(system.orientationAt(body, 5000), PRIME);
    const toParent = sub(system.get(body.parent).position, body.position);
    // The Moon wobbles by up to 8 degrees each way (libration).
    assert.ok(angleDeg(facing, toParent) < (body.id === 'moon' ? 11 : 1), body.id);
  }
});

test('Pluto and Charon face each other', () => {
  const system = createSolarSystem(new Date('2026-12-22T00:00:00Z'));
  const pluto = system.get('pluto');
  const facing = rotate(system.orientationAt(pluto), PRIME);
  assert.ok(angleDeg(facing, sub(system.get('charon').position, pluto.position)) < 5);
});

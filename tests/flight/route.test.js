import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { clearanceRadiusKm } from '../../src/core/collision.js';
import { sunlitPoint, viewingDistanceKm } from '../../src/core/navigation.js';
import { addScaled, distance, dot, length, normalize, sub, vec } from '../../src/core/vec3.js';
import { arrivalSpot, planRoute } from '../../src/flight/route.js';

const C = 299792.458;
const system = createSolarSystem(new Date('2026-12-22T19:00:00Z'));
const { bodies } = system;
const sun = system.get('sun');

/** Closest approach to every body, found by walking the route with steps that suit the distance. */
function assertClear(route, label) {
  let along = 0;
  let steps = 0;
  while (along <= route.distanceKm) {
    const { position } = route.at(along);
    let room = Infinity;
    for (const body of bodies) {
      const altitude = distance(position, body.position) - clearanceRadiusKm(body);
      assert.ok(altitude > -0.01, `${label}: ${altitude} km into ${body.id} at ${along}`);
      // Skipping a ten-thousandth of the radius can hide a dip of only R / 10^8.
      room = Math.min(room, Math.max(altitude, body.radiusKm * 1e-4));
    }
    along += Math.max(room * 0.9, 1);
    assert.ok(++steps < 50000, `${label}: too many steps`);
  }
}

test('autopilot routes between every pair of bodies stay clear of everything', () => {
  for (const from of bodies) {
    const start = sunlitPoint(from, sun);
    for (const to of bodies) {
      if (from === to) continue;
      const end = arrivalSpot(start, to, sun, bodies);
      const route = planRoute(start, end, bodies);
      assert.ok(route.clear, `${from.id} to ${to.id}`);
      assert.ok(route.distanceKm >= distance(start, end) * (1 - 1e-12));
      assertClear(route, `${from.id} to ${to.id}`);
    }
  }
});

test('leaving from low over any side of a body goes around it', () => {
  const sides = [vec(1), vec(-1), vec(0, 1), vec(0, -1), vec(0, 0, 1), vec(0, 0, -1)];
  for (const from of bodies) {
    for (const side of sides) {
      const start = addScaled(from.position, side, clearanceRadiusKm(from) * 1.000001);
      for (const to of [from.parent ? system.get(from.parent) : system.get('earth'), system.get('saturn'), from]) {
        const route = planRoute(start, arrivalSpot(start, to, sun, bodies), bodies);
        assert.ok(route.clear, `${from.id} to ${to.id}`);
        assertClear(route, `${from.id} to ${to.id}`);
      }
    }
  }
});

test('a body exactly in the way is passed on a smooth curve', () => {
  const planet = { id: 'p', radiusKm: 1000, position: vec() };
  const route = planRoute(vec(-1e5), vec(1e5), [planet]);
  assert.deepEqual(route.aroundIds, ['p']);
  assert.ok(route.distanceKm > 2e5 && route.distanceKm < 2.001e5, `${route.distanceKm}`);
  let last = route.at(0);
  let closest = Infinity;
  for (let km = 1; km < route.distanceKm; km += 1) {
    const here = route.at(km);
    assert.ok(Math.abs(distance(here.position, last.position) - 1) < 1e-5, 'even steps along the path');
    assert.ok(dot(here.direction, last.direction) > 0.99999, 'no sharp corners');
    closest = Math.min(closest, length(here.position));
    last = here;
  }
  assert.ok(Math.abs(closest - 1150) < 0.01, `${closest}`);
});

test('two bodies in a row are both avoided', () => {
  const row = [{ id: 'a', radiusKm: 1000, position: vec() }, { id: 'b', radiusKm: 3000, position: vec(2e4, 900, 0) }];
  const route = planRoute(vec(-1e5), vec(1e5), row);
  assert.ok(route.clear);
  assert.deepEqual([...route.aroundIds].sort(), ['a', 'b']);
  for (let km = 0; km < route.distanceKm; km += 20) {
    for (const body of row) assert.ok(distance(route.at(km).position, body.position) > clearanceRadiusKm(body));
  }
});

test('an open path is one straight line, so its time is distance over speed', () => {
  const start = sunlitPoint(system.get('earth'), sun);
  const end = arrivalSpot(start, system.get('neptune'), sun, bodies);
  const route = planRoute(start, end, bodies);
  assert.deepEqual(route.aroundIds, []);
  assert.equal(route.distanceKm, distance(start, end));
  const second = distance(route.at(100 * C).position, route.at(101 * C).position);
  assert.ok(Math.abs(second - C) < 1e-3, 'covers 299,792.458 km each second');
  assert.deepEqual(route.at(1e12).position, { x: end.x, y: end.y, z: end.z, frame: 'solar' });
});

test('arrival is at viewing distance and shows the day side', () => {
  for (const from of bodies) {
    for (const to of bodies) {
      if (from === to) continue;
      const spot = arrivalSpot(sunlitPoint(from, sun), to, sun, bodies);
      assert.ok(Math.abs(distance(spot, to.position) / viewingDistanceKm(to) - 1) < 1e-6);
      if (to === sun) continue;
      const cosine = dot(normalize(sub(spot, to.position)), normalize(sub(sun.position, to.position)));
      assert.ok(cosine > 0.42, `${from.id} to ${to.id}: ${cosine}`);
    }
  }
});

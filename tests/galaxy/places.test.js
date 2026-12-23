// The atlas, the records in src/galaxy/places/, and trips between them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEFT_HOME_KM, PLACE_KINDS, TRUTH_LABELS, createAtlas } from '../../src/core/atlas.js';
import { moveShip } from '../../src/flight/handling.js';
import { KM_PER_LIGHT_YEAR as LY, SUN_TO_GALACTIC_CENTER_LY, directionFromGalactic, displacementKm, distanceKm, moveKm, toFrame } from '../../src/core/frames.js';
import { currentPlace, viewingDistanceKm } from '../../src/core/navigation.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { SPEEDS, getSpeed } from '../../src/core/speeds.js';
import { starlightAt } from '../../src/core/starlight.js';
import { travelTimeSeconds } from '../../src/core/travel.js';
import { AU_KM, LIGHT_SPEED_KM_S as C } from '../../src/core/units.js';
import { dot, length, normalize, scale, sub } from '../../src/core/vec3.js';
import { arrivalSpot, planRoute } from '../../src/flight/route.js';
import { PLACES } from '../../src/galaxy/places/index.js';

const system = createSolarSystem(new Date('2026-12-23T19:00:00Z'));
const atlas = createAtlas(system, PLACES);
const sun = atlas.get('sun');
const lyFromSun = (id) => atlas.lyFromHome(atlas.get(id).position);

test('every place follows the record format in CLAUDE.md', () => {
  for (const place of atlas.places) {
    assert.match(place.id, /^[a-z0-9-]+$/);
    assert.ok(PLACE_KINDS.includes(place.kind), `${place.id}: ${place.kind}`);
    assert.ok(TRUTH_LABELS.includes(place.label), `${place.id}: ${place.label}`);
    assert.ok(place.name && place.note && place.group, place.id);
    assert.ok(place.radiusKm > 0 && Number.isFinite(lyFromSun(place.id)), place.id);
    // The Cathedral is met from just inside its door. Everything else is seen whole first.
    if (place.id !== 'cathedral') assert.ok(viewingDistanceKm(place) > place.radiusKm, `${place.id}: seen from inside`);
    if (place.kind === 'star') assert.ok(Object.values(place.star).every(Number.isFinite) && place.star.kelvin > 1000, place.id);
    if (place.group === 'imagined') assert.equal(place.label, 'imagined', place.id);
    if (place.scene) assert.equal(typeof place.scene, 'function', place.id);
    if (place.arriveFrom) assert.ok(length(place.arriveFrom) > 0, place.id);
  }
  assert.throws(() => atlas.get('nowhere'));
});

test('real places are where astronomers put them', () => {
  for (const [id, ly] of [['proxima', 4.2465], ['alpha-centauri-a', 4.344], ['sirius-a', 8.6], ['vega', 25.04], ['trappist-1', 40.66], ['orion-nebula', 1344]]) {
    assert.ok(Math.abs(lyFromSun(id) - ly) < 1e-3, `${id}: ${lyFromSun(id)}`);
  }
  // The black hole is at the center of the galaxy, by definition of the galaxy's axes.
  assert.ok(distanceKm(atlas.get('sagittarius-a').position, { x: 0, y: 0, z: 0, frame: 'galaxy' }) / LY < 40);
  // Alpha Centauri A and B are between 11 and 36 au apart, Sirius A and B between 8 and 31.5.
  const apart = (a, b) => distanceKm(atlas.get(a).position, atlas.get(b).position) / AU_KM;
  assert.ok(apart('alpha-centauri-a', 'alpha-centauri-b') > 11 && apart('alpha-centauri-a', 'alpha-centauri-b') < 36);
  assert.ok(apart('sirius-a', 'sirius-b') > 8 && apart('sirius-a', 'sirius-b') < 31.6);
  assert.ok(Math.abs(apart('trappist-1', 'trappist-1e') - 0.02925) < 1e-6);
});

test('a position keeps its precision next to any star, however far', () => {
  for (const place of atlas.places) {
    const near = atlas.rehome(moveKm(place.position, { x: 0.6, y: 0.8, z: 0 }, place.radiusKm * 3));
    const step = place.radiusKm * 1e-9 + 1e-4; // 10 centimeters beside a small world
    const gap = distanceKm(near, moveKm(near, { x: 0, y: 0, z: 1 }, step));
    assert.ok(Math.abs(gap / step - 1) < 1e-2, `${place.id}: ${gap} instead of ${step}`);
  }
});

test('changing frames never moves the ship by enough to see', () => {
  const direction = normalize({ x: 0.3, y: -0.5, z: 0.2 });
  const start = sun.position;
  let last = null;
  for (let ly = 0.4; ly < 5; ly *= 1.02) {
    const exact = moveKm(start, direction, ly * LY);
    const home = atlas.rehome(exact);
    assert.ok(distanceKm(exact, home) < 40, `${ly} light-years: ${distanceKm(exact, home)} km`);
    if (last) assert.ok(Math.abs(distanceKm(last.home, home) - (ly - last.ly) * LY) < 100);
    last = { home, ly };
  }
  assert.equal(atlas.rehome(moveKm(start, direction, 1e9)).frame, 'solar');
  assert.equal(atlas.rehome(moveKm(atlas.get('vega').position, direction, 1e9)).frame, 'vega');
  assert.match(last.home.frame, /^deep:/);
});

test('trip times are exact at every speed, across the galaxy', () => {
  const from = moveKm(system.get('earth').position, { x: 1, y: 0, z: 0 }, 20000);
  for (const id of ['proxima', 'betelgeuse', 'sagittarius-a', 'cathedral']) {
    const target = atlas.get(id);
    const end = arrivalSpot(from, target, atlas.starOf(target), atlas.bodies);
    const route = planRoute(from, end, atlas.bodies);
    assert.ok(route.distanceKm >= distanceKm(from, end) * (1 - 1e-12), id);
    assert.ok(route.distanceKm < distanceKm(from, end) * 1.001, id);
    assert.ok(Math.abs(distanceKm(end, target.position) / viewingDistanceKm(target) - 1) < 1e-6, `${id} arrives at the wrong distance`);
    for (const { kmPerSecond } of SPEEDS) assert.equal(travelTimeSeconds(route.distanceKm, kmPerSecond), route.distanceKm / kmPerSecond);
    // Equal steps along the way are equal steps in space, in the middle and at both ends.
    const D = route.distanceKm;
    const step = D / 1000;
    for (const gone of [0, D * 0.3, D * 0.5 - step / 2, D * 0.8, D - step]) {
      const a = route.at(gone, D - gone).position;
      const b = route.at(gone + step, D - gone - step).position;
      if (route.aroundIds.length === 0) assert.ok(Math.abs(distanceKm(a, b) / step - 1) < 1e-6, `${id} at ${gone / D}`);
    }
    assert.ok(distanceKm(route.at(D, 0).position, end) < 1e-3, id);
  }
  // Light takes as many years as there are light-years.
  assert.ok(Math.abs(travelTimeSeconds(4.2465 * LY, C) / 31557600 / 4.2465 - 1) < 1e-15);
  assert.equal(getSpeed('c1e10').kmPerSecond, 299792.458e10);
});

test('no star can be flown through, even at 10 billion times light speed', () => {
  const step = C * 1e10 * 5; // a five-second stall
  for (const star of atlas.stars) {
    const start = atlas.rehome(moveKm(star.position, normalize({ x: 1, y: 2, z: -1 }), star.radiusKm * 40));
    const direction = normalize(displacementKm(start, star.position));
    const { hit, position } = moveShip(start, direction, step, atlas.bodies, false);
    assert.equal(hit, star, star.id);
    assert.ok(distanceKm(position, star.position) > star.radiusKm, star.id);
  }
});

test('the brightest star lights the ship, and between stars there is no daylight', () => {
  const beside = (id) => starlightAt(moveKm(atlas.get(id).position, { x: 1, y: 0, z: 0 }, atlas.get(id).radiusKm * 5), atlas.stars);
  for (const id of ['sun', 'vega', 'proxima', 'betelgeuse']) assert.equal(beside(id).star.id, id);
  assert.equal(starlightAt(system.get('neptune').position, atlas.stars).star, sun);
  assert.equal(starlightAt(system.get('earth').position, atlas.stars).strength, 1);
  assert.equal(starlightAt(moveKm(sun.position, directionFromGalactic(0, 90), 2 * LY), atlas.stars).strength, 0);
});

test('between the stars, the solar system is one point called the Sun', () => {
  const at = (km) => currentPlace({ position: atlas.rehome(moveKm(sun.position, directionFromGalactic(0, 90), km)) }, atlas);
  assert.equal(at(LEFT_HOME_KM * 3).body, sun);
  assert.equal(at(LEFT_HOME_KM * 3).near, false);
  assert.ok(at(30 * AU_KM).away === false && at(LEFT_HOME_KM * 1.1).away === true);
  const inside = currentPlace({ position: moveKm(atlas.get('vega').position, { x: 1, y: 0, z: 0 }, 2e7) }, atlas);
  assert.ok(inside.near && inside.body.id === 'vega');
});

test('the Sun sits where the galaxy’s model says', () => {
  const { x, y, z } = toFrame(sun.position, 'galaxy');
  assert.ok(Math.abs(Math.hypot(x, y, z) - SUN_TO_GALACTIC_CENTER_LY) < 1e-6);
  assert.ok(dot(normalize(scale({ x, y, z }, -1)), directionFromGalactic(0, 0)) > 1 - 1e-12);
  assert.ok(length(sub(sun.position, { x: 0, y: 0, z: 0 })) === 0);
});

test('light passes from one star of a pair to the other without a jump', () => {
  const [a, b] = ['sirius-a', 'sirius-b'].map((id) => atlas.get(id));
  const way = displacementKm(a.position, b.position);
  let last = null;
  let least = 1;
  for (let i = 1; i < 4000; i++) {
    const { star, lead } = starlightAt(moveKm(b.position, normalize(way), -(b.radiusKm * 1.5) * 1.0035 ** i), atlas.stars);
    if (last && star !== last.star) assert.ok(lead < 0.01 && last.lead < 0.01, `${lead} and ${last.lead}`);
    least = Math.min(least, lead);
    last = { star, lead };
    if (star === a && lead > 0.9) break;
  }
  assert.ok(least < 0.01);
  assert.equal(starlightAt({ x: 1.5e8, y: 0, z: 0 }, atlas.stars).lead, 1);
});

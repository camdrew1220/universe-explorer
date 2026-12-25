// Trips between stars: which side they arrive on, and how they get there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAtlas, directionTo } from '../../src/core/atlas.js';
import { clearanceRadiusKm } from '../../src/core/collision.js';
import { createCruise } from '../../src/core/cruise.js';
import { KM_PER_LIGHT_YEAR as LY, distanceKm, moveKm } from '../../src/core/frames.js';
import { cruiseEnds, currentPlace, galacticPlace, viewingDistanceKm, wayTo } from '../../src/core/navigation.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { DEG } from '../../src/core/units.js';
import { dot, length, normalize, scale } from '../../src/core/vec3.js';
import { bestSpot, upAt } from '../../src/flight/arrival.js';
import { arrivalSpot, planRoute } from '../../src/flight/route.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';

const system = createSolarSystem(new Date('2026-12-23T19:00:00Z'));
const atlas = createAtlas(system, PLACES.map((place) => ({ ...place, drawn: true })));
const earth = moveKm(atlas.get('earth').position, { x: 1, y: 0, z: 0 }, 28700);
const stops = new Map(atlas.places.map((place) => [place.id, bestSpot(earth, place, atlas)]));
const routeTo = (from, place) => {
  const end = place.galactic ? bestSpot(from, place, atlas) : arrivalSpot(from, place, atlas.get('sun'), atlas.bodies);
  return { end, route: planRoute(from, end, atlas.bodies, place.position) };
};
const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, dot(a, b)))) / DEG;

test('every trip between stars ends at viewing distance, flying straight toward the place', () => {
  const starts = [['earth', earth], ...['proxima', 'orion-nebula', 'sagittarius-a', 'milky-way', 'trappist-1e'].map((id) => [id, stops.get(id)])];
  for (const [name, from] of starts) {
    for (const place of [...atlas.places, atlas.get('earth')]) {
      const { end, route } = routeTo(from, place);
      if (end.frame === from.frame || distanceKm(from, end) < LY) continue; // beside each other: Stage 1's straight lines
      const label = `${name} to ${place.id}`;
      assert.ok(route.clear, label);
      const D = route.distanceKm;
      assert.ok(Math.abs(distanceKm(end, place.position) / viewingDistanceKm(place) - 1) < 1e-6, label);
      assert.ok(distanceKm(route.at(D, 0).position, end) < 1e-3, label);
      const last = route.at(D, 0).direction;
      if (route.swingKm) assert.ok(angle(last, directionTo(end, place.position)) < 0.01, `${label}: ends ${angle(last, directionTo(end, place.position))} degrees off`);
      else if (place.kind !== 'galaxy') assert.ok(angle(last, directionTo(end, place.position)) < 100, label);
      // The curve joins on smoothly, takes even steps, and touches nothing.
      const step = Math.min(viewingDistanceKm(place) / 50, D / 401);
      let before = route.at(D - 400 * step, 400 * step);
      for (let i = 399; i >= 0; i--) {
        const here = route.at(D - i * step, i * step);
        assert.ok(Math.abs(distanceKm(here.position, before.position) / step - 1) < 1e-3, `${label} at ${i}`);
        assert.ok(angle(here.direction, before.direction) < 4, `${label}: a corner at ${i}`);
        for (const body of atlas.solidsIn(end.frame)) assert.ok(distanceKm(here.position, body.position) > clearanceRadiusKm(body), `${label} hits ${body.id}`);
        before = here;
      }
    }
  }
});

test('most trips have room to curve in', () => {
  const swung = atlas.places.filter((place) => !place.parent && routeTo(earth, place).route.swingKm > 0).length;
  assert.ok(swung >= atlas.places.filter(({ parent }) => !parent).length * 0.7, `${swung}`);
});

test('viewpoints show what they promise', () => {
  const a = atlas.get('alpha-centauri-a');
  const b = atlas.get('alpha-centauri-b');
  const spot = stops.get(a.id);
  const apart = angle(directionTo(spot, a.position), directionTo(spot, b.position));
  assert.ok(apart > 13 && apart < 35, `Alpha Centauri B is ${apart} degrees from A`);
  for (const id of ['proxima-b', 'trappist-1e']) {
    const planet = atlas.get(id);
    if (planet.arriveFrom) continue;
    const phase = angle(directionTo(planet.position, stops.get(id)), directionTo(planet.position, atlas.starOf(planet).position));
    assert.ok(phase < 75, `${id} is seen ${phase} degrees from its star`);
  }
  for (const place of atlas.places) {
    assert.ok(Math.abs(length(upAt(place)) - 1) < 1e-9, place.id);
    if (place.arriveFrom) assert.ok(angle(normalize(place.arriveFrom), directionTo(place.position, stops.get(place.id))) < 0.01, place.id);
  }
});

test('above the disk the ship is at the Milky Way, and in it, it is not', () => {
  const galaxy = atlas.get('milky-way');
  const high = currentPlace({ position: atlas.rehome(stops.get('milky-way')) }, atlas);
  assert.ok(high.body === galaxy && high.near);
  assert.ok(galacticPlace(stops.get('milky-way')).aboveLy > 40000);
  assert.ok(wayTo(stops.get('milky-way'), galaxy).here);
  assert.equal(wayTo(earth, galaxy).here, false);
  for (const id of ['vega', 'orion-nebula', 'sagittarius-a', 'omega-centauri']) assert.equal(currentPlace({ position: stops.get(id) }, atlas).body.id, id);
  assert.notEqual(currentPlace({ position: earth }, atlas).body, galaxy);
});

test('on arrival at a galaxy the display names it, however far away the best view is', () => {
  const all = createAtlas(system, [...PLACES, ...UNIVERSE_PLACES]);
  for (const place of all.places.filter(({ kind, scene, extragalactic }) => kind === 'galaxy' && scene && extragalactic)) {
    const { body, near } = currentPlace({ position: all.rehome(bestSpot(earth, place, all)) }, all);
    assert.ok(near && body.id === place.id, `at ${place.id} it says ${body?.id}`);
  }
});

test('a Cruise across the galaxy gives both ends their time', () => {
  const starts = [earth, stops.get('orion-nebula'), stops.get('sagittarius-a'), stops.get('milky-way')];
  for (const from of starts) {
    for (const id of ['proxima', 'betelgeuse', 'orion-nebula', 'ring-nebula', 'sagittarius-a', 'cathedral', 'milky-way', 'earth']) {
      const target = atlas.get(id);
      const D = wayTo(from, target).remainingKm;
      if (D < 1e12) continue;
      const ends = cruiseEnds(from, target, atlas);
      for (const seconds of [10, 30, 60]) {
        const cruise = createCruise({ distanceKm: D, seconds, ...ends });
        const label = `${id}, ${seconds} s, from ${from.frame}`;
        assert.deepEqual(cruise.at(seconds), { traveledKm: D, remainingKm: 0, speedKmS: 0 }, label);
        let flown = 0;
        let last = 0;
        const steps = 6000;
        for (let i = 0; i < steps; i++) {
          const { traveledKm, remainingKm, speedKmS } = cruise.at((seconds * (i + 0.5)) / steps);
          assert.ok(traveledKm >= last && speedKmS >= 0 && speedKmS <= cruise.topSpeedKmS * 1.02, label);
          assert.ok(Math.abs(traveledKm + remainingKm - D) <= D * 1e-12, label);
          last = traveledKm;
          flown += (speedKmS * seconds) / steps;
        }
        assert.ok(Math.abs(flown / D - 1) < 1e-3, `${label}: the speed shown covers ${flown / D} of the way`);
        // A quarter of the trip before the end, the place ahead is already in plain view.
        assert.ok(cruise.at(seconds * 0.75).remainingKm < ends.endScaleKm * 15, label);
        assert.ok(cruise.at(seconds * 0.15).traveledKm < ends.startScaleKm * 5, label);
      }
    }
  }
});

test('nothing makes going home look like a trip out', () => {
  const { end, route } = routeTo(stops.get('cathedral'), atlas.get('earth'));
  assert.equal(end.frame, 'solar');
  const sunward = directionTo(atlas.get('earth').position, atlas.get('sun').position);
  assert.ok(angle(directionTo(atlas.get('earth').position, end), sunward) < 66, 'arrives on the day side');
  assert.ok(route.distanceKm > 1e4 * LY);
  assert.ok(length(scale(sunward, 1)) > 0.999);
});

test('trips to and from the stars give the Sun a wide berth', () => {
  // In late December the center of the galaxy is right behind the Sun.
  for (const day of ['2026-12-23', '2027-03-10', '2027-06-20', '2027-10-01']) {
    const world = createAtlas(createSolarSystem(new Date(`${day}T19:00:00Z`)), PLACES.map((place) => ({ ...place, drawn: true })));
    const home = moveKm(world.get('earth').position, { x: 1, y: 0, z: 0 }, 28700);
    const sun = world.get('sun');
    for (const id of ['cathedral', 'sagittarius-a', 'orion-nebula', 'vega']) {
      const place = world.get(id);
      const there = bestSpot(home, place, world);
      const ways = [planRoute(home, there, world.bodies, place.position),
        planRoute(there, arrivalSpot(there, world.get('earth'), sun, world.bodies), world.bodies, world.get('earth').position)];
      for (const [i, route] of ways.entries()) {
        let nearest = Infinity;
        for (let km = 0; km < 4e8; km += 1e6) {
          const { position } = i ? route.at(route.distanceKm - km, km) : route.at(km);
          nearest = Math.min(nearest, distanceKm(position, sun.position));
        }
        assert.ok(nearest > sun.radiusKm * 25, `${day}, ${i ? 'from' : 'to'} ${id}: ${(nearest / sun.radiusKm).toFixed(0)} radii`);
      }
    }
  }
});

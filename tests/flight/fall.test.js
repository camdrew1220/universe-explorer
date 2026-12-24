import test from 'node:test';
import assert from 'node:assert/strict';
import { createAtlas } from '../../src/core/atlas.js';
import { clearanceRadiusKm, sweep } from '../../src/core/collision.js';
import { KM_PER_LIGHT_YEAR, displacementKm, distanceKm } from '../../src/core/frames.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { dot, length, normalize, rotate, sub, vec } from '../../src/core/vec3.js';
import { FALL_SECONDS, SUNRISE_SECONDS, createFall } from '../../src/flight/fall.js';
import { sunVisibility } from '../../src/sky/sun-visibility.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';

const STILL = { x: 0, y: 0, z: 0, w: 1 };
function fallOn(date) {
  const atlas = createAtlas(createSolarSystem(new Date(date)), [...PLACES, ...UNIVERSE_PLACES]);
  const [earth, sun] = [atlas.get('earth'), atlas.get('sun')];
  const bodies = atlas.solidsIn('solar');
  return { atlas, earth, sun, bodies, fall: createFall({ position: atlas.get('edge').position, orientation: STILL, earth, sun, bodies }) };
}
const DATES = Array.from({ length: 24 }, (_, i) => `2026-${String((i % 12) + 1).padStart(2, '0')}-${i < 12 ? '04' : '19'}T07:00:00Z`);

test('the fall home starts where the ship is, never turns back and ends close to Earth', () => {
  const { atlas, earth, fall } = fallOn('2026-12-23T19:00:00Z');
  assert.ok(distanceKm(fall.at(0).position, atlas.get('edge').position) < 1e-9 * fall.distanceKm);
  let before = Infinity;
  for (let t = 0; t <= FALL_SECONDS; t += 0.05) {
    const { position, remainingKm, speedKmS } = fall.at(t);
    const km = distanceKm(position, earth.position);
    assert.ok(km <= before * (1 + 1e-9), `it moves away at ${t} s`);
    assert.ok(remainingKm >= 0 && speedKmS >= 0 && Number.isFinite(speedKmS));
    before = km;
  }
  assert.ok(before > clearanceRadiusKm(earth) * 1.3 && before < earth.radiusKm * 2);
  assert.equal(fall.at(FALL_SECONDS).speedKmS, 0);
});

test('it is unbroken: no jump in place, distance or direction', () => {
  const { earth, fall } = fallOn('2026-06-21T00:00:00Z');
  const step = 1 / 60;
  let [before, turnBefore] = [fall.at(0), 0];
  for (let t = step; t <= FALL_SECONDS; t += step) {
    const now = fall.at(t);
    const [a, b] = [before, now].map(({ position }) => displacementKm(earth.position, position));
    assert.ok(Math.abs(Math.log(length(a) / length(b))) < 0.11, `distance at ${t.toFixed(2)} s`);
    const turn = Math.acos(Math.min(1, dot(...[before, now].map(({ orientation }) => rotate(orientation, vec(0, 0, -1))))));
    assert.ok(turn < 0.02 && Math.abs(turn - turnBefore) < 0.0012, `direction at ${t.toFixed(2)} s`);
    const up = [before, now].map(({ orientation }) => rotate(orientation, vec(0, 1, 0)));
    assert.ok(dot(up[0], up[1]) > 0.999, `roll at ${t.toFixed(2)} s`);
    [before, turnBefore] = [now, turn];
  }
});

test('on any date the Sun is hidden behind Earth, then rises, and nothing is in the way', () => {
  for (const date of DATES) {
    const { earth, sun, bodies, fall } = fallOn(date);
    const visible = (t) => {
      const seen = (body) => ({ relative: displacementKm(fall.at(t).position, body.position), radiusKm: body.radiusKm });
      return sunVisibility(seen(sun), [seen(earth)]);
    };
    assert.equal(visible(SUNRISE_SECONDS), 0, date);
    assert.equal(visible(FALL_SECONDS), 1, date);
    // It rises above Earth's edge, not beside it, and the ship looks at it.
    const { position, orientation } = fall.at(FALL_SECONDS);
    const up = rotate(orientation, vec(0, 1, 0));
    assert.ok(dot(up, normalize(sub(position, earth.position))) > 0.4, date);
    let from = fall.at(28).position;
    for (let t = 28.05; t <= FALL_SECONDS; t += 0.05) {
      const to = fall.at(t).position;
      const way = displacementKm(from, to);
      assert.equal(sweep(from, normalize(way), length(way), bodies).hit, null, `${date} at ${t.toFixed(2)} s`);
      from = to;
    }
  }
});

test('it takes about 40 seconds and passes through the galaxy on the way', () => {
  const { atlas, fall } = fallOn('2026-12-23T19:00:00Z');
  assert.ok(FALL_SECONDS >= 38 && FALL_SECONDS <= 44);
  const secondsWithin = (ly) => {
    let t = 0;
    while (atlas.lyFromHome(fall.at(t).position) > ly) t += 0.05;
    return FALL_SECONDS - t;
  };
  assert.ok(secondsWithin(5e5) - secondsWithin(5) > 6, 'time to see the Milky Way grow and its stars pass');
  assert.ok(fall.topSpeedKmS > KM_PER_LIGHT_YEAR * 1e9);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createAtlas } from '../../src/core/atlas.js';
import { redshiftAt } from '../../src/core/cosmology.js';
import { KM_PER_LIGHT_YEAR, displacementKm, distanceKm, moveKm } from '../../src/core/frames.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { dot, normalize, quatLookAlong, rotate, scale, vec } from '../../src/core/vec3.js';
import { bestSpot } from '../../src/flight/arrival.js';
import { createWayOut } from '../../src/journey/path.js';
import { MOMENTS, OUT_SECONDS } from '../../src/journey/timeline.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { EDGE_AXES } from '../../src/universe/places/edge.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';

const atlas = createAtlas(createSolarSystem(new Date('2026-12-23T19:00:00Z')), [...PLACES, ...UNIVERSE_PLACES]);
const [sun, edge] = [atlas.get('sun'), atlas.get('edge')];
const around = atlas.places.filter(({ kind, drawn, id }) => kind === 'galaxy' && (drawn || id === 'milky-way'));
const starts = [...around, ...['domes', 'beneath-the-bell', 'duel'].map((id) => atlas.get(id))];

function leave(place) {
  const position = atlas.rehome(bestSpot(moveKm(place.position, vec(1, 0, 0), place.radiusKm * 5), place, atlas));
  const orientation = quatLookAlong(displacementKm(position, place.position));
  return { position, orientation, way: createWayOut({ position, orientation, home: sun.position, rest: edge.position, axes: EDGE_AXES, around }) };
}

test('from every galaxy it sets off without a jolt and comes to rest at the same place, facing home', () => {
  for (const place of starts) {
    const { position, orientation, way } = leave(place);
    const first = way.at(0);
    assert.ok(distanceKm(first.position, position) < 1e-6 * KM_PER_LIGHT_YEAR, place.id);
    assert.ok(Math.abs(Math.abs(['x', 'y', 'z', 'w'].reduce((sum, k) => sum + first.orientation[k] * orientation[k], 0)) - 1) < 1e-9, place.id);
    const last = way.at(OUT_SECONDS);
    assert.ok(distanceKm(last.position, edge.position) < 0.1 * KM_PER_LIGHT_YEAR, place.id);
    assert.ok(dot(rotate(last.orientation, vec(0, 0, -1)), normalize(displacementKm(last.position, sun.position))) > 1 - 1e-9);
    assert.ok(dot(rotate(way.at(MOMENTS.out.wallFills).orientation, vec(0, 0, -1)), scale(EDGE_AXES.back, -1)) > 1 - 1e-6, 'it faces the wall');
  }
});

test('farther means older: from the moment it matters it only gets farther from home, on every way', () => {
  for (const place of starts) {
    const { way } = leave(place);
    let before = 0;
    for (let t = 16; t < OUT_SECONDS; t += 0.1) {
      const { fromHomeKm } = way.at(t);
      assert.ok(fromHomeKm >= before * (1 - 1e-12), `${place.id} at ${t.toFixed(1)} s`);
      before = fromHomeKm;
    }
    const redshift = (t) => redshiftAt(way.at(t).fromHomeKm / KM_PER_LIGHT_YEAR);
    assert.ok(redshift(18) < 1.2 && redshift(MOMENTS.out.young) > 0.4 && redshift(MOMENTS.out.young) < 3, place.id);
    assert.ok(redshift(MOMENTS.out.firstStars) > 3.3 && redshift(MOMENTS.out.dark) > 9 && redshift(53) > 25, `${place.id}: first stars, then the dark`);
  }
});

test('it turns smoothly and never head over heels', () => {
  const step = 1 / 60;
  for (const place of starts) {
    const { way } = leave(place);
    let [before, turnBefore] = [way.at(0), 0];
    for (let t = step; t <= OUT_SECONDS; t += step) {
      const now = way.at(t);
      const cosine = Math.abs(['x', 'y', 'z', 'w'].reduce((sum, k) => sum + now.orientation[k] * before.orientation[k], 0));
      const turn = 2 * Math.acos(Math.min(1, cosine));
      assert.ok(turn < 0.022 && Math.abs(turn - turnBefore) < 0.0012, `${place.id} at ${t.toFixed(2)} s: ${turn}`);
      assert.ok(now.speedKmS >= 0 && Number.isFinite(now.speedKmS));
      [before, turnBefore] = [now, turn];
    }
  }
});

test('it flies through no galaxy on the way', () => {
  for (const place of starts) {
    const { position, way } = leave(place);
    for (const galaxy of around) {
      const allowed = Math.min(galaxy.radiusKm * 1.2, distanceKm(position, galaxy.position) * 0.78);
      for (let t = 0; t < 14; t += 0.02) {
        assert.ok(distanceKm(way.at(t).position, galaxy.position) >= allowed, `${place.id} past ${galaxy.id} at ${t.toFixed(2)} s`);
      }
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createAtlas } from '../../src/core/atlas.js';
import { moveKm } from '../../src/core/frames.js';
import { viewingDistanceKm } from '../../src/core/navigation.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { counts, createProgress } from '../../src/journey/progress.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';

const atlas = createAtlas(createSolarSystem(new Date('2026-12-23T19:00:00Z')), [...PLACES, ...UNIVERSE_PLACES]);
const storage = () => {
  const kept = new Map();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
};
const beside = (id, more = {}) => ({ position: moveKm(atlas.get(id).position, { x: 1, y: 0, z: 0 }, viewingDistanceKm(atlas.get(id))), targetId: id, trip: null, ...more });
const stay = (progress, state, seconds = 3) => { let found = null; for (let t = 0; t < seconds; t += 0.1) found = progress.update(state, 0.1) ?? found; return found?.id ?? null; };

test('nine galaxies count; our own, small companions and viewpoints do not', () => {
  assert.deepEqual(atlas.places.filter(counts).map(({ id }) => id).sort(),
    ['andromeda', 'antennae', 'cartwheel', 'cigar', 'hearth', 'm87', 'pale-drifter', 'sombrero', 'tempest']);
});

test('three visits earn it, once each, and they are remembered', () => {
  const kept = storage();
  const progress = createProgress(atlas, kept);
  for (const id of ['milky-way', 'm32', 'large-magellanic-cloud', 'domes', 'duel', 'beneath-the-bell', 'saturn', 'edge']) assert.equal(stay(progress, beside(id)), null, id);
  assert.equal(stay(progress, beside('andromeda')), 'andromeda');
  assert.equal(stay(progress, beside('andromeda')), null, 'only once');
  assert.equal(stay(progress, beside('cigar'), 1), null, 'flying past is no visit');
  assert.equal(stay(progress, beside('cigar', { trip: { targetId: 'm87' } })), null, 'nor is a trip to somewhere else');
  assert.equal(stay(progress, beside('cigar')), 'cigar');
  assert.ok(!progress.earned);
  const later = createProgress(atlas, kept);
  assert.equal(stay(later, beside('hearth')), 'hearth');
  assert.ok(later.earned && !later.seen);
  later.notice();
  const last = createProgress(atlas, kept);
  assert.ok(last.earned && last.seen);
});

test('damaged or foreign progress does no harm', () => {
  for (const text of ['{', 'null', '{"galaxies":["edge","m32","nowhere",3]}', '[]']) {
    const progress = createProgress(atlas, { getItem: () => text, setItem() { throw new Error('full'); } });
    assert.deepEqual([progress.galaxies.length, progress.earned], [0, false]);
    assert.equal(stay(progress, beside('m87')), 'm87');
  }
});

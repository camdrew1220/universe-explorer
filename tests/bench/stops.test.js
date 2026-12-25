import test from 'node:test';
import assert from 'node:assert/strict';
import { STOPS } from '../../src/bench/stops.js';
import { createAtlas } from '../../src/core/atlas.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';

test('the speed test stops at places that exist, and at every place of the universe with a scene of its own', () => {
  const atlas = createAtlas(createSolarSystem(new Date('2026-12-24T00:00:00Z')), [...PLACES, ...UNIVERSE_PLACES]);
  for (const stop of STOPS) assert.ok(atlas.has(stop.id ?? stop.trip), JSON.stringify(stop));
  const visited = new Set(STOPS.map(({ id }) => id));
  for (const { id, scene } of UNIVERSE_PLACES) if (scene) assert.ok(visited.has(id), id);
});

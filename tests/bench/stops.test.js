import test from 'node:test';
import assert from 'node:assert/strict';
import { STOPS } from '../../src/bench/stops.js';
import { createAtlas } from '../../src/core/atlas.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { HOME_SECONDS, OUT_SECONDS } from '../../src/journey/timeline.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';

test('the speed test stops at places that exist, and at every place of the universe with a scene of its own', () => {
  const atlas = createAtlas(createSolarSystem(new Date('2026-12-24T00:00:00Z')), [...PLACES, ...UNIVERSE_PLACES]);
  for (const stop of STOPS.filter(({ story }) => !story)) assert.ok(atlas.has(stop.id ?? stop.trip), JSON.stringify(stop));
  const visited = new Set(STOPS.map(({ id }) => id));
  for (const { id, scene } of UNIVERSE_PLACES) if (scene) assert.ok(visited.has(id), id);
});

test('it plays stretches of The Last Journey that exist, in order', () => {
  const ends = { out: OUT_SECONDS, home: HOME_SECONDS };
  const stories = STOPS.filter(({ story }) => story);
  for (const { story, from, to, name } of stories) assert.ok(name && from < to && to <= ends[story], name);
  for (const story of ['out', 'home']) {
    const own = stories.filter((stop) => stop.story === story);
    assert.ok(own.length >= 3 && own.slice(1).every(({ from }, i) => from >= own[i].to), story);
  }
});

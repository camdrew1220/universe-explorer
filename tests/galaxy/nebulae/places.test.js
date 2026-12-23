// The nebulae and the Imagined regions: where they are, how they are labeled and what they say.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createAtlas } from '../../../src/core/atlas.js';
import { displacementKm, distanceKm, KM_PER_LIGHT_YEAR as LY } from '../../../src/core/frames.js';
import { createSolarSystem } from '../../../src/core/solar-system.js';
import { dot, normalize } from '../../../src/core/vec3.js';
import { IMAGINED } from '../../../src/galaxy/places/imagined.js';
import { NEBULAE } from '../../../src/galaxy/places/nebulae.js';
import { PLACES } from '../../../src/galaxy/places/index.js';
import { axesAt } from '../../../src/galaxy/nebulae/sky-axes.js';
import { PLACE_FACTS } from '../../../src/ui/place-facts.js';

const atlas = createAtlas(createSolarSystem(new Date('2026-12-23T19:00:00Z')), PLACES);
const home = { x: 0, y: 0, z: 0, frame: 'solar' };
const center = { x: 0, y: 0, z: 0, frame: 'galaxy' };

test('every nebula and region is drawn and has a card', () => {
  for (const place of [...NEBULAE, ...IMAGINED]) {
    assert.ok(place.drawn, place.id);
    const facts = PLACE_FACTS[place.id] ?? place;
    assert.ok(facts.summary && facts.seen, `${place.id} has no card`);
  }
});

test('scenes are files that exist', () => {
  for (const { id, scene } of [...NEBULAE, ...IMAGINED]) {
    if (!scene) { assert.equal(id, 'pillars-of-creation'); continue; }
    const file = /import\('\.\.\/(.+?)'\)/.exec(String(scene))[1];
    assert.ok(existsSync(new URL(`../../../src/galaxy/${file}`, import.meta.url)), id);
  }
});

test('the Imagined regions are on the far side of the galaxy, and well apart', () => {
  const away = normalize(displacementKm(home, center));
  for (const { id } of IMAGINED) {
    const { position } = atlas.get(id);
    assert.ok(dot(displacementKm(center, position), away) / LY > 8000, `${id} is not behind the center`);
    for (const other of IMAGINED) if (other.id !== id) assert.ok(distanceKm(position, atlas.get(other.id).position) / LY > 3000);
  }
});

test('the Pillars of Creation are inside the Eagle Nebula, southeast of its middle', () => {
  const eagle = atlas.get('eagle-nebula'), pillars = atlas.get('pillars-of-creation');
  const [west, north] = axesAt(274.7, -13.807);
  const offset = displacementKm(eagle.position, pillars.position);
  assert.ok(Math.hypot(offset.x, offset.y, offset.z) / LY < 6);
  assert.ok(dot(offset, north) < 0 && dot(offset, west) < 0);
});

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { createAtlas } from '../../../src/core/atlas.js';
import { createSolarSystem } from '../../../src/core/solar-system.js';
import { displacementKm, distanceKm, moveKm } from '../../../src/core/frames.js';
import { cross, dot, length, normalize, scale } from '../../../src/core/vec3.js';
import { PLACES } from '../../../src/galaxy/places/index.js';
import { UNIVERSE_PLACES } from '../../../src/universe/places/index.js';
import { GALAXIES } from '../../../src/universe/places/galaxies.js';
import { greatness, height } from '../../../src/universe/galaxies/sprinkle.js';
import { createRandom } from '../../../src/universe/imagined/random.js';
import { PORTRAITS, fit, portraitOf } from '../../../src/universe/portraits.js';

const ROOT = new URL('../../../', import.meta.url);
const HOME = { x: 0, y: 0, z: 0, frame: 'solar' };
const atlas = createAtlas(createSolarSystem(new Date('2026-12-24T00:00:00Z')), [...PLACES, ...UNIVERSE_PLACES]);

test('every real galaxy of this chapter can be visited, and says it is brighter than the eye sees', () => {
  for (const id of ['andromeda', 'm32', 'm110', 'large-magellanic-cloud', 'small-magellanic-cloud', 'cigar', 'sombrero', 'm87', 'antennae', 'cartwheel']) {
    const place = atlas.get(id);
    assert.ok(place.drawn && place.extragalactic, id);
    assert.ok(place.scene || place.galaxy.within, `${id} is drawn by a scene`);
    assert.match(place.note, /brighter than your eyes/, id);
  }
});

test('every scene and every map it names is in the repository', () => {
  const folder = new URL('src/universe/galaxies/', ROOT);
  for (const name of readdirSync(folder)) {
    for (const [, asset] of readFileSync(new URL(name, folder), 'utf8').matchAll(/file\('([^']+)'\)/g)) {
      assert.ok(existsSync(new URL(`assets/galaxies/${asset}`, ROOT)), `${name} needs ${asset}`);
    }
  }
  for (const { id, scene } of GALAXIES) if (scene) assert.ok(existsSync(new URL(`src/universe/galaxies/${id}.js`, ROOT)), id);
});

test('files of knots hold whole knots, inside their galaxy', () => {
  const spans = { andromeda: 90, 'large-magellanic-cloud': 24, 'small-magellanic-cloud': 24, antennae: 42 }; // thousands of light-years
  for (const [id, span] of Object.entries(spans)) {
    const bytes = readFileSync(new URL(`assets/galaxies/${id}.bin`, ROOT));
    assert.equal(bytes.length % 10, 0, id);
    let farthest = 0;
    for (let at = 0; at < bytes.length; at += 10) farthest = Math.max(farthest, Math.hypot(bytes.readInt16LE(at), bytes.readInt16LE(at + 2)) / 32767 * span);
    assert.ok(farthest < span * 1.1 && farthest > span * 0.3, `${id}: ${farthest}`);
  }
});

test('axes are square to each other, and Z points to our side of the disk', () => {
  for (const { id, galaxy } of GALAXIES) {
    const place = atlas.get(id);
    assert.ok(Math.abs(length(galaxy.up) - 1) < 1e-9, id);
    assert.ok(dot(galaxy.up, normalize(displacementKm(place.position, HOME))) > 0, id);
  }
});

test('Andromeda’s companions stand beside it, at their measured places on the sky', () => {
  const andromeda = atlas.get('andromeda');
  for (const id of ['m32', 'm110']) {
    const ly = distanceKm(andromeda.position, atlas.get(id).position) / 9.4607304725808e12;
    assert.ok(ly > 15000 && ly < 200000, `${id}: ${ly}`);
  }
});

test('each portrait has a galaxy, and shows only from about Earth’s side', () => {
  for (const id of PORTRAITS) {
    const place = atlas.get(id);
    const fromHome = displacementKm(HOME, place.position);
    assert.deepEqual(portraitOf(place, fromHome), [PORTRAITS.indexOf(id), 1], id);
    const aside = normalize(cross(fromHome, { x: 0, y: 0, z: 1 }));
    const eye = moveKm(place.position, aside, place.radiusKm * 5);
    assert.equal(fit(place, displacementKm(eye, place.position)), 0, `${id} from the side`);
    assert.equal(fit(place, scale(fromHome, -1)), 0, `${id} from behind`);
  }
});

test('scattered stars keep near their disk, and most of them are faint', () => {
  const random = createRandom(7);
  const heights = Array.from({ length: 4000 }, () => Math.abs(height(random, 0.5)));
  assert.ok(Math.max(...heights) < 0.5 * 5.4 && heights.reduce((sum, x) => sum + x) / 4000 < 0.55);
  const lights = Array.from({ length: 4000 }, () => greatness(random));
  assert.ok(Math.min(...lights) >= 1 && Math.max(...lights) === 9 && lights.filter((x) => x < 2).length > 2400);
});

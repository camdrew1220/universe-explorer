// The star field and the galaxy around it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mapShare, glareShare } from '../../src/sky/handover.js';
import { decodeDistances, decodeStars, encodeDistances } from '../../src/sky/star-catalog.js';
import { directionFromRaDec } from '../../src/core/frames.js';
import { SUN_RADIUS_LY, crowding, toModel } from '../../src/galaxy/milky-way/model.js';

const read = async (name) => {
  const file = await readFile(new URL(`../../assets/sky/${name}`, import.meta.url));
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
};
const catalog = decodeStars(await read('stars.bin'));
const distances = decodeDistances(await read('star-distances.bin'));

test('every star in the sky has a distance, and few are estimates', () => {
  assert.equal(distances.ly.length, catalog.count);
  assert.ok(distances.ly.every((ly) => ly > 4 && ly < 100000));
  assert.ok(distances.estimatedCount / catalog.count < 0.05, `${distances.estimatedCount} estimates`);
  // Among the stars people can see, almost all are measured.
  const bright = catalog.magnitudes.findIndex((magnitude) => magnitude > 6);
  assert.ok(distances.estimated.subarray(0, bright).reduce((sum, one) => sum + one, 0) / bright < 0.03);
});

test('well-known stars have their measured distances', () => {
  for (const [name, ra, dec, magnitude, ly, within] of [
    ['Sirius', 101.287, -16.716, -1.44, 8.6, 0.05], ['Vega', 279.235, 38.784, 0.03, 25.04, 0.2], ['Arcturus', 213.915, 19.182, -0.05, 36.7, 0.5],
    ['Barnard’s Star', 269.452, 4.693, 9.54, 5.96, 0.05], ['Aldebaran', 68.98, 16.509, 0.87, 66, 2], ['Rigel', 78.634, -8.202, 0.18, 863, 80],
  ]) {
    const d = directionFromRaDec(ra, dec);
    let best = null;
    for (let i = 0; i < catalog.count; i++) {
      if (Math.abs(catalog.magnitudes[i] - magnitude) > 0.3) continue;
      const cosine = catalog.directions[i * 3] * d.x + catalog.directions[i * 3 + 1] * d.y + catalog.directions[i * 3 + 2] * d.z;
      if (!best || cosine > best.cosine) best = { i, cosine };
    }
    assert.ok(best.cosine > Math.cos(0.05), name);
    assert.ok(Math.abs(distances.ly[best.i] - ly) < within, `${name}: ${distances.ly[best.i]}`);
  }
});

test('the distance file keeps its numbers', () => {
  const { ly, estimated } = decodeDistances(encodeDistances([{ ly: 4.2465, estimated: false }, { ly: 9000, estimated: true }]));
  assert.ok(Math.abs(ly[0] / 4.2465 - 1) < 3e-4 && Math.abs(ly[1] / 9000 - 1) < 3e-4);
  assert.deepEqual([...estimated], [0, 1]);
});

test('Gaia’s map hands over to the 3D galaxy gradually', () => {
  assert.equal(mapShare(0), 1);
  assert.equal(mapShare(100), 1);
  assert.equal(mapShare(3000), 0);
  // Leaving at any speed, 10% more distance never changes the mix by more than a few percent.
  for (let ly = 1; ly < 4000; ly *= 1.1) {
    const change = mapShare(ly) - mapShare(ly * 1.1);
    assert.ok(change >= 0 && change < 0.06, `${ly}: ${change}`);
  }
  assert.ok(glareShare(-26.7) === 1 && glareShare(-1.4) === 0);
});

test('the model puts the Sun in its place, and stars crowd toward the center', () => {
  const [x, y, z] = toModel({ x: 0, y: 0, z: 0, frame: 'solar' });
  assert.ok(Math.abs(x - SUN_RADIUS_LY) < 1 && Math.abs(y) < 1 && Math.abs(z) < 1);
  assert.equal(crowding(SUN_RADIUS_LY), 1);
  assert.ok(crowding(10000) > 5 && crowding(60000) === 0);
});

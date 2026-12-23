// The named stars, their planets, and the two real clusters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KM_PER_LIGHT_YEAR as LY, directionFromRaDec, moveKm } from '../../../src/core/frames.js';
import { dot, length, normalize } from '../../../src/core/vec3.js';
import { decodeOmega, decodePleiades, plummerDepth, plummerRadius } from '../../../src/galaxy/stars/clusters.js';
import { PLANET_LOOKS } from '../../../src/galaxy/stars/planet-looks.js';
import { SUN_LOOKS } from '../../../src/galaxy/stars/sun-looks.js';
import { GLOBULARS } from '../../../src/galaxy/milky-way/globulars.js';
import { toModel } from '../../../src/galaxy/milky-way/model.js';
import { STARS } from '../../../src/galaxy/places/stars.js';

const read = (name) => {
  const { buffer, byteOffset, byteLength } = readFileSync(new URL(`../../../assets/stars/${name}`, import.meta.url));
  return buffer.slice(byteOffset, byteOffset + byteLength);
};
const place = (id) => STARS.find((record) => record.id === id);
const near = (value, wanted, within, what) => assert.ok(Math.abs(value - wanted) <= within, `${what}: ${value}, not ${wanted}`);
const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];

test('every named star and planet is drawn with a look of its own', () => {
  const ids = (kind) => STARS.filter((record) => record.kind === kind).map(({ id }) => id).sort();
  assert.deepEqual(Object.keys(SUN_LOOKS).sort(), ids('star'));
  assert.deepEqual(Object.keys(PLANET_LOOKS).sort(), ids('planet'));
  assert.ok(STARS.every(({ drawn }) => drawn));
  assert.ok(STARS.filter(({ kind }) => kind === 'planet').every(({ label }) => label === 'imagined'));
});

test('size, temperature and brightness of each star agree with each other', () => {
  // L = R^2 T^4, compared with the Sun. Vega is flat, so its middle is cooler than its poles.
  for (const { id, radiusKm, star } of STARS.filter(({ kind }) => kind === 'star')) {
    const expected = (radiusKm / 695700) ** 2 * (star.kelvin / 5772) ** 4;
    assert.ok(expected / star.luminosity > 0.7 && expected / star.luminosity < 1.4, `${id}: ${expected} and ${star.luminosity}`);
  }
});

test('the Pleiades are the real ones', () => {
  const stars = decodePleiades(read('pleiades.bin'));
  assert.equal(stars.length, 1131);
  assert.ok(stars.every(({ x, y, z, magnitude }) => Math.hypot(x, y, z) < 60 && magnitude > 2.5 && magnitude < 19.5));
  assert.ok(median(stars.map(({ x, y, z }) => Math.hypot(x, y, z))) < 20);
  // Alcyone is the brightest, and Atlas and Electra lie on either side of it on Earth's sky.
  const { ra, dec, ly } = place('pleiades').at;
  const away = directionFromRaDec(ra, dec);
  const seen = stars.map((star) => ({ ...star, toward: normalize({ x: away.x * ly + star.x, y: away.y * ly + star.y, z: away.z * ly + star.z }) }));
  for (const [name, starRa, starDec, magnitude] of [['Alcyone', 56.871, 24.105, 2.87], ['Atlas', 57.291, 24.053, 3.63], ['Electra', 56.219, 24.113, 3.7]]) {
    const wanted = directionFromRaDec(starRa, starDec);
    const found = seen.filter(({ toward }) => dot(toward, wanted) > Math.cos((0.02 * Math.PI) / 180)).sort((a, b) => a.magnitude - b.magnitude)[0];
    assert.ok(found, name);
    near(found.magnitude, magnitude, 0.15, name);
  }
});

test('Omega Centauri is as wide on the sky as the real one', () => {
  const stars = decodeOmega(read('omega-centauri.bin'));
  assert.equal(stars.length, 17557);
  // Even on every side, and most within a third of a degree.
  near(median(stars.map(({ east }) => east)), 0, 4, 'middle, east');
  near(median(stars.map(({ north }) => north)), 0, 4, 'middle, north');
  const degrees = (Math.atan(median(stars.map(({ east, north }) => Math.hypot(east, north))) / place('omega-centauri').at.ly) * 180) / Math.PI;
  assert.ok(degrees > 0.08 && degrees < 0.33, `${degrees} degrees`);
});

test('depths filled into a cluster follow its shape', () => {
  assert.ok(Math.abs(plummerDepth(0.5, 10, 27)) < 1e-9);
  for (const share of [0.05, 0.3, 0.8]) near(plummerDepth(share, 10, 27), -plummerDepth(1 - share, 10, 27), 1e-6, 'both sides');
  for (let share = 0.01; share < 0.98; share += 0.01) assert.ok(plummerDepth(share + 0.01, 10, 27) > plummerDepth(share, 10, 27));
  // Along a line of sight the density is (1 + (s/b)^2)^-2.5, so this share lies nearer than one b.
  const integral = (to) => { let sum = 0; for (let s = -50; s < to; s += 0.001) sum += (1 + s * s) ** -2.5 * 0.001; return sum; };
  near(plummerDepth(integral(1) / integral(50), 0, 1), 1, 0.01, 'one size deep');
  near(plummerRadius(0.5, 1), 1.305, 0.001, 'half of the stars');
});

test('the globular clusters swarm around the center of the galaxy', () => {
  assert.equal(GLOBULARS.length, 160);
  assert.equal(new Set(GLOBULARS.map(([name]) => name)).size, 160);
  const home = { x: 0, y: 0, z: 0, frame: 'solar' };
  const places = GLOBULARS.map(([, ra, dec, ly]) => toModel(moveKm(home, directionFromRaDec(ra, dec), ly * LY)));
  // Fewer are known behind the center, where dust hides them, so the middle leans toward the Sun.
  for (const [axis, within] of [[0, 3500], [1, 1000], [2, 1000]]) near(median(places.map((spot) => spot[axis])), 0, within, `middle, axis ${axis}`);
});

test('autopilot arrives at Omega Centauri with the galaxy behind it', () => {
  const { at, arriveFrom } = place('omega-centauri');
  const [x, y, z] = toModel(moveKm({ x: 0, y: 0, z: 0, frame: 'solar' }, directionFromRaDec(at.ra, at.dec), at.ly * LY));
  const [ox, oy, oz] = [0, 0, 0].map((zero, i) => toModel(moveKm(moveKm({ x: 0, y: 0, z: 0, frame: 'solar' }, directionFromRaDec(at.ra, at.dec), at.ly * LY), arriveFrom, 1000 * LY))[i] - [x, y, z][i]);
  const outward = (x * ox + y * oy + z * oz) / (Math.hypot(x, y, z) * 1000);
  near(length(arriveFrom), 1, 1e-9, 'direction');
  assert.ok(outward > 0.9, `${outward}`);
});

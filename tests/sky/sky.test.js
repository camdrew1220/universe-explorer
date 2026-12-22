import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { directionFromRaDec } from '../../src/core/frames.js';
import { vec } from '../../src/core/vec3.js';
import { decodeStars, encodeStars, starColor, starTemperature } from '../../src/sky/star-catalog.js';
import { angleBetween, coveredShare, litSkyShare, sunVisibility } from '../../src/sky/sun-visibility.js';

const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not within ${tolerance} of ${expected}`);

const file = readFileSync(new URL('../../assets/sky/stars.bin', import.meta.url));
const stars = decodeStars(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));

test('famous stars are in their measured places, brightest first', () => {
  // Right ascension, declination (J2000 degrees) and visual magnitude.
  const known = [
    ['Sirius', 101.287, -16.716, -1.44], ['Vega', 279.235, 38.784, 0.03], ['Rigel', 78.634, -8.202, 0.18],
    ['Betelgeuse', 88.793, 7.407, 0.45], ['Polaris', 37.955, 89.264, 1.97], ['Antares', 247.352, -26.432, 1.06],
  ];
  for (const [name, ra, dec, magnitude] of known) {
    const direction = directionFromRaDec(ra, dec);
    let best = { angle: Infinity };
    for (let i = 0; i < 200; i++) {
      const angle = angleBetween(direction, vec(...stars.directions.subarray(i * 3, i * 3 + 3)));
      if (angle < best.angle) best = { angle, i };
    }
    assert.ok(best.angle < (0.02 * Math.PI) / 180, `${name} is off by more than 0.02 degrees`);
    near(stars.magnitudes[best.i], magnitude, 0.12);
  }
  for (let i = 1; i < stars.count; i++) assert.ok(stars.magnitudes[i] >= stars.magnitudes[i - 1]);
  assert.ok(stars.count > 118000);
});

test('the star file keeps what is put in it', () => {
  const { count, directions, magnitudes } = decodeStars(encodeStars([
    { direction: vec(0.6, -0.8, 0), magnitude: 2.5, colorIndex: 0.65 },
  ]));
  assert.equal(count, 1);
  near(directions[0], 0.6, 1e-4);
  near(directions[1], -0.8, 1e-4);
  near(magnitudes[0], 2.5, 0.04);
});

test('star colors run from blue to orange', () => {
  near(starTemperature(0.65), 5780, 60); // like the Sun
  const [hotRed, , hotBlue] = starColor(-0.2);
  const [coolRed, , coolBlue] = starColor(1.6);
  assert.ok(hotBlue > hotRed && coolRed > coolBlue);
});

test('the Sun is hidden by a planet in front of it, but not by one behind it', () => {
  const sun = { relative: vec(1.5e8, 0, 0), radiusKm: 695700 };
  const earth = (x, y) => ({ relative: vec(x, y, 0), radiusKm: 6378 });
  assert.equal(sunVisibility(sun, []), 1);
  assert.equal(sunVisibility(sun, [earth(20000, 0)]), 0);
  assert.equal(sunVisibility(sun, [earth(20000, 20000)]), 1);
  assert.equal(sunVisibility(sun, [earth(2e8, 0)]), 1);
  assert.equal(sunVisibility(sun, [earth(-20000, 0)]), 1);
  const edge = sunVisibility(sun, [earth(20000 * Math.cos(0.3246), 20000 * Math.sin(0.3246))]);
  assert.ok(edge > 0.3 && edge < 0.7, `half set at the edge, got ${edge}`);
});

test('covered share of a disk', () => {
  near(coveredShare(1, 1, 0), 1, 1e-12);
  near(coveredShare(2, 1, 0), 0.25, 1e-12);
  near(coveredShare(1, 1000, 1000), 0.5, 1e-3);
  near(coveredShare(1, 1, 1.999999), 0, 1e-6);
});

test('a full planet fills more of the eye with light than a new one', () => {
  const planet = vec(20000, 0, 0);
  const full = litSkyShare(planet, 6378, vec(-1.5e8, 0, 0));
  const dark = litSkyShare(planet, 6378, vec(1.5e8, 0, 0));
  assert.ok(full > 0.02 && full < 0.03);
  near(dark, 0, 1e-6);
});

test('the Milky Way maps for every quality level are in the repository', () => {
  for (const name of ['light-4k', 'light-8k', 'color-1k']) {
    assert.ok(existsSync(new URL(`../../assets/sky/milky-way-${name}.jpg`, import.meta.url)), name);
  }
});

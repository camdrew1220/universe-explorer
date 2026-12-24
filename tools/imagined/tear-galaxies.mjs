// Works out the collision behind the Tempest and keeps every particle in assets/imagined/tempest.bin.
// Usage: node tools/imagined/tear-galaxies.mjs
//
// The file: a number of particles (4 bytes), then the third galaxy's heart (3 numbers of 4 bytes), then for all
// particles x, y, z (2 bytes each, in units of 0.02 thousand light-years), then a byte each: which galaxy it
// came from (lowest 2 bits), whether it is gas (the next bit) and how far from its middle it was (the rest, 0 to 31). In random order, so any first part is a fair sample.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRandom } from '../../src/universe/imagined/random.js';
import { tear } from './tear.mjs';

const COUNT = 240000;
const UNIT = 0.02;

const disk = { core: 3, edge: 69.92, disk: 52, scale: 13 };
/** Picked from some hundred tries: two galaxies meet and become one, and a third is torn in passing. */
const setup = {
  years: 435, step: 0.5, drag: 0.0165,
  galaxies: [
    { ...disk, speed: 0.85, at: [-85, -43.695, 0], going: [0.4558, 0, 0], tilt: -1.96, turn: 238.15, share: 0.38 },
    { ...disk, speed: 0.8, disk: 48, at: [85, 43.695, 0], going: [-0.4558, 0, 0], tilt: -21.03, turn: 23.39, share: 0.34 },
    { ...disk, speed: 0.7, disk: 46, scale: 12, at: [136.52, -101.02, -26.93], going: [-0.5908, 0.5521, 0.2827], tilt: 66.05, turn: 36.38, share: 0.28 },
  ],
};

const { hearts, stars, from, born, cloud } = tear(setup, COUNT);
const order = Uint32Array.from({ length: COUNT }, (_, i) => i);
const random = createRandom(11);
for (let i = COUNT - 1; i > 0; i--) {
  const j = Math.floor(random() * (i + 1));
  [order[i], order[j]] = [order[j], order[i]];
}
const reach = 32000 * UNIT;
const kept = order.filter((i) => [0, 1, 2].every((k) => Math.abs(stars[i * 3 + k]) < reach));
const file = Buffer.alloc(16 + kept.length * 7);
file.writeUInt32LE(kept.length, 0);
hearts[2].forEach((x, k) => file.writeFloatLE(x, 4 + 4 * k));
kept.forEach((i, n) => {
  for (let k = 0; k < 3; k++) file.writeInt16LE(Math.round(stars[i * 3 + k] / UNIT), 16 + n * 6 + k * 2);
  file[16 + kept.length * 6 + n] = from[i] | (cloud[i] << 2) | (Math.min(31, Math.floor(born[i] * 32)) << 3);
});
mkdirSync(new URL('../../assets/imagined/', import.meta.url), { recursive: true });
writeFileSync(new URL('../../assets/imagined/tempest.bin', import.meta.url), file);
console.log(`${kept.length} particles. Hearts:`, hearts.map((at) => at.map((x) => x.toFixed(1)).join(', ')).join(' | '));

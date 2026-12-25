// The three Imagined galaxies: where they are, the collision behind the Tempest, and the lines of the Drifter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAtlas } from '../../../src/core/atlas.js';
import { KM_PER_LIGHT_YEAR, distanceKm } from '../../../src/core/frames.js';
import { PLACES } from '../../../src/galaxy/places/index.js';
import { UNIVERSE_PLACES } from '../../../src/universe/places/index.js';
import { createSolarSystem } from '../../../src/core/solar-system.js';
import { dot, length } from '../../../src/core/vec3.js';
import { JET, jetAt, jets } from '../../../src/universe/imagined/jets.js';
import { BELL, strands } from '../../../src/universe/imagined/strands.js';
import { readSwarm } from '../../../src/universe/imagined/swarm.js';
import { APART, DRIFTER_AXES, HEARTH_AXES, TEMPEST_AXES } from '../../../src/universe/imagined/views.js';
import { IMAGINED_GALAXIES } from '../../../src/universe/places/imagined.js';
import { tear } from '../../../tools/imagined/tear.mjs';

const atlas = createAtlas(createSolarSystem(new Date('2026-12-24T00:00:00Z')), [...PLACES, ...UNIVERSE_PLACES]);
const home = { x: 0, y: 0, z: 0, frame: 'solar' };
const file = readFileSync(new URL('../../../assets/imagined/tempest.bin', import.meta.url));
const swarm = readSwarm(file.buffer.slice(file.byteOffset, file.byteOffset + file.length));

test('three galaxies, each with a second viewpoint inside it, all Imagined and farther than 5 billion light-years', () => {
  const galaxies = IMAGINED_GALAXIES.filter(({ kind }) => kind === 'galaxy');
  assert.deepEqual(galaxies.map(({ id }) => id).sort(), ['hearth', 'pale-drifter', 'tempest']);
  for (const place of IMAGINED_GALAXIES) {
    assert.equal(place.label, 'imagined', place.id);
    assert.ok(place.summary && place.seen && /Made up/.test(place.note), `${place.id} says what is made up and what is real`);
    assert.ok(distanceKm(home, atlas.get(place.id).position) / KM_PER_LIGHT_YEAR > 5e9, place.id);
  }
  for (const { id, at } of IMAGINED_GALAXIES.filter(({ kind }) => kind === 'region')) {
    const host = atlas.get(at.near);
    assert.ok(distanceKm(atlas.get(id).position, host.position) < host.radiusKm, `${id} is inside ${host.name}`);
  }
});

test('the axes of each galaxy are at right angles', () => {
  for (const axes of [DRIFTER_AXES, TEMPEST_AXES, HEARTH_AXES]) {
    for (const [i, a] of axes.entries()) for (const [j, b] of axes.entries()) assert.ok(Math.abs(dot(a, b) - (i === j ? 1 : 0)) < 1e-12);
  }
});

test('the collision is stored whole, with tails far longer than the galaxies were wide', () => {
  assert.ok(swarm.count > 200000);
  assert.equal(file.length, 16 + swarm.count * 7);
  const gas = swarm.gas.reduce((sum, x) => sum + x, 0) / swarm.count;
  assert.ok(gas > 0.3 && gas < 0.7, `${gas} of it is gas`);
  const farthest = [0, 0, 0];
  for (let i = 0; i < swarm.count; i++) {
    const far = Math.hypot(swarm.positions[i * 3], swarm.positions[i * 3 + 1], swarm.positions[i * 3 + 2]);
    farthest[swarm.from[i]] = Math.max(farthest[swarm.from[i]], far);
  }
  assert.ok(Math.max(...farthest) > 200, `${farthest}`);
});

test('a galaxy left alone keeps its shape in the simulation, and the same seed gives the same result', () => {
  const alone = { years: 200, step: 0.5, drag: 0, galaxies: [{ at: [0, 0, 0], going: [0, 0, 0], speed: 0.8, core: 3, edge: 70, disk: 50, scale: 13, tilt: 20, turn: 30, share: 1 }] };
  // Its middle counts as two hearts, so give it a far, weightless neighbor.
  alone.galaxies.push({ ...alone.galaxies[0], at: [5000, 0, 0], speed: 1e-6, share: 0 });
  alone.galaxies[0].share = 0.999;
  const [a, b] = [tear(alone, 1000), tear(alone, 1000)];
  assert.deepEqual(a.stars, b.stars);
  for (let i = 0; i < 990; i++) {
    const far = Math.hypot(a.stars[i * 3], a.stars[i * 3 + 1], a.stars[i * 3 + 2]);
    assert.ok(Math.abs(far - a.born[i] * 50) < 12, `particle ${i} went from ${a.born[i] * 50} to ${far}`);
  }
});

test('the two jets wind around the axis on opposite sides, and start from the black holes', () => {
  for (const high of [0, 5, 40, JET.reach]) {
    const [a, b] = [jetAt(0, 1, high), jetAt(1, 1, high)];
    assert.ok(Math.abs(a[0] + b[0]) < 1e-9 && Math.abs(a[1] + b[1]) < 1e-9);
    assert.equal(a[2], high);
    assert.equal(jetAt(0, -1, high)[2], -high);
  }
  assert.ok(Math.hypot(...jetAt(0, 1, 0)) < 0.02);
  // Two black holes of a billion Suns each: the time of one turn, and so how far the gas gets in it at nearly the speed of light.
  const [G, sun, ly] = [6.6743e-11, 1.98847e30, 9.4607e15];
  const years = (2 * Math.PI * Math.sqrt((2 * APART * ly) ** 3 / (G * 2e9 * sun))) / 3.15576e7;
  assert.ok(years > 18000 && years < 23000, `${years} years`);
  assert.ok(JET.pitch * 1000 < years && JET.pitch * 1000 > 0.6 * years, 'no jet is faster than light');
});

test('the tentacles hang from the rim, fork like roots, and never jump', () => {
  const all = strands();
  assert.ok(all.length > 60);
  assert.equal(JSON.stringify(strands()), JSON.stringify(all));
  assert.ok(all.filter(({ arm }) => !arm).length > 50);
  for (const { points } of all) {
    for (let i = 1; i < points.length; i++) {
      assert.ok(points[i][2] < points[i - 1][2]);
      assert.ok(length({ x: points[i][0] - points[i - 1][0], y: points[i][1] - points[i - 1][1], z: points[i][2] - points[i - 1][2] }) < 8);
    }
    assert.ok(points[0][2] <= BELL.middle + 41);
  }
});

test('the jets start at the hearts, bend, and stay thin next to the galaxies', () => {
  const dots = [];
  jets({ add: (at, color, size, light) => dots.push({ at, size, light }) });
  assert.ok(dots.length > 5000 && dots.length < 40000, `${dots.length} dots`);
  assert.ok(dots.every(({ at, size, light }) => [...at, size, light].every(Number.isFinite) && size > 0 && light >= 0));
  assert.ok(Math.max(...dots.map(({ at }) => Math.abs(at[2]))) < JET.reach * 1.6);
  const brightest = dots.reduce((best, one) => (one.light > best.light ? one : best));
  assert.ok(length({ x: brightest.at[0], y: brightest.at[1], z: brightest.at[2] }) < 30, 'brightest near the hearts');
});

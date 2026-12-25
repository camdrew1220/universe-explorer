// The galaxies in assets/universe/, which of them can be seen, and the records in src/universe/places/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLACE_KINDS, TRUTH_LABELS, createAtlas } from '../../src/core/atlas.js';
import { directionFromRaDec, distanceKm, moveKm, toFrame } from '../../src/core/frames.js';
import { viewingDistanceKm } from '../../src/core/navigation.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { add, dot, length, scale } from '../../src/core/vec3.js';
import { blockRect } from '../../src/engine/block-rect.js';
import { bestSpot } from '../../src/flight/arrival.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { WEB_BLOCK_MPC, decodeCatalog, decodeSky, decodeSurvey, decodeWeb } from '../../src/universe/catalog.js';
import { lookAround, makeList, modulus, radiusByte, radiusOf, sortIntoCells } from '../../src/universe/census.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';
import { diskAxes } from '../../src/universe/tilt.js';

const read = (name) => {
  const file = readFileSync(new URL(`../../assets/universe/${name}.bin`, import.meta.url));
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
};
const finish = (generator) => {
  for (;;) {
    const { value, done } = generator.next();
    if (done) return value;
  }
};
const atlas = createAtlas(createSolarSystem(new Date('2026-12-23T19:00:00Z')), [...PLACES, ...UNIVERSE_PLACES]);
const beyond = atlas.places.filter(({ extragalactic }) => extragalactic);
const [catalog, survey, web] = [decodeCatalog(read('catalog')), finish(decodeSurvey(read('survey'))), finish(decodeWeb(read('web')))];
const sky = decodeSky(read('sky'));
const sorted = [finish(sortIntoCells(catalog)), finish(sortIntoCells(survey)), finish(sortIntoCells(web, WEB_BLOCK_MPC))];
const look = (eye, limit, reach = 10) => finish(lookAround(makeList(200000), sorted, { eye, reach, limit, limitToward: sky.limitToward }));

test('every galaxy with a record of its own follows the format in CLAUDE.md', () => {
  assert.ok(beyond.length);
  for (const place of beyond) {
    assert.match(place.id, /^[a-z0-9-]+$/);
    assert.ok(PLACE_KINDS.includes(place.kind) && TRUTH_LABELS.includes(place.label), place.id);
    assert.ok(place.name && place.note && ['galaxies', 'imagined', 'edge'].includes(place.group), place.id);
    assert.ok(place.group === 'edge' || viewingDistanceKm(place) > place.radiusKm, `${place.id}: seen from inside`);
    if (place.group === 'imagined') assert.equal(place.label, 'imagined', place.id);
    if (place.kind !== 'galaxy') continue;
    const { magnitude, redness, up, luck, shapeless } = place.galaxy; // how it looks from far away
    assert.ok(magnitude < -10 && magnitude > -26 && redness >= 0 && redness <= 1 && (shapeless === true ? luck === undefined : luck >= 0 && luck <= 1), place.id);
    assert.ok(Math.abs(length(up) - 1) < 1e-6, place.id);
  }
});

test('a real galaxy is first seen from Earth’s side, turned as in photographs', () => {
  const andromeda = atlas.get('andromeda');
  const spot = bestSpot(atlas.get('earth').position, andromeda, atlas);
  const home = atlas.get('sun').position;
  assert.ok(distanceKm(spot, home) < distanceKm(andromeda.position, home) - 0.99 * viewingDistanceKm(andromeda));
});

test('a meter is still a meter beside another galaxy', () => {
  for (const place of beyond) {
    const near = atlas.rehome(moveKm(place.position, { x: 0.6, y: 0.8, z: 0 }, place.radiusKm * 3));
    const far = atlas.rehome(moveKm(near, { x: 0, y: 0, z: 1 }, 1e6));
    const gap = distanceKm(far, moveKm(far, { x: 0, y: 0, z: 1 }, 0.001));
    assert.ok(Math.abs(gap - 0.001) < 5e-5, `${place.id}: ${gap}`);
  }
});

test('the catalogs are complete and where astronomers measured them', () => {
  assert.equal(catalog.count, 9950);
  assert.equal(survey.count, 347614);
  assert.equal(web.count, 193028);
  for (const herd of [catalog, survey, web]) {
    for (const column of [herd.x, herd.y, herd.z, herd.magnitude, herd.radius]) assert.ok(column.every(Number.isFinite));
  }
  // The Virgo cluster: a crowd 54 million light-years away, the nearest there is.
  const toward = directionFromRaDec(187.7, 12.4);
  let crowd = 0;
  for (let i = 0; i < catalog.count; i++) {
    const far = Math.hypot(catalog.x[i], catalog.y[i], catalog.z[i]);
    if (far > 13 && far < 21 && (catalog.x[i] * toward.x + catalog.y[i] * toward.y + catalog.z[i] * toward.z) / far > Math.cos(0.12)) crowd += 1;
  }
  assert.ok(crowd > 60, `${crowd} galaxies in Virgo`);
});

test('no galaxy is drawn twice: those with a record are not in the catalogs', () => {
  for (const place of beyond) {
    const at = toFrame(place.position, 'universe');
    const own = place.radiusKm / 3.0857e19;
    for (const herd of [catalog, survey]) {
      for (let i = 0; i < herd.count; i++) assert.ok(Math.hypot(herd.x[i] - at.x, herd.y[i] - at.y, herd.z[i] - at.z) > own, `${place.id} and number ${i}`);
    }
  }
});

test('looking around finds every galaxy bright enough, and again after moving a little', () => {
  for (const [eye, limit] of [[[0, 0, 0], 12.4], [[3, -4, 2], 13], [[300, 120, -250], 13], [[9000, -4000, 5000], 13]]) {
    const list = look(eye, limit);
    assert.ok(list.count > 200 && list.count < list.room, `${eye}: ${list.count}`);
    // From any point it holds for, everything that can be seen there is in it. So replacing it shows nothing new.
    const moved = [eye[0] + 5, eye[1] - 5, eye[2] + 4];
    const known = new Set();
    for (let n = 0; n < list.count; n++) known.add([0, 1, 2].map((k) => (list.position[n * 3 + k] + eye[k]).toFixed(1)).join());
    const next = look(moved, limit, 0);
    let missing = 0;
    for (let n = 0; n < next.count; n++) if (!known.has([0, 1, 2].map((k) => (next.position[n * 3 + k] + moved[k]).toFixed(1)).join())) missing += 1;
    assert.ok(missing <= next.count * 0.02, `${missing} of ${next.count} would appear at ${eye}`); // some are only rounded differently
  }
});

test('Modeled galaxies are never where a survey would have seen one from Earth', () => {
  const list = look([0, 0, 0], 13, 0);
  let modeled = 0;
  for (let n = 0; n < list.count; n++) {
    if (!list.look[n * 4 + 3]) continue;
    const [x, y, z] = [0, 1, 2].map((k) => list.position[n * 3 + k]);
    const far = Math.hypot(x, y, z);
    if (13 < sky.limitToward(x / far, y / far, z / far)) modeled += 1;
  }
  assert.equal(modeled, 0);
});

test('sizes and brightness survive their single bytes', () => {
  assert.ok(Math.abs(modulus(10) - 30) < 1e-9);
  for (const mpc of [0.001, 0.016, 0.06]) assert.ok(Math.abs(radiusOf(radiusByte(mpc)) / mpc - 1) < 0.02, `${mpc}`);
});

test('a tilted disk shows the measured tilt from Earth', () => {
  const at = { ra: 10.6847, dec: 41.2687 };
  const [x, y, z] = diskAxes({ ...at, inclination: 77.5, angle: 38, near: 308 });
  const home = scale(directionFromRaDec(at.ra, at.dec), -1);
  assert.ok(Math.abs(dot(z, home) - Math.cos((77.5 * Math.PI) / 180)) < 1e-9); // its axis leans 77.5 degrees from us
  for (const [a, b, wanted] of [[x, x, 1], [y, y, 1], [z, z, 1], [x, y, 0], [y, z, 0], [z, x, 0], [x, home, 0]]) assert.ok(Math.abs(dot(a, b) - wanted) < 1e-9);
  // The northwestern edge is the near one.
  const northwest = add(directionFromRaDec(at.ra - 1, at.dec + 1), home);
  const across = Math.sign(dot(y, northwest));
  assert.ok(dot(scale(y, across), home) > 0.9);
});

test('a galaxy is only worked out where its block is on screen', () => {
  const block = { min: [-1, -1, -1], size: [2, 2, 2] };
  const straight = { turn: [1, 0, 0, 0, 1, 0, 0, 0, 1], spread: [1, 0.5] };
  const seen = blockRect({ ...block, ...straight, eye: [0, 0, 20] });
  assert.ok(seen[0] < 0 && seen[0] > -0.1 && seen[3] > 0.05 && seen[3] < 0.2);
  assert.equal(blockRect({ ...block, ...straight, eye: [0, 0, -20] }), null);
  assert.deepEqual(blockRect({ ...block, ...straight, eye: [0, 0, 0.5] }), [-1, -1, 1, 1]);
});

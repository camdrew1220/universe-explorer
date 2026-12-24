import test from 'node:test';
import assert from 'node:assert/strict';
import { createAtlas } from '../../src/core/atlas.js';
import { distanceKm, moveKm } from '../../src/core/frames.js';
import { directionTo } from '../../src/core/atlas.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { dot, normalize, quatFromAxisAngle, quatLookAlong, rotate, vec } from '../../src/core/vec3.js';
import { FORWARD } from '../../src/flight/handling.js';
import { MOST_POWER, createTelescope, framingPower, pickSight } from '../../src/flight/telescope.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';

const tanHalf = Math.tan((25 * Math.PI) / 180);
const degrees = Math.PI / 180;
const toward = (angle, turn = 0) => normalize({ x: Math.sin(angle * degrees) * Math.cos(turn), y: Math.sin(angle * degrees) * Math.sin(turn), z: -Math.cos(angle * degrees) });
const sight = (id, angle, more = {}) => ({ id, direction: toward(angle), radius: 1e-6, km: 1e12, solid: false, host: null, ...more });

test('it means what is nearest to the middle, and nothing far from it', () => {
  const half = 25 * degrees;
  assert.equal(pickSight([sight('a', 3), sight('b', 1)], FORWARD, half), 'b');
  assert.equal(pickSight([sight('a', 9)], FORWARD, half), null);
  assert.equal(pickSight([sight('wide', 9, { radius: 6 * degrees })], FORWARD, half), 'wide', 'its edge reaches the middle');
});

test('what a world hides cannot be aimed at, and a moon too close to its planet is the planet', () => {
  const half = 25 * degrees;
  const earth = sight('earth', 6, { radius: 12 * degrees, km: 3e4, solid: true });
  assert.equal(pickSight([earth, sight('behind', 0)], FORWARD, half), 'earth');
  const jupiter = sight('jupiter', 1, { solid: true, radius: 1e-4 });
  const io = sight('io', 0.98, { host: 'jupiter', solid: true, km: 9e11 });
  assert.equal(pickSight([jupiter, io], FORWARD, half), 'jupiter');
  assert.equal(pickSight([sight('jupiter', 0.02, { solid: true, radius: 1e-4 }), sight('io', 0, { host: 'jupiter', solid: true })], FORWARD, 0.05 * degrees), 'io', 'through a strong lens they are apart');
});

test('the lens frames large things gently, small ones strongly, and leaves points alone', () => {
  const height = (radius) => Math.tan(radius) * framingPower(radius, tanHalf) / tanHalf;
  assert.ok(Math.abs(height(0.02) - 0.62) < 0.01 && Math.abs(height(0.0005) - 0.62) < 0.01);
  assert.equal(framingPower(1e-5, tanHalf), MOST_POWER);
  assert.ok(framingPower(1e-12, tanHalf) < 50);
  assert.ok(framingPower(1.5, tanHalf) >= 1);
});

const atlas = createAtlas(createSolarSystem(new Date('2026-12-24T22:00:00Z')), [...PLACES, ...UNIVERSE_PLACES].map((place) => ({ ...place, drawn: true })));
/** The parts of the view that it uses, standing beside Earth. */
function setUp() {
  const earth = atlas.get('earth');
  const from = moveKm(earth.position, normalize({ x: 0.2, y: 0.1, z: 1 }), 40000);
  const view = { camera: { orientation: null, fov: 50 }, size: { width: 1600, height: 900 }, cameraPosition: () => from };
  const telescope = createTelescope({ atlas, view });
  const usual = { offset: vec(), orientation: null, fov: 50 };
  const run = (seconds, each = 1 / 60) => {
    for (let t = 0; t < seconds; t += each) Object.assign(view.camera, telescope.apply(each, usual, 10));
  };
  const face = (id, offBy = 0) => {
    const direction = directionTo(from, atlas.get(id).position);
    const orientation = quatLookAlong(rotate(quatFromAxisAngle(normalize({ x: 1, y: 2, z: 0.3 }), offBy * degrees), direction));
    usual.orientation = view.camera.orientation = orientation;
    return () => Math.acos(Math.min(1, dot(rotate(view.camera.orientation, FORWARD), direction)));
  };
  return { view, telescope, usual, run, face, from };
}

test('from Earth it finds and centers every galaxy, without a jump on the way', () => {
  for (const { id } of UNIVERSE_PLACES.filter(({ at, galaxy, kind }) => kind === 'galaxy' && !at.near && !galaxy.within)) {
    const { view, telescope, run, face, from } = setUp();
    const off = face(id, 2);
    telescope.set(true);
    const place = atlas.get(id);
    assert.equal(telescope.state.placeId, id);
    let before = view.camera.fov;
    for (let i = 0; i < 480; i++) {
      run(1 / 60);
      assert.ok(view.camera.fov <= before + 1e-9 && view.camera.fov > before * 0.94, `${id} zooms in evenly`);
      before = view.camera.fov;
    }
    const half = (view.camera.fov / 2) * degrees;
    assert.ok(off() < half * 0.002, `${id} is in the middle`);
    const share = Math.tan(Math.asin(place.radiusKm / distanceKm(from, place.position))) / Math.tan(half);
    assert.ok((share > 0.5 && share < 0.7) || telescope.state.power > MOST_POWER * 0.99, `${id} fills ${share} of the height`);
  }
});

test('let go, it returns to the usual view exactly', () => {
  const { view, telescope, usual, run, face } = setUp();
  face('andromeda', 1);
  telescope.set(true);
  run(4);
  usual.orientation = quatLookAlong(normalize({ x: 1, y: 0.3, z: 0.2 }));
  telescope.set(false);
  run(4);
  assert.equal(telescope.state, null);
  assert.deepEqual(view.camera.orientation, usual.orientation);
  assert.equal(view.camera.fov, 50);
});

test('a drag moves the picture with the pointer, however strong the lens', () => {
  const { view, telescope, run, face } = setUp();
  const off = face('andromeda');
  telescope.set(true);
  run(6);
  const still = { pixelsX: 0, pixelsY: 0, yaw: 0, pitch: 0, wheel: 0, dragging: true };
  telescope.steer({ ...still, pixelsX: 300 }, 1 / 60);
  run(1 / 60);
  const pixels = (Math.tan(off()) / Math.tan((view.camera.fov / 2) * degrees)) * 450;
  assert.ok(Math.abs(pixels - 300) < 3, `${pixels}`);
  assert.equal(telescope.state.placeId, null);
});

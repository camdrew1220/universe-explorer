// Repeats the renderer's arithmetic, including the rounding to 32-bit floats
// that the GPU does, and checks that the picture moves smoothly.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { relativeToCamera } from '../../src/core/floating-origin.js';
import { FRAMES, directionFromGalactic, displacementKm, toFrame } from '../../src/core/frames.js';
import { clearanceRadiusKm } from '../../src/core/collision.js';
import { viewingDistanceKm } from '../../src/core/navigation.js';
import { add, addScaled, length, sub, vec } from '../../src/core/vec3.js';

const f = Math.fround;
const system = createSolarSystem(new Date('2026-12-22T19:00:00Z'));
const FOCAL_PX = 1080 / Math.tan((25 * Math.PI) / 180); // a 2160-pixel-tall view

/** Screen x of a surface point, in 32-bit floats as a vertex shader computes it. */
function gpuScreenX(center, radius, unitVertex) {
  const x = f(f(f(radius) * f(unitVertex.x)) + f(center.x));
  const z = f(f(f(radius) * f(unitVertex.z)) + f(center.z));
  return f(f(f(FOCAL_PX) * x) / -z);
}

/** Largest gap between the drawn and the true position over a smooth sideways drift. */
function worstErrorPx(body, distanceKm, place) {
  const start = vec(0, 0, -distanceKm); // body as seen from the ship
  const surface = vec(0, 0, 1); // the point nearest the camera
  const offset = vec(0, 0.007, 0.032);
  const stepKm = (0.05 * (distanceKm - body.radiusKm)) / FOCAL_PX; // 0.05 pixels per frame
  let worst = 0;
  for (let frame = 0; frame < 240; frame++) {
    const moved = vec(stepKm * frame, 0, 0);
    const anchor = add(sub(body.position, start), moved);
    const drawn = gpuScreenX(place({ anchor, offset }, body.position), body.radiusKm, surface);
    const truth = (FOCAL_PX * (-moved.x)) / (distanceKm + offset.z - body.radiusKm);
    worst = Math.max(worst, Math.abs(drawn - truth));
  }
  return worst;
}

const naive = ({ anchor, offset }, position) => ({
  x: f(f(position.x) - f(anchor.x + offset.x)),
  y: f(f(position.y) - f(anchor.y + offset.y)),
  z: f(f(position.z) - f(anchor.z + offset.z)),
});

for (const body of system.bodies) {
  test(`no jitter at ${body.name}`, () => {
    for (const km of [viewingDistanceKm(body), clearanceRadiusKm(body)]) {
      const error = worstErrorPx(body, km, relativeToCamera);
      assert.ok(error < 0.1, `${error} pixels at ${km} km`);
    }
  });
}

test('the check would catch jitter: plain 32-bit positions fail it', () => {
  assert.ok(worstErrorPx(system.get('pluto'), viewingDistanceKm(system.get('pluto')), naive) > 5);
});

test('the ship does not shake in the chase view, even at Pluto', () => {
  const offset = vec(0.001, 0.007, 0.032);
  const anchor = system.get('pluto').position;
  for (let frame = 0; frame < 100; frame++) {
    const ship = addScaled(anchor, vec(0.6, 0.48, 0.64), frame * 0.0137);
    assert.deepEqual(relativeToCamera({ anchor: ship, offset }, ship), vec(-0.001, -0.007, -0.032));
  }
});

test('the depth buffer separates near and far things', () => {
  // Three.js logarithmic depth with the space layer's far plane, stored in 24 bits.
  const far = 1e11;
  const depth = (km) => Math.round((Math.log2(1 + km) / Math.log2(1 + far)) * (2 ** 24 - 1));
  const resolves = (km, gapKm) => depth(km + gapKm) !== depth(km);
  assert.ok(resolves(0.03, 0.00001), 'ship panels 1 cm apart at 30 m');
  assert.ok(resolves(300, 0.01), 'clouds over the ground from orbit');
  assert.ok(resolves(4e5, 2), 'rings against Saturn');
  assert.ok(resolves(6e9, 2e4), 'planets across the solar system');
});

test('frames convert both ways and keep local precision', () => {
  const pluto = system.get('pluto').position;
  const back = toFrame(toFrame(pluto, 'galaxy'), 'solar');
  assert.ok(length(sub(back, pluto)) < 200, 'galaxy frame steps are about 34 km at the Sun');
  const centerDistance = length(displacementKm(pluto, { x: 0, y: 0, z: 0, frame: 'galaxy' }));
  assert.ok(Math.abs(centerDistance / FRAMES.galaxy.kmPerUnit - 26670) < 1);
  const a = { x: 700, y: 2, z: 1, frame: 'universe' };
  const b = { x: 700, y: 2, z: 1 + 1e-9, frame: 'universe' };
  assert.ok(displacementKm(a, b).z > 0);
  assert.ok(length(sub(directionFromGalactic(0, 90), directionFromGalactic(123, 90))) < 1e-9);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { clearanceRadiusKm } from '../../src/core/collision.js';
import { addScaled, distance, length, normalize, quatFromAxisAngle, quatIdentity, sub, vec } from '../../src/core/vec3.js';
import { createCameras } from '../../src/flight/cameras.js';
import { createHandling, moveShip, sunVisibility, turnBetween, turnBy } from '../../src/flight/handling.js';

const system = createSolarSystem(new Date('2026-12-22T19:00:00Z'));
const { bodies } = system;
const angleBetween = (a, b) => length(turnBetween(a, b));

test('turnBetween and turnBy undo each other', () => {
  const a = quatFromAxisAngle(normalize(vec(1, 2, 3)), 2.9);
  const b = quatFromAxisAngle(normalize(vec(-2, 0, 1)), 1.7);
  assert.ok(angleBetween(turnBy(a, turnBetween(a, b)), b) < 1e-7);
  assert.deepEqual(turnBetween(a, a), vec());
});

test('steering feels the same at any frame rate', () => {
  const fly = (fps) => {
    const handling = createHandling();
    let orientation = quatIdentity();
    for (let i = 0; i < fps; i++) {
      orientation = handling.step(orientation, 1 / fps, {
        wanted: vec(0.9, 0.3, 0), dragTurn: i === 0 ? vec(0, 0.2, 0) : vec(),
      });
    }
    return orientation;
  };
  const reference = fly(120);
  for (const fps of [30, 60, 144]) assert.ok(angleBetween(reference, fly(fps)) < 0.01, `${fps} fps`);
});

test('turning to a goal settles in a few seconds without swinging past', () => {
  for (const angle of [0.1, 1.5, 3.1]) {
    const handling = createHandling();
    const goal = quatFromAxisAngle(vec(0, 1, 0), angle);
    let orientation = quatIdentity();
    let previous = angle;
    for (let i = 0; i < 360; i++) {
      orientation = handling.step(orientation, 1 / 60, { goal });
      const error = angleBetween(orientation, goal);
      assert.ok(error <= previous + 1e-4, 'always getting closer');
      previous = error;
    }
    assert.ok(previous < 0.002, `${previous} radians left after 6 s`);
  }
});

test('a hidden tab does not leave the ship half turned', () => {
  const goal = quatFromAxisAngle(vec(0, 1, 0), 2);
  assert.equal(createHandling().step(quatIdentity(), 60, { goal }), goal);
});

test('nothing gets inside a body, whatever the speed, angle or frame time', () => {
  for (const body of bodies) {
    const floor = clearanceRadiusKm(body);
    for (const slope of [0, 0.02, 0.2, 0.49, 0.6, 1]) {
      const direction = normalize(vec(-slope, Math.sqrt(1 - slope * slope), 0));
      for (const speed of [0.05, 8, 192, 299792.458, 299792458]) {
        for (const dt of [1 / 60, 0.5, 30]) {
          let position = addScaled(body.position, vec(1), floor * 1.0005);
          for (let i = 0; i < 40; i++) {
            position = moveShip(position, direction, speed * dt, bodies, speed <= 192).position;
            for (const other of bodies) {
              const depth = clearanceRadiusKm(other) - distance(position, other.position);
              assert.ok(depth < 0.01, `${depth} km into ${other.id}`);
            }
          }
        }
      }
    }
  }
});

test('a slow, shallow pass slides along the limit; a steep or fast one stops', () => {
  const earth = system.get('earth');
  const start = addScaled(earth.position, vec(1), clearanceRadiusKm(earth) + 0.01);
  const shallow = normalize(vec(-0.2, 1, 0));
  const slide = moveShip(start, shallow, 8, bodies, true);
  assert.equal(slide.hit, null);
  assert.ok(slide.movedKm > 7.5 && slide.movedKm <= 8);
  assert.ok(Math.abs(distance(slide.position, earth.position) - clearanceRadiusKm(earth)) < 1e-3);
  assert.equal(moveShip(start, shallow, 8, bodies, false).hit, earth);
  assert.equal(moveShip(start, vec(-1), 8, bodies, true).hit, earth);
  const leaving = moveShip(slide.position, vec(1), 8, bodies, true);
  assert.equal(leaving.hit, null);
  assert.ok(Math.abs(leaving.movedKm - 8) < 1e-9);
});

test('a planet hides the Sun from its night side only', () => {
  const sun = system.get('sun');
  const earth = system.get('earth');
  const toSun = normalize(sub(sun.position, earth.position));
  const at = (km) => addScaled(earth.position, toSun, km);
  assert.equal(sunVisibility(at(30000), sun, bodies), 1);
  assert.equal(sunVisibility(at(-30000), sun, bodies), 0);
  const beyondShadow = sunVisibility(at(-3e6), sun, bodies);
  assert.ok(beyondShadow > 0.5 && beyondShadow < 1, 'too far away to cover the whole Sun');
  const edge = addScaled(at(-30000), vec(-toSun.y, toSun.x, 0), earth.radiusKm);
  const partial = sunVisibility(edge, sun, bodies);
  assert.ok(partial > 0 && partial < 1, `${partial}`);
});

test('the camera stays within meters of the ship and holds still when paused', () => {
  const cameras = createCameras(50);
  const framing = { chase: { up: 7, back: 25, side: 12 }, eye: { x: 0, y: 1, z: -3 } };
  const orientation = quatFromAxisAngle(vec(0, 1, 0), 0.4);
  for (const mode of ['chase', 'cockpit']) {
    cameras.snap();
    cameras.look(5, 5);
    const first = cameras.update(0, orientation, mode, 1, framing);
    assert.deepEqual(cameras.update(0, orientation, mode, 1, framing), first);
    for (let i = 0; i < 60; i++) {
      cameras.zoom(200);
      assert.ok(length(cameras.update(1 / 60, orientation, mode, 1, framing).offset) < 0.2);
    }
  }
});

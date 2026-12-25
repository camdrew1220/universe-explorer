import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { clearanceRadiusKm } from '../../src/core/collision.js';
import {
  addScaled, distance, length, normalize, quatFromAxisAngle, quatIdentity, quatLookAlong, rotate, scale, sub, vec,
} from '../../src/core/vec3.js';
import { bearing, createCameras, holdDirection, inCockpitView } from '../../src/flight/cameras.js';
import { createHandling, headingOf, moveShip, sunVisibility, turnBetween, turnBy } from '../../src/flight/handling.js';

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

test('backing into any body stops at its limit, even at the highest speeds', () => {
  const ways = [vec(1), vec(0, 1), vec(0, 0, 1), normalize(vec(1, -1, 1))];
  for (const body of bodies) {
    for (const outward of ways) {
      const start = addScaled(body.position, outward, clearanceRadiusKm(body) * 1.4);
      const nose = quatLookAlong(outward); // facing away, so reverse heads for the body
      for (const speed of [8, 192, 299792.458, 299792458]) {
        const back = addScaled(vec(), headingOf(nose), -1);
        const result = moveShip(start, back, speed * 30, bodies, speed <= 192);
        for (const other of bodies) assert.ok(distance(result.position, other.position) > clearanceRadiusKm(other) - 0.01);
        if (speed > 1e5) assert.ok(result.hit, `${body.id} stops the ship`);
      }
    }
  }
});

const framing = { chase: { up: 7, back: 25, side: 12 }, eye: { x: 0, y: 1, z: -3 }, hull: { radius: 5, halfLength: 12 } };
const forwardOf = (view) => rotate(view.orientation, vec(0, 0, -1));

test('the camera stays within meters of the ship and holds still when paused', () => {
  const cameras = createCameras(50);
  const orientation = quatFromAxisAngle(vec(0, 1, 0), 0.4);
  for (const mode of ['chase', 'cockpit']) {
    cameras.snap();
    cameras.look(5, 5, true);
    const options = { mode, framing, power: 1, effort: 1, time: 3 };
    const first = cameras.update(0, orientation, options);
    assert.deepEqual(cameras.update(0, orientation, options), first);
    for (let i = 0; i < 60; i++) {
      cameras.zoom(200);
      assert.ok(length(cameras.update(1 / 60, orientation, options).offset) < 0.25);
    }
  }
});

test('Keep in view holds a world dead center whatever the ship does', () => {
  const cameras = createCameras(50);
  let orientation = quatIdentity();
  cameras.update(0, orientation, { mode: 'chase', framing });
  let direction = normalize(vec(0.3, 0.2, 1)); // behind the ship
  let previous = null;
  for (let i = 0; i < 1200; i++) {
    orientation = turnBy(orientation, vec(0.021, 0.013, -0.017)); // tumbling
    direction = normalize(addScaled(direction, vec(0.01, 0, 0.002), 1));
    const view = cameras.update(1 / 60, orientation, { mode: 'chase', framing, effort: 0.8, lookDirection: direction });
    if (previous) assert.ok(angleBetween(previous, view.orientation) < 0.12, 'no sudden swing');
    previous = view.orientation;
    if (i > 80) assert.ok(length(sub(forwardOf(view), direction)) < 1e-6);
  }
});

test('Keep in view does not spin when the ship flies straight at or away from the world', () => {
  for (const sign of [1, -1]) {
    let view = quatIdentity();
    const direction = vec(0, 0, -1);
    for (let i = 0; i < 600; i++) {
      // The ship's up points almost exactly at the world and wobbles around it.
      const up = normalize(vec(0.01 * Math.sin(i / 5), 0.01 * Math.cos(i / 5), sign));
      const next = holdDirection(view, direction, up, 1 / 60);
      assert.ok(angleBetween(view, next) < 1e-3);
      view = next;
    }
  }
});

test('free look eases back after letting go, and never turns the ship', () => {
  const cameras = createCameras(50);
  const orientation = quatIdentity();
  const options = { mode: 'chase', framing };
  cameras.look(1.2, 0.3, true);
  for (let i = 0; i < 120; i++) { cameras.look(0, 0, true); cameras.update(1 / 60, orientation, options); }
  assert.ok(Math.abs(bearing(orientation, forwardOf(cameras.update(0, orientation, options))).yaw - 1.2) < 1e-6, 'held');
  let last = 2;
  for (let i = 0; i < 240; i++) {
    const { yaw } = bearing(orientation, forwardOf(cameras.update(1 / 60, orientation, options)));
    assert.ok(yaw <= last + 1e-9);
    last = yaw;
  }
  assert.ok(last < 0.01, `${last}`);
});

test('Free cam stays where it is left while the ship turns, and glides back when it ends', () => {
  const cameras = createCameras(50);
  let orientation = quatIdentity();
  const options = { mode: 'chase', framing };
  const step = (dt = 1 / 60) => cameras.update(dt, orientation, options);
  let last = step(0);
  const smoothly = (view, name) => {
    assert.ok(angleBetween(last.orientation, view.orientation) < 0.12, `${name}: no sudden swing`);
    assert.ok(length(sub(last.offset, view.offset)) < 0.0035, `${name}: no sudden slide`);
    last = view;
  };
  cameras.setFree(true);
  smoothly(step(), 'on');
  cameras.look(2.5, 1.5, true); // nearly behind, and higher than the usual limit
  const left = step();
  cameras.recenter(); // as when a trip starts
  for (let i = 0; i < 300; i++) {
    orientation = turnBy(orientation, vec(0.004, 0.01, 0.002));
    last = step();
    assert.ok(angleBetween(left.orientation, last.orientation) < 1e-9, 'holds still in space');
  }
  cameras.setFree(false);
  for (let i = 0; i < 40; i++) smoothly(step(), 'off');
  cameras.setFree(true); // changing your mind on the way back
  for (let i = 0; i < 10; i++) smoothly(step(), 'on again');
  cameras.setFree(false);
  for (let i = 0; i < 240; i++) smoothly(step(), 'off again');
  assert.ok(angleBetween(last.orientation, orientation) < 0.001, 'behind the ship again');
});

test('Free cam undoes its zoom when it ends, and a jump starts it afresh', () => {
  const cameras = createCameras(50);
  const options = { mode: 'chase', framing };
  const settle = (orientation) => {
    let view;
    for (let i = 0; i < 240; i++) view = cameras.update(1 / 60, orientation, options);
    return view;
  };
  const usual = length(settle(quatIdentity()).offset);
  cameras.setFree(true);
  cameras.zoom(600);
  assert.ok(length(settle(quatIdentity()).offset) > usual * 2);
  cameras.look(2, 0, true);
  cameras.snap();
  const there = quatFromAxisAngle(vec(0, 1, 0), 1);
  assert.ok(angleBetween(settle(there).orientation, there) < 1e-6);
  cameras.setFree(false);
  assert.ok(Math.abs(length(settle(there).offset) - usual) < 1e-6);
});

test('reduced motion takes away sway, push and the wider view', () => {
  const settle = (reducedMotion) => {
    const cameras = createCameras(50);
    let view;
    for (let i = 0; i < 300; i++) {
      view = cameras.update(1 / 60, quatIdentity(), { mode: 'chase', framing, power: 1, effort: 1, time: i / 60, reducedMotion });
    }
    return view;
  };
  const calm = settle(true);
  assert.equal(calm.fov, 50);
  assert.ok(Math.abs(calm.offset.y - 0.007) < 1e-9 && Math.abs(calm.offset.z - 0.025) < 1e-9);
  assert.ok(settle(false).fov > 54);
});

test('an uneven frame does not shake the view while the ship turns', () => {
  const turnedTo = (seconds) => quatFromAxisAngle(vec(0, 1, 0), 0.8 * seconds);
  const viewAfter = (frames) => {
    const cameras = createCameras(50);
    let seconds = 0;
    let view = cameras.update(0, turnedTo(0), { mode: 'chase', framing });
    for (const dt of frames) view = cameras.update(dt, turnedTo(seconds += dt), { mode: 'chase', framing });
    return view.orientation;
  };
  const smooth = viewAfter(Array(240).fill(1 / 480));
  for (const frames of [Array(30).fill(1 / 60), [0.2, 0.033, 0.017, 0.25], [0.5]]) {
    assert.ok(angleBetween(smooth, viewAfter(frames)) < 1e-6);
  }
});

test('a narrow window draws the ship smaller', () => {
  const backOff = (aspect) => createCameras(50).update(0, quatIdentity(), { mode: 'chase', framing, aspect }).offset.z;
  assert.equal(backOff(16 / 9), backOff(2.2));
  assert.ok(backOff(900 / 700) > backOff(16 / 9) * 1.2);
});

test('the cockpit can look sideways but not straight back', () => {
  const orientation = quatFromAxisAngle(vec(0, 1, 0), 0.7);
  assert.ok(inCockpitView(orientation, headingOf(orientation)));
  assert.ok(!inCockpitView(orientation, scale(headingOf(orientation), -1)));
});

test('a frame that takes a second does not pull the view back while the mouse button is down', () => {
  const cameras = createCameras(50);
  const orientation = quatIdentity();
  const options = { mode: 'chase', framing };
  cameras.update(1, orientation, options);
  cameras.look(1, 0, true);
  cameras.update(1.2, orientation, options);
  assert.ok(cameras.isLooking);
  for (let i = 0; i < 5; i++) { cameras.look(0, 0, false); cameras.update(1.2, orientation, options); }
  assert.ok(!cameras.isLooking, 'it eases back once let go');
});

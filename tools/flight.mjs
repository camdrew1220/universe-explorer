// Flies the real app: keys, mouse, and autopilot to every body, with no console errors.
// Usage: node tools/flight.mjs
import assert from 'node:assert/strict';
import { openApp } from './browser.mjs';

const { page, problems, close } = await openApp('paused&date=2026-12-22T19:00:00Z', { width: 640, height: 360 });
const step = (seconds, count = 1) => page.evaluate(([dt, n]) => {
  // Only the last step draws. The picture does not change how the ship flies.
  const { flight, loop } = explorer;
  for (let i = 1; i < n; i++) flight.update({ time: loop.frame.time += dt, dt });
  loop.step(dt);
  const { state } = explorer.flight;
  return { ...state, position: { ...state.position }, blocked: globalThis.blocked };
}, [seconds, count]);
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const turned = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w)));

try {
  await page.evaluate(() => {
    globalThis.blocked = [];
    explorer.settings.set('quality', 'low');
    explorer.settings.set('ship', 'wren'); // quicker to update; tools/ship.mjs checks the tree-ship
    explorer.events.on('flight:blocked', ({ bodyId }) => globalThis.blocked.push(bodyId));
  });
  await page.locator('canvas').first().focus();
  let before = await step(0);

  // Go, then stop. Eight kilometers in one second, exactly.
  await page.keyboard.press('Space');
  let after = await step(1 / 60, 60);
  assert.ok(Math.abs(far(before.position, after.position) - 8) < 1e-4, 'orbital speed is 8 km/s');
  await page.keyboard.down('Shift');
  before = after;
  after = await step(1 / 60, 60);
  assert.ok(Math.abs(far(before.position, after.position) - 0.8) < 1e-4, 'Shift gives a tenth of the speed');
  await page.keyboard.up('Shift');
  await page.keyboard.press('Space');
  assert.equal((await step(1 / 60)).speedKmS, 0);

  // Steering by key, by mouse, and none while a panel is open.
  before = await step(0);
  await page.keyboard.down('ArrowLeft');
  after = await step(1 / 60, 30);
  await page.keyboard.up('ArrowLeft');
  assert.ok(turned(before.orientation, after.orientation) > 0.2, 'arrow keys turn the ship');
  before = await step(1 / 60, 90);
  await page.mouse.move(300, 60);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(400, 60);
  await page.mouse.up({ button: 'right' });
  after = await step(1 / 60, 60);
  const dragged = turned(before.orientation, after.orientation);
  assert.ok(Math.abs(dragged - 0.25) < 0.01, `100 pixels turns ${dragged} radians`);
  await page.evaluate(() => { explorer.input.blocked = true; });
  await page.keyboard.down('ArrowLeft');
  const held = await step(1 / 60, 30);
  await page.evaluate(() => { explorer.input.blocked = false; });
  const freed = await step(1 / 60, 30);
  await page.keyboard.up('ArrowLeft');
  assert.ok(turned(after.orientation, held.orientation) < 1e-3 && turned(after.orientation, freed.orientation) < 1e-3, 'panels block steering');

  // The up arrow raises the nose. Each flip setting changes its own control, and only that.
  const upBy = async (act) => { // how far the nose rises toward the ship's own up, in radians
    before = await step(1 / 60, 120);
    await act();
    after = await step(1 / 60, 60);
    return page.evaluate(async ([from, to]) => {
      const { rotate, vec, dot } = await import('./src/core/vec3.js');
      return Math.asin(dot(rotate(to, vec(0, 0, -1)), rotate(from, vec(0, 1, 0))));
    }, [before.orientation, after.orientation]);
  };
  const press = (key) => async () => { await page.keyboard.down(key); await step(1 / 60, 20); await page.keyboard.up(key); };
  const dragUp = async () => {
    await page.mouse.move(300, 160);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(300, 60);
    await page.mouse.up({ button: 'right' });
  };
  const set = (key, value) => page.evaluate(([name, on]) => explorer.settings.set(name, on), [key, value]);
  assert.ok(await upBy(press('ArrowUp')) > 0.1 && await upBy(press('ArrowDown')) < -0.1, 'up is up');
  await set('flipArrows', true);
  assert.ok(await upBy(press('ArrowUp')) < -0.1 && await upBy(press('ArrowDown')) > 0.1, 'flipped arrows');
  assert.ok(await upBy(dragUp) > 0.1, 'dragging is not flipped with the arrows');
  await set('flipArrows', false);
  await set('invertY', true);
  assert.ok(await upBy(dragUp) < -0.1 && await upBy(press('ArrowUp')) > 0.1, 'flipped dragging leaves the arrows alone');
  await set('invertY', false);

  // F settles on the target. Holding W against a planet warns once.
  await page.evaluate(() => { explorer.flight.jumpTo('earth'); explorer.flight.setTarget('moon'); });
  await page.keyboard.press('KeyF');
  await step(1 / 60, 300);
  const spot = await page.evaluate(() => explorer.view.project(explorer.system.get('moon').position));
  assert.ok(spot.onScreen && Math.hypot(spot.x - 320, spot.y - 180) < 2, 'F centers the target');
  await page.evaluate(() => { explorer.flight.jumpTo('earth'); explorer.flight.selectSpeed('c1'); });
  await page.keyboard.down('KeyW');
  after = await step(1 / 60, 120);
  await page.keyboard.up('KeyW');
  assert.deepEqual(after.blocked, ['earth']);
  assert.ok(after.altitudeKm > 100, `stopped ${after.altitudeKm} km up`);

  // Reverse: S slows through zero, the nose stays put, and B flips.
  await page.evaluate(() => { explorer.flight.jumpTo('mars'); explorer.flight.selectSpeed('orbital'); });
  before = await step(0);
  await page.keyboard.down('KeyS');
  after = await step(1 / 60, 90);
  await page.keyboard.up('KeyS');
  assert.ok(after.reverse && after.throttle === -1 && Math.abs(after.speedKmS - 8) < 1e-6, 'S backs up at the selected speed');
  assert.ok(after.altitudeKm > before.altitudeKm + 4, 'backing away from Mars');
  assert.ok(turned(before.orientation, after.orientation) < 1e-6, 'still facing forward');
  await page.keyboard.press('KeyB');
  after = await step(1 / 60, 90);
  assert.ok(!after.reverse && after.throttle === 1, 'B flips to forward');
  await page.keyboard.press('KeyX');

  // Backing into every body from far away, at every speed, stops at its limit.
  const backing = await page.evaluate(async () => {
    const { flight, loop, system } = explorer;
    const { quatLookAlong, sub, distance } = await import('./src/core/vec3.js');
    const { clearanceRadiusKm } = await import('./src/core/collision.js');
    const { SPEEDS } = await import('./src/core/speeds.js');
    const bad = [];
    for (const body of system.bodies) {
      for (const { id, kmPerSecond } of SPEEDS.slice(1)) {
        flight.jumpTo(body.id);
        flight.state.orientation = quatLookAlong(sub(flight.state.position, body.position));
        flight.selectSpeed(id);
        flight.setThrottle(-1);
        const seconds = (distance(flight.state.position, body.position) * 1.5) / kmPerSecond;
        for (let i = 0; i < 4; i++) flight.update({ time: loop.frame.time, dt: seconds / 4 });
        const altitude = distance(flight.state.position, body.position) - clearanceRadiusKm(body);
        if (altitude < -0.01 || altitude > 0.01 || flight.state.speedKmS !== 0) bad.push(`${body.id} at ${id}: ${altitude}`);
      }
    }
    return bad;
  });
  assert.deepEqual(backing, [], 'reverse never enters a body');

  // Free look turns the view, not the ship, and eases back.
  await page.evaluate(() => explorer.flight.jumpTo('saturn'));
  before = await step(1 / 60);
  await page.mouse.move(300, 60);
  await page.mouse.down();
  await page.mouse.move(450, 60);
  after = await step(1 / 60, 30);
  const looking = await page.evaluate(() => ({ ...explorer.view.camera.orientation }));
  assert.ok(turned(looking, after.orientation) > 0.3 && turned(before.orientation, after.orientation) < 1e-6, 'drag looks around');
  await page.mouse.up();
  await step(1 / 60, 240);
  const rested = await page.evaluate(() => ({ ...explorer.view.camera.orientation }));
  assert.ok(turned(rested, after.orientation) < 0.02, 'the view eases back');

  // Free cam: the same drag stays put, through steering and a trip, and Z glides back.
  const camera = () => page.evaluate(() => ({ ...explorer.view.camera.orientation }));
  const drag = async (button) => {
    await page.mouse.move(300, 60);
    await page.mouse.down({ button });
    await page.mouse.move(450, 60);
    await page.mouse.up({ button });
    return step(1 / 60, 60);
  };
  await set('drag', 'steer'); // Free cam looks around with a plain drag even so
  await page.keyboard.press('KeyZ');
  before = await step(1 / 60);
  assert.equal(before.freeCam, true);
  after = await drag('left');
  const left = await camera();
  assert.ok(turned(left, after.orientation) > 0.3 && turned(before.orientation, after.orientation) < 1e-6, 'Free cam looks around');
  before = after;
  after = await drag('right');
  assert.ok(turned(before.orientation, after.orientation) > 0.3, 'a right-drag still steers');
  await page.evaluate(() => { explorer.flight.selectSpeed('c001'); explorer.flight.setTarget('titan'); explorer.flight.engageAutopilot(); });
  after = await step(1 / 60, 200);
  assert.ok(after.mode === 'autopilot' && turned(left, await camera()) < 1e-6, 'the view stays through steering and a trip');
  await page.keyboard.press('KeyZ');
  after = await step(1 / 60, 240);
  assert.ok(after.mode === 'autopilot' && !after.freeCam && turned(await camera(), after.orientation) < 0.02, 'Z glides back, and the trip goes on');
  // Only one of Free cam and Keep in view aims the camera.
  await page.keyboard.press('KeyZ');
  await page.keyboard.press('KeyV');
  after = await step(1 / 60);
  assert.ok(!after.freeCam && after.keepInViewId === 'titan');
  await page.keyboard.press('KeyZ');
  after = await step(1 / 60);
  assert.ok(after.freeCam && after.keepInViewId === null);
  await page.keyboard.press('KeyZ');
  await page.keyboard.press('KeyX');
  await set('drag', 'look');
  await step(1 / 60, 120);

  // Keep in view holds a world in the middle while the ship leaves it, turning.
  for (const id of ['earth', 'saturn', 'phobos']) {
    await page.evaluate((body) => { explorer.flight.jumpTo(body); explorer.flight.selectSpeed('probe'); }, id);
    await page.keyboard.press('KeyV');
    await page.keyboard.press('Space');
    await page.keyboard.down('ArrowLeft');
    await step(1 / 60, 150);
    await page.keyboard.up('ArrowLeft');
    const offCenter = await page.evaluate((body) => {
      const { x, y, inFront } = explorer.view.project(explorer.system.get(body).position);
      return inFront ? Math.hypot(x - explorer.view.size.width / 2, y - explorer.view.size.height / 2) : Infinity;
    }, id);
    // The camera sits some meters from the ship, which shows a little beside tiny moons.
    assert.ok(offCenter < 1.5, `${id} is ${offCenter} px off center`);
    await page.keyboard.press('KeyV');
    assert.equal((await step(1 / 60, 90)).keepInViewId, null);
  }
  // From the cockpit, a world behind the ship brings the view outside.
  await page.evaluate(() => { explorer.flight.jumpTo('earth'); explorer.flight.setCameraMode('cockpit'); explorer.flight.keepInView('earth'); });
  assert.equal((await step(1 / 60)).cameraMode, 'cockpit');
  await page.keyboard.down('ArrowLeft');
  assert.equal((await step(1 / 60, 210)).cameraMode, 'chase');
  await page.keyboard.up('ArrowLeft');
  await page.evaluate(() => explorer.flight.keepInView(null));

  // Cruise: every length, on time to the frame, at a true speed.
  const cruises = await page.evaluate(async () => {
    const { flight, loop, settings, system } = explorer;
    const { distance } = await import('./src/core/vec3.js');
    const results = [];
    for (const [from, to] of [['earth', 'moon'], ['mars', 'phobos'], ['jupiter', 'saturn'], ['sun', 'pluto']]) {
      for (const seconds of [10, 20, 30, 60]) {
        settings.set('cruiseSeconds', seconds);
        flight.jumpTo(from);
        flight.update({ time: loop.frame.time, dt: 0 }); // so the trip clock starts here
        flight.setTarget(to);
        flight.engageAutopilot();
        let { time } = loop.frame;
        let worst = 0;
        let flown = 0;
        const dt = seconds / 2400;
        for (let i = 1; i < 2400; i++) {
          const last = { ...flight.state.position };
          const slow = flight.state.speedKmS;
          time += dt;
          flight.update({ time, dt });
          const moved = distance(last, flight.state.position);
          flown += moved;
          const shown = ((slow + flight.state.speedKmS) / 2) * dt;
          if (i > 30 && i < 2370) worst = Math.max(worst, Math.abs(moved / shown - 1));
        }
        const early = flight.state.mode;
        flight.update({ time: time + dt * 1.01, dt });
        results.push({ trip: `${from} to ${to} in ${seconds}`, early, end: flight.state.mode, worst, nearest: flight.state.nearestId, to });
        loop.frame.time = time + 1;
      }
    }
    settings.set('cruiseSeconds', 0);
    return results;
  });
  for (const { trip, early, end, worst } of cruises) {
    assert.ok(early === 'autopilot' && end === 'manual', `${trip}: on time`);
    assert.ok(worst < 0.02, `${trip}: shows its true speed (${worst})`);
  }

  // Menus and speeds never end a trip. Only stopping does.
  const kept = await page.evaluate(() => {
    const { flight, loop, settings } = explorer;
    const modes = [];
    const check = (name) => { loop.step(0.01); modes.push([name, flight.state.mode, flight.state.trip?.targetId]); };
    flight.jumpTo('earth');
    flight.setTarget('neptune');
    flight.selectSpeed('c010');
    flight.engageAutopilot();
    for (const id of ['orbital', 'c1000', 'fine-50m', 'c1']) { flight.selectSpeed(id); check(id); }
    for (const seconds of [20, 60, 10, 0, 30]) { settings.set('cruiseSeconds', seconds); check(`cruise ${seconds}`); }
    flight.selectSpeed('c10'); check('speed during a cruise');
    for (const quality of ['medium', 'low']) { settings.set('quality', quality); check(quality); }
    for (const units of ['km', 'mi']) { settings.set('units', units); check(units); }
    flight.setTarget('mars'); check('marking another world');
    flight.keepInView('earth'); check('keep in view');
    flight.setCameraMode('chase'); check('camera');
    flight.keepInView(null);
    settings.set('cruiseSeconds', 0);
    flight.cancelAutopilot();
    return modes;
  });
  for (const [name, mode, targetId] of kept) assert.deepEqual([mode, targetId], ['autopilot', 'neptune'], name);

  // Autopilot to every body, changing speed on the way.
  const trips = await page.evaluate(() => {
    const { flight, loop, system, view, events } = explorer;
    const arrived = [];
    events.on('flight:arrived', ({ targetId }) => arrived.push(targetId));
    const results = [];
    flight.jumpTo('earth');
    for (const body of [...system.bodies, system.get('earth')]) {
      flight.setTarget(body.id);
      flight.selectSpeed('c10');
      if (!flight.engageAutopilot()) { results.push({ id: body.id, skipped: true }); continue; }
      const departed = { ...flight.state.trip };
      const t0 = loop.frame.time;
      loop.step(departed.totalSeconds / 2);
      const halfway = { ...flight.state.trip };
      flight.selectSpeed('c100');
      const { remainingSeconds, distanceKm } = flight.state.trip;
      loop.step(remainingSeconds - 0.01);
      const early = flight.state.mode === 'autopilot';
      loop.step(0.02);
      const seconds = loop.frame.time - t0;
      for (let i = 0; i < 180; i++) flight.update({ time: loop.frame.time, dt: 1 / 60 });
      loop.step(0);
      const picture = view.project(body.position, body.radiusKm);
      results.push({
        id: body.id, early, mode: flight.state.mode, nearest: flight.state.nearestId,
        lengthKept: Math.abs(distanceKm - departed.distanceKm) < 1e-6,
        halfError: Math.abs(halfway.remainingKm / departed.distanceKm - 0.5),
        timeError: Math.abs(seconds - (departed.totalSeconds / 2 + departed.totalSeconds / 20)),
        offCenter: Math.hypot(picture.x - view.size.width / 2, picture.y - view.size.height / 2),
      });
    }
    return { results, arrived };
  });
  for (const trip of trips.results) {
    if (trip.skipped) continue;
    assert.ok(trip.early && trip.mode === 'manual', `${trip.id}: arrives exactly on time`);
    assert.ok(trip.lengthKept && trip.halfError < 1e-9 && trip.timeError < 0.02, `${trip.id}: exact at both speeds`);
    assert.ok(trip.offCenter < 3, `${trip.id}: in the middle of the view (${trip.offCenter} px off)`);
  }
  const flown = trips.results.filter((trip) => !trip.skipped);
  assert.deepEqual(trips.arrived, flown.map((trip) => trip.id));
  assert.ok(flown.length >= 29, `${flown.length} trips`);
  assert.deepEqual(problems, []);
  console.log(`PASS flight: controls, and ${flown.length} autopilot trips on time`);
} finally {
  await close();
}

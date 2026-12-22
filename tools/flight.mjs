// Flies the real app: keys, mouse, and autopilot to every body, with no console errors.
// Usage: node tools/flight.mjs
import assert from 'node:assert/strict';
import { openApp } from './browser.mjs';

const { page, problems, close } = await openApp('paused&date=2026-12-22T19:00:00Z', { width: 640, height: 360 });
const step = (seconds, count = 1) => page.evaluate(([dt, n]) => {
  for (let i = 0; i < n; i++) explorer.loop.step(dt);
  const { state } = explorer.flight;
  return { ...state, position: { ...state.position }, blocked: globalThis.blocked };
}, [seconds, count]);
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const turned = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w)));

try {
  await page.evaluate(() => {
    globalThis.blocked = [];
    explorer.settings.set('quality', 'low');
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

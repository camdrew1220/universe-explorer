// Runs the real app and checks the basics end to end, with no console errors.
// Usage: node tools/smoke.mjs
import assert from 'node:assert/strict';
import { openApp } from './browser.mjs';

const { page, problems, close } = await openApp('date=2026-12-22T19:00:00Z', { width: 640, height: 360 });
try {
  // Real time: at 1x the ship covers 299,792.458 km for each second on the wall clock.
  const live = await page.evaluate(async () => {
    const { flight, loop, system } = explorer;
    flight.selectSpeed('c1');
    flight.setTarget('neptune');
    const before = { wall: performance.now(), frames: loop.frame.index };
    flight.engageAutopilot();
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const { trip, position } = flight.state;
    const wall = (performance.now() - before.wall) / 1000;
    flight.cancelAutopilot();
    return {
      wall, frames: loop.frame.index - before.frames, elapsed: trip.elapsedSeconds,
      km: trip.distanceKm - trip.remainingKm, position, earth: system.get('earth').position,
    };
  });
  assert.ok(live.frames > 3, 'the app is animating');
  assert.ok(Math.abs(live.km - live.elapsed * 299792.458) < 1e-3, 'speed is exact on the trip clock');
  assert.ok(Math.abs(live.elapsed - live.wall) < 0.4, `trip clock ${live.elapsed} s against ${live.wall} s`);

  // Sound waits for the first key press, then starts.
  assert.equal(await page.evaluate(() => explorer.audio.running), false);
  await page.keyboard.press('KeyC');
  await page.waitForFunction(() => explorer.audio.running, null, { timeout: 5000 });
  await page.keyboard.press('KeyC');

  // From here on, step by hand so the results do not depend on this machine's speed.
  const stepped = await page.evaluate(() => {
    const { flight, loop, system, events, settings } = explorer;
    loop.stop();
    const heard = [];
    for (const name of ['flight:arrived', 'flight:blocked']) events.on(name, (data) => heard.push({ name, ...data }));

    flight.jumpTo('earth');
    flight.selectSpeed('c1');
    flight.setTarget('moon');
    flight.engageAutopilot();
    const { totalSeconds } = flight.state.trip;
    while (flight.state.mode === 'autopilot' && loop.frame.time < 1e5) loop.step(0.25);

    // Fly straight at Earth far faster than light.
    flight.jumpTo('earth');
    flight.selectSpeed('c1000');
    flight.setThrottle(1);
    loop.step(10);
    const altitude = flight.state.altitudeKm;

    for (const quality of ['low', 'high', 'medium']) {
      settings.set('quality', quality);
      loop.step(0);
    }
    return { heard, totalSeconds, altitude, bodies: system.bodies.length };
  });
  assert.equal(stepped.heard[0].name, 'flight:arrived');
  assert.equal(stepped.heard[0].targetId, 'moon');
  assert.ok(stepped.totalSeconds > 1 && stepped.totalSeconds < 1.5, 'the Moon is just over a light-second away');
  assert.equal(stepped.heard[1].name, 'flight:blocked');
  assert.equal(stepped.heard[1].bodyId, 'earth');
  assert.ok(stepped.altitude > 100 && stepped.altitude < 200, `stopped ${stepped.altitude} km up`);
  assert.deepEqual(problems, []);
  console.log(`PASS smoke: ${live.frames} live frames, ${Math.round(live.km).toLocaleString('en-US')} km in ${live.elapsed.toFixed(3)} s`);
} finally {
  await close();
}

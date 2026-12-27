// Plays Voyage in a real browser with real key presses, and tries everything around it.
// Usage: node tools/voyage-play.mjs            the way in, the pause menu, sound, saving, leaving
//        node tools/voyage-play.mjs ring,storm,moon     the whole chapter in that order, by keyboard
//        node tools/voyage-play.mjs star       from a hidden start to the end
import assert from 'node:assert/strict';
import { openVoyage } from './voyage-browser.mjs';

const [what = 'menu'] = process.argv.slice(2);

/** Turns what the automatic player wants into keys going down and up, as a person's would. */
async function playByKeys(page, order, seconds = 3600) {
  return page.evaluate(async ({ order, seconds }) => {
    const { createAutoplay } = await import('./src/voyage/autoplay.js');
    const bot = createAutoplay(voyage.game, { order });
    const { state } = voyage;
    const send = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
    const down = new Set();
    const hold = (code, on) => { if (on === down.has(code)) return; if (on) down.add(code); else down.delete(code); send(on ? 'keydown' : 'keyup', code); };
    const tap = (code) => { send('keydown', code); send('keyup', code); };
    // Keys are all or nothing, so half a turn is a key held half the time.
    const owed = { x: 0, y: 0 };
    const steer = (axis, wanted, less, more) => {
      owed[axis] += wanted;
      const now = Math.abs(owed[axis]) >= 0.5 ? Math.sign(owed[axis]) : 0;
      owed[axis] -= now;
      hold(more, now > 0);
      hold(less, now < 0);
    };
    const finished = [];
    const lines = new Set();
    const lessons = new Set();
    const areas = new Set();
    let dormant = 0;
    voyage.heard = (event) => { if (event.type === 'finished') finished.push(event.place); if (event.type === 'dormant') dormant += 1; };
    for (let i = 0; state.phase !== 'end' && state.time < seconds; i++) {
      const input = bot();
      hold('KeyW', input.thrust);
      hold('KeyS', input.brake);
      hold('Space', input.give);
      steer('x', input.steerX, 'ArrowLeft', 'ArrowRight');
      steer('y', input.steerY, 'ArrowDown', 'ArrowUp');
      if (input.burst) tap('ShiftLeft');
      if (input.pulse) tap('KeyE');
      voyage.step(1 / 30, i % 240 === 0);
      if (i % 30 === 0) {
        const { line, lesson, area } = voyage.words.showing;
        if (line) lines.add(line);
        if (lesson) lessons.add(lesson);
        if (area) areas.add(area);
      }
      if (i % 600 === 0) await new Promise((resolve) => { setTimeout(resolve); });
    }
    return { phase: state.phase, minutes: state.time / 60, finished, dormant, lines: [...lines], lessons: [...lessons], areas: [...areas], grown: state.grown };
  }, { order, seconds });
}

const isOrder = what.includes(',');
const { page, problems, open, close } = await openVoyage(isOrder || what === 'menu' ? 'voyage&paused&quality=low' : `voyage=${what}&paused&quality=low`, { width: 640, height: 360, reduced: what === 'moon' });
const state = () => page.evaluate(() => ({ phase: voyage.state.phase, awake: Object.entries(voyage.state.things).filter(([, now]) => now.awake).map(([id]) => id) }));
try {
  if (what !== 'menu') {
    const result = await playByKeys(page, isOrder ? what.split(',') : ['moon', 'ring', 'storm']);
    console.log(JSON.stringify(result));
    assert.equal(result.phase, 'end');
    // The ship flies off, the picture goes dark, the last words show, and the title comes back.
    assert.ok(await page.evaluate(() => { for (let i = 0; i < 600 && !voyage.words.showing.over; i++) voyage.step(1 / 30, i % 30 === 0); return voyage.words.showing.over; }));
    assert.ok(await page.getByText('End of Chapter 1').isVisible());
    await page.evaluate(() => { for (let i = 0; i < 300; i++) voyage.step(1 / 30, false); });
    await page.waitForFunction(() => location.search === '' && globalThis.explorer?.loop, null, { timeout: 60000 });
    if (isOrder) {
      assert.deepEqual([...result.areas].sort(), ['husk', 'moon', 'ring', 'star', 'storm']);
      assert.deepEqual(result.finished, what.split(','));
      assert.deepEqual(result.lines.filter((id) => id !== 'dormant'), ['waking', 'growth', 'garden', 'star', 'end'].sort((a, b) => result.lines.indexOf(a) - result.lines.indexOf(b)));
    }
  } else {
    // Explore must not have been started, and nothing may come from another address.
    assert.equal(await page.evaluate(() => typeof explorer), 'undefined');
    assert.ok(await page.evaluate(() => performance.getEntriesByType('resource').every(({ name }) => name.startsWith(location.origin))));

    // Sound begins with the first key, M mutes, and Esc opens a menu that stops everything.
    await page.evaluate(() => voyage.loop.start());
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => voyage.state.time > 0.3, null, { timeout: 30000 });
    // Without a graphics card the shell is slow to draw, so most of the push is not drawn.
    await page.evaluate(() => { for (let i = 0; i < 600 && voyage.state.phase !== 'fly'; i++) voyage.step(1 / 30, false); });
    assert.equal(await page.evaluate(() => voyage.state.phase), 'fly');
    await page.keyboard.up('KeyW');
    assert.ok(await page.evaluate(() => voyage.sound.running));
    await page.keyboard.press('m');
    assert.equal(await page.evaluate(() => voyage.settings.get('muted')), true);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Go on' }).waitFor();
    const time = await page.evaluate(() => voyage.state.time);
    await page.waitForTimeout(500);
    assert.equal(await page.evaluate(() => voyage.state.time), time, 'the game stands still');
    await page.getByRole('button', { name: 'Sound: off' }).click();
    await page.getByRole('button', { name: /^Motion/ }).click();
    await page.getByRole('slider', { name: 'Music' }).fill('0.3');
    assert.equal(await page.evaluate(() => voyage.settings.get('musicVolume')), 0.3);
    assert.ok(await page.locator('.voyage-menu .keys').getByText('give light').isVisible());
    assert.equal(await page.locator('.voyage-menu .keys').getByText('burst').count(), 0, 'only the keys that do something yet');
    assert.equal(await page.evaluate(() => voyage.settings.get('reducedMotion')), true);
    await page.keyboard.press('Escape');
    await page.waitForFunction((before) => voyage.state.time > before, time);

    // The mouse steers, and its button flies.
    await page.mouse.move(560, 180);
    await page.mouse.down();
    const yaw = await page.evaluate(() => voyage.state.ship.yaw);
    await page.waitForFunction((before) => voyage.state.ship.yaw < before - 0.15 && voyage.state.ship.thrust > 0.3, yaw, { timeout: 30000 });
    await page.mouse.up();
    await page.evaluate(() => voyage.loop.stop());

    // Two minutes in, close the page and come back: what is awake stays awake.
    await playByKeys(page, ['ring', 'storm', 'moon'], 120);
    const before = await state();
    assert.ok(before.awake.length > 2);
    await open('voyage&paused&quality=low');
    assert.deepEqual((await state()).awake, before.awake);
    assert.equal(await page.evaluate(() => voyage.settings.get('reducedMotion')), true);

    // A hidden start never touches that progress. The keys 1 to 5 in the menu lead to them.
    await page.evaluate(() => voyage.pause(true));
    await page.keyboard.press('4');
    await page.waitForFunction(() => location.search === '?voyage=moon' && globalThis.voyage?.ready, null, { timeout: 60000 });
    await page.evaluate(() => voyage.loop.stop());
    await open('voyage&paused&quality=low');
    assert.deepEqual((await state()).awake, before.awake);

    // Begin again asks once more, and then does.
    await page.evaluate(() => voyage.pause(true));
    await page.getByRole('button', { name: 'Begin again' }).click();
    await page.getByRole('button', { name: /All growth is lost/ }).click();
    await page.waitForFunction(() => location.search === '?voyage' && globalThis.voyage?.ready, null, { timeout: 60000 });
    assert.equal((await state()).phase, 'husk');

    // And out, to the title and Explore.
    await page.evaluate(() => { voyage.loop.stop(); voyage.pause(true); });
    await page.getByRole('button', { name: 'Back to the title' }).click();
    await page.waitForFunction(() => location.search === '' && globalThis.explorer?.loop, null, { timeout: 60000 });
    assert.equal(await page.evaluate(() => typeof voyage), 'undefined');
  }
  assert.deepEqual(problems, []);
  console.log(`voyage ${what}: all fine`);
} finally {
  await close();
}

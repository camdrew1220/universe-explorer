// Plays Voyage in a real browser with real key presses, and tries everything around it.
// Usage: node tools/voyage-play.mjs            the way in, the pause menu, sound, saving, leaving
//        node tools/voyage-play.mjs ring,storm,moon     the whole chapter in that order, by keyboard
//        node tools/voyage-play.mjs nursery,twins,slow  Chapter 2 in that order
//        node tools/voyage-play.mjs star       from a hidden start to the end (`stay` and so on for Chapter 2)
//        node tools/voyage-play.mjs sight      the Dark Moon by a player that knows only what can be seen (tests/voyage/seeing.js)
//        node tools/voyage-play.mjs chapters   choosing a chapter, the look back, and the Memories page
import assert from 'node:assert/strict';
import { openVoyage } from './voyage-browser.mjs';

const [what = 'menu'] = process.argv.slice(2);
const two = /nursery|twins|slow|stay|center|shore/.test(what); // Chapter 2

/** Turns what the automatic player wants into keys going down and up, as a person's would. */
async function playByKeys(page, order, seconds = 3600, bySight = false) {
  return page.evaluate(async ({ order, seconds, two, bySight }) => {
    const { createAutoplay } = await import('./src/voyage/autoplay.js');
    const { COURSE } = two ? await import('./src/voyage/two/course.js') : {};
    const bot = bySight ? (await import('./tests/voyage/seeing.js')).createSeeing(voyage.game) : createAutoplay(voyage.game, { order, ...(two ? { course: COURSE } : {}) });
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
    for (let i = 0; state.phase !== 'end' && state.time < seconds && !(bySight && state.things['moon-garden'].awake); i++) {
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
  }, { order, seconds, two, bySight });
}

const isOrder = what.includes(',');
const { page, problems, open, url, close } = await openVoyage(isOrder || ['menu', 'chapters'].includes(what) ? `voyage&chapter=${two ? 2 : 1}&paused&quality=low` : `voyage=${what === 'sight' ? 'moon' : what}&paused&quality=low`, { width: 640, height: 360, reduced: what === 'moon' });
const state = () => page.evaluate(() => ({ phase: voyage.state.phase, awake: Object.entries(voyage.state.things).filter(([, now]) => now.awake).map(([id]) => id) }));
try {
  if (what === 'chapters') {
    // Somebody new: two chapters to choose from, and the second begins with a look back at the first.
    const start = async () => { await page.goto(`${url}?voyage`); await page.getByRole('group', { name: 'Choose a chapter' }).waitFor({ timeout: 60000 }); };
    const ready = () => page.waitForFunction(() => globalThis.voyage?.ready, null, { timeout: 60000 });
    await page.evaluate(() => { voyage.pause(true); onpagehide = null; });
    await start();
    await page.getByRole('button', { name: /Chapter 2/ }).click();
    await ready();
    await page.evaluate(() => voyage.loop.stop());
    assert.equal(await page.evaluate(() => location.search), '?voyage&chapter=2');
    assert.ok(await page.evaluate(() => Boolean(voyage.replay)), 'the look back');
    const names = await page.evaluate(() => { const seen = new Set(); for (let i = 0; i < 1200 && voyage.replay; i++) { voyage.step(1 / 30, i % 60 === 0); if (i % 60 === 0) for (const one of document.querySelectorAll('.ship-name')) if (Number(one.style.opacity) > 0.1) seen.add(one.firstChild.textContent); } return { over: !voyage.replay, seen: [...seen], grown: voyage.state.grown }; });
    assert.ok(names.over);
    assert.deepEqual(names.seen.sort(), ['The One Who Held On', 'The One Who Turned Back', 'The Small One', 'The Last to Leave', 'The Two Who Slept'].sort());
    assert.ok(Object.values(names.grown).every((level) => level >= 2), 'a well-grown ship');
    // Whoever has met somebody finds them in Memories, and can see the scene again.
    await page.evaluate(() => { const game = { met: ['ring-lost', 'storm-lost', 'nursery-star'], before: null, last: 2, ended: [1] }; onpagehide = null; localStorage.setItem('kept', JSON.stringify({ version: 1, game })); });
    await page.addInitScript(() => { const kept = localStorage.getItem('kept'); if (kept) localStorage.setItem('universe-explorer.voyage.journey', kept); });
    await open('voyage&chapter=2&paused&quality=low');
    await page.evaluate(() => { voyage.loop.stop(); voyage.replay?.skip(); for (let i = 0; i < 40; i++) voyage.step(1 / 30, false); });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Memories' }).click();
    const memories = page.getByRole('dialog', { name: 'Memories' });
    const small = memories.locator('.ships button', { hasText: 'The Small One' });
    await small.click();
    assert.equal(await page.evaluate(() => Boolean(voyage.replay)), false, 'the first click only calls it forward');
    assert.equal(await memories.locator('.ships button').count(), 3, 'held, turned, small');
    assert.equal(await memories.locator('.told strong').innerText(), 'The Small One');
    await page.waitForFunction(() => voyage.sound.running, null, { timeout: 10000 }); // its music, though the game stands still
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.scene), 'nursery-star');
    await page.keyboard.press('Enter');
    assert.ok(await page.evaluate(() => Boolean(voyage.replay)), 'the scene plays again');
    await page.keyboard.press('Escape');
    await page.evaluate(() => { for (let i = 0; i < 60; i++) voyage.step(1 / 30, i > 57); });
    await memories.waitFor();
  } else if (what === 'sight') {
    const result = await playByKeys(page, [], 400, true);
    console.log(JSON.stringify(result));
    assert.ok((await state()).awake.includes('moon-garden'), 'the light reached the garden');
  } else if (what !== 'menu') {
    const result = await playByKeys(page, isOrder ? what.split(',') : two ? ['nursery', 'twins', 'slow'] : ['moon', 'ring', 'storm']);
    console.log(JSON.stringify(result));
    assert.equal(result.phase, 'end');
    // The ship flies off, the picture goes dark, the last words show, and the title comes back.
    assert.ok(await page.evaluate(() => { for (let i = 0; i < 600 && !voyage.words.showing.over; i++) voyage.step(1 / 30, i % 30 === 0); return voyage.words.showing.over; }));
    assert.ok(await page.getByText(`End of Chapter ${two ? 2 : 1}`).isVisible());
    await page.evaluate(() => { for (let i = 0; i < 300; i++) voyage.step(1 / 30, false); });
    await page.waitForFunction(() => location.search === '' && globalThis.explorer?.loop, null, { timeout: 60000 });
    if (isOrder && two) {
      assert.deepEqual([...result.areas].sort(), ['center', 'nursery', 'shore', 'slow', 'stay', 'twins']);
      assert.deepEqual(result.finished.filter((id) => id !== 'shore'), [...what.split(','), 'stay', 'center']);
      assert.deepEqual([...result.lines].filter((id) => id !== 'dormant').sort(), ['are', 'leave', 'nursery', 'shore', 'slow', 'stay', 'twins']);
    } else if (isOrder) {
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
    await page.evaluate(() => { for (let i = 0; i < 900 && voyage.state.phase !== 'fly'; i++) voyage.step(1 / 30, false); });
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
    await open('voyage&chapter=1&paused&quality=low');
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
    await page.waitForFunction(() => location.search === '?voyage&chapter=1' && globalThis.voyage?.ready, null, { timeout: 60000 });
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

// Chapter 3 of Voyage in a real browser. Its four parts run at the same time, each in a browser of its own.
// Usage: node tools/voyage-finale.mjs [whole] [ending] [memories] [title]   (OUT=folder for pictures)
//   whole     the chapter from its first moment to the title, with real keys, and the star that stays, counted once
//   ending    holding and letting go of Space, tapping instead, sound that is off, less motion
//   memories  the two new ships, a scene of this chapter from another one and back, and the end again
//   title     one orange star beside Voyage for each time it was finished, and nothing for anybody else
import assert from 'node:assert/strict';
import { openVoyage } from './voyage-browser.mjs';

const KEY = 'universe-explorer.voyage.';
const keep = (game) => JSON.stringify({ version: 1, game });
const ALL = ['ring-lost', 'storm-lost', 'moon-garden', 'moon-seeds', 'nursery-star', 'twins-memory', 'slow-ship', 'stay-ship', 'center-heart', 'last-petal', 'first-ship', 'hollow', 'ending'];
const SMALL = { width: 640, height: 360 };
const journeyOf = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.game, `${KEY}journey`);
const shot = (page, name) => (process.env.OUT ? page.screenshot({ path: `${process.env.OUT}/finale-${name}.jpg`, type: 'jpeg', quality: 88, timeout: 120000 }) : null);

/** Plays by keys until `until` (source of a function of the state) says so. */
const play = (page, until, seconds = 2400) => page.evaluate(async ({ until, seconds }) => {
  const { createPlayer } = await import('./src/voyage/three/player.js');
  const bot = createPlayer(voyage.game);
  const done = new Function('s', `return ${until}`);
  const { state } = voyage;
  const send = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
  const down = new Set();
  const hold = (code, on) => { if (on === down.has(code)) return; if (on) down.add(code); else down.delete(code); send(on ? 'keydown' : 'keyup', code); };
  const owed = { x: 0, y: 0 };
  const steer = (axis, wanted, less, more) => { owed[axis] += wanted; const now = Math.abs(owed[axis]) >= 0.5 ? Math.sign(owed[axis]) : 0; owed[axis] -= now; hold(more, now > 0); hold(less, now < 0); };
  const seen = { lines: new Set(), lessons: new Set(), signs: new Set(), title: false };
  const from = state.time;
  for (let i = 0; !done(state) && state.time - from < seconds; i++) {
    const input = bot();
    hold('KeyW', input.thrust); hold('KeyS', input.brake); hold('Space', input.give);
    steer('x', input.steerX, 'ArrowLeft', 'ArrowRight'); steer('y', input.steerY, 'ArrowDown', 'ArrowUp');
    voyage.step(1 / 30, i % 600 === 0);
    if (i % 15 === 0) { const { line, lesson, sign, title } = voyage.words.showing; if (line) seen.lines.add(line); if (lesson) seen.lessons.add(lesson); if (sign) seen.signs.add(`${sign} in ${state.phase}`); seen.title ||= title; }
    if (i % 900 === 0) await new Promise((resolve) => { setTimeout(resolve); });
  }
  for (const code of [...down]) hold(code, false);
  return { phase: state.phase, minutes: Number(((state.time - from) / 60).toFixed(1)), lines: [...seen.lines], lessons: [...seen.lessons], signs: [...seen.signs], title: seen.title };
}, { until, seconds });

const PARTS = {
  async whole() {
    const { page, problems, open, close } = await openVoyage('voyage&chapter=3&paused&quality=low', SMALL);
    try {
      const told = await play(page, "s.phase === 'after' && s.end.lit > 3");
      console.log(`whole: ${told.minutes} minutes to the star; ${told.lessons.length} lessons; lines ${told.lines.join(', ')}`);
      assert.deepEqual(told.lines.filter((id) => id !== 'dormant'), ['deep', 'noble', 'taken', 'yield']);
      assert.ok(told.signs.includes('Space in fly'), told.signs.join());
      assert.equal((await journeyOf(page)).stars, 1);
      // Whoever leaves now has finished: nothing is played twice, and no second star.
      await open('voyage&chapter=3&paused&quality=low');
      assert.equal(await page.evaluate(() => voyage.state.phase), 'arriving');
      assert.equal((await journeyOf(page)).stars, 1);
      assert.deepEqual((await journeyOf(page)).ended, [3]);
      await open('voyage=after&paused&quality=low');
      const end = await play(page, 's.over', 400);
      assert.ok(end.title && end.signs.includes('W in seed'), JSON.stringify(end));
      assert.equal((await journeyOf(page)).stars, 1, 'a start for testing never counts');
      assert.deepEqual(problems, []);
    } finally { await close(); }
  },
  async ending() {
    const { page, problems, open, close } = await openVoyage('voyage=end&paused&quality=low', { ...SMALL, reduced: true });
    try {
      await play(page, "s.end.part === 'gives' && s.end.held > 20");
      const rest = async (seconds) => page.evaluate((n) => { for (let i = 0; i < n * 30; i++) voyage.step(1 / 30, i === n * 30 - 1); return { held: voyage.state.end.held, sign: voyage.words.showing.sign, phase: voyage.state.phase }; }, seconds);
      const [one, two] = [await rest(4), await rest(60)];
      assert.equal(one.held, two.held, 'it waits');
      assert.equal(two.sign, 'Space');
      await page.keyboard.down('KeyW');
      await rest(2);
      await page.keyboard.up('KeyW');
      assert.equal(await page.evaluate(() => voyage.state.end.part), 'free', 'I may leave again');
      await play(page, 's.end.held > 71.5');
      assert.ok((await rest(3)).held < 70, 'letting go in the dark brings me back');
      assert.equal(await page.evaluate(() => voyage.state.phase), 'fly');
      // The setting to tap: once to begin, once more in the silence.
      await open('voyage=end&paused&quality=low');
      await page.evaluate(() => voyage.loop.stop());
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'At the end: hold Space' }).click();
      await page.getByRole('button', { name: 'At the end: tap Space' }).waitFor();
      await shot(page, 'menu');
      await page.keyboard.press('Escape');
      const taps = await page.evaluate(() => {
        const tap = () => { dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' })); voyage.step(1 / 30, false); dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' })); voyage.step(1 / 30, false); };
        const { state } = voyage;
        Object.assign(state.ship.position, { x: 0, y: 0, z: -18600 });
        const until = (done, most = 120) => { for (let i = 0; i < most * 30 && !done(); i++) voyage.step(1 / 30, false); return done(); };
        const steps = [until(() => state.end.part === 'asks')];
        until(() => false, 12);
        tap();
        steps.push(until(() => state.end.held >= 70), state.phase === 'fly' && !until(() => state.phase === 'after', 9)); // without a second press the star does not light
        tap();
        steps.push(until(() => state.phase === 'after', 12));
        return steps;
      });
      assert.deepEqual(taps, [true, true, true, true]);
      assert.deepEqual(problems, []);
    } finally { await close(); }
  },
  async memories() {
    const storage = { [`${KEY}journey`]: keep({ met: ALL, before: null, last: 1, ended: [1, 2, 3], stars: 2 }) };
    const { page, problems, close } = await openVoyage('voyage&chapter=1&paused&quality=low', { width: 1280, height: 720, storage });
    try {
      await page.evaluate(() => { for (let i = 0; i < 400; i++) voyage.step(1 / 30, false); });
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Memories' }).click();
      const memories = page.getByRole('dialog', { name: 'Memories' });
      assert.equal(await memories.locator('.ships button').count(), 10);
      await memories.locator('.ships button', { hasText: 'The One Who Carried Me' }).click();
      await page.waitForTimeout(2500);
      await shot(page, 'memories');
      assert.equal(await memories.locator('.told q').innerText(), 'I could only carry one.');
      await memories.getByRole('button', { name: /among the seeds/ }).click();
      await page.waitForFunction(() => globalThis.voyage?.ready && voyage.replay, null, { timeout: 60000 });
      assert.equal(await page.evaluate(() => `${location.search} ${voyage.replay.clip}`), '?voyage&chapter=3 hollow');
      await page.evaluate(() => voyage.loop.stop());
      await page.keyboard.press('Escape');
      await page.evaluate(() => { for (let i = 0; i < 90; i++) voyage.step(1 / 30, i > 87); });
      await memories.waitFor();
      await memories.locator('.ships button.all').click();
      await memories.getByRole('button', { name: /the end/ }).click();
      await page.waitForFunction(() => location.search === '?voyage=end' && globalThis.voyage?.ready, null, { timeout: 60000 });
      await page.goto(page.url().replace(/\?.*/, '?voyage'));
      await page.getByRole('button', { name: /Chapter 3/ }).waitFor({ timeout: 60000 });
      await page.waitForTimeout(1500);
      await shot(page, 'chapters');
      assert.deepEqual(problems, []);
    } finally { await close(); }
  },
  async title() {
    for (const stars of [3, 0]) {
      const { page, problems, close } = await openVoyage('voyage=ring&paused&quality=low', { width: 1280, height: 720, storage: { [`${KEY}journey`]: keep({ met: [], before: null, last: 1, ended: [], stars }) } });
      try {
        await page.evaluate(() => { onpagehide = null; });
        await page.goto(page.url().replace(/\?.*/, '?title&paused'));
        await page.waitForFunction(() => globalThis.explorer, null, { timeout: 60000 });
        await page.evaluate(async () => { const { loop, title: { film }, view } = explorer; const { render } = view; view.render = () => {}; globalThis.drawAgain = () => { view.render = render; loop.step(0.1); }; loop.step(0); film.finish(); while (!film.gameReady || !film.canOpen) await new Promise((resolve) => { setTimeout(resolve, 20); }); for (let i = 0; i < 420; i++) loop.step(0.1); });
        await page.locator('#title .begin').click();
        await page.evaluate(() => { for (let i = 0; i < 12; i++) explorer.loop.step(0.1); });
        assert.equal(await page.locator('#title .choice .stars i').count(), stars);
        if (stars && process.env.OUT) { await page.evaluate(() => drawAgain()); await shot(page, 'title'); }
        assert.deepEqual(problems, []);
      } finally { await close(); }
    }
  },
};
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PARTS);
await Promise.all(wanted.map(async (name) => {
  const from = performance.now();
  try { await PARTS[name](); console.log(`PASS ${name} (${((performance.now() - from) / 1000).toFixed(0)} s)`); } catch (error) { process.exitCode = 1; console.log(`FAIL ${name}: ${String(error.stack).slice(0, 1400)}`); }
}));

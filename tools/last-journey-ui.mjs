// The Last Journey as a player meets it, in a real browser: earning it, the symbol, no words on the
// way, skipping, pausing, the stillness, and the way home by a click.
// Usage: node tools/last-journey-ui.mjs [folder for pictures]
import assert from 'node:assert/strict';
import { openApp } from './browser.mjs';

const [folder] = process.argv.slice(2);
const { page, problems, close } = await openApp('date=2026-12-24T19:00:00Z&at=earth', { width: 900, height: 560 });
page.setDefaultTimeout(60000);
const run = (body, value) => page.evaluate(body, value);
const until = (body, value) => page.waitForFunction(body, value);
const picture = async (name) => { if (folder) await page.screenshot({ path: `${folder}/${name}.png`, timeout: 60000 }); };
const symbol = page.locator('.last-journey');
/** Everything of the interface that can be seen now. */
const showing = () => run(() => [...document.querySelectorAll('#ui > *')].filter((one) => {
  const { visibility, display, opacity } = getComputedStyle(one);
  return visibility !== 'hidden' && display !== 'none' && Number(opacity) > 0.01 && one.getClientRects().length;
}).map(({ className }) => className));
const visit = async (id, count) => {
  await run((id) => explorer.flight.jumpTo(id), id);
  await until((count) => explorer.journey.progress.galaxies.length === count, count);
};
try {
  await run(() => {
    for (const [key, value] of Object.entries({ quality: 'low', guideSeen: true })) explorer.settings.set(key, value);
    document.querySelector('.guide button')?.click();
  });

  // No list and no search gives the edge away.
  await page.keyboard.press('o');
  await page.locator('.destinations input').fill('edge of what we can see');
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.world:visible', { hasText: 'Edge of' }).count(), 0);
  await page.keyboard.press('Escape');

  // Three galaxies earn it; a companion does not count; and it shows only outside the Milky Way.
  await visit('andromeda', 1);
  await visit('cigar', 2);
  await run(() => explorer.flight.jumpTo('m32'));
  await page.waitForTimeout(4000);
  assert.equal(await run(() => explorer.journey.progress.galaxies.length), 2);
  assert.ok(await symbol.isHidden(), 'nothing gives it away before');
  await visit('m87', 3);
  await symbol.waitFor();
  await page.waitForTimeout(3500);
  await picture('symbol');
  await run(() => explorer.flight.jumpTo('saturn'));
  await symbol.waitFor({ state: 'hidden' });
  await run(() => explorer.flight.jumpTo('andromeda'));
  await symbol.waitFor();
  await symbol.hover();
  await page.waitForTimeout(700);
  assert.equal(await run(() => getComputedStyle(document.querySelector('.last-journey span')).opacity), '1');
  await picture('symbol-name');

  // It starts at once, and every word goes.
  await symbol.click();
  await until(() => explorer.journey.phase === 'out' && explorer.journey.time > 3);
  assert.deepEqual(await showing(), []);
  await page.mouse.move(400, 10);
  await page.keyboard.press('w');
  await page.waitForTimeout(800);
  assert.deepEqual(await showing(), [], 'nothing brings it back on the way');

  // It waits while the window is left.
  await run(() => dispatchEvent(new Event('blur')));
  await until(() => explorer.journey.paused);
  const before = await run(() => explorer.journey.time);
  await page.waitForTimeout(1500);
  assert.equal(await run(() => explorer.journey.time), before);
  await run(() => dispatchEvent(new Event('focus')));
  await until((before) => explorer.journey.time > before + 0.2, before);

  // Esc goes on to each next part.
  for (const part of ['back-in-time', 'wall', 'turn', 'stillness']) {
    await page.keyboard.press('Escape');
    await until((part) => explorer.journey.part === part && explorer.journey.dark === 0, part);
  }
  await picture('stillness');
  assert.deepEqual(await showing(), []);
  await page.mouse.move(400, 300);
  await page.waitForTimeout(500);
  assert.deepEqual(await showing(), [], 'the mouse alone does not bring it back');
  await page.mouse.move(400, 12);
  await until(() => !document.querySelector('#ui').classList.contains('is-away'));
  await page.waitForTimeout(900);
  assert.ok((await showing()).length > 2, 'the top of the screen does');
  await picture('stillness-display');
  await until(() => document.querySelector('#ui').classList.contains('is-away'));

  // Home comes back, and a click on it is the way home.
  await run(() => explorer.journey.seek('still', 70));
  await page.waitForTimeout(600);
  const at = await run(() => explorer.view.project(explorer.atlas.get('sun').position));
  assert.ok(at.inFront, 'home is in view');
  await page.mouse.click(at.x + 8, at.y + 5);
  await until(() => explorer.journey.phase === 'home');
  await page.keyboard.press('Escape');
  await until(() => explorer.journey.part === 'milky-way');
  await run(() => explorer.journey.seek('home', 73));
  assert.deepEqual(await showing(), []);
  await until(() => explorer.journey.phase === 'off');
  await page.waitForTimeout(2800);
  assert.ok((await showing()).length > 2, 'the display is back');
  assert.equal(await run(() => explorer.flight.state.nearestId), 'earth');
  await picture('home');

  // Progress outlives the page.
  assert.equal(await run(() => JSON.parse(localStorage.getItem('universe-explorer.journey')).galaxies.length), 3);

  assert.deepEqual(problems, []);
  console.log('PASS The Last Journey');
} catch (error) {
  await picture('failed');
  console.error(await run(() => { const { phase, part, time, dark, paused } = explorer.journey; return JSON.stringify({ phase, part, time, dark, paused }); }));
  throw error;
} finally {
  await close();
}

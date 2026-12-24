// Uses the parts of the interface that reach beyond our galaxy, in a real browser.
// Usage: node tools/universe-ui.mjs [folder for pictures]
import assert from 'node:assert/strict';
import { openApp } from './browser.mjs';

const [folder] = process.argv.slice(2);
const { page, problems, close } = await openApp('date=2026-12-24T19:00:00Z&at=earth');
const see = (selector) => page.locator(selector);
const text = (selector) => see(selector).first().textContent();
const run = (body, value) => page.evaluate(body, value);
const picture = async (name) => { if (folder) await page.screenshot({ path: `${folder}/${name}.png`, timeout: 60000 }); };
try {
  await run(() => {
    for (const [key, value] of Object.entries({ quality: 'low', guideSeen: true })) explorer.settings.set(key, value);
    document.querySelector('.guide button')?.click();
  });

  // Hold Y toward Andromeda from Earth: it names the galaxy, and G flies there.
  await run(() => {
    const { flight } = explorer;
    flight.setTarget('andromeda');
  });
  await page.keyboard.press('r');
  await page.keyboard.press('f');
  await page.waitForTimeout(4000);
  await page.keyboard.down('y');
  await page.locator('.scope', { hasText: 'Andromeda Galaxy' }).waitFor({ timeout: 40000 });
  await page.locator('.scope', { hasText: '2.50 million light-years' }).waitFor();
  assert.ok(await see('.scope .truth').isVisible(), 'the telescope says how true the place is');
  assert.equal(await see('.top .telescope').getAttribute('aria-pressed'), 'true');
  await picture('telescope');
  await page.keyboard.up('y');
  await see('.scope').waitFor({ state: 'hidden' });
  await see('.top .telescope').click();
  await page.locator('.scope', { hasText: 'Andromeda Galaxy' }).waitFor({ timeout: 40000 });
  await page.keyboard.press('Escape');
  await see('.scope').waitFor({ state: 'hidden' });

  // The Universe tab and the search.
  await page.keyboard.press('o');
  await see('.destinations .tabs').getByRole('button', { name: 'Universe' }).click();
  await page.locator('.section', { hasText: 'Imagined galaxies' }).waitFor();
  assert.equal(await page.locator('.world:visible', { hasText: 'Saturn' }).count(), 0);
  await picture('tab');
  await see('.destinations input').fill('m31');
  await page.locator('.picked h3', { hasText: 'Andromeda Galaxy' }).waitFor();
  await see('.destinations input').fill('colliding');
  await page.locator('.world:visible', { hasText: 'The Tempest' }).waitFor();
  await page.keyboard.press('Escape');

  // At Andromeda: early humans, the card, and the map.
  await run(() => explorer.flight.jumpTo('andromeda'));
  await page.locator('.home-light', { hasText: 'about 2.3 million years ago.' }).waitFor();
  assert.match(await text('.home-light p.dim'), /stone tools/);
  await page.keyboard.press('i');
  await page.locator('.info .summary', { hasText: 'nearest large galaxy' }).waitFor();
  await page.keyboard.press('k');
  await page.locator('.map-foot', { hasText: 'The nearest galaxies' }).waitFor();
  await page.waitForTimeout(1500);
  await picture('andromeda');
  for (const name of ['Galaxies near ours', 'Threads and voids', 'Past the maps', 'All we can see']) {
    await page.getByLabel('Show more').click();
    await page.locator('.map-foot', { hasText: name }).waitFor();
    if (folder) { await page.waitForTimeout(900); await see('.map').screenshot({ path: `${folder}/map-${name.toLowerCase().replaceAll(' ', '-')}.png` }); }
  }
  await page.keyboard.press('i');

  // Entering an Imagined galaxy says so; from there no light from Earth has arrived.
  await run(() => explorer.flight.jumpTo('tempest'));
  await page.locator('.crossing.is-on', { hasText: 'Entering The Tempest' }).waitFor();
  await page.locator('.home-light', { hasText: 'No light from Earth has come this far yet.' }).waitFor();
  assert.match(await text('.home-light p.dim'), /before the Sun or Earth existed/);
  await picture('tempest');
  await page.keyboard.press('k');

  // At the edge the whole display goes while nothing moves, and comes back with the mouse.
  await run(() => { explorer.universe.ending.calm = 1; explorer.universe.ending.hush = 1; explorer.universe.ending.update = () => {}; });
  await page.mouse.move(500, 300);
  await page.locator('#ui.is-hushed').waitFor({ timeout: 20000 });
  await page.waitForTimeout(4000);
  const showing = () => run(() => Number(getComputedStyle(document.querySelector('.dash')).opacity) * Number(getComputedStyle(document.getElementById('ui')).opacity));
  assert.ok(await showing() < 0.02, 'nothing is left on screen');
  await picture('hushed');
  await page.mouse.move(520, 320);
  await page.locator('#ui.is-hushed').waitFor({ state: 'detached' });
  await page.waitForTimeout(2500);
  assert.ok(await showing() > 0.9, 'the display is back');

  assert.deepEqual(problems, []);
  console.log('PASS interface of the universe');
} catch (error) {
  await picture('failed');
  throw error;
} finally {
  await close();
}

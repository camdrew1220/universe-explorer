// Uses the interface in a real browser the way a person would.
// Usage: node tools/ui.mjs
import assert from 'node:assert/strict';
import { openApp } from './browser.mjs';

const { page, problems, close } = await openApp('date=2026-12-22T19:00:00Z');
const see = (selector) => page.locator(selector);
const visible = async (selector) => assert.ok(await see(selector).isVisible(), `${selector} is visible`);
const hidden = async (selector) => assert.ok(!(await see(selector).isVisible()), `${selector} is hidden`);
const state = () => page.evaluate(() => {
  const { targetId, mode, speedId } = explorer.flight.state;
  return { targetId, mode, speedId, blocked: explorer.input.blocked };
});
try {
  // The guide greets a new visitor, follows what they do, and does not come back.
  await visible('.guide');
  await page.keyboard.down('ArrowRight');
  await page.getByText('Get moving').waitFor();
  await page.keyboard.up('ArrowRight');
  await page.getByRole('button', { name: 'Skip the guide' }).click();
  await hidden('.guide');
  assert.equal(await page.evaluate(() => explorer.settings.get('guideSeen')), true);

  // Fly somewhere by typing its name. Letters must not reach the ship.
  await page.keyboard.press('o');
  assert.equal((await state()).blocked, true);
  await page.keyboard.type('titan');
  assert.equal(await see('.picked h3').textContent(), 'Titan');
  await page.getByLabel('Speed for the trip').click();
  await see('.speed-list [data-speed="c1"]').click();
  await page.getByRole('button', { name: 'Fly there Enter' }).click();
  await hidden('.destinations');
  assert.deepEqual(await state(), { targetId: 'titan', mode: 'autopilot', speedId: 'c1', blocked: false });
  await page.waitForTimeout(300);
  const [arrive, light] = await see('.target .numbers dd').allTextContents().then((all) => all.slice(1));
  assert.equal(arrive, light, 'at 1x, arrival equals the light-speed time');
  await visible('.target .progress');

  // Everything above 1x is marked as impossible.
  assert.equal(await see('.ftl .caption').textContent(), 'Impossible: faster than light.');
  assert.equal(await see('.ftl .stop').count(), 3);

  // The accuracy label is on screen in every state, photo mode included.
  await visible('.place .truth');
  await page.keyboard.press('i');
  await visible('.info');
  await page.keyboard.press('h');
  await visible('.menu');
  await page.getByRole('button', { name: 'Settings' }).last().click();
  await page.getByRole('button', { name: 'Kilometers' }).click();
  await page.getByRole('button', { name: 'Credits' }).click();
  await page.getByText('Three.js 0.188.0').waitFor();
  await page.keyboard.press('Escape');
  await hidden('.menu');
  await page.waitForTimeout(300);
  assert.match(await see('.place p').first().textContent(), / km /);

  await page.keyboard.press('l');
  await page.waitForTimeout(200);
  assert.equal(await see('.name:visible').count(), 0, 'names are off');
  await page.keyboard.press('p');
  await hidden('.dash');
  await visible('.photo-bar .truth');
  const saving = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  assert.match((await saving).suggestedFilename(), /^universe-explorer-.+\.png$/);
  await page.keyboard.press('Escape');
  await visible('.dash');

  await page.reload();
  await page.waitForFunction(() => globalThis.explorer);
  await hidden('.guide');
  assert.equal(await page.evaluate(() => explorer.settings.get('units')), 'km', 'settings are remembered');
  assert.deepEqual(problems, []);
  console.log('PASS interface');
} finally {
  await close();
}

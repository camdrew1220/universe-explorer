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

  // With the destinations open there is only one set of trip buttons.
  await page.keyboard.press('o');
  await visible('.picked .actions');
  await hidden('.target .actions');
  await page.keyboard.press('Escape');
  await visible('.target .actions');

  // The speed list stays on screen, and choosing from it does not end the trip.
  await page.keyboard.press('o');
  await page.getByLabel('Speed for the trip').click();
  const listBox = await see('.speed-list').boundingBox();
  assert.ok(listBox.x > 0 && listBox.x + listBox.width <= 1280 && listBox.y > 0, 'the speed list fits on screen');
  await see('.speed-list [data-speed="c010"]').click();
  await page.keyboard.press('Escape');
  await hidden('.destinations');
  assert.equal((await state()).mode, 'autopilot');
  await see('.selector .stop').nth(9).click();
  assert.deepEqual([(await state()).mode, (await state()).speedId], ['autopilot', 'c10']);
  await see('.selector .stop').nth(8).click();
  for (const [width, height] of [[1728, 1000], [1280, 720], [1240, 720], [1070, 700], [1050, 700], [900, 700], [700, 700]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    const outside = await page.evaluate(() => [...document.querySelectorAll('#ui .dash *, #ui .top *, #ui .place *')]
      .filter((node) => { const box = node.getBoundingClientRect(); return box.width > 0 && (box.right > innerWidth || box.left < 0 || box.bottom > innerHeight); })
      .map((node) => node.className || node.textContent));
    assert.deepEqual(outside, [], `everything fits at ${width} pixels wide`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  // The Free cam button and its key show the same state.
  const freeCam = page.getByRole('button', { name: 'Free cam' });
  await freeCam.click();
  assert.equal(await freeCam.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('z');
  assert.equal(await freeCam.getAttribute('aria-pressed'), 'false');

  // Reverse is named beside the speed, and speeds above 1x are marked where they are shown.
  await see('.stop-trip').click();
  assert.equal((await state()).mode, 'manual');
  await page.keyboard.press('b');
  await page.keyboard.press('Space');
  await page.locator('.speed .reverse').waitFor({ state: 'visible' });
  await page.keyboard.press('7');
  await page.getByText('Impossible: faster than light.').first().waitFor();
  await page.locator('.speed .impossible', { hasText: 'Impossible' }).waitFor();
  assert.equal(await see('.speed .number').textContent(), '10×');
  await page.keyboard.press('x');
  await page.locator('.speed .reverse').waitFor({ state: 'hidden' });

  // Everything above 1x is marked as impossible.
  assert.equal(await see('.ftl .caption').textContent(), 'Impossible: faster than light.');
  assert.equal(await see('.ftl .stop').count(), 8);

  // Only the speeds that make sense here are offered, and the number keys follow them.
  const offered = () => page.evaluate(() => [...document.querySelectorAll('.selector .stop')].filter((stop) => stop.offsetParent).map((stop) => stop.dataset.speed));
  assert.deepEqual((await offered()).slice(-3), ['c10', 'c100', 'c1000'], 'near worlds');
  await page.evaluate(() => explorer.flight.setTarget('andromeda'));
  await page.waitForFunction(() => explorer.flight.state.speeds.includes('c1e12'));
  await page.waitForTimeout(200);
  assert.equal((await offered()).at(-1), 'c1e12', 'a speed that suits the target joins them');
  await page.keyboard.press('0');
  assert.equal((await state()).speedId, 'c1e12');
  await page.keyboard.press('[');
  assert.equal((await state()).speedId, 'c1000');
  await page.keyboard.press('1');
  await page.keyboard.press('o');
  await page.locator('.destinations .tabs [aria-pressed="true"]', { hasText: 'Universe' }).waitFor();
  await page.keyboard.press('Escape');
  await page.evaluate(() => explorer.flight.setTarget('titan'));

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

  // Out among the stars: names, light-years, the label and the galaxy's fact card.
  await page.keyboard.press('l');
  await page.evaluate(() => { explorer.flight.jumpTo('vega'); explorer.flight.setTarget('sun'); explorer.flight.selectSpeed('c1e6'); });
  await page.waitForTimeout(400);
  assert.equal(await see('.ftl .stop[aria-pressed="true"] .stop-label').textContent(), '1M×');
  assert.equal(await see('.place h1').textContent(), 'Vega');
  assert.match(await see('.target .numbers dd').first().textContent(), /^25\.\d+ light-years$/);
  await page.locator('.info', { hasText: 'The sky around you' }).waitFor();
  await page.keyboard.press('i');
  await page.keyboard.press('o');
  await page.keyboard.type('betel');
  await page.locator('.picked h3', { hasText: 'Betelgeuse' }).waitFor();
  // Tabs, and a Cruise is suggested where an exact speed would take years.
  await page.getByRole('button', { name: 'Solar system' }).click();
  assert.equal(await page.getByRole('button', { name: 'Saturn' }).first().isVisible(), true);
  assert.equal(await page.locator('.world', { hasText: 'Betelgeuse' }).isVisible(), false);
  await see('.destinations .tabs').getByRole('button', { name: 'Galaxy' }).click();
  await page.locator('.world', { hasText: 'Betelgeuse' }).click();
  assert.equal(await see('.destinations .trip-style [aria-pressed="true"]').textContent(), '30s');
  await page.keyboard.press('Escape');

  // Light from home, the galaxy map, and one click to go home.
  assert.match(await see('.home-light p').first().textContent(), /^Light from home left Earth 25 years ago, in 200\d\.$/);
  await page.keyboard.press('k');
  await visible('.map');
  await page.locator('.map-you', { hasText: 'You are here' }).waitFor();
  await page.getByLabel('Close in').click();
  await page.locator('.map-foot', { hasText: 'Our part of the galaxy' }).waitFor();
  for (const [width, height] of [[1280, 720], [1000, 700], [900, 700]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    const [map, dash, top] = await Promise.all(['.map', '.dash', '.top'].map((name) => see(name).boundingBox()));
    assert.ok(map.x >= 0 && map.x + map.width <= width && map.y >= top.y + top.height && map.y + map.height <= dash.y + 26, `the map fits at ${width} pixels wide`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.keyboard.press('k');
  await hidden('.map');
  await see('.top .home').click();
  assert.deepEqual([(await state()).mode, (await state()).targetId], ['autopilot', 'earth']);
  assert.equal(await page.evaluate(() => explorer.flight.state.trip.cruise && explorer.settings.get('cruiseSeconds')), 0, 'going home changes no setting');
  await hidden('.top .home');
  await page.keyboard.press('x');

  // An Imagined region says so on the way in.
  const region = await page.evaluate(() => explorer.atlas.places.find(({ drawn, group }) => drawn && group === 'imagined')?.id);
  if (region) {
    await page.evaluate((id) => explorer.flight.jumpTo(id), region);
    await see('.crossing').waitFor(); // it comes with the next frame drawn
    assert.equal(await see('.crossing .truth').textContent(), 'Imagined');
    assert.equal(await see('.place .truth').textContent(), 'Imagined');
    await page.waitForTimeout(300);
    assert.ok(!(await see('.name:visible').allTextContents()).includes('Sagittarius A*'), 'names of distant places are out of the way');
  }

  // Left alone, the whole display stays.
  await page.evaluate(() => explorer.flight.jumpTo('saturn')); // quicker to draw than a cloud
  await page.mouse.move(600, 300);
  await page.waitForTimeout(8000);
  for (const part of ['.dash', '.place h1', '.place .truth-button .more', '.target .unselect']) await visible(part);
  assert.ok(await see('.top button:visible').count() > 5 && await see('.name:visible').count() > 0, 'buttons and names stay');

  // Unselecting clears the target and everything about it, and nothing comes back by itself.
  const nothingSelected = async () => {
    await see('.target .unselect').waitFor({ state: 'hidden' });
    assert.deepEqual([(await state()).targetId, (await state()).mode], [null, 'manual']);
    assert.equal(await see('.target-name').textContent(), 'No target');
    await see('.reticle').waitFor({ state: 'hidden' });
    for (const part of ['.arrow', '.target .numbers', '.target .keep', '.kept', '.target .progress']) await hidden(part);
    await visible('.target .actions .primary:not([hidden])');
  };
  await page.keyboard.press('v');
  await see('.kept').waitFor({ state: 'visible' });
  await see('.target .unselect').click();
  await nothingSelected();
  assert.equal(await page.evaluate(() => explorer.flight.state.keepInViewId), null);
  await page.keyboard.press('Space');
  await page.waitForTimeout(1500);
  await nothingSelected();
  await page.keyboard.press('x');

  // It stops a trip to the target, but not a trip to somewhere else.
  const flyTo = (id, then) => page.evaluate(([to, next]) => {
    explorer.flight.setTarget(to);
    explorer.flight.engageAutopilot({ seconds: 60 });
    if (next) explorer.flight.setTarget(next);
  }, [id, then]);
  await flyTo('vega');
  assert.equal((await state()).mode, 'autopilot');
  await page.keyboard.press('u');
  await nothingSelected();
  await flyTo('vega', 'betelgeuse');
  await page.keyboard.press('u');
  await see('.target .unselect').waitFor({ state: 'hidden' });
  assert.deepEqual([(await state()).targetId, (await state()).mode], [null, 'autopilot']);
  await page.locator('.target .clock', { hasText: 'Flying to Vega' }).waitFor();
  await see('.stop-trip').click();
  await nothingSelected();

  await page.reload();
  await page.waitForFunction(() => globalThis.explorer);
  await hidden('.guide');
  assert.equal(await page.evaluate(() => explorer.settings.get('units')), 'km', 'settings are remembered');
  assert.deepEqual(problems, []);
  console.log('PASS interface');
} finally {
  await close();
}

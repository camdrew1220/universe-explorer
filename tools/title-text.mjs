// Real browser check of the words, Begin, sound and settings of the title sequence.
// Usage: node tools/title-text.mjs
import assert from 'node:assert/strict';
import { openApp } from './browser.mjs';

const { page, problems, close } = await openApp('title&paused', { width: 640, height: 360 });
const state = () => page.evaluate(() => {
  const { title, audio, input, settings } = explorer;
  return { phase: title.phase, mode: title.mode, begun: title.begun, sound: audio.running, blocked: input.blocked, muted: settings.get('muted') };
});
const step = (seconds) => page.evaluate((count) => { for (let i = 0; i < count; i++) explorer.loop.step(0.1); }, Math.round(seconds * 10));
// Only the words matter here, so the pictures load but are not drawn.
const getReady = () => page.evaluate(async () => {
  const { loop, title, view } = explorer;
  view.render = () => {};
  const { film } = title;
  loop.step(0);
  film.finish();
  while (!film.gameReady || !film.canOpen || !['leaving', 'galaxy'].every(film.sceneReady)) await new Promise((resolve) => setTimeout(resolve, 20));
});
const open = async (query) => {
  await page.goto(`${page.url().split('?')[0]}?${query}`);
  await page.waitForFunction(() => globalThis.explorer);
  await getReady();
  await step(2);
};
const soundRuns = (on) => page.waitForFunction((want) => { explorer.loop.step(0.01); return explorer.audio.running === want; }, on);
const see = (selector) => page.locator(`#title ${selector}`);
const opacity = (selector) => see(selector).evaluate((node) => (node.style.visibility === 'hidden' ? 0 : Number(getComputedStyle(node).opacity)));

try {
  await getReady();
  await page.setViewportSize({ width: 1280, height: 720 });
  // First visit: from black, with the display hidden and only the sound button offered.
  await step(0.5);
  assert.deepEqual(await state(), { phase: 'playing', mode: 'intro', begun: false, sound: false, blocked: true, muted: false });
  assert.deepEqual([await see('.begin').isVisible(), await see('.skip').isVisible()], [false, false]);
  assert.equal(await see('h1').isVisible(), false);
  assert.equal(await page.locator('#ui .top').isVisible(), false);

  // The sound button starts music and not the game, by mouse and by keyboard.
  await page.getByRole('button', { name: 'Sound on' }).click();
  await soundRuns(true);
  await page.getByRole('button', { name: 'Sound off' }).press('Enter');
  await step(0.1);
  assert.deepEqual([(await state()).muted, (await state()).phase, (await state()).begun], [true, 'playing', false]);
  await page.keyboard.press('m');
  assert.equal((await state()).muted, false);
  await page.keyboard.press('o'); // the display's own keys rest
  assert.equal(await page.locator('#ui .destinations').isVisible(), false);

  // The words follow the timeline.
  await step(9.5);
  assert.deepEqual([await opacity('.skip'), await see('.begin').isVisible()], [0.62, false], 'a faint Skip while the film plays');
  await step(25);
  await page.getByRole('heading', { name: 'Explore Our Universe' }).waitFor();
  await page.getByText('All this light, and most of it still unseen.').waitFor();
  assert.deepEqual([await opacity('.words p'), await opacity('.begin'), await opacity('.truth')].map(Math.round), [1, 0, 1]);
  const early = await opacity('.begin');
  assert.ok(early > 0.25 && !(await see('.skip').isVisible()), 'Begin has taken over, not yet at full light');
  assert.equal(await see('.again').isVisible(), false, 'not while the story is still playing');

  // The story plays once, then settles on the title with Begin fully up, and stays.
  await step(4);
  assert.ok(await opacity('.begin') > early + 0.2, 'and brightens');
  await step(4);
  assert.equal(await page.evaluate(() => explorer.title.told), true);
  assert.ok(await see('.again').isVisible() && await opacity('.again') < 1);
  for (const wait of [20, 90]) {
    await step(wait);
    assert.equal(await page.evaluate(() => explorer.title.scene), 'cathedral');
    assert.deepEqual([await opacity('.words p'), await opacity('.begin'), await opacity('.truth')], [1, 1, 1]);
  }

  // It plays again from the beginning when asked, by mouse or keyboard, without starting the game.
  for (const press of [() => see('.again').click(), () => see('.again').press('Enter')]) {
    await press();
    await step(1.4);
    assert.deepEqual(await page.evaluate(() => [explorer.title.scene, explorer.title.told, explorer.title.begun, explorer.title.mode]), ['blossom', false, false, 'intro']);
    assert.equal(await see('.again').isVisible(), false);
    await step(15);
    assert.deepEqual([await see('h1').isVisible(), await opacity('.skip')], [false, 0.62], 'the galaxy, with Skip again');
    await step(35);
    assert.equal(await page.evaluate(() => explorer.title.told), true);
  }

  // Begin works before the prompt is even visible, by Enter, Space, the button or a click anywhere.
  const presses = {
    'intro&t=12': () => page.keyboard.press('NumpadEnter'),
    'intro&t=0': () => page.keyboard.press('Enter'),
    'intro&t=9': () => page.keyboard.press('Space'),
    'cathedral&t=30': () => see('.begin').click(),
    'intro&t=16': () => see('.skip').click(),
    'intro&t=22': () => page.mouse.click(300, 200),
  };
  const explore = [() => page.keyboard.press('Enter'), () => page.getByRole('button', { name: /^Explore/ }).click()];
  for (const [query, press] of Object.entries(presses)) {
    await open(`paused&title=${query}`);
    assert.equal((await state()).sound, false);
    await press();
    await soundRuns(true);
    // Then the choice comes, and nothing has begun yet.
    await step(1);
    assert.equal((await state()).begun, false, query);
    assert.ok(await see('.choices').isVisible() && !(await see('.begin').isVisible()) && !(await see('.skip').isVisible()));
    assert.ok(await see('.choice').first().evaluate((node) => node === document.activeElement), 'Explore has the keyboard');
    await explore[query.length % 2]();
    assert.equal((await state()).begun, true, query);
    await step(1);
    assert.ok(!(await see('.begin').isVisible()) && !(await see('.skip').isVisible()) && !(await see('.choices').isVisible()), 'the words are gone');
    await step(5);
    assert.deepEqual(await state(), { phase: 'off', mode: null, begun: false, sound: true, blocked: false, muted: false });
    assert.equal(await page.evaluate(() => explorer.flight.state.speedKmS), 0, 'the key that begins does not fly the ship');
    assert.equal(await page.locator('#ui .top').isVisible(), true);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'view');
  }

  // Return visits open in the cathedral with the words up; Settings can replay the start.
  await open('title&paused');
  assert.equal((await state()).mode, 'cathedral');
  assert.equal(await opacity('.words p'), 1);
  await see('.begin').click();
  await step(1);
  // Esc goes back to Begin, a click beside the two does nothing, and the arrows move between them.
  await page.keyboard.press('Escape');
  await step(1);
  assert.deepEqual([await see('.begin').isVisible(), await see('.choices').isVisible()], [true, false]);
  await page.keyboard.press('Enter');
  await step(1);
  await page.mouse.click(300, 60);
  await step(0.2);
  assert.deepEqual([(await state()).begun, await see('.choices').isVisible()], [false, true]);
  await page.keyboard.press('ArrowRight');
  assert.ok(await see('.choice').last().evaluate((node) => node === document.activeElement));
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Space');
  await step(6);
  assert.equal((await state()).phase, 'off');
  await page.keyboard.press('h');
  await page.getByRole('button', { name: 'Settings' }).last().click();
  await page.getByRole('button', { name: 'Replay intro' }).click();
  await page.waitForTimeout(100);
  await getReady();
  await step(0.5);
  assert.deepEqual([(await state()).mode, (await state()).phase, (await state()).blocked], ['intro', 'playing', true]);

  // On a return visit the button is there too.
  await open('title&paused');
  assert.equal(await see('.again').isVisible(), true);

  // Reduced motion opens in the calm scene.
  await page.evaluate(() => explorer.settings.set('reducedMotion', true));
  await open('title&paused');
  assert.equal((await state()).mode, 'calm');
  await step(60);
  assert.equal(await opacity('.words p'), 1);

  await page.keyboard.press('m');
  await soundRuns(true);
  await step(2);
  assert.equal((await state()).phase, 'playing', 'music plays and the scene stays');

  // Everything fits, from a phone to a large screen.
  for (const choosing of [false, true]) for (const [width, height] of [[390, 844], [844, 390], [1280, 720], [1728, 1000], [2560, 1300]]) {
    await page.setViewportSize({ width, height });
    if (choosing && width === 390) { await see('.begin').click(); await step(1); }
    await step(0.1);
    if (choosing && process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/choice-${width}.png` });
    const boxes = await page.evaluate((middle) => ['.words', middle, '.truth', '.again', '.sound'].map((selector) => {
      const parts = selector === '.words' ? document.querySelectorAll('#title .word, #title .words p') : document.querySelectorAll(`#title ${selector}`);
      const all = [...parts].map((node) => node.getBoundingClientRect());
      return { left: Math.min(...all.map((b) => b.left)), right: Math.max(...all.map((b) => b.right)), top: Math.min(...all.map((b) => b.top)), bottom: Math.max(...all.map((b) => b.bottom)) };
    }), choosing ? '.choices' : '.begin');
    for (const box of boxes) assert.ok(box.left >= 0 && box.right <= width && box.top >= 0 && box.bottom <= height, `fits at ${width}x${height}`);
    const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => assert.ok(!overlap(a, b), `nothing overlaps at ${width}x${height}`)));
  }

  // Voyage is a page of its own: the title fades to black and it opens.
  assert.equal(await page.evaluate(() => typeof voyage), 'undefined');
  await page.setViewportSize({ width: 640, height: 360 });
  await page.getByRole('button', { name: /^Voyage/ }).click();
  await step(1);
  assert.equal((await state()).begun, false);
  await step(1);
  await page.waitForFunction(() => location.search === '?voyage', null, { timeout: 90000 });
  await page.getByRole('button', { name: /^Chapter 1/ }).click({ timeout: 90000 });
  await page.waitForFunction(() => location.search === '?voyage&chapter=1' && globalThis.voyage?.ready, null, { timeout: 90000 });
  assert.equal(await page.evaluate(() => typeof explorer), 'undefined');
  assert.equal(await page.evaluate(() => voyage.state.phase), 'husk');
  // Voyage has shaders of its own to prepare, and software graphics cannot do that in the background.
  assert.deepEqual(problems.filter((text) => !text.includes('KHR_parallel_shader_compile')), []);
  console.log('PASS title text');
} finally {
  await close();
}

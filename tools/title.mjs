// Pictures of the title sequence at any moment.
// Usage: node tools/title.mjs [second ...]   writes screenshots/title-<second>.png
//   s50 is 50 seconds after the start, played as a visitor sees it (put these last)
//   20+0.4 is the dive, 40% done, if Begin was pressed at 20 seconds.
//   MODE=calm, QUALITY=high, W=1920 H=1080, TEXT=1 (keep the words), FRAMES=6 (settle longer)
import { mkdirSync, writeFileSync } from 'node:fs';
import { openApp } from './browser.mjs';

const wanted = process.argv.slice(2);
if (!wanted.length) wanted.push('1', '3', '5', '7', '8.6', '10', '12', '14', '15', '16', '17.4', '18.4', '20', '22', '23.4', '24.4', '25.4', '27', '30', '32', '39.5');
const { MODE = 'intro', QUALITY = 'medium', W = 1280, H = 720, TEXT, FRAMES = 5 } = process.env;
const { page, problems, close } = await openApp(`paused&title=off&date=2026-12-22T19:00:00Z`, { width: +W, height: +H });
mkdirSync('screenshots', { recursive: true });
await page.evaluate(async ({ MODE, QUALITY, TEXT }) => {
  const { settings, sky, title, loop } = explorer;
  settings.set('quality', QUALITY);
  await sky.ready;
  if (!TEXT) document.getElementById('title').style.visibility = 'hidden';
  title.start(MODE);
  loop.step(1e-4); // asks for the maps
  title.film.finish();
  while (!['leaving', 'galaxy', 'cathedral'].every(title.film.sceneReady)) await new Promise((resolve) => setTimeout(resolve, 20));
}, { MODE, QUALITY, TEXT });
for (const name of wanted) {
  const live = name.startsWith('s');
  const [time, dive = 0] = live ? [Number(name.slice(1))] : name.split('+').map(Number);
  const began = Date.now();
  const image = await page.evaluate(async ({ live, time, dive, FRAMES, TEXT }) => {
    const { title, view, loop } = explorer;
    if (live) {
      title.show(null);
      const { render } = view;
      while (title.ambient < time) {
        view.render = title.ambient > time - (+FRAMES + 0.5) / 60 ? render : () => {};
        loop.step(1 / 60);
      }
      view.render = render;
      return TEXT ? null : view.canvas.toDataURL('image/jpeg', 0.92).slice(23);
    }
    const steps = time > 23.4 ? +FRAMES : 2;
    // Arrive at the moment at the film's own pace, as a viewer would see it.
    for (let i = steps - 1; i >= 0; i--) {
      title.show(dive ? time : Math.max(0, time - i / 60), dive);
      loop.step(1 / 60);
    }
    return TEXT ? null : view.canvas.toDataURL('image/jpeg', 0.92).slice(23);
  }, { live, time, dive, FRAMES, TEXT });
  const file = `screenshots/title-${name}.jpg`;
  if (image) writeFileSync(file, Buffer.from(image, 'base64'));
  else await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
  console.log(file, `${Date.now() - began} ms`);
}
for (const problem of new Set(problems)) console.log('PROBLEM', problem.slice(0, 1200));
await close();

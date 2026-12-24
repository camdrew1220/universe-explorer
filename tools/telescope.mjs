// Looks through the telescope, as if its key were held.
// Usage: node tools/telescope.mjs [quality=medium] [from=earth] [seconds=6] [size=1280x720] place ...   writes screenshots/telescope-<place>.png
// A place may be a direction instead: 121.2,-21.6 (galactic longitude and latitude). `seconds=0.5,1,6` takes several pictures.
import { mkdirSync, writeFileSync } from 'node:fs';
import { openApp } from './browser.mjs';

const options = { quality: 'medium', from: 'earth', seconds: '6', size: '1280x720', frames: 10 };
const places = process.argv.slice(2).filter((word) => {
  const [key, value] = word.split('=');
  if (value) options[key] = value;
  return !value;
});
const [width, height] = options.size.split('x').map(Number);
const { page, problems, close } = await openApp('paused&date=2026-12-23T19:00:00Z', { width, height });
const folder = process.env.OUT ?? 'screenshots';
mkdirSync(folder, { recursive: true });
await page.evaluate(async ({ quality, from }) => {
  explorer.settings.set('quality', quality);
  explorer.flight.jumpTo(from);
  explorer.loop.step(0);
  await explorer.sky.allReady;
  await explorer.universe.whenReady();
}, options);

for (const place of places) {
  for (const [i, seconds] of options.seconds.split(',').map(Number).entries()) {
    const { picture, seen } = await page.evaluate(async ({ place, seconds, frames }) => {
      const { flight, loop, atlas, view, worlds, galaxy, universe } = explorer;
      const { directionTo } = await import('./src/core/atlas.js');
      const { directionFromGalactic } = await import('./src/core/frames.js');
      const { quatLookAlong } = await import('./src/core/vec3.js');
      const { state } = flight;
      const direction = atlas.has(place) ? directionTo(state.position, atlas.get(place).position) : directionFromGalactic(...place.split(',').map(Number));
      const { render } = view;
      view.render = () => {}; // on the way there is nothing to see
      flight.setTelescope(false);
      for (let t = 0; t < 40; t++) loop.step(0.1);
      flight.unselect();
      state.orientation = quatLookAlong(direction);
      for (let t = 0; t < 40; t++) loop.step(0.1);
      flight.setTelescope(true);
      for (let t = 0; t < seconds - 1e-9; t += 1 / 30) loop.step(1 / 30);
      view.render = render;
      await Promise.all([worlds.whenReady(), galaxy.whenReady(), universe.whenReady()]);
      for (let n = 0; n < 3; n++) { loop.step(n ? 1.2 : 0.016); await galaxy.whenReady(); await worlds.whenReady(); }
      for (let n = 0; n < frames; n++) {
        loop.step(0);
        view.canvas.toDataURL('image/jpeg', 0.1); // wait for the drawing, or the queue grows without end
      }
      loop.step(0);
      return { picture: view.canvas.toDataURL('image/jpeg', 0.92), seen: state.telescope };
    }, { place, seconds, frames: Number(options.frames) });
    const file = `${folder}/telescope-${place}${i ? `-${i + 1}` : ''}.jpg`;
    writeFileSync(file, Buffer.from(picture.split(',')[1], 'base64'));
    console.log(file, JSON.stringify(seen));
  }
}
await close();
if (problems.length) {
  console.error(`Console problems:\n${problems.join('\n')}`);
  process.exitCode = 1;
}

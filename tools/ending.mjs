// The edge of everything we can see: the view from the resting place, and the fall home.
// Usage: node tools/ending.mjs [quality=high] [size=1280x720] [view ...]   writes screenshots/ending-<n>.jpg
// A view is `turn,lift@fov` in degrees from the way the ship arrives (0,0 is ahead, 180,0 is home), or
//   ship       the ship and display as they are on arrival, a minute later; ship+90 is 90 seconds later
//   fall:12.5  the fall home after that many seconds
// `after=60` is how long the eye has had to get used to the dark.
// `name=fall` names the pictures, so that several runs can go on at once.
import { mkdirSync, writeFileSync } from 'node:fs';
import { openApp } from './browser.mjs';

const options = { quality: 'high', size: '1280x720', after: 60, name: 'ending' };
const views = process.argv.slice(2).filter((word) => {
  const [key, value] = word.split('=');
  if (value) options[key] = value;
  return !value;
});
const [width, height] = options.size.split('x').map(Number);
const { page, problems, close } = await openApp(`paused&date=${options.date ?? '2026-12-23T19:00:00Z'}`, { width, height, scale: Number(options.scale ?? 1) });
page.setDefaultTimeout(600000);
await page.evaluate(async ({ quality, after, paint }) => {
  const { settings, loop, sky, galaxy, universe, flight } = explorer;
  settings.set('quality', quality);
  settings.set('galaxyMap', false);
  loop.step(0);
  await sky.allReady;
  await galaxy.whenReady();
  flight.jumpTo('edge');
  loop.step(0.016);
  await galaxy.whenReady();
  await universe.whenReady();
  if (paint) await galaxy.sceneOf('edge').painted;
  loop.step(10); // long enough for it to fade in
  universe.ending.settle(after);
  loop.step(0.016);
}, { ...options, after: Number(options.after), paint: views.some((one) => !(one.startsWith('fall:') && Number(one.slice(5)) > 20)) });
mkdirSync('screenshots', { recursive: true });
let falling = null;
for (const [n, spec] of (views.length ? views : ['ship']).entries()) {
  const url = await page.evaluate(async ({ spec, falling }) => {
    const { view, atlas, flight, loop, universe, galaxy, worlds, sky, sunlight } = explorer;
    const v = await import(new URL('./src/core/vec3.js', location.href).href);
    const { EDGE_AXES: { right, up, back } } = await import(new URL('./src/universe/places/edge.js', location.href).href);
    const picture = () => view.canvas.toDataURL('image/jpeg', 0.92);
    if (spec.startsWith('ship')) {
      flight.ship.root.visible = true;
      const more = Number(spec.slice(5) || 0);
      for (let t = 0; t < more; t += 0.1) loop.step(0.1);
      loop.step(0.016);
      return picture();
    }
    if (spec.startsWith('fall:')) {
      const at = Number(spec.slice(5));
      flight.ship.root.visible = true;
      if (falling === null) flight.goHome();
      // Straight to a second before, and from there as usual, so that everything has come to rest.
      let t = falling ?? 0;
      if (at - t > 2.1) { loop.step(at - t - 1); t = at - 1; }
      for (; t < at - 1e-6; t += 0.1) loop.step(0.1);
      await universe.whenReady();
      await worlds.whenReady();
      loop.step(0);
      return picture();
    }
    const [aim, fov = 50] = spec.split('@');
    const [turn, lift] = aim.split(',').map((value) => (Number(value) * Math.PI) / 180);
    const ahead = v.add(v.add(v.scale(right, Math.sin(turn) * Math.cos(lift)), v.scale(up, Math.sin(lift))), v.scale(back, -Math.cos(turn) * Math.cos(lift)));
    const side = v.normalize(v.cross(ahead, Math.abs(v.dot(ahead, up)) > 0.98 ? right : up));
    view.setCamera({ anchor: atlas.get('edge').position, orientation: v.quatFromBasis(side, v.cross(side, ahead), v.scale(ahead, -1)), fov: Number(fov) });
    flight.ship.root.visible = false;
    const frame = { index: 0, time: 0, dt: 0 };
    for (const part of [worlds, sky, galaxy, universe]) { sunlight.update(); part.update(frame); }
    for (const child of view.getLayer('space').scene.children) if (child.isPoints || child.isLineSegments) child.visible = false;
    view.render(frame);
    return picture();
  }, { spec, falling });
  if (spec.startsWith('fall:')) falling = Number(spec.slice(5));
  const file = `screenshots/${options.name}-${n + 1}.jpg`;
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  console.log(`${file}  ${spec}`);
}
await close();
if (problems.length) {
  console.error('Console problems:\n' + problems.join('\n'));
  process.exitCode = 1;
}

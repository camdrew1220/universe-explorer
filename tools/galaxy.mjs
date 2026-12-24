// Pictures from anywhere in the galaxy, and beyond it.
// Usage: node tools/galaxy.mjs [quality=medium] [size=1280x720] [frames=1] view ...   writes screenshots/galaxy-<n>.png
// A view is one of
//   sirius-a                a place's id: jump there, with the ship and interface
//   l,b,ly>target@fov       a free camera: galactic longitude, latitude and light-years from the Sun,
//                           looking at home, center, a place's id, or another l,b
//   vega*4                  no ship, 4 radii from a place, on the side the ship would arrive; vega*4*50@30 is
//                           turned 50 degrees around it, with a 30 degree lens
// `frames` draws that many, so clouds get as sharp as when the ship rests (14 is enough).
// Put model: in front to see the 3D model where Gaia's map would be, to compare the two.
//   0,60,3e6>center@50      from 3 million light-years above the galaxy, looking back at it
// For example: node tools/galaxy.mjs vega 0,0,0>0,0@70 0,90,60000>center@60
import { mkdirSync } from 'node:fs';
import { openApp } from './browser.mjs';

const words = process.argv.slice(2);
const options = { quality: 'medium', size: '1280x720', frames: 1 };
const views = words.filter((word) => {
  const [key, value] = word.split('=');
  if (value) options[key] = value;
  return !value;
});
const [width, height] = options.size.split('x').map(Number);
const { page, problems, close } = await openApp('paused&date=2026-12-23T19:00:00Z', { width, height });
await page.evaluate(async (quality) => {
  explorer.settings.set('quality', quality);
  explorer.loop.step(0);
  await explorer.sky.allReady;
  await explorer.galaxy.whenReady();
}, options.quality);
const folder = process.env.OUT ?? 'screenshots';
mkdirSync(folder, { recursive: true });

for (const [n, spec] of views.entries()) {
  await page.evaluate(async ({ spec, count }) => {
    const { view, atlas, sunlight, worlds, sky, galaxy, universe, flight, loop } = explorer;
    const frames = await import(new URL('./src/core/frames.js', location.href).href);
    const v = await import(new URL('./src/core/vec3.js', location.href).href);
    const ui = document.getElementById('ui');
    if (!spec.includes('>') && !spec.includes('*')) {
      ui.style.visibility = '';
      flight.ship.root.visible = true;
      flight.jumpTo(spec);
      loop.step(0);
      await Promise.all([worlds.whenReady(), galaxy.whenReady(), universe.whenReady()]);
      loop.step(0.016);
      await galaxy.whenReady(); // a galaxy is only asked for once it has been seen
      galaxy.update({ index: 0, time: 0, dt: 5 }); // long enough for things to fade in
      universe.islands.update({ dt: 5 });
      loop.step(0);
      return;
    }
    const near = !spec.includes('>');
    const [from, rest] = near ? ['0,0,0', spec.replaceAll('*', ',')] : spec.replace('model:', '').split('>');
    const [aim, fov = 60] = rest.split('@');
    const [target, radii, turn = 0] = near ? aim.split(',') : [aim];
    const [l, b, ly] = from.split(',').map(Number);
    const home = { x: 0, y: 0, z: 0, frame: 'solar' };
    // A little off the Sun, so it is not in the way.
    const start = ly ? frames.moveKm(home, frames.directionFromGalactic(l, b), ly * frames.KM_PER_LIGHT_YEAR) : { x: 0, y: 3e8, z: 3e9, frame: 'solar' };
    let anchor = atlas.rehome(start);
    if (near) {
      const place = atlas.get(target);
      flight.jumpTo(target);
      loop.step(0);
      await Promise.all([worlds.whenReady(), galaxy.whenReady()]);
      const out = v.normalize(frames.displacementKm(place.position, flight.state.position));
      const side = v.normalize(v.cross(out, frames.directionFromGalactic(0, 90)));
      const angle = (Number(turn) * Math.PI) / 180;
      const way = v.add(v.scale(out, Math.cos(angle)), v.scale(side, Math.sin(angle)));
      anchor = atlas.rehome(frames.moveKm(place.position, way, place.radiusKm * Number(radii)));
    }
    const spot = { home, center: { x: 0, y: 0, z: 0, frame: 'galaxy' } }[target] ?? (atlas.has(target) ? atlas.get(target).position : null);
    const forward = v.normalize(spot ? frames.displacementKm(anchor, spot) : frames.directionFromGalactic(...target.split(',').map(Number)));
    let north = frames.directionFromGalactic(0, 89.9);
    if (Math.abs(v.dot(forward, north)) > 0.98) north = frames.directionFromGalactic(0, 0);
    const right = v.normalize(v.cross(forward, north));
    view.setCamera({ anchor, orientation: v.quatFromBasis(right, v.cross(right, forward), v.scale(forward, -1)), fov: Number(fov) });
    ui.style.visibility = 'hidden';
    flight.ship.root.visible = false;
    const frame = { index: 0, time: 0, dt: 5 }; // long enough for things to fade in
    for (const part of [worlds, sky, galaxy, universe]) { sunlight.update(); part.update(frame); }
    await universe.whenReady();
    universe.update(frame);
    const dust = view.getLayer('space').scene.children.find(({ isPoints, isLineSegments }) => isPoints || isLineSegments);
    if (dust) dust.visible = false;
    if (spec.startsWith('model:')) galaxy.milkyWay.compare();
    view.render(frame);
    for (let i = 1; i < count; i++) {
      galaxy.update({ index: i, time: 0, dt: 0 });
      view.render(frame);
      view.canvas.toDataURL('image/jpeg', 0.1); // wait for the drawing, or the queue grows without end
    }
  }, { spec, count: Number(options.frames) });
  await page.screenshot({ path: `${folder}/galaxy-${n + 1}.png` });
  console.log(`${folder}/galaxy-${n + 1}.png  ${spec}`);
}
await close();
if (problems.length) {
  console.error('Console problems:\n' + problems.join('\n'));
  process.exitCode = 1;
}

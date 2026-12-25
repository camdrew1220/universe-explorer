// Pictures of one galaxy from any side, without the ship. For the galaxies in src/universe/.
// Usage: node tools/island.mjs <place> [quality=medium] [size=960x540] [frames=10] view ...   writes screenshots/<place>-<n>.jpg
// A view is one of
//   40,10,2@50              degrees around its axis and above its disk, radii away; a 50 degree lens
//   x,y,z>x,y,z@60          from one point to another, in the units of its recipe and along its axes
//   ship                    where the ship arrives, with the ship and display
import { mkdirSync, writeFileSync } from 'node:fs';
import { openApp } from './browser.mjs';

const [id, ...words] = process.argv.slice(2);
const options = { quality: 'medium', size: '960x540', frames: 10 };
const views = words.filter((word) => {
  const [key, value] = word.split('=');
  if (value) options[key] = value;
  return !value;
});
const [width, height] = options.size.split('x').map(Number);
const { page, problems, close } = await openApp('paused&date=2026-12-23T19:00:00Z', { width, height });
await page.evaluate(async ({ quality, id }) => {
  const { settings, loop, sky, galaxy, universe, flight, atlas, view } = explorer;
  settings.set('quality', quality);
  loop.step(0);
  await sky.allReady;
  flight.jumpTo(id);
  for (let i = 0; i < 3; i++) {
    loop.step(0.016);
    await galaxy.whenReady();
    await universe.whenReady();
  }
  loop.step(0.016);
  const scene = galaxy.sceneOf(id) ?? galaxy.sceneOf(universe.islands.leader?.id); // a viewpoint may have none of its own
  if (!scene) throw new Error(`${id} has no scene`);
  globalThis.shots = {
    place: atlas.get(id), scene, ui: document.getElementById('ui'),
    frames: await import(new URL('./src/core/frames.js', location.href).href), v: await import(new URL('./src/core/vec3.js', location.href).href), view,
  };
}, { quality: options.quality, id });
const folder = process.env.OUT ?? 'screenshots';
mkdirSync(folder, { recursive: true });

for (const [n, spec] of views.entries()) {
  const picture = await page.evaluate(({ spec, count }) => {
    const { place, scene, ui, frames, v, view } = shots;
    const { flight, galaxy, universe, loop, sunlight, worlds, sky } = explorer;
    const isShip = spec === 'ship';
    ui.style.visibility = isShip ? '' : 'hidden';
    flight.ship.root.visible = isShip;
    const draw = (update) => {
      for (let i = 0; i < count; i++) {
        update(i);
        view.canvas.toDataURL('image/jpeg', 0.1); // wait for the drawing, or the queue grows without end
      }
    };
    if (isShip) {
      flight.jumpTo(place.id);
      galaxy.update({ index: 0, time: 0, dt: 5 });
      universe.islands.update({ dt: 5 });
      draw(() => loop.step(0));
    } else {
      const { axes: [X, Y, Z], unitLy } = scene.recipe;
      const unit = unitLy * frames.KM_PER_LIGHT_YEAR;
      const inApp = ([x, y, z]) => v.add(v.add(v.scale(X, x), v.scale(Y, y)), v.scale(Z, z));
      const [where, fov = 50] = spec.split('@');
      let [from, to = [0, 0, 0]] = where.split('>').map((part) => part.split(',').map(Number));
      if (!where.includes('>')) {
        const [around, above, radii] = [from[0] * Math.PI / 180, from[1] * Math.PI / 180, (from[2] * place.radiusKm) / unit];
        from = [Math.cos(around) * Math.cos(above) * radii, Math.sin(around) * Math.cos(above) * radii, Math.sin(above) * radii];
      }
      const forward = v.normalize(inApp(to.map((x, i) => x - from[i])));
      const up = Math.abs(v.dot(forward, Z)) > 0.98 ? X : Z;
      const right = v.normalize(v.cross(forward, up));
      view.setCamera({ anchor: frames.moveKm(place.position, v.scale(inApp(from), unit), 1), orientation: v.quatFromBasis(right, v.cross(right, forward), v.scale(forward, -1)), fov: Number(fov) });
      const frame = { index: 0, time: 0, dt: 5 };
      for (const part of [sunlight, worlds, sky, galaxy, universe]) part.update(frame);
      const dust = view.getLayer('space').scene.children.find(({ isPoints, isLineSegments }) => isPoints || isLineSegments);
      if (dust) dust.visible = false;
      draw((i) => {
        galaxy.update({ index: i, time: 0, dt: 0 });
        universe.update({ index: i, time: 0, dt: i ? 0 : 5 });
        view.render(frame);
      });
    }
    return view.canvas.toDataURL('image/jpeg', 0.92);
  }, { spec, count: Number(options.frames) });
  const file = `${folder}/${id}-${n + 1}.jpg`;
  if (spec === 'ship') await page.screenshot({ path: file, type: 'jpeg', quality: 92, timeout: 90000 });
  else writeFileSync(file, Buffer.from(picture.split(',')[1], 'base64'));
  console.log(`${file}  ${spec}`);
}
await close();
if (problems.length) {
  console.error('Console problems:\n' + problems.join('\n'));
  process.exitCode = 1;
}

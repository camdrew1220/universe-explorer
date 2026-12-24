// Pictures of one nebula or region from any side, close up or inside, without the ship.
// Usage: node tools/nebula.mjs <place> [quality=medium] [size=960x600] [frames=10] [out=name] view ...
// A view is `x,y,z>x,y,z@fov` in the recipe's units and axes, or `az,el,radii@fov`: degrees around
// and above the line toward Earth, and the distance in radii. `ship` is where a jump ends, with
// the ship and interface. All views go on one sheet, screenshots/<out>.jpg.
// For example: node tools/nebula.mjs orion-nebula quality=low 0,0,2 90,0,2 0,0,1.5>0,0,0@70
import { mkdirSync, writeFileSync } from 'node:fs';
import { openApp } from './browser.mjs';

const [id, ...words] = process.argv.slice(2);
const options = { quality: 'medium', size: '960x600', frames: 10, out: id, columns: 2, q: 0.9 };
const views = words.filter((word) => {
  const [key, value] = word.split('=');
  if (value) options[key] = value;
  return !value;
});
const [width, height] = options.size.split('x').map(Number);
const { page, problems, close } = await openApp('paused&date=2026-12-23T19:00:00Z', { width, height });
const began = Date.now();
await page.evaluate(async ({ id, quality }) => {
  explorer.settings.set('quality', quality);
  explorer.loop.step(0);
  await explorer.sky.allReady;
  await explorer.galaxy.whenReady();
  explorer.flight.jumpTo(id);
  explorer.loop.step(0);
  await explorer.galaxy.whenReady();
}, { id, quality: options.quality });
console.log(`ready after ${((Date.now() - began) / 1000).toFixed(1)} s`);
const shots = [];
for (const spec of views.length ? views : ['0,0,2']) {
  shots.push(await page.evaluate(async ({ id, spec, frames, q }) => {
    const { view, atlas, sunlight, worlds, sky, galaxy, flight, loop } = explorer;
    const F = await import(new URL('./src/core/frames.js', location.href).href);
    const v = await import(new URL('./src/core/vec3.js', location.href).href);
    const place = atlas.get(id);
    const ui = document.getElementById('ui');
    const scene = galaxy.sceneOf?.(id);
    const ship = spec === 'ship';
    ui.style.visibility = ship ? '' : 'hidden';
    flight.ship.root.visible = ship;
    const step = { index: 0, time: 0, dt: 2 }; // long enough to have faded in
    if (ship) {
      flight.jumpTo(id);
      for (let i = 0; i < frames; i++) { loop.step(0.2); view.canvas.toDataURL('image/jpeg', 0.1); }
      return view.canvas.toDataURL('image/jpeg', q);
    }
    const [where, fov = 50] = spec.split('@');
    const [from, to] = where.split('>').map((part) => part.split(',').map(Number));
    const { axes, unitLy } = scene?.recipe ?? { axes: null, unitLy: place.radiusKm / F.KM_PER_LIGHT_YEAR };
    // Without axes of its own: up is the way the ship arrives, and the view starts from there.
    const Yp = place.arriveUp && v.normalize(place.arriveUp), Zp = place.arriveFrom && v.normalize(place.arriveFrom);
    const [X, Y, Z] = axes ?? (Yp && Zp && [v.normalize(v.cross(Yp, Zp)), v.cross(Zp, v.normalize(v.cross(Yp, Zp))), Zp]) ?? [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }];
    const local = ([x, y, z]) => v.scale(v.add(v.add(v.scale(X, x), v.scale(Y, y)), v.scale(Z, z)), unitLy * F.KM_PER_LIGHT_YEAR);
    let start = from;
    if (!to) {
      const [az, el, radii] = [from[0] * Math.PI / 180, from[1] * Math.PI / 180, from[2] * place.radiusKm / F.KM_PER_LIGHT_YEAR / unitLy];
      start = [Math.sin(az) * Math.cos(el) * radii, Math.sin(el) * radii, Math.cos(az) * Math.cos(el) * radii];
    }
    const anchor = F.moveKm(place.position, local(start));
    const forward = v.normalize(v.sub(local(to ?? [0, 0, 0]), local(start)));
    const right = v.normalize(v.cross(forward, Math.abs(v.dot(forward, Y)) > 0.98 ? Z : Y));
    view.setCamera({ anchor, orientation: v.quatFromBasis(right, v.cross(right, forward), v.scale(forward, -1)), fov: Number(fov) });
    for (let i = 0; i < frames; i++) {
      step.time += 0.03;
      for (const part of [worlds, sky, galaxy]) { sunlight.update(); part.update(step); }
      const dust = view.getLayer('space').scene.children.find(({ isPoints, isLineSegments }) => isPoints || isLineSegments);
      if (dust) dust.visible = false;
      view.render(step);
      view.canvas.toDataURL('image/jpeg', 0.1); // wait for the drawing, or the queue grows without end
    }
    return view.canvas.toDataURL('image/jpeg', q);
  }, { id, spec, frames: Number(options.frames), q: Number(options.q) }));
}
// One sheet of all of them
const sheet = await page.evaluate(async ({ shots, columns, q }) => {
  const images = await Promise.all(shots.map(async (src) => { const image = new Image(); image.src = src; await image.decode(); return image; }));
  const { width, height } = images[0];
  const across = Math.min(columns, images.length);
  const canvas = Object.assign(document.createElement('canvas'), { width: width * across, height: height * Math.ceil(images.length / across) });
  images.forEach((image, i) => canvas.getContext('2d').drawImage(image, (i % across) * width, Math.floor(i / across) * height));
  return canvas.toDataURL('image/jpeg', q);
}, { shots, columns: Number(options.columns), q: Number(options.q) });
mkdirSync('screenshots', { recursive: true });
writeFileSync(`screenshots/${options.out}.jpg`, Buffer.from(sheet.split(',')[1], 'base64'));
console.log(`screenshots/${options.out}.jpg after ${((Date.now() - began) / 1000).toFixed(1)} s`);
await close();
if (problems.length) {
  console.error('Console problems:\n' + problems.join('\n').slice(0, 3000));
  process.exitCode = 1;
}

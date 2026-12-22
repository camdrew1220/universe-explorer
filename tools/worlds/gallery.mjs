// A contact sheet of worlds with no ship and no interface, for judging looks.
// Usage: node tools/worlds/gallery.mjs out.jpg [quality=high] [size=480] view ...
// A view is body[:sunAngle[:radii[:turn[:lat]]]]: degrees between the Sun and the
// camera, distance in body radii, degrees to turn the body first (to choose the
// side in view), and camera degrees above the plane of the Sun.
// "sky:lon:lat:fov" looks at a galactic direction from deep space instead.
import { writeFileSync } from 'node:fs';
import { openApp } from '../browser.mjs';

const words = process.argv.slice(2);
const out = words.shift();
const options = { quality: 'high', size: '480', columns: '4' };
const views = words.filter((word) => {
  const [key, value] = word.split('=');
  if (value) options[key] = value;
  return !value;
});
const size = Number(options.size);
const { page, problems, close } = await openApp('paused&date=2026-12-22T19:00:00Z', { width: size, height: size });
await page.evaluate(async (quality) => {
  explorer.settings.set('quality', quality);
  explorer.loop.step(0);
  await explorer.sky.ready;
}, options.quality);

const shots = [];
for (const spec of views) {
  shots.push(await page.evaluate(async (spec) => {
    const { directionFromGalactic } = await import(new URL('./src/core/frames.js', location.href).href);
    const { view, system, sunlight, worlds, sky } = explorer;
    const v = await import(new URL('./src/core/vec3.js', location.href).href);
    const [id, ...rest] = spec.split(':');
    const numbers = rest.map(Number);
    const look = (forward, up) => {
      const right = v.normalize(v.cross(forward, up));
      return v.quatFromBasis(right, v.cross(right, forward), v.scale(forward, -1));
    };
    const frame = { index: 0, time: 0, dt: 0 };
    const scene = view.getLayer('space').scene;
    const known = new Set(system.bodies.map((body) => body.id));
    for (const child of scene.children) if (!known.has(child.name) && !child.isLight) child.visible = false;
    let camera;
    if (id === 'sky') {
      const [lon = 0, lat = 0, fov = 70] = numbers;
      const place = { x: 0, y: 3e8, z: 3e9 };
      camera = { anchor: place, orientation: look(directionFromGalactic(lon, lat), directionFromGalactic(0, 89.9)), fov };
    } else {
      const [sunAngle = 45, radii = 3.2, turn = 0, lat = 0] = numbers;
      const body = system.get(id);
      const sun = system.get('sun');
      const toSun = id === 'sun' ? { x: 1, y: 0, z: 0 } : v.normalize(v.sub(sun.position, body.position));
      const axis = v.rotate(system.orientationAt(body, 0), { x: 0, y: 1, z: 0 });
      const flatUp = v.normalize(v.sub(axis, v.scale(toSun, v.dot(axis, toSun))));
      const rad = Math.PI / 180;
      const side = v.cross(flatUp, toSun);
      let from = v.add(v.scale(toSun, Math.cos(sunAngle * rad)), v.scale(side, Math.sin(sunAngle * rad)));
      from = v.add(v.scale(from, Math.cos(lat * rad)), v.scale(flatUp, Math.sin(lat * rad)));
      frame.time = body.spin?.rate ? (turn / body.spin.rate) * 86400 : 0;
      const far = radii * body.radiusKm;
      camera = { anchor: v.addScaled(body.position, from, far), orientation: look(v.scale(from, -1), flatUp), fov: 40 };
      if (radii < 1.5) camera.orientation = look(v.normalize(v.add(v.scale(from, -0.55), v.scale(v.normalize(v.cross(flatUp, from)), sunAngle > 60 ? 1 : -1))), from);
    }
    const draw = () => { view.setCamera(camera); sunlight.update(); worlds.update(frame); sky.update(frame); view.render(frame); };
    draw();
    await worlds.whenReady();
    draw();
    await worlds.whenReady();
    draw();
    return view.canvas.toDataURL('image/jpeg', 0.93);
  }, spec));
}
const sheet = await page.context().browser().newPage();
const columns = Math.min(Number(options.columns), views.length);
await sheet.setViewportSize({ width: columns * size, height: Math.ceil(views.length / columns) * size });
await sheet.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${columns},${size}px);font:13px sans-serif;color:#fff">${
  shots.map((src, i) => `<div style="position:relative;height:${size}px"><img src="${src}" width="${size}"><span style="position:absolute;left:6px;top:4px;opacity:.7">${views[i]}</span></div>`).join('')}`);
writeFileSync(out, await sheet.screenshot({ type: 'jpeg', quality: 92 }));
await close();
if (problems.length) console.error([...new Set(problems)].join('\n'));

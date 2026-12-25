// Pictures of The Last Journey at any moment, from any starting place.
// Usage: node tools/last-journey.mjs [from=andromeda] [quality=low] [size=900x506] [name=journey] [moment ...]
// A moment is one of
//   62          the way out, 62 seconds after it begins; 0..95/5 takes one every 5 seconds
//   still:65    the stillness, after 65 seconds; still:65@180,10 looks 180 degrees around and 10 up
//   home:12     the way home; home:0..74/4 takes one every 4 seconds
// Writes screenshots/<name>-<moment>.jpg, and all of them on one sheet, screenshots/<name>.jpg.
// `reduced=1` shows it with reduced motion, `ship=0` leaves out the ship, `model=wren` flies the simple one, `camera=cockpit` looks out of it, `paint=0` does not wait for the
// slowest pictures of the place beyond.
import { mkdirSync, writeFileSync } from 'node:fs';
import { openApp } from './browser.mjs';

const options = { from: 'andromeda', quality: 'low', size: '900x506', name: 'journey', columns: '4', ship: '1', model: 'tree', camera: 'chase', paint: '1', reduced: '0' };
const moments = process.argv.slice(2).filter((word) => {
  const [key, value] = word.split('=');
  if (value) options[key] = value;
  return !value;
}).flatMap((word) => {
  const [, phase = 'out', from, to, step, look] = /^(?:(out|still|home):)?([\d.]+?)(?:\.\.([\d.]+)\/([\d.]+))?(?:@(.+))?$/.exec(word) ?? [];
  if (!from) throw new Error(`Not a moment: ${word}`);
  const times = [];
  for (let time = Number(from); time <= Number(to ?? from) + 1e-6; time += Number(step ?? 1)) times.push(time);
  return times.map((time) => ({ phase, time, look: look?.split(',').map(Number) }));
});
if (!moments.length) moments.push(...Array.from({ length: 20 }, (_, i) => ({ phase: 'out', time: i * 5 })));

const [width, height] = options.size.split('x').map(Number);
const { page, problems, close } = await openApp(`paused&date=${options.date ?? '2026-12-23T19:00:00Z'}`, { width, height });
page.setDefaultTimeout(900000);
await page.evaluate(async ({ from, quality, ship, model, camera, reduced }) => {
  const { settings, loop, sky, galaxy, universe, flight } = explorer;
  settings.set('quality', quality);
  settings.set('galaxyMap', false);
  settings.set('ship', model);
  settings.set('reducedMotion', reduced === '1');
  loop.step(0);
  await sky.allReady;
  if (from !== 'earth') flight.jumpTo(from);
  loop.step(0.016);
  await galaxy.whenReady();
  await universe.whenReady();
  flight.setCameraMode(camera);
  for (let i = 0; i < 30; i++) loop.step(0.1);
  if (ship === '0') flight.ship.root.traverse((part) => part.layers.disableAll());
  globalThis.sheet = [];
}, options);
mkdirSync('screenshots', { recursive: true });
for (const { phase, time, look } of moments) {
  const url = await page.evaluate(async ({ phase, time, look, paint }) => {
    const { journey, loop, galaxy, worlds, universe, flight, view } = explorer;
    await journey.whenReady();
    // A few seconds before it, and from there as usual, so that everything has come to rest.
    journey.seek(phase, Math.max(0, time - 0.6));
    loop.step(0.02);
    if ((phase === 'out' && time > 58) || phase === 'still' || (phase === 'home' && time < 8)) {
      await galaxy.whenReady();
      loop.step(0.02);
      if (paint === '1') await galaxy.sceneOf('edge')?.painted;
    }
    await universe.whenReady();
    await worlds.whenReady();
    journey.seek(phase, Math.max(0, time - 0.6));
    for (let i = 0; i < 6; i++) loop.step(0.1);
    if (look) {
      explorer.journey.leave();
      explorer.journey.seek('still', time);
      loop.step(0.016);
      const v = await import(new URL('./src/core/vec3.js', location.href).href);
      const [yaw, pitch] = [-look[0], look[1] ?? 0].map((degrees) => (degrees * Math.PI) / 180);
      const turn = v.quatMultiply(v.quatFromAxisAngle(v.vec(0, 1, 0), yaw), v.quatFromAxisAngle(v.vec(1, 0, 0), pitch));
      flight.settleAt({ position: flight.state.position, orientation: v.quatMultiply(flight.state.orientation, turn), cut: true });
      loop.step(0.016);
      if (paint === '1') await galaxy.sceneOf('edge')?.painted;
      loop.step(0.016);
    }
    const url = view.canvas.toDataURL('image/jpeg', 0.92);
    const small = new Image();
    small.src = url;
    await small.decode();
    sheet.push({ small, name: `${phase === 'out' ? '' : `${phase} `}${time.toFixed(time % 1 ? 1 : 0)} s` });
    return url;
  }, { phase, time, look, paint: options.paint });
  const file = `screenshots/${options.name}-${phase === 'out' ? '' : `${phase}-`}${time}${look ? `@${look}` : ''}.jpg`;
  writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
  console.log(file);
}
const sheet = await page.evaluate((columns) => {
  const [w, h] = [480, Math.round((480 * sheet[0].small.height) / sheet[0].small.width)];
  const canvas = document.createElement('canvas');
  const across = Math.min(columns, sheet.length);
  Object.assign(canvas, { width: across * w, height: Math.ceil(sheet.length / across) * h });
  const c = canvas.getContext('2d');
  c.font = '15px sans-serif';
  sheet.forEach(({ small, name }, i) => {
    const [x, y] = [(i % across) * w, Math.floor(i / across) * h];
    c.drawImage(small, x, y, w, h);
    c.fillStyle = '#fff';
    c.fillText(name, x + 8, y + 20);
  });
  return canvas.toDataURL('image/jpeg', 0.9);
}, Number(options.columns));
writeFileSync(`screenshots/${options.name}.jpg`, Buffer.from(sheet.split(',')[1], 'base64'));
console.log(`screenshots/${options.name}.jpg`);
await close();
if (problems.length) {
  console.error('Console problems:\n' + [...new Set(problems)].join('\n'));
  process.exitCode = 1;
}

// Takes a small picture of every galaxy with a scene of its own, exactly as Earth sees it, and joins
// them into assets/galaxies/portraits.webp (src/universe/portraits.js draws from it).
// Run it again whenever a scene has changed its looks from Earth.
// Usage: node tools/galaxies/portraits.mjs [id ...]   with ids, only those are taken anew
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { PORTRAITS } from '../../src/universe/portraits-order.js';
import { openApp } from '../browser.mjs';

const TILE = 256;
const FINER = 2; // taken larger, then shrunk
const HALF = 1.3; // radii from the middle to the edge, as in field.js
const AT_ONCE = 3;
const FOLDER = process.env.OUT ?? '/tmp/portraits';

mkdirSync(FOLDER, { recursive: true });
const chosen = process.argv.slice(2);
const wanted = chosen.length ? chosen : PORTRAITS;

async function take(id) {
  const { page, problems, close } = await openApp('paused&date=2026-12-23T19:00:00Z', { width: TILE * FINER, height: TILE * FINER });
  const picture = await page.evaluate(async ({ id, half }) => {
    const { view, atlas, settings, loop, sky, galaxy, universe, flight } = explorer;
    const frames = await import(new URL('./src/core/frames.js', location.href).href);
    const v = await import(new URL('./src/core/vec3.js', location.href).href);
    settings.set('quality', 'medium');
    loop.step(0);
    await sky.allReady;
    const place = atlas.get(id);
    const home = { x: 0, y: 0, z: 0, frame: 'solar' };
    const to = frames.displacementKm(home, place.position);
    // From Earth's direction but nearer, which only changes how much the near side is enlarged,
    // and takes us clear of our own galaxy, where none is drawn in full.
    const away = Math.min(v.length(to) * 0.45, place.radiusKm * 24);
    const anchor = atlas.rehome(frames.moveKm(place.position, v.normalize(to), -away));
    view.setCamera({ anchor, orientation: v.quatLookAlong(to, frames.directionFromRaDec(0, 90)), fov: (360 / Math.PI) * Math.atan((half * place.radiusKm) / away) });
    document.getElementById('ui').style.visibility = 'hidden';
    flight.ship.root.visible = false;
    flight.setTarget(id);
    const frame = { index: 0, time: 0, dt: 5 };
    for (let i = 0; i < 3; i++) { galaxy.update(frame); universe.update(frame); await galaxy.whenReady(); }
    for (const name of ['space', 'galaxy', 'sky']) view.getLayer(name).scene.visible = false;
    for (let i = 0; i < 12; i++) {
      galaxy.update({ index: i, time: 0, dt: 0 });
      universe.update({ index: i, time: 0, dt: 0 });
      const { scene } = view.getLayer('universe');
      for (const child of scene.children) child.visible = child.name === id;
      // Companions with a place of their own have a card of their own.
      for (const child of scene.children) if (child.name === id) for (const part of child.children) if (part.userData.apart) part.visible = false;
      view.render(frame);
      view.canvas.toDataURL('image/jpeg', 0.1);
    }
    return view.canvas.toDataURL('image/png');
  }, { id, half: HALF });
  writeFileSync(`${FOLDER}/${id}.png`, Buffer.from(picture.split(',')[1], 'base64'));
  await close();
  console.log(id, problems.join(' ').slice(0, 200));
}

const queue = [...wanted];
await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (queue.length) await take(queue.shift()); }));
const missing = PORTRAITS.filter((id) => !existsSync(`${FOLDER}/${id}.png`));
if (missing.length) throw new Error(`Take these too: ${missing.join(' ')}`);
execFileSync('python3', [new URL('./join-portraits.py', import.meta.url).pathname, FOLDER, String(TILE), ...PORTRAITS], { stdio: 'inherit' });

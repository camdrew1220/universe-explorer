// Shows how sharp a place is while the ship turns, and once it has settled, with the share of
// rays that a full MacBook screen gets. Also measures the change in the first moving frame
// (a pop) and what is left behind a turn (ghosting), as a share of full brightness.
// Usage: node tools/refine.mjs <place> [quality=high] [size=900x512] [screen=3024x1720] [turn=0.15] [frames=24] [settle=60] [crop=300]
import { mkdirSync, writeFileSync } from 'node:fs';
import { openApp } from './browser.mjs';

const [id, ...words] = process.argv.slice(2);
const options = { quality: 'high', size: '900x512', screen: '3024x1720', turn: 0.15, frames: 24, settle: 60, crop: 300, ...Object.fromEntries(words.map((word) => word.split('='))) };
const area = (text) => text.split('x').map(Number).reduce((a, b) => a * b);
const [width, height] = options.size.split('x').map(Number);
const { page, problems, close } = await openApp('paused&date=2026-12-23T19:00:00Z', { width, height });
const began = Date.now();
const result = await page.evaluate(async ({ id, quality, share, turn, frames, settle, crop }) => {
  const { tuning } = await import(new URL('./src/engine/refine.js', location.href).href);
  const { quatFromAxisAngle, quatMultiply } = await import(new URL('./src/core/vec3.js', location.href).href);
  const { view, flight, loop, settings, sky, galaxy } = explorer;
  document.getElementById('ui').style.visibility = 'hidden';
  settings.set('quality', quality);
  tuning.rays = share;
  loop.step(0);
  await sky.allReady;
  await galaxy.whenReady();
  flight.jumpTo(id);
  loop.step(0);
  await galaxy.whenReady();
  flight.setCameraMode('cockpit'); // the camera behind the ship would trail after each turn
  flight.ship.root.visible = false;
  const canvas = document.createElement('canvas');
  const { width, height } = view.renderer.domElement;
  Object.assign(canvas, { width, height });
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  const look = () => { pen.drawImage(view.canvas, 0, 0); return pen.getImageData(0, 0, width, height); };
  const step = (yaw) => {
    if (yaw) flight.state.orientation = quatMultiply(flight.state.orientation, quatFromAxisAngle({ x: 0, y: 1, z: 0 }, (yaw * Math.PI) / 180));
    loop.step(0.033);
    view.canvas.toDataURL('image/jpeg', 0.1); // wait for the drawing
  };
  const apart = (a, b) => {
    let sum = 0;
    for (let i = 0; i < a.data.length; i += 4) for (let k = 0; k < 3; k++) sum += (a.data[i + k] - b.data[i + k]) ** 2;
    return Math.sqrt(sum / (a.data.length * 0.75)) / 255;
  };
  for (let i = 0; i < 6; i++) loop.step(0.5);
  for (let i = 0; i < frames; i++) step(turn);
  const moving = look();
  step(0);
  for (let i = 0; i < settle; i++) step(0);
  const settled = look();
  step(1e-3 * turn); // hardly a move at all: nothing should change
  const nudged = look();
  for (let i = 0; i < 8; i++) step(turn);
  const again = look();
  for (let i = 0; i < settle; i++) step(0);
  const truth = look();
  const sheet = Object.assign(document.createElement('canvas'), { width: crop * 6, height: crop * 2 });
  const ink = sheet.getContext('2d');
  ink.imageSmoothingEnabled = false;
  const [x, y] = [Math.round(width * 0.5 - crop / 2), Math.round(height * 0.5 - crop / 2)];
  [moving, settled, again].forEach((data, i) => {
    pen.putImageData(data, 0, 0);
    ink.drawImage(canvas, x, y, crop, crop, i * crop * 2, 0, crop * 2, crop * 2);
  });
  return { pop: apart(settled, nudged), afterTurning: apart(again, truth), picture: sheet.toDataURL('image/jpeg', 0.92) };
}, { ...Object.fromEntries(['turn', 'frames', 'settle', 'crop'].map((key) => [key, Number(options[key])])), id, quality: options.quality, share: area(options.size) / area(options.screen) });
mkdirSync('screenshots', { recursive: true });
const file = `screenshots/refine-${id}.jpg`;
writeFileSync(file, Buffer.from(result.picture.split(',')[1], 'base64'));
console.log(`${id}: first move changes ${(result.pop * 100).toFixed(2)}%, turning differs from settled by ${(result.afterTurning * 100).toFixed(2)}%. ${file}: turning, settled, turning again. ${((Date.now() - began) / 1000).toFixed(0)} s`);
await close();
if (problems.length) {
  console.error('Console problems:\n' + problems.join('\n').slice(0, 3000));
  process.exitCode = 1;
}

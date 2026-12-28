// Pictures from anywhere in Voyage, for judging one place at a time.
// Usage: node tools/voyage-view.mjs [at=ring] [quality=low] [size=1280x720] [name=view] [awake=ring-1,ring-2] [done=ring] [t=3] [light=80] <view ...>
//   A view is `eye>look@fov` or `eye>look` (with my ship at the eye, seen by the game's own camera: add `!`).
//   Each spot is a thing's id, `husk`, `ring`, `storm`, `moon` or `star` (the middle), or x,y,z, with an offset: `ring-1+0,20,60>ring-1`.
//   Chapter 2: at=shore|nursery|twins|slow|stay|center, and the same names for the middles.
//   `strike=0.05` is 0.05 s after lightning struck where it looks (`-0.2` before), `give=1` gives light, `ship=x,y,z` puts my ship somewhere else. OUT=folder.
import { mkdirSync, writeFileSync } from 'node:fs';
import { openVoyage } from './voyage-browser.mjs';

const args = process.argv.slice(2);
const options = Object.fromEntries(args.filter((arg) => /^\w+=/.test(arg)).map((arg) => arg.split('=')));
const views = args.filter((arg) => !/^\w+=/.test(arg));
const out = process.env.OUT ?? 'screenshots';
const [width, height] = (options.size ?? '1280x720').split('x').map(Number);
mkdirSync(out, { recursive: true });
const { page, problems, close } = await openVoyage(`voyage=${options.at ?? 'ring'}&paused&quality=${options.quality ?? 'low'}`, { width, height, reduced: Boolean(options.reduced) });
try {
  for (const [i, view] of views.entries()) {
    const url = await page.evaluate(async ({ view, options }) => {
      const { CENTERS } = await import(voyage.game.state.done.nursery === undefined ? './src/voyage/rules/map.js' : './src/voyage/two/map.js');
      const { state, things } = voyage.game;
      const spot = (text) => {
        const [name, offset] = /^-?[\d.]+,/.test(text) ? [null, text] : text.split('+');
        const base = !name ? { x: 0, y: 0, z: 0 } : CENTERS[name] ?? things.get(name).position;
        const [x, y, z] = (offset ?? '0,0,0').split(',').map(Number);
        return { x: base.x + x, y: base.y + y, z: base.z + z };
      };
      for (const id of (options.awake ?? '').split(',').filter(Boolean)) Object.assign(state.things[id], { awake: true, since: 30, given: 99, hidden: false });
      for (const id of (options.done ?? '').split(',').filter(Boolean)) state.done[id] = true;
      if (state.things['husk-shelter']) state.things['husk-shelter'].awake = true;
      const [path, fov] = view.replace('!', '').split('@');
      const [eye, look] = path.split('>').map(spot);
      const own = view.includes('!');
      const at = options.ship ? spot(options.ship) : eye;
      const { ship } = state;
      const hold = () => {
        ship.position = { ...at };
        ship.velocity = { x: 0, y: 0, z: 0 };
        ship.yaw = Math.atan2(eye.x - look.x, eye.z - look.z);
        ship.pitch = Math.atan2(look.y - eye.y, Math.hypot(look.x - eye.x, look.z - eye.z));
        state.light = Number(options.light ?? 90);
      };
      voyage.view.spy = own ? null : { eye, look, fov: Number(fov) || 50 };
      voyage.input = { steerX: 0, steerY: 0, thrust: false, brake: false, give: Boolean(options.give), burst: false, pulse: false };
      const count = Math.round(Number(options.t ?? 3) * 20);
      const begins = options.strike ? count - Math.round((1.15 + Number(options.strike)) * 20) : -1; // `warning` in tuning.js
      for (let n = 0; n < count; n++) {
        hold();
        if (n === begins) state.strike = { position: { x: look.x, y: look.y, z: look.z }, seconds: 0, struck: false };
        voyage.step(1 / 20, n > count - 3 || n % 8 === 0);
      }
      return voyage.view.renderer.domElement.toDataURL('image/jpeg', 0.92);
    }, { view, options });
    const file = `${out}/${options.name ?? 'view'}-${i}.jpg`;
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(file, view);
  }
  if (problems.length) { console.log(problems.slice(0, 8).join('\n')); process.exitCode = 1; }
} finally {
  await close();
}

// Close-ups of my ship in Voyage, at any growth and from any side, on one sheet of pictures.
// Usage: node tools/voyage-ship.mjs [at=open|ring|storm|moon|star] [quality=high] [size=960x600] <view ...>
//   A view is `roots,leaves,shield,blossoms[@degrees around,above,lengths away][+light=0.2][+give][+thrust][+storm]`,
//   such as `0,0,0,0@30,15,2` or `3,3,3,3@180,15,2+thrust`. OUT=folder.
import { mkdirSync, writeFileSync } from 'node:fs';
import { openVoyage } from './voyage-browser.mjs';

const args = process.argv.slice(2);
const options = Object.fromEntries(args.filter((arg) => /^(at|quality|size|name)=/.test(arg)).map((arg) => arg.split('=')));
const views = args.filter((arg) => !/^(at|quality|size|name)=/.test(arg));
const out = process.env.OUT ?? 'screenshots';
const [width, height] = (options.size ?? '960x600').split('x').map(Number);
mkdirSync(out, { recursive: true });
const { page, problems, close } = await openVoyage(`voyage=${options.at && options.at !== 'open' ? options.at : 'ring'}&paused&quality=${options.quality ?? 'high'}`, { width, height });
try {
  for (const [n, view] of views.entries()) {
    const [head, ...extra] = view.split('+');
    const [levels, from = '35,18,2'] = head.split('@');
    const wanted = { levels: levels.split(',').map(Number), from: from.split(',').map(Number), extra, open: !options.at || options.at === 'open' };
    const url = await page.evaluate(({ levels: [roots, leaves, shield, blossoms], from: [around, above, far], extra, open }) => {
      const { state, view, game } = voyage;
      const { ship } = state;
      if (open) ship.position = { x: 900, y: 500, z: 500 };
      Object.assign(ship, { velocity: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0 });
      Object.assign(state.grown, { roots, leaves, shield, blossoms });
      const done = [roots, shield, blossoms].filter(Boolean).length;
      ['ring', 'storm', 'moon'].forEach((id, i) => { state.done[id] = i < done; });
      const share = Number(extra.find((one) => one.startsWith('light='))?.slice(6) ?? 1);
      const own = view.renderer.render.bind(view.renderer);
      const hold = { ...ship.position };
      const step = (draw) => {
        state.light = share * game.capacity();
        ship.position = { ...hold };
        ship.pitch = ship.yaw = 0;
        voyage.input = { steerX: 0, steerY: 0, thrust: extra.includes('thrust'), give: extra.includes('give'), brake: false };
        voyage.step(1 / 30, draw);
      };
      for (let i = 0; i < 170; i++) step(false);
      view.renderer.render = (scene, camera) => {
        if (camera === view.camera) {
          const a = ((180 + around) * Math.PI) / 180;
          const e = (above * Math.PI) / 180;
          const size = game.size() * 9 * far;
          camera.position.set(ship.position.x + Math.sin(a) * Math.cos(e) * size, ship.position.y + Math.sin(e) * size, ship.position.z + Math.cos(a) * Math.cos(e) * size);
          camera.up.set(0, 1, 0);
          camera.lookAt(ship.position.x, ship.position.y, ship.position.z + (Math.abs(Math.sin(a)) * 2 + 0.5) * game.size());
          camera.fov = 40;
          camera.updateProjectionMatrix();
          camera.updateMatrixWorld();
        }
        own(scene, camera);
      };
      const { weather } = state;
      if (extra.includes('storm')) Object.defineProperty(weather, 'storm', { configurable: true, get: () => 1, set() {} });
      for (let i = 0; i < 24; i++) step(i > 14 || i % 6 === 0);
      if (extra.includes('storm')) { delete weather.storm; weather.storm = 0; }
      const picture = view.renderer.domElement.toDataURL('image/jpeg', 0.92);
      view.renderer.render = own;
      return picture;
    }, wanted);
    const file = `${out}/${options.name ?? 'ship'}-${String(n).padStart(2, '0')}-${view.replace(/[^\w.+-]/g, '_')}.jpg`;
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(file);
  }
  if (problems.length) { console.log(problems.slice(0, 8).join('\n')); process.exitCode = 1; }
} finally {
  await close();
}

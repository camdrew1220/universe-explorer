// Close-up screenshots of the ship from every side, in any state.
// Usage: node tools/ship.mjs [view ...]   writes screenshots/ship-<view>.png
import { mkdirSync } from 'node:fs';
import { openApp } from './browser.mjs';

// yaw and pitch go around the ship in degrees; 0, 0 looks from straight behind.
const VIEWS = {
  chase: {}, fast: { power: 1 }, violet: { power: 1, ftl: true }, reverse: { power: 0.7, reverse: 1 },
  back: { yaw: 25, pitch: 14, back: 26, z: 4 }, side: { yaw: 90, pitch: 6, back: 32, z: 3 }, front: { yaw: 155, pitch: 8, back: 20, z: -3 },
  top: { yaw: 60, pitch: 60, back: 28, z: 3 }, below: { yaw: -70, pitch: -40, back: 26, z: 3 }, shadow: { yaw: -60, pitch: 10, back: 28, z: 3, sunlit: 0 },
  dark: { yaw: -90, pitch: 5, back: 30, z: 3 }, nose: { yaw: 172, pitch: 6, back: 9, z: -7 }, near: { yaw: 50, pitch: 20, back: 12, z: 1 },
  sunny: { yaw: -60, pitch: 12, back: 24, z: 2 }, face: { yaw: 200, pitch: 5, back: 5, z: -7.5 }, tail: { yaw: -20, pitch: 10, back: 14, z: 6 },
  stern: { yaw: -60, pitch: 12, back: 9, z: 6.5 },
  sidefast: { yaw: 90, pitch: 6, back: 34, z: 5, power: 1 }, sidereverse: { yaw: 90, pitch: 6, back: 32, z: 3, power: 0.7, reverse: 1 },
  cockpit: { cockpit: true }, cockpitfast: { cockpit: true, power: 1 }, cockpitleft: { cockpit: true, yaw: 55, pitch: 0 }, cockpitback: { cockpit: true, yaw: 105, pitch: 25 }, cockpitdark: { cockpit: true, sunlit: 0 },
};
const wanted = process.argv.slice(2);
// SHIP=wren shows the old ship, AT=saturn goes elsewhere, W=1920 H=1080 the size.
const at = process.env.AT ?? 'earth';
const { page, problems, close } = await openApp(`paused&date=2026-12-22T19:00:00Z&at=${at}`, { width: +(process.env.W ?? 1280), height: +(process.env.H ?? 720) });
mkdirSync('screenshots', { recursive: true });
await page.evaluate(async (name) => {
  const { flight, view, loop, sky, worlds } = explorer;
  explorer.settings.set('ship', name);
  await sky.ready;
  loop.step(0);
  await worlds.whenReady();
  const { ship } = flight;
  const { update } = ship;
  const { setCamera } = view;
  let shot = {};
  ship.update = (signals) => {
    const { power = 0, reverse = 0, ftl = false, sunlit } = shot;
    const light = sunlit === undefined ? signals.light : { ...signals.light, sunlit, bounceColor: [0, 0, 0] };
    update.call(ship, { ...signals, power, reverse, ftl, effort: power, light });
  };
  view.setCamera = (camera) => {
    if (shot.yaw !== undefined) {
      const turn = (yaw, pitch) => {
        const [a, b] = [yaw / 2, -pitch / 2];
        return { x: Math.cos(a) * Math.sin(b), y: Math.sin(a) * Math.cos(b), z: -Math.sin(a) * Math.sin(b), w: Math.cos(a) * Math.cos(b) };
      };
      const times = (p, q) => ({
        x: p.w * q.x + p.x * q.w + p.y * q.z - p.z * q.y, y: p.w * q.y - p.x * q.z + p.y * q.w + p.z * q.x,
        z: p.w * q.z + p.x * q.y - p.y * q.x + p.z * q.w, w: p.w * q.w - p.x * q.x - p.y * q.y - p.z * q.z,
      });
      const rotate = (q, v) => times(times(q, { ...v, w: 0 }), { x: -q.x, y: -q.y, z: -q.z, w: q.w });
      const ship = flight.state.orientation;
      const orientation = times(ship, turn((shot.yaw * Math.PI) / 180, (shot.pitch * Math.PI) / 180));
      const away = rotate(orientation, { x: 0, y: 0, z: (shot.back ?? 0) / 1000 });
      const middle = rotate(ship, { x: 0, y: 0.001, z: (shot.z ?? 0) / 1000 });
      camera = shot.cockpit ? { ...camera, orientation } : { ...camera, orientation, offset: { x: away.x + middle.x, y: away.y + middle.y, z: away.z + middle.z } };
    }
    setCamera(camera);
  };
  globalThis.pose = (next) => {
    shot = next;
    flight.setCameraMode(shot.cockpit ? 'cockpit' : 'chase');
    ship.update({ ...{ dt: 9 }, light: { sunlit: 1, sunColor: [1, 1, 1], sunDirection: { x: 1, y: 0, z: 0 }, bounceDirection: { x: 1, y: 0, z: 0 }, bounceColor: [0, 0, 0] } }); // settle
    for (let i = 0; i < 2; i++) loop.step(0.02);
  };
}, process.env.SHIP ?? 'tree');
for (const name of wanted.length ? wanted : Object.keys(VIEWS)) {
  await page.evaluate((view) => {
    document.getElementById('ui').style.visibility = view.yaw !== undefined ? 'hidden' : '';
    pose(view);
  }, VIEWS[name]);
  await page.screenshot({ path: `screenshots/ship-${name}.png` });
}
await close();
if (problems.length) {
  console.error('Console problems:\n' + problems.join('\n').slice(0, 6000));
  process.exitCode = 1;
}

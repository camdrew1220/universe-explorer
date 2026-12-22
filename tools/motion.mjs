// Checks that Reverse, Keep in view and Cruise stay smooth at planets from Mercury to Pluto.
// Usage: node tools/motion.mjs
//
// 1. Uneven frames: real frames never take equal time. Each move is flown once in
//    tiny even steps and once in uneven frames of 8 to 33 ms. Where the planet and
//    the ship land on screen at the same moment is compared. A steady gap is only a
//    few thousandths of a second of delay. A gap that jumps between frames is shaking.
// 2. Drawn: the planet kept in view is found in the real picture on every frame
//    while the ship backs away and turns. It must not wander.
import { openApp } from './browser.mjs';

const LIMIT_PX = 1; // on a 1,280 pixel wide picture, in motion
const DRAWN_LIMIT_PX = 0.1;
const { page, problems, close } = await openApp('paused&date=2026-12-22T19:00:00Z');

const report = await page.evaluate(async () => {
  const { flight, view, loop, settings, system } = explorer;
  const { rotate } = await import('./src/core/vec3.js');
  const { state, ship: hull } = flight;
  loop.step(0);
  const drawShip = hull.update;
  const TINY = 1 / 960;
  const key = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true }));

  /** Fly one move and record screen places. `frames` lists each frame's length in tiny steps. */
  function fly({ planet, begin, keys = [], seconds }, frames) {
    settings.set('cruiseSeconds', 0);
    for (const code of ['KeyS', 'KeyA', 'KeyW']) key('keyup', code);
    flight.keepInView(null);
    flight.jumpTo(planet);
    flight.setCameraMode('chase');
    let time = 1000;
    flight.update({ time, dt: 60 }); // let every eased value settle
    flight.jumpTo(planet);
    flight.update({ time, dt: 0 });
    begin(planet);
    keys.forEach((code) => key('keydown', code));
    const seen = new Map();
    let tick = 0;
    for (let i = 0; tick < seconds / TINY; i++) {
      const ticks = frames[i % frames.length];
      tick += ticks;
      flight.update({ time: time + tick * TINY, dt: ticks * TINY });
      const world = view.project(system.get(planet).position, system.get(planet).radiusKm);
      const nose = rotate(state.orientation, { x: 0, y: 0, z: -0.005 });
      const ship = view.project({ frame: 'solar', x: state.position.x + nose.x, y: state.position.y + nose.y, z: state.position.z + nose.z });
      seen.set(tick, { world, ship, speed: state.speedKmS, reverse: state.reverse, mode: state.mode });
    }
    keys.forEach((code) => key('keyup', code));
    flight.cancelAutopilot();
    return seen;
  }

  const uneven = [16, 16, 17, 15, 32, 16, 8, 16, 24, 9, 16, 31, 16, 16, 12, 20];
  const next = { mercury: 'venus', earth: 'moon', mars: 'earth', jupiter: 'europa', saturn: 'titan', uranus: 'neptune', neptune: 'triton', pluto: 'charon' };
  const moves = [
    { name: 'reverse, turning', seconds: 3, keys: ['KeyS', 'KeyA'], begin() { flight.selectSpeed('probe'); } },
    { name: 'keep in view, reverse, turning', seconds: 3, keys: ['KeyS', 'KeyA'], begin(id) { flight.selectSpeed('c001'); flight.keepInView(id); } },
    { name: 'cruise away, kept in view', seconds: 9.9, begin(id) {
      settings.set('cruiseSeconds', 10); flight.keepInView(id); flight.setTarget(next[id]); flight.engageAutopilot();
    } },
    { name: 'cruise away', seconds: 9.9, begin(id) {
      settings.set('cruiseSeconds', 10); flight.setTarget(next[id]); flight.engageAutopilot();
    } },
  ];
  const rows = [];
  hull.update = () => {}; // drawing its leaves and roots here would only take time
  for (const planet of Object.keys(next)) {
    for (const move of moves) {
      const even = fly({ ...move, planet }, [1]);
      const rough = fly({ ...move, planet }, uneven);
      const row = { planet, move: move.name, world: 0, ship: 0, top: 0, reverse: false };
      let last = null;
      for (const [tick, a] of rough) {
        const b = even.get(tick);
        if (!b) continue;
        row.top = Math.max(row.top, a.speed);
        row.reverse ||= a.reverse;
        const gap = (p, q) => (p.onScreen && q.onScreen ? [p.x - q.x, p.y - q.y] : null);
        const now = { world: gap(a.world, b.world), ship: gap(a.ship, b.ship) };
        for (const name of ['world', 'ship']) {
          if (!last?.[name] || !now[name]) continue;
          const jump = Math.hypot(now[name][0] - last[name][0], now[name][1] - last[name][1]);
          if (jump > row[name]) row[name] = jump;
        }
        last = now;
      }
      rows.push(row);
    }
  }

  hull.update = drawShip;

  // The drawn picture.
  settings.set('cruiseSeconds', 0);
  settings.set('quality', 'low');
  const { createBasicPost } = await import('./src/engine/post.js');
  view.setPost(createBasicPost());
  view.getLayer('sky').scene.visible = false;
  const { width, height } = view.size;
  const pen = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d', { willReadFrequently: true });
  const drawn = [];
  for (const planet of ['mercury', 'earth', 'saturn', 'pluto']) {
    const { scene } = view.getLayer('space');
    flight.keepInView(null);
    flight.jumpTo(planet);
    flight.selectSpeed('probe');
    flight.keepInView(planet);
    const only = () => scene.children.forEach((child) => {
      if (!child.isLight) child.traverse((node) => node.layers.set(child.name === planet ? 0 : 5));
    });
    loop.step(0);
    await explorer.worlds.whenReady();
    loop.step(0);
    only();
    key('keydown', 'KeyS');
    key('keydown', 'KeyA');
    const middle = [];
    for (let i = 0; i < 40; i++) {
      loop.step(uneven[i % uneven.length] * TINY);
      pen.drawImage(view.canvas, 0, 0, width, height);
      const { data } = pen.getImageData(0, 0, width, height);
      // The middle of the outline, which does not depend on shading.
      let sum = 0; let x = 0; let y = 0;
      for (let p = 0; p < data.length; p += 4) {
        const light = data[p] + data[p + 1] + data[p + 2];
        sum += light; x += light * ((p / 4) % width); y += light * Math.floor(p / 4 / width);
      }
      if (sum < 1000) throw new Error(`${planet} was not drawn`);
      middle.push([x / sum, y / sum]);
    }
    key('keyup', 'KeyS');
    key('keyup', 'KeyA');
    // Smooth change is fine (the lit side shifts as the view rolls); a shake is a kink from frame to frame.
    let kink = 0;
    for (let i = 1; i < middle.length - 1; i++) {
      const [t0, t1] = [uneven[i % uneven.length], uneven[(i + 1) % uneven.length]];
      for (const axis of [0, 1]) {
        const expected = middle[i - 1][axis] + (middle[i + 1][axis] - middle[i - 1][axis]) * (t0 / (t0 + t1));
        kink = Math.max(kink, Math.abs(middle[i][axis] - expected));
      }
    }
    drawn.push({ planet, kink });
    scene.children.forEach((child) => { if (!child.isLight) child.traverse((node) => node.layers.set(0)); });
  }
  return { rows, drawn };
});
await close();

let failed = problems.length > 0;
if (failed) console.error(problems.join('\n'));
for (const { planet, move, world, ship, top, reverse } of report.rows) {
  const ok = world < LIMIT_PX && ship < LIMIT_PX && top > 0 && (reverse || !move.includes('reverse'));
  failed ||= !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${planet.padEnd(7)} ${move.padEnd(31)} uneven frames shake the planet by at most `
    + `${world.toFixed(3)} px and the ship by ${ship.toFixed(3)} px; top speed ${Math.round(top)} km/s`);
}
for (const { planet, kink } of report.drawn) {
  const ok = kink < DRAWN_LIMIT_PX;
  failed ||= !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${planet.padEnd(7)} drawn picture, kept in view while backing away: shakes by at most ${kink.toFixed(4)} px`);
}
process.exitCode = failed ? 1 : 0;

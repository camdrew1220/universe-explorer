// Measures jitter in the real rendered picture at four planets and beside far stars.
// Usage: node tools/jitter.mjs [body ...]
//
// 1. Still: with the ship parked, every frame must be pixel-for-pixel identical.
// 2. Drift: the ship slides sideways by 0.05 pixels a frame. The drawn planet's
//    center is compared with an ideal picture made from small, exact numbers.
//    Plain 32-bit positions are measured too, to prove the check can see jitter.
// 3. Ship: the ship's own picture must not change while it flies.
import { openApp } from './browser.mjs';

const LIMIT_PX = 0.005;
const { page, problems, close } = await openApp('paused&date=2026-12-22T19:00:00Z', { width: 960, height: 540 });

const wanted = process.argv.slice(2);
const ids = wanted.length ? wanted : ['mercury', 'earth', 'saturn', 'pluto', 'trappist-1', 'vega'];
const results = await page.evaluate(async (ids) => {
  const { view, flight, atlas, loop } = explorer;
  const { state } = flight;
  const { createBasicPost } = await import('./src/engine/post.js');
  const { createSkyPost } = await import('./src/sky/post.js');
  loop.step(0); // sizes the view
  await explorer.sky.ready;
  const canvas2d = Object.assign(document.createElement('canvas'), { width: view.size.width, height: view.size.height });
  const pen = canvas2d.getContext('2d', { willReadFrequently: true });
  const grab = () => {
    loop.step(0);
    pen.drawImage(view.canvas, 0, 0, canvas2d.width, canvas2d.height);
    return pen.getImageData(0, 0, canvas2d.width, canvas2d.height).data;
  };
  const centerX = (pixels) => {
    let sum = 0;
    let weighted = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      sum += pixels[i + 1];
      weighted += pixels[i + 1] * ((i / 4) % canvas2d.width);
    }
    if (sum < 1000) throw new Error('The picture is blank, so nothing was measured');
    return weighted / sum;
  };
  const largestDifference = (a, b) => a.reduce((most, value, i) => Math.max(most, Math.abs(value - b[i])), 0);
  const { scene } = view.getLayer('space');
  const showOnly = (keep) => scene.children.forEach((child) => {
    if (child.isLight) return;
    child.traverse((node) => node.layers.set(keep(child) ? 0 : 5));
  });
  const place = view.place;
  const naive = (object, position) => {
    const camera = view.cameraPosition();
    const f = Math.fround;
    object.position.set(f(f(position.x) - f(camera.x)), f(f(position.y) - f(camera.y)), f(f(position.z) - f(camera.z)));
  };

  const report = [];
  for (const id of ids) {
    const body = atlas.get(id);
    flight.jumpTo(id);
    flight.setCameraMode('chase');
    view.getLayer('sky').scene.visible = true;
    view.setPost(createSkyPost());
    grab();
    await explorer.worlds.whenReady?.(); // maps must not arrive mid-measurement
    grab();
    await explorer.worlds.whenReady?.();

    const first = grab();
    let still = 0;
    for (let i = 0; i < 5; i++) still = Math.max(still, largestDifference(first, grab()));

    const home = { ...state.position };
    const right = (await import('./src/core/vec3.js')).rotate(state.orientation, { x: 1, y: 0, z: 0 });
    const slide = (km) => {
      state.position = { frame: home.frame, x: home.x + right.x * km, y: home.y + right.y * km, z: home.z + right.z * km };
    };
    const drift = (stepKm, onSlide = () => {}) => {
      const measured = [];
      for (let i = 0; i < 40; i++) {
        slide(i * stepKm);
        onSlide(i * stepKm);
        measured.push(centerX(grab()));
      }
      return measured;
    };
    // The rest looks at one object alone, so take away the sky and its glow.
    view.getLayer('sky').scene.visible = false;
    view.setPost(createBasicPost());
    showOnly((object) => object.name === id);
    const spot = view.project(body.position, body.radiusKm);
    const pixelKm = body.radiusKm / spot.radiusPx;
    const largestGap = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
    slide(0);
    grab();
    const start = view.relativeKm(body.position);
    let slidKm = 0;
    const ideal = (object, position) => {
      if (position !== body.position) return place(object, position);
      object.position.set(start.x - right.x * slidKm, start.y - right.y * slidKm, start.z - right.z * slidKm);
    };
    const stepKm = pixelKm * 0.05;
    const drawn = drift(stepKm);
    view.place = ideal;
    const perfect = drift(stepKm, (km) => { slidKm = km; });
    // Near a star the numbers are measured from that star, so there is no large number to round.
    view.place = body.galactic ? ideal : naive;
    const plain = drift(stepKm);
    view.place = place;
    const moved = perfect[0] - perfect.at(-1);
    const error = largestGap(drawn, perfect);
    const plainError = largestGap(plain, perfect);

    // Only the ship, while it travels up to 400 km in uneven steps.
    showOnly((object) => !atlas.bodies.some((entry) => entry.id === object.name));
    slide(0);
    const parked = grab();
    centerX(parked); // throws if the ship is not in the picture
    let ship = 0;
    // Beside a small star 400 km would turn the light on the ship, so go less far there.
    const stride = body.galactic ? spot.distanceKm * 1e-6 : 20.137;
    for (let i = 1; i <= 20; i++) {
      slide(i * stride);
      ship = Math.max(ship, largestDifference(parked, grab()));
    }
    showOnly(() => true);
    slide(0);
    report.push({ id, far: Boolean(body.galactic), still, moved, error, plainError, ship });
  }
  return report;
}, ids);
await close();

let failed = problems.length > 0;
if (failed) console.error(problems.join('\n'));
for (const { id, far, still, moved, error, plainError, ship } of results) {
  const ok = still === 0 && moved > 1.5 && error < LIMIT_PX && (far || plainError > LIMIT_PX * 5) && ship <= 1;
  failed ||= !ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id.padEnd(7)} still frames differ by ${still}/255; `
    + `over a ${moved.toFixed(2)} px drift the error is ${error.toFixed(5)} px `
    + `${far ? '' : `(plain 32-bit: ${plainError.toFixed(2)} px)`}; ship changes by ${ship}/255`);
}
process.exitCode = failed ? 1 : 0;

// Asks the graphics card whether the ship's roots were really drawn, stopped and in reverse, at
// several places, then makes the card lose them and checks that they come back by themselves.
// Usage: node tools/roots.mjs [quality=low] [place ...]
import assert from 'node:assert/strict';
import { openApp } from './browser.mjs';

const words = process.argv.slice(2);
const quality = words.find((word) => word.startsWith('quality='))?.slice(8) ?? 'low';
const places = words.filter((word) => !word.includes('='));
const { page, problems, close } = await openApp('paused&date=2026-12-23T19:00:00Z', { width: 320, height: 200 });
try {
  const result = await page.evaluate(async ({ quality, places }) => {
    const { flight, loop, settings, view, galaxy, sky } = explorer;
    const { ship } = flight;
    settings.set('quality', quality);
    const drawn = async (frames) => {
      for (let i = 0; i < frames; i++) {
        loop.step(0.6); // the ship asks once a second
        view.canvas.toDataURL('image/jpeg', 0.1); // wait for the drawing
        await new Promise((resolve) => { setTimeout(resolve, 0); }); // answers arrive between frames
      }
      return ship.rootsReport.seen;
    };
    const seen = {};
    for (const id of places) {
      flight.jumpTo(id);
      loop.step(0);
      await sky.allReady;
      await galaxy.whenReady();
      seen[id] = await drawn(5);
      flight.selectSpeed('orbital');
      flight.setThrottle(-1);
      seen[`${id}, in reverse`] = await drawn(5);
      flight.setThrottle(0);
    }
    const lostBefore = ship.rootsReport.lost;

    // From now on the card forgets the roots and ignores every update of them.
    let roots;
    ship.root.traverse((object) => { if (object.geometry?.getAttribute('here0')) roots = object; });
    const { byteLength } = roots.geometry.getAttribute('here0').data.array;
    const gl = view.renderer.getContext();
    const { bufferSubData } = gl;
    let broken = 0;
    gl.bufferSubData = (target, offset, data, ...rest) => {
      if (data.byteLength !== byteLength) return bufferSubData.call(gl, target, offset, data, ...rest);
      if (broken < 0) return undefined;
      broken += 1;
      return bufferSubData.call(gl, target, offset, new Uint8Array(byteLength));
    };
    flight.jumpTo('earth');
    loop.step(0.01);
    broken = broken > 0 ? -1 : 0;
    const gone = [];
    for (let i = 0; i < 16; i++) gone.push(await drawn(1));
    gl.bufferSubData = bufferSubData;
    return { seen, lostBefore, broken, noticed: gone.includes(false), back: gone.at(-1), lost: ship.rootsReport.lost };
  }, { quality, places: places.length ? places : ['earth', 'cathedral'] });
  console.log(JSON.stringify(result));
  assert.ok(Object.values(result.seen).every(Boolean), 'the roots are drawn everywhere');
  assert.equal(result.lostBefore, 0, 'and were never lost');
  assert.equal(result.broken, -1, 'the check broke them');
  assert.ok(result.noticed && result.lost >= 1, 'it was noticed');
  assert.equal(result.back, true, 'they came back');
  assert.deepEqual(problems, []);
  console.log('PASS roots');
} finally {
  await close();
}

// Flies between the solar system and the galaxy, out and back, and looks for a cut: a frame
// that differs from the last one much more than the frames around it do.
// Usage: node tools/journey.mjs [quality=low] [place ...]   writes screenshots/journey-<place>.jpg, a strip of the way
// `last:andromeda` is The Last Journey from there, out and home. A place is flown to from Earth and back. A tour names every stop: earth/proxima/orion-nebula/earth
import { writeFileSync, mkdirSync } from 'node:fs';
import { openApp } from './browser.mjs';

const SECONDS = 10;
const FRAMES = 600; // slower steps would make the app lower its sharpness
const words = process.argv.slice(2);
const quality = words.find((word) => word.startsWith('quality='))?.slice(8) ?? 'low';
const places = words.filter((word) => !word.includes('='));
mkdirSync('screenshots', { recursive: true });

async function fly(place) {
  const start = /^last:(.+)/.exec(place)?.[1]; // The Last Journey: out, then home
  const stops = start ? [start, 'edge', 'earth'] : place.includes('/') ? place.split('/') : ['earth', place, 'earth'];
  const legs = stops.slice(1).map((to, i) => [stops[i], to]);
  const { page, problems, close } = await openApp('paused&date=2026-12-23T19:00:00Z', { width: 480, height: 270 });
  const result = await page.evaluate(async ({ legs, quality, isLast, SECONDS, FRAMES }) => {
    const { journey, flight, loop, settings, sky, galaxy, universe, worlds, view, events } = explorer;
    const { state } = flight;
    settings.set('quality', quality);
    settings.set('reducedMotion', true); // no dust or sway, so every change is the scenery's
    settings.set('cruiseSeconds', SECONDS);
    flight.jumpTo('earth');
    loop.step(0);
    await Promise.all([sky.allReady, galaxy.whenReady(), worlds.whenReady(), universe.whenReady()]);
    flight.ship.root.traverse((part) => part.layers.disableAll()); // the ship is not scenery
    const small = Object.assign(document.createElement('canvas'), { width: 96, height: 54 });
    const pen = small.getContext('2d', { willReadFrequently: true });
    const strip = Object.assign(document.createElement('canvas'), { width: 480 * 4, height: 270 * 3 * legs.length });
    const stripPen = strip.getContext('2d');
    let shots = 0;
    let arrived = null;
    let row = 0;
    events.on('flight:arrived', ({ targetId }) => { arrived = targetId; });
    const report = [];
    for (const [from, to] of legs) {
      if (from !== 'edge' || !isLast) flight.jumpTo(from);
      if (isLast) {
        settings.set('reducedMotion', false); // which would replace the moves by fades
        loop.step(0.016);
        await journey.whenReady();
        if (to === 'edge') journey.start(); else { await galaxy.sceneOf('edge').painted; journey.goHome(); }
      } else {
        flight.setTarget(to);
        flight.engageAutopilot();
      }
      // Turn the ship first: that is a real change of view.
      for (let i = 0; i < 40; i++) loop.step(0.02);
      await Promise.all([galaxy.whenReady(), worlds.whenReady()]);
      const changes = [];
      shots = row++ * 12; // three rows for each leg
      const frames = new Set();
      let before = null;
      const lasts = { edge: 97, earth: 76 }[isLast && to];
      const count = lasts ? lasts * 16 : FRAMES;
      const dt = lasts ? 1 / 16 : SECONDS / FRAMES;
      const isThere = () => (isLast ? journey.phase === { edge: 'still', earth: 'off' }[to] : arrived === to);
      let phase = 'way';
      for (let i = 0; i < count + 30 && !isThere(); i++) {
        // The place beyond is loaded and painted while the wall hides it. In a real game that has seconds to spare.
        if (isLast && to === 'edge' && phase === 'way' && journey.time > 59) { phase = 'beyond'; await galaxy.whenReady(); await galaxy.sceneOf('edge')?.painted; }
        if (isLast && to === 'earth' && phase === 'way' && journey.time > 36) { phase = 'near'; await universe.whenReady(); await worlds.whenReady(); }
        loop.step(dt);
        pen.drawImage(view.canvas, 0, 0, 96, 54);
        if (i % (count / 12) < 1 && i > 1 && shots < 12 * legs.length) stripPen.drawImage(view.canvas, (shots % 4) * 480, Math.floor(shots++ / 4) * 270, 480, 270);
        const { data } = pen.getImageData(0, 0, 96, 54);
        if (before) {
          let sum = 0;
          for (let p = 0; p < data.length; p++) sum += Math.abs(data[p] - before[p]);
          changes.push({ sum: sum / data.length, frame: state.position.frame, ly: explorer.atlas.lyFromHome(state.position), at: isLast ? journey.time : null });
        }
        before = data;
        frames.add(state.position.frame.split(':')[0]);
      }
      const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
      let worst = { ratio: 0 };
      changes.forEach(({ sum, ly, at }, i) => {
        const around = changes.slice(Math.max(0, i - 5), i + 6).map((change) => change.sum);
        const ratio = sum / (middle(around) + 0.5);
        if (ratio > worst.ratio) worst = { ratio, sum, ly, i, at };
      });
      report.push({ from, to, arrived: isThere(), frames: [...frames], worst, count: changes.length });
    }
    return { report, strip: strip.toDataURL('image/jpeg', 0.88) };
  }, { legs, quality, isLast: Boolean(start), SECONDS, FRAMES });
  await close();
  writeFileSync(`screenshots/journey-${place.replace(/[\/:]/g, '-')}.jpg`, Buffer.from(result.strip.split(',')[1], 'base64'));
  return { ...result, problems };
}

const results = await Promise.all((places.length ? places : ['vega', 'betelgeuse']).map(fly));
for (const { report, problems } of results) {
  for (const { from, to, arrived, frames, worst } of report) {
    const good = arrived && worst.ratio < 4;
    console.log(`${good ? 'PASS' : 'FAIL'} ${from} to ${to}: frames of reference ${frames.join(', ')}; the sharpest change is `
      + `${worst.ratio.toFixed(1)} times the ones around it (${worst.sum.toFixed(2)}/255, ${worst.ly.toPrecision(3)} light-years from home, frame ${worst.i}${worst.at === null ? '' : `, ${worst.at.toFixed(1)} s`})${arrived ? '' : '; never arrived'}`);
    if (!good) process.exitCode = 1;
  }
  if (problems.length) {
    console.error('Console problems:\n' + problems.join('\n'));
    process.exitCode = 1;
  }
}

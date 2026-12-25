// Flies between the solar system and the galaxy, out and back, and looks for a cut: a frame
// that differs from the last one much more than the frames around it do.
// Usage: node tools/journey.mjs [quality=low] [place ...]   writes screenshots/journey-<place>.jpg, a strip of the way
// `edge/earth` is the fall home. A place is flown to from Earth and back. A tour names every stop: earth/proxima/orion-nebula/earth
import { writeFileSync, mkdirSync } from 'node:fs';
import { openApp } from './browser.mjs';

const SECONDS = 10;
const FRAMES = 600; // slower steps would make the app lower its sharpness
const words = process.argv.slice(2);
const quality = words.find((word) => word.startsWith('quality='))?.slice(8) ?? 'low';
const places = words.filter((word) => !word.includes('='));
mkdirSync('screenshots', { recursive: true });

async function fly(place) {
  const stops = place.includes('/') ? place.split('/') : ['earth', place, 'earth'];
  const legs = stops.slice(1).map((to, i) => [stops[i], to]);
  const { page, problems, close } = await openApp('paused&date=2026-12-23T19:00:00Z', { width: 480, height: 270 });
  const result = await page.evaluate(async ({ legs, quality, SECONDS, FRAMES }) => {
    const { flight, loop, settings, sky, galaxy, universe, worlds, view, events } = explorer;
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
      flight.jumpTo(from);
      flight.setTarget(to);
      const falls = from === 'edge' && to === 'earth'; // the way home from there is longer, and a path of its own
      if (falls) await galaxy.whenReady().then(() => galaxy.sceneOf('edge')?.painted);
      if (falls) flight.goHome(); else flight.engageAutopilot();
      // Turn the ship first: that is a real change of view.
      for (let i = 0; i < 40; i++) loop.step(0.02);
      await Promise.all([galaxy.whenReady(), worlds.whenReady()]);
      const changes = [];
      shots = row++ * 12; // three rows for each leg
      const frames = new Set();
      let before = null;
      const count = falls ? 1300 : FRAMES;
      const dt = falls ? 43 / count : SECONDS / FRAMES;
      for (let i = 0; i < count + 30 && arrived !== to; i++) {
        loop.step(dt);
        pen.drawImage(view.canvas, 0, 0, 96, 54);
        if (i % (count / 12) < 1 && i > 1 && shots < 12 * legs.length) stripPen.drawImage(view.canvas, (shots % 4) * 480, Math.floor(shots++ / 4) * 270, 480, 270);
        const { data } = pen.getImageData(0, 0, 96, 54);
        if (before) {
          let sum = 0;
          for (let p = 0; p < data.length; p++) sum += Math.abs(data[p] - before[p]);
          changes.push({ sum: sum / data.length, frame: state.position.frame, ly: explorer.atlas.lyFromHome(state.position) });
        }
        before = data;
        frames.add(state.position.frame.split(':')[0]);
      }
      const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
      let worst = { ratio: 0 };
      changes.forEach(({ sum, ly }, i) => {
        const around = changes.slice(Math.max(0, i - 5), i + 6).map((change) => change.sum);
        const ratio = sum / (middle(around) + 0.5);
        if (ratio > worst.ratio) worst = { ratio, sum, ly, i };
      });
      report.push({ from, to, arrived: arrived === to, frames: [...frames], worst, count: changes.length });
    }
    return { report, strip: strip.toDataURL('image/jpeg', 0.88) };
  }, { legs, quality, SECONDS, FRAMES });
  await close();
  writeFileSync(`screenshots/journey-${place.replaceAll('/', '-')}.jpg`, Buffer.from(result.strip.split(',')[1], 'base64'));
  return { ...result, problems };
}

const results = await Promise.all((places.length ? places : ['vega', 'betelgeuse']).map(fly));
for (const { report, problems } of results) {
  for (const { from, to, arrived, frames, worst } of report) {
    const good = arrived && worst.ratio < 4;
    console.log(`${good ? 'PASS' : 'FAIL'} ${from} to ${to}: frames of reference ${frames.join(', ')}; the sharpest change is `
      + `${worst.ratio.toFixed(1)} times the ones around it (${worst.sum.toFixed(2)}/255, ${worst.ly.toPrecision(3)} light-years from home, frame ${worst.i})${arrived ? '' : '; never arrived'}`);
    if (!good) process.exitCode = 1;
  }
  if (problems.length) {
    console.error('Console problems:\n' + problems.join('\n'));
    process.exitCode = 1;
  }
}

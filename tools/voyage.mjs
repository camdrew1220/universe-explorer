// Pictures of Voyage. The automatic player plays, and a picture is taken at each moment asked for.
// Usage: node tools/voyage.mjs [at=ring] [order=ring,storm,moon] [quality=low] [size=1280x720] [name=voyage] <seconds ...>
//   Chapter 2: at=shore|nursery|twins|slow|stay|center, order=nursery,twins,slow.
//   OUT=folder. Moments may also be events: `wake:ring-lost+6` is six seconds after that. `reduced=1` for reduced motion.
//   `fine=50` draws each of the last 50 frames before a picture, so that ribbons of light are as smooth as in the game.
import { mkdirSync, writeFileSync } from 'node:fs';
import { openVoyage } from './voyage-browser.mjs';

const args = process.argv.slice(2);
const options = Object.fromEntries(args.filter((arg) => arg.includes('=')).map((arg) => arg.split('=')));
const moments = args.filter((arg) => !arg.includes('='));
const out = process.env.OUT ?? 'screenshots';
const [width, height] = (options.size ?? '1280x720').split('x').map(Number);
mkdirSync(out, { recursive: true });
const query = `voyage${options.at ? `=${options.at}` : ''}&paused&quality=${options.quality ?? 'low'}&autoplay=${options.order ?? ''}`;
const { page, problems, close } = await openVoyage(query, { width, height, reduced: Boolean(options.reduced) });
try {
  for (const moment of moments) {
    const picture = await page.evaluate(({ wanted, fine }) => {
      const [event, after = '0'] = wanted.split('+');
      const timed = !Number.isNaN(Number(event));
      const { state } = voyage;
      const happened = (voyage.happened ??= new Map()); // when each event first came
      voyage.heard = ({ type, id, part, place, phase }) => {
        const name = `${type}:${id ?? part ?? place ?? phase ?? ''}`;
        if (!happened.has(name)) happened.set(name, state.time);
      };
      const due = () => (timed ? Number(event) : (happened.get(event) ?? Infinity) + Number(after));
      const last = Math.max(18, fine);
      while (state.time < due() - last / 30) {
        if (state.phase === 'end' && !happened.has(event)) return null;
        voyage.step(1 / 30, false);
      }
      for (let i = 0; i < last; i++) voyage.step(1 / 30, fine > 0 || i > last - 4 || i % 4 === 0);
      return { url: voyage.view.renderer.domElement.toDataURL('image/jpeg', 0.92), time: state.time, light: state.light, place: state.place, phase: state.phase };
    }, { wanted: moment, fine: Number(options.fine) || 0 });
    if (!picture) { console.log(`${moment}: never came`); continue; }
    const file = `${out}/${options.name ?? 'voyage'}-${moment.replace(/[^\w.+-]/g, '_')}.jpg`;
    writeFileSync(file, Buffer.from(picture.url.split(',')[1], 'base64'));
    console.log(`${file}  ${picture.time.toFixed(1)} s, ${picture.place}, ${picture.phase}, light ${picture.light.toFixed(0)}`);
  }
  if (problems.length) { console.log(problems.slice(0, 8).join('\n')); process.exitCode = 1; }
} finally {
  await close();
}

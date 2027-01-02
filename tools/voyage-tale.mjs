// Pictures of a scene of Voyage as the player sees it, with the names on it, each and on one sheet.
// Usage: node tools/voyage-tale.mjs <scene> [quality=high] [size=960x540] [name=tale] [columns=4] [grown=4] [fine=1] <second | from..to/step ...>
//   Scenes: nursery-star, twins-memory, slow-ship, slow-after, stay-ship, center-heart; last-petal, first-ship, hollow (Chapter 3); and those of Chapter 1.
//   Seconds below 0 belong to the remembering: `stay-ship -8..75/3`. OUT=folder.
//   `fine=1` draws every frame on the way, for smooth trails of light (slower).
//   Instead of a scene, `cast`: the ships of Chapter 2 up close. A view is `blue@30,15,2` (degrees around its nose, above, lengths away),
//   and more of its pose may follow: `stayed@30,15,2+light=0.1,lit=0,crest=0.3,bow=0.5`.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { CHAPTER_OF } from '../src/voyage/story.js';
import { openVoyage } from './voyage-browser.mjs';

const args = process.argv.slice(2);
const options = Object.fromEntries(args.filter((arg) => /^\w+=/.test(arg)).map((arg) => arg.split('=')));
const [scene, ...asked] = args.filter((arg) => !/^\w+=/.test(arg));
const seconds = scene === 'cast' ? [] : asked.flatMap((arg) => {
  const range = arg.match(/^(-?[\d.]+)\.\.(-?[\d.]+)\/([\d.]+)$/)?.slice(1).map(Number);
  return range ? Array.from({ length: Math.floor((range[1] - range[0]) / range[2] + 1.001) }, (_, i) => range[0] + i * range[2]) : [Number(arg)];
});
const out = process.env.OUT ?? 'screenshots';
const [width, height] = (options.size ?? '960x540').split('x').map(Number);
mkdirSync(out, { recursive: true });
const old = ['ring-lost', 'storm-lost', 'moon-garden'].includes(scene);
const { page, problems, close } = await openVoyage(`voyage&chapter=${Math.max(2, CHAPTER_OF[scene] ?? 2)}&paused&autoplay&quality=${options.quality ?? 'high'}`, { width, height });
const files = [];
try {
  await page.evaluate((grown) => { voyage.step(1 / 30, false); if (grown && 'nursery' in voyage.state.done) Object.assign(voyage.state.done, { nursery: true, twins: true, slow: true }); }, Number(options.grown ?? 1));
  for (const second of seconds) {
    await page.evaluate(({ scene, second, lead, fine }) => {
      // From a little earlier, so that trails and eased light are as in the game; a scene that is on goes on.
      const { replay } = voyage;
      if (!replay || replay.clip !== scene || replay.at > second || second - replay.at > lead + 3) voyage.look(scene, second - lead);
      while (voyage.replay && second - voyage.replay.at > 1e-3) {
        const left = second - voyage.replay.at;
        voyage.step(Math.min(1 / 30, left), fine || left < 0.12 || (left < lead && Math.round(left * 30) % 6 === 0));
      }
    }, { scene, second, lead: old ? 2.2 : 1.2, fine: 'fine' in options });
    const file = `${out}/${options.name ?? scene}-${second.toFixed(1).padStart(5, '0')}.jpg`;
    await page.screenshot({ path: file, type: 'jpeg', quality: 90, timeout: 120000 });
    files.push([file, second]);
  }
  for (const [i, view] of (scene === 'cast' ? asked : []).entries()) {
    const [who, from = '35,14,2', more = ''] = view.split(/[@+]/);
    await page.evaluate(({ who, from: [around, above, far], pose }) => {
      const { two } = voyage.view;
      const one = two.cast.get(who);
      const at = { x: 6000, y: 3000, z: -5000 };
      two.group.children.filter((child) => child.userData.shown).forEach((child) => two.group.remove(child));
      one.group.userData.shown = true;
      two.group.add(one.group);
      const [a, e] = [(around * Math.PI) / 180, (above * Math.PI) / 180];
      const size = one.size * 9 * far;
      const eye = { x: at.x + Math.sin(a) * Math.cos(e) * size, y: at.y + Math.sin(e) * size, z: at.z + Math.cos(a) * Math.cos(e) * size };
      voyage.view.spy = { eye, look: { x: at.x, y: at.y, z: at.z - one.size }, fov: 40 };
      Object.assign(voyage.state.ship.position, { x: eye.x, y: eye.y + 400, z: eye.z + 900 });
      for (let n = 0; n < 12; n++) {
        one.group.visible = true;
        one.pose({ ...at, turn: 0, lean: 0, spread: 0.4, lit: 1, open: 1, light: 1.3, eye: 1, burn: who === 'small' ? 1 : 0, ember: 0.9, ...pose }, size);
        voyage.step(1 / 30, n > 8);
      }
    }, { who, from: from.split(',').map(Number), pose: Object.fromEntries(more.split(',').filter(Boolean).map((one) => one.split('=')).map(([key, value]) => [key, Number(value)])) });
    const file = `${out}/${options.name ?? 'cast'}-${i}-${who}.jpg`;
    await page.screenshot({ path: file, type: 'jpeg', quality: 92 });
    files.push([file, view]);
  }
  const sheet = `${out}/${options.name ?? scene}-sheet.jpg`;
  execFileSync('montage', [...files.flatMap(([file, second]) => ['-label', typeof second === 'number' ? second.toFixed(1) : second, file]), '-tile', `${options.columns ?? 4}x`, '-geometry', '480x+3+3', '-background', '#111', '-fill', '#ddd', sheet]);
  console.log(sheet);
  if (problems.length) { console.log(problems.slice(0, 8).join('\n')); process.exitCode = 1; }
} finally {
  await close();
}

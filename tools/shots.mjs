// Screenshots, and a console-error check.
// Usage: node tools/shots.mjs [body ...]   writes screenshots/<body>.png
import { mkdirSync } from 'node:fs';
import { openApp } from './browser.mjs';

const wanted = process.argv.slice(2);
const { page, problems, close } = await openApp('paused&date=2026-12-22T19:00:00Z');
const ids = wanted.length ? wanted : await page.evaluate(() => explorer.system.bodies.map((body) => body.id));
mkdirSync('screenshots', { recursive: true });
await page.evaluate(() => explorer.sky.ready);
for (const id of ids) {
  await page.evaluate(async (target) => {
    explorer.flight.jumpTo(target);
    explorer.loop.step(0);
    await explorer.worlds.whenReady?.();
    explorer.loop.step(0);
  }, id);
  await page.screenshot({ path: `screenshots/${id}.png` });
  console.log(`screenshots/${id}.png`);
}
await close();
if (problems.length) {
  console.error('Console problems:\n' + problems.join('\n'));
  process.exitCode = 1;
}

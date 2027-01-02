// Runs the speed check of Voyage (?voyage&bench) in a real browser, to see that it works. The numbers only
// mean something on a computer with a graphics card.
// Usage: node tools/voyage-bench.mjs [place,place | all]   (OUT=folder keeps pictures of the page)
import assert from 'node:assert/strict';
import { openVoyage } from './voyage-browser.mjs';
import { STOPS } from '../src/voyage/bench.js';

const [what = 'ring,twins,end'] = process.argv.slice(2);
const only = what === 'all' ? '' : `&only=${what}`;
let over = false;
const { page, problems, close } = await openVoyage(`voyage&bench&quality=low${only}`, { width: 480, height: 270, storage: { 'universe-explorer.voyage.chapter-1': '{"version":1,"game":{"old":true}}' } });
/** A picture of every place, late enough to show what is measured. */
async function watch() {
  let last = '';
  while (!over) {
    const now = await page.evaluate(() => document.querySelector('.bench [role=status]')?.textContent).catch(() => null);
    if (now && now !== last && / of /.test(now)) { last = now; await new Promise((resolve) => { setTimeout(resolve, 4500); }); await page.screenshot({ path: `${process.env.OUT}/${now.replace(/\W+/g, '-')}.png` }).catch(() => {}); } else await new Promise((resolve) => { setTimeout(resolve, 300); });
  }
}
try {
  if (process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/bench-start.png` });
  await page.click('.bench .primary');
  if (process.env.OUT) watch();
  await page.waitForURL(/bench=3/, { timeout: 600000 });
  await page.waitForFunction(() => globalThis.voyage?.bench?.report, null, { timeout: 900000 });
  over = true;
  const report = await page.inputValue('.bench textarea');
  console.log(report);
  if (process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/bench.png` });
  for (const { place, name } of Object.values(STOPS).flat()) assert.equal(report.includes(`\n${name}  `), !only || what.split(',').includes(place), name);
  for (const line of report.split('\n').filter((text) => /\d+x\d+ +\d+, \d+%$/.test(text))) assert.match(line, / 0 +\d+x\d+ /, `nothing may be made on the way: ${line}`);
  assert.ok(report.includes('Nothing went wrong.'));
  assert.ok(report.includes('Quality: low'));
  assert.equal(await page.evaluate(() => localStorage.getItem('universe-explorer.voyage.chapter-1')), '{"version":1,"game":{"old":true}}', 'saves are not touched');
  assert.deepEqual(problems, []);
  console.log('PASS voyage bench');
} finally {
  over = true;
  await close();
}

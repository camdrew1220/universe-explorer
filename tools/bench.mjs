// Runs the ?bench page in a real browser, to check that it works. The numbers only mean
// something on a computer with a graphics card.
// Usage: node tools/bench.mjs [place,place]
import assert from 'node:assert/strict';
import { openApp } from './browser.mjs';

const { page, problems, close } = await openApp(`bench=${process.argv[2] ?? 'saturn,orion-nebula'}&date=2026-12-23T19:00:00Z`, { width: 960, height: 540 });
try {
  await page.waitForFunction(() => explorer.bench);
  await page.evaluate(() => explorer.settings.set('quality', 'low'));
  await page.click('.bench .primary');
  await page.waitForFunction(() => explorer.bench.report, null, { timeout: 150000 });
  const report = await page.inputValue('.bench textarea');
  console.log(report);
  await page.screenshot({ path: 'screenshots/bench.png' });
  assert.ok(report.includes('Quality: low'));
  assert.deepEqual(problems, []);
  console.log('PASS bench');
} finally {
  await close();
}

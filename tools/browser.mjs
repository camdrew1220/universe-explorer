// Opens the app in headless Chromium for the checks in this folder.
// Playwright is a development tool only: `npm i --no-save playwright` if missing.
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

export async function openApp(query = 'paused', { width = 1280, height = 720, scale = 1 } = {}) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const server = await serve(0);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
  const problems = [];
  page.on('console', (message) => {
    // Headless Chromium has no GPU and warns when the checks read pixels back.
    if (/GPU stall due to ReadPixels/.test(message.text())) return;
    if (['error', 'warning'].includes(message.type())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('response', (response) => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`); });
  // The title sequence would cover the game, so checks ask for it by name.
  const full = /(^|&)title/.test(query) ? query : `${query}&title=off`;
  await page.goto(`${server.url}?${full}`);
  await page.waitForFunction(() => globalThis.explorer || document.getElementById('boot').textContent.includes('could not'));
  return { page, problems, async close() { await browser.close(); server.close(); } };
}

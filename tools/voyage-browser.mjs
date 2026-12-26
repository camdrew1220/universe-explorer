// Opens Voyage in headless Chromium for the checks in this folder.
import { createRequire } from 'node:module';
import { serve } from './serve.mjs';

export async function openVoyage(query = 'voyage&paused', { width = 1280, height = 720, reduced = false, storage = null } = {}) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const server = await serve(0);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const problems = [];
  page.on('console', (message) => {
    if (/GPU stall due to ReadPixels|KHR_parallel_shader_compile/.test(message.text())) return;
    if (['error', 'warning'].includes(message.type())) problems.push(message.text());
  });
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('response', (response) => { if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`); });
  if (storage) await page.addInitScript((entries) => { for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value); }, storage);
  const open = async (next) => {
    await page.goto(`${server.url}?${next}`);
    await page.waitForFunction(() => globalThis.voyage?.ready || document.getElementById('boot').textContent.includes('could not'), null, { timeout: 120000 });
  };
  await open(query);
  return { page, problems, open, url: server.url, async close() { await browser.close(); server.close(); } };
}

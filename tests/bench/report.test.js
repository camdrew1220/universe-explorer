import test from 'node:test';
import assert from 'node:assert/strict';
import { causesOf, summarize, writeReport } from '../../src/bench/report.js';

test('frame times become a rate, a usual time and the slow ones', () => {
  const frames = [...Array(95).fill(16), ...Array(5).fill(100)];
  const { fps, median, slow, worst, late } = summarize(frames);
  assert.ok(Math.abs(fps - 100000 / 2020) < 1e-9);
  assert.deepEqual([median, slow, worst, late], [16, 100, 100, 5]);
  assert.equal(summarize([]).fps, 0);
});

test('a stretch of the journey has no time at rest', () => {
  const place = { name: 'Turn', turning: summarize([16, 16]), still: null, sharpening: null, readySeconds: 1, codeMs: 2, size: '1x1', rays: '' };
  const text = writeReport({ date: '', browser: '', card: '', quality: '', drawn: '', window: '', limits: '', places: [place], stalls: [], textures: {} });
  assert.match(text, /Turn +62\.5 +16\.0 +16\.0 +- +- /);
});

test('a slow frame is explained by what changed', () => {
  const calm = { pixels: 10, programs: 3, textures: 5, work: [] };
  assert.equal(causesOf(calm, calm), 'nothing known');
  assert.equal(causesOf({ ...calm, work: ['cloud', 'cloud'] }, { ...calm, pixels: 20, programs: 5 }), 'new resolution, 2 new shaders, cloud');
});

test('the report says what a person needs to paste', () => {
  const times = summarize([16, 17, 16]);
  const text = writeReport({
    date: 'today', browser: 'Safari 26', card: 'Apple GPU', quality: 'high', drawn: '3024x1720', window: '1512x860', limits: '',
    places: [{ name: 'Saturn', turning: times, still: times, sharpening: null, readySeconds: 0.4, codeMs: 2, size: '3024x1720', rays: '' }],
    stalls: [{ ms: 80.4, where: 'Saturn', cause: 'cloud' }], textures: { start: 1, most: 2, end: 1 },
  });
  for (const part of ['Safari 26', 'Quality: high', '3024x1720', 'Saturn ', '80 ms  Saturn: cloud', 'at most']) assert.ok(text.includes(part), part);
});

test('the report says how long clouds took, and whether the roots were drawn', () => {
  const times = summarize([16, 17, 16]);
  const place = (name, sharpening, roots) => ({ name, turning: times, still: times, sharpening, readySeconds: null, codeMs: 2, size: '1x1', rays: '', roots });
  const write = (places) => writeReport({ date: '', browser: '', card: '', quality: '', drawn: '', window: '', limits: '', places, stalls: [], textures: {} });
  const good = { seen: true, lost: 0 };
  const text = write([place('Crab', { sharp: 1.52, finished: 4.4, gaveUp: 10 }, good), place('Orion', { sharp: 3, finished: null, gaveUp: 10 }, good)]);
  assert.match(text, /Crab .*1\.5 s +4\.4 s/);
  assert.match(text, /Orion .*3\.0 s +over 10 s/);
  assert.match(text, /roots were drawn everywhere/);
  assert.match(write([place('Crab', null, good), place('Orion', null, { seen: true, lost: 2 })]), /missing in 2 checks, first at Orion, and came back/);
  assert.match(write([place('Crab', null, null)]), /not checked/);
});

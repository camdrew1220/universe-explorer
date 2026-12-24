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

test('a slow frame is explained by what changed', () => {
  const calm = { pixels: 10, programs: 3, textures: 5, work: [] };
  assert.equal(causesOf(calm, calm), 'nothing known');
  assert.equal(causesOf({ ...calm, work: ['cloud', 'cloud'] }, { ...calm, pixels: 20, programs: 5 }), 'new resolution, 2 new shaders, cloud');
});

test('the report says what a person needs to paste', () => {
  const times = summarize([16, 17, 16]);
  const text = writeReport({
    date: 'today', browser: 'Safari 26', card: 'Apple GPU', quality: 'high', drawn: '3024x1720', window: '1512x860', limits: '',
    places: [{ name: 'Saturn', turning: times, still: times, sharpSeconds: null, readySeconds: 0.4, codeMs: 2, size: '3024x1720', rays: '' }],
    stalls: [{ ms: 80.4, where: 'Saturn', cause: 'cloud' }], textures: { start: 1, most: 2, end: 1 },
  });
  for (const part of ['Safari 26', 'Quality: high', '3024x1720', 'Saturn ', '80 ms  Saturn: cloud', 'at most']) assert.ok(text.includes(part), part);
});

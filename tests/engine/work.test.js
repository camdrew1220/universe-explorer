import test from 'node:test';
import assert from 'node:assert/strict';
import { createWork } from '../../src/engine/work.js';

test('heavy work is spread over frames and finishes in order', async () => {
  const work = createWork();
  const done = [];
  function* pieces(name) { for (let i = 0; i < 6; i++) { done.push(name + i); yield 4e6; } }
  const first = work.add('first', pieces('a'));
  const second = work.add('second', pieces('b'));
  work.run();
  assert.equal(done.length, 3, 'one frame takes only what it can afford');
  assert.deepEqual(work.names, ['first', 'second']);
  for (let i = 0; i < 6; i++) work.run();
  await Promise.all([first, second]);
  assert.equal(done.join(''), 'a0a1a2a3a4a5b0b1b2b3b4b5');
  assert.equal(work.busy, false);
});

test('it finishes while no frames are drawn, and a failure stops only its own job', async () => {
  const work = createWork();
  const failing = work.add('broken', (function* () { yield 1; throw new Error('no'); })());
  const good = work.add('good', (function* () { yield 1; })());
  await assert.rejects(failing, /no/);
  await good;
});

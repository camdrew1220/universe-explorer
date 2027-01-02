import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { playerFor, STOPS, writeReport } from '../../src/voyage/bench.js';
import { ECHOES } from '../../src/voyage/rules/echoes.js';
import { createGame } from '../../src/voyage/rules/game.js';
import { COURSE } from '../../src/voyage/two/course.js';
import { createGame as createTwo } from '../../src/voyage/two/game.js';
import { TALES } from '../../src/voyage/two/tales.js';
import { createGame as createThree } from '../../src/voyage/three/game.js';
import { createPlayer } from '../../src/voyage/three/player.js';
import { TALES as LAST } from '../../src/voyage/three/tales.js';

test('the speed check goes to every place of all three chapters, and plays there', () => {
  assert.deepEqual([...new Set(STOPS[1].map(({ place }) => place))], ['husk', 'ring', 'storm', 'moon', 'star']);
  assert.deepEqual([...new Set(STOPS[2].map(({ place }) => place))], ['shore', ...COURSE.places, 'stay', 'center']);
  assert.deepEqual([...new Set(STOPS[3].map(({ place }) => place))], ['crossing', 'first', 'silent', 'end', 'after', 'seed']);
  for (const chapter of [1, 2, 3]) {
    for (const { place, at, scene, name } of STOPS[chapter]) {
      if (scene) { assert.ok(at + 7 < (ECHOES[scene] ?? TALES[scene] ?? LAST[scene]).seconds, `${name}: long enough to be timed`); continue; }
      const game = [createGame, createTwo, createThree][chapter - 1]({ start: place });
      const play = playerFor(game, place, chapter === 2 ? COURSE : null, chapter === 3 ? createPlayer : null);
      for (let t = 0; t < at + 3; t += 1 / 30) { game.step(1 / 30, play()); game.events.length = 0; }
      if (game.state.phase === 'fly') assert.equal(game.state.inPlace, place === 'end' ? 'silent' : place, name);
      assert.equal(game.state.echo, null, `${name}: no scene has begun`);
    }
  }
});

test('the speed check writes down what it found, and what went wrong', () => {
  const times = { fps: 59.9, median: 16.7, slow: 17.1, worst: 33.2, late: 0 };
  const page = (chapter, problems = []) => ({ chapter, problems, hidden: false, readySeconds: 3.21, sound: 'on', about: { date: 'today', browser: 'Safari 20', card: 'Apple GPU', quality: 'high', window: '1440x900', can: 'x yes' }, places: [{ name: `Place ${chapter}`, times, codeMs: 1.5, made: 0, size: '2880x1800', light: '40, 2%' }] });
  const text = writeReport([page(1), page(2)]);
  for (const part of ['Safari 20', 'Quality: high', 'Place 1', 'Place 2', '59.9', '2880x1800', 'Nothing went wrong.']) assert.ok(text.includes(part), part);
  assert.match(writeReport([page(1), page(2, ['no clouds'])]), /Something went wrong:\n {2}Chapter 2: no clouds/);
});

// In a shader a power of something below zero is undefined: here it may be right, and in Safari a black square.
test('no shader of Voyage takes a power of what may be below zero', () => {
  const folder = new URL('../../src/voyage/', import.meta.url);
  for (const file of readdirSync(folder, { recursive: true }).filter((name) => name.endsWith('.js'))) {
    const text = readFileSync(new URL(file, folder), 'utf8');
    for (const { index, 0: { length } } of text.matchAll(/(?<![\w.])pow\(/g)) {
      let end = index + length;
      for (let deep = 0; deep || text[end] !== ','; end++) deep += (text[end] === '(') - (text[end] === ')');
      const base = text.slice(index + length, end);
      assert.ok(/^(abs|max|clamp|smoothstep)\(|^0\.5 \+ 0\.5 \*|^1\.0 \+ |^\w+(\.\w+)?$/.test(base), `${file}: pow(${base}, …) needs abs()`);
    }
  }
});

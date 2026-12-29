// Bending the light on the Dark Moon (rules/glass.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { addScaled, distance, length, normalize, sub } from '../../src/core/vec3.js';
import { createAutoplay } from '../../src/voyage/autoplay.js';
import { createGame } from '../../src/voyage/rules/game.js';
import { FROM_STAR, GARDEN, linksOf, nextShard, reachOf, ROUTE, SHARDS, SIGHTS } from '../../src/voyage/rules/glass.js';
import { CLIFFS, MOON, SPIRES, THINGS } from '../../src/voyage/rules/map.js';
import { nearestOn, pitchOf, yawOf } from '../../src/voyage/rules/math.js';
import { TUNING as T } from '../../src/voyage/tuning.js';
import { isSeen, playBySight } from './seeing.js';

const at = (id) => THINGS.find((thing) => thing.id === id).position;
const STILL = { steerX: 0, steerY: 0 };

/** Beside a shard, looking at something, with the light already sent along `aims`. */
function beside(id, look, aims = {}) {
  const game = createGame({ save: { hatched: true, safe: 'moon-shelter', glass: aims, light: 90, things: { 'husk-shelter': { awake: true }, 'moon-shelter': { awake: true } } } });
  const { ship } = game.state;
  ship.position = addScaled(at(id), normalize(sub(at(id), MOON.center)), 40);
  ship.velocity = { x: 0, y: 0, z: 0 };
  face(game, look);
  return game;
}
const face = (game, look) => { const { ship } = game.state; const to = sub(at(look), ship.position); ship.yaw = yawOf(to); ship.pitch = pitchOf(to); };
function run(game, seconds, input, look) {
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 40) { if (look) face(game, look); game.step(1 / 40, { ...STILL, ...input }); events.push(...game.events.splice(0)); }
  return events;
}
const solved = (count) => Object.fromEntries(ROUTE.slice(0, count).map((id, i) => [id, ROUTE[i + 1]]));

test('five turns lead from the star to the garden, and only the last glass sees it', () => {
  assert.equal(ROUTE.length, 6);
  assert.equal(ROUTE.at(-1), GARDEN);
  assert.deepEqual(SHARDS.filter((id) => SIGHTS[id].includes(GARDEN)), [ROUTE.at(-2)]);
  assert.equal(reachOf(at(SHARDS[0]), FROM_STAR, 1500, T.glass.spare), 1500, 'the star shines on the first');
});

test('what is open is open by a clear margin, and nothing stands inside anything else', () => {
  for (const a of SHARDS) for (const b of [...SHARDS, GARDEN]) {
    if (a === b) continue;
    const far = distance(at(a), at(b));
    const way = normalize(sub(at(b), at(a)));
    const [tight, wide] = [reachOf(at(a), way, far, T.glass.spare + 4) >= far, reachOf(at(a), way, far, 0) >= far];
    assert.equal(tight, wide, `${a} to ${b} is not a near miss`);
  }
  for (const thing of THINGS.filter(({ place }) => place === 'moon')) {
    for (const { foot, tip, radius } of CLIFFS) assert.ok(distance(thing.position, nearestOn(foot, tip, thing.position)) > radius + 18, thing.id);
    if (thing.kind === 'shard') for (const other of THINGS) if (other !== thing) assert.ok(distance(other.position, thing.position) > 60, `${thing.id} and ${other.id}`);
  }
  for (const a of ROUTE.slice(0, -1)) {
    const b = ROUTE[ROUTE.indexOf(a) + 1];
    for (let k = 0; k <= 60; k++) { const p = addScaled(at(a), sub(at(b), at(a)), k / 60); for (const { foot, tip, radius } of SPIRES) assert.ok(distance(p, nearestOn(foot, tip, p)) > radius + 30, 'no spire in the light, or in my view along it'); }
  }
});

test('beside a glass that shines the light goes where I look, and stays where it is caught', () => {
  const [first, second, third] = ROUTE;
  const game = beside(first, second);
  const events = run(game, 3, { give: true }, second);
  assert.deepEqual(events.filter(({ type }) => type === 'bent').map(({ from, to }) => [from, to]), [[first, second]]);
  assert.ok(game.state.things[second].awake);
  assert.equal(linksOf(game.state), 1);
  assert.equal(nextShard(game.state), second);
  assert.deepEqual(game.tally(), { done: 1, of: 5 });
  // Turned away again before another glass has it, it goes back to where it went.
  run(game, 0.3, {}, third);
  run(game, 1, { give: true }, 'moon-shelter');
  assert.ok(game.state.glass.turning);
  run(game, 0.2, {});
  assert.deepEqual(game.state.glass.way, [first, second]);
});

test('a glass without light, and the garden, pass mine on to where the light ends, and say why', () => {
  for (const id of [ROUTE[2], GARDEN]) {
    const game = beside(id, id);
    const events = run(game, 4, { give: true, brake: true }, id);
    assert.deepEqual(events.find(({ type }) => type === 'passed')?.to, [ROUTE[0]], id);
    assert.ok(events.some(({ type, id: lesson }) => type === 'lesson' && lesson === 'dark'));
    assert.ok(!game.state.things[id].awake);
  }
});

test('the garden drinks the light by itself, and no light of mine is needed', () => {
  const game = beside(ROUTE[4], GARDEN, solved(4));
  const events = run(game, 9, { give: true }, GARDEN);
  assert.ok(events.some(({ type, id }) => type === 'wake' && id === GARDEN));
  assert.ok(game.state.light > 60);
  assert.equal(game.state.echo?.id, GARDEN);
});

test('no glass is a dead end: whatever catches the light leads on to the garden', () => {
  const ends = [];
  const follow = (way) => {
    if (way.at(-1) === GARDEN) return;
    const on = SIGHTS[way.at(-1)].filter((id) => !way.includes(id));
    if (!on.length) ends.push(way);
    for (const id of on) follow([...way, id]);
  };
  follow([SHARDS[0]]);
  assert.deepEqual(ends, []);
});

test('whoever only knows what can be seen gets there, whatever they try first', () => {
  const far = (id) => distance(at(id), at(GARDEN));
  const tastes = [far, (id) => -far(id), ...[1, 2, 3, 4].map((n) => (id) => Math.sin(n * 7.3 + id.charCodeAt(6) * (n + 1.7)))];
  tastes.forEach((likes, n) => {
    const game = createGame({ save: { hatched: true, safe: 'moon-shelter', light: 100, things: { 'husk-shelter': { awake: true }, 'moon-shelter': { awake: true } } } });
    const { stuck, moves } = playBySight(game, { likes });
    assert.equal(stuck, null, `taste ${n}: ${moves}`);
  });
});

test('from beside a glass that shines, the next one is in plain view, and glows', () => {
  for (const [i, id] of ROUTE.slice(0, -1).entries()) {
    const game = beside(id, ROUTE[i + 1], solved(i));
    run(game, 0.4, { give: true }, ROUTE[i + 1]);
    assert.ok(isSeen(game.state.ship.position, ROUTE[i + 1]), id);
    assert.equal(game.state.gleam.goal, ROUTE[i + 1]);
  }
});

test('a glass that was turned before can be turned again, and what later ones did is kept', () => {
  const game = beside(ROUTE[0], ROUTE[1], { ...solved(3) });
  run(game, 3, { give: true }, ROUTE[1]);
  assert.deepEqual(game.state.glass.way, ROUTE.slice(0, 4));
  const old = createGame({ save: { hatched: true, safe: 'moon-shelter', glass: { 'glass-1': 'glass-6', 'glass-4': 'glass-7' }, things: {} } });
  assert.deepEqual(old.state.glass.way, [ROUTE[0]], 'a save from when there were two more');
});

test('while the light finds nothing, the edge of the picture shows where to turn', () => {
  const game = beside(ROUTE[1], 'moon-shelter', solved(1));
  run(game, 9, { give: true }, 'moon-shelter');
  assert.ok(game.state.cue.share > 0.5);
});

test('where I turned the light is kept in a save, and a garden that is awake has its light', () => {
  const game = beside(ROUTE[2], ROUTE[3], solved(2));
  const again = createGame({ save: JSON.parse(JSON.stringify(game.save())) });
  assert.deepEqual(again.state.glass.way, ROUTE.slice(0, 3));
  const old = createGame({ save: { hatched: true, safe: 'moon-shelter', things: { 'moon-garden': { awake: true } } } });
  assert.deepEqual(old.state.glass.way, [...ROUTE]);
});

test('steady or not, everyone gets there in time, and never without light', () => {
  for (const skill of [1, 0.5, 0]) {
    const game = createGame({ start: 'moon', seed: 4 });
    const bot = createAutoplay(game, { order: ['moon', 'ring', 'storm'], skill, seed: 2 });
    let dormant = 0;
    while (!game.state.done.moon && game.state.time < 260) { game.step(1 / 40, bot()); for (const { type } of game.events.splice(0)) if (type === 'dormant') dormant += 1; }
    assert.ok(game.state.done.moon, `skill ${skill}`);
    assert.equal(dormant, 0);
    assert.ok(length(game.state.ship.velocity) < 200);
  }
});

// Chapter 3: can it be finished, can nobody get through by flying straight, and is its end as patient as it must be?
import assert from 'node:assert/strict';
import test from 'node:test';
import { distance } from '../../src/core/vec3.js';
import { TUNING as T } from '../../src/voyage/tuning.js';
import { createGame, heartOf, looksOf } from '../../src/voyage/three/game.js';
import { AFTER, LIGHTS, NOTES } from '../../src/voyage/three/end.js';
import { isPathDone, lightsOf, reaches } from '../../src/voyage/three/lanterns.js';
import { turnsAround } from '../../src/voyage/three/cradle.js';
import { createPlayer } from '../../src/voyage/three/player.js';
import { FRIENDS, LAST_PETAL, PETALS, SHAPES } from '../../src/voyage/three/map.js';
import { createLazy, createSeeing } from './three-players.js';

const DT = 1 / 30;
const NOTHING = { steerX: 0, steerY: 0, thrust: false, brake: false, give: false, burst: false, pulse: false };
function run(game, play, seconds, until = () => false) {
  const heard = [];
  const from = game.state.time;
  while (game.state.time - from < seconds && !until()) { game.step(DT, play()); heard.push(...game.events.map((event) => ({ ...event, time: game.state.time }))); game.events.length = 0; }
  return heard;
}
const count = (events, type) => events.filter((event) => event.type === type).length;

test('the whole chapter can be finished, by holding and by tapping', () => {
  for (const taps of [false, true]) {
    const game = createGame();
    const play = createPlayer(game, { taps });
    const events = run(game, () => ({ ...play(), taps }), 2400, game.isOver);
    assert.ok(game.isOver());
    assert.equal(count(events, 'note'), 8);
    assert.equal(count(events, 'lights'), 1);
    assert.deepEqual(events.filter(({ type }) => type === 'finished').map(({ place }) => place), ['crossing', 'first', 'silent']);
    assert.equal(count(events, 'dormant'), 0);
  }
});

test('with every gift there is less ship and more light', () => {
  const game = createGame();
  const play = createPlayer(game);
  let heart = heartOf(game.state);
  let looks = looksOf(game.state);
  let light = 0;
  while (game.state.phase !== 'after') {
    game.step(DT, play());
    game.events.length = 0;
    const [now, then] = [heartOf(game.state), looksOf(game.state)];
    assert.ok(now >= heart - 1e-9, 'the heart only grows');
    for (const part of Object.keys(then)) assert.ok(then[part] <= looks[part] + 1e-9, part);
    if (game.state.cradle.tied.length) { assert.ok(game.state.light >= light - 12.1 || game.state.echo); light = game.state.light; } // only what I give
    heart = now; looks = then;
  }
  assert.ok(heart > 0.999);
  assert.deepEqual([looks.roots, looks.shield, looks.blossoms], [0, 0, 0]);
});

test('straight ahead is not enough', () => {
  for (const place of ['crossing', 'first', 'silent']) for (const hops of [false, true]) for (const gives of [false, true]) {
    const game = createGame({ start: place });
    run(game, createLazy(game, place, { hops, gives }), 200);
    assert.ok(!game.state.done[place] && !game.state.echo, `${place}, ${hops ? 'from one thing to the next' : 'straight at the end'}${gives ? ', giving' : ''}`);
  }
});

test('whoever knows only what can be seen gets through every place', () => {
  for (const [place, limit] of [['crossing', 420], ['first', 420], ['silent', 600]]) {
    const game = createGame({ start: place });
    run(game, createSeeing(game), limit, () => game.state.done[place]);
    assert.ok(game.state.done[place], `${place}: ${JSON.stringify({ lanterns: game.state.path.lanterns.length, reached: game.state.path.reached, caught: game.state.stones.caught.length, tied: game.state.cradle.tied.length })}`);
  }
});

test('the Crossing: light stops at the dead shapes, and a flower can always be taken back', () => {
  for (const petal of PETALS) for (const { center, radius } of SHAPES) assert.ok(distance(petal, center) > radius + 20, 'no petal inside a shape');
  assert.ok(!reaches({ x: 0, y: 0, z: -900 }, { x: -100, y: -40, z: -2900 }) && !reaches(lightsOf(createGame().state)[0].position, LAST_PETAL));
  const game = createGame({ start: 'crossing' });
  const { state } = game;
  run(game, () => NOTHING, 10);
  Object.assign(state.ship, { position: { x: 300, y: 60, z: -300 }, velocity: { x: 0, y: 0, z: 0 } });
  run(game, () => ({ ...NOTHING, brake: true, give: true }), 2.5);
  assert.deepEqual(state.path.lanterns.map(({ who }) => who), ['held']);
  run(game, () => NOTHING, 0.5);
  run(game, () => ({ ...NOTHING, brake: true, give: true }), 2.5);
  assert.deepEqual(state.path.lanterns, [], 'taken back');
  Object.assign(state.ship, { position: { x: 3000, y: 60, z: -3000 }, velocity: { x: 0, y: 0, z: 0 } });
  run(game, () => NOTHING, 0.5);
  run(game, () => ({ ...NOTHING, give: true }), 2.5);
  assert.deepEqual(state.path.lanterns, [], 'none takes root where no light reaches');
  assert.ok(!isPathDone(state));
});

test('a thread closes only around the seeds', () => {
  const circle = (x, r, n = 24) => Array.from({ length: n }, (_, i) => ({ x: x + r * Math.cos(i * 6.283 / n), y: 0.3 * r * Math.sin(i * 6.283 / n), z: r * Math.sin(i * 6.283 / n) }));
  assert.ok(Math.abs(turnsAround(circle(0, 300), { x: 0, y: 0, z: 0 })) > 0.99);
  assert.ok(Math.abs(turnsAround(circle(500, 300), { x: 0, y: 0, z: 0 })) < 0.01);
});

test('a game can be left and gone on with at any time', () => {
  const plain = createGame();
  const play = createPlayer(plain);
  const saves = [];
  while (!plain.isOver()) { plain.step(DT, play()); if (plain.events.some(({ type }) => type === 'save')) saves.push(JSON.stringify(plain.save())); plain.events.length = 0; }
  for (const [i, save] of saves.entries()) {
    if (i % 3) continue;
    const game = createGame({ save: JSON.parse(save) });
    run(game, createPlayer(game), 1500, () => game.state.phase === 'after');
    assert.equal(game.state.phase, 'after', `save ${i} of ${saves.length}`);
    assert.equal(game.state.path.lanterns.length, FRIENDS.length);
  }
});

/** A game in which I rest in the middle of the ring and may begin. */
function atRest() {
  const game = createGame({ start: 'end' });
  run(game, createPlayer(game), 60, () => game.state.end.part === 'asks');
  run(game, () => NOTHING, 12);
  return game;
}
test('nothing pushes me to begin, and I may leave again', () => {
  const game = atRest();
  run(game, () => NOTHING, 300);
  assert.equal(game.state.end.held, 0);
  run(game, () => ({ ...NOTHING, thrust: true }), 6);
  assert.equal(game.state.end.part, 'free');
  assert.ok(distance(game.state.ship.position, { x: 0, y: 0, z: -18600 }) > 100);
});

test('letting go of Space at every moment of the ending loses nothing', () => {
  for (let at = 0.5; at < LIGHTS; at += 1.5) {
    const game = atRest();
    const { end } = game.state;
    run(game, () => ({ ...NOTHING, give: true }), at);
    const held = end.held;
    const phase = game.state.phase;
    assert.equal(phase, 'fly');
    const events = run(game, () => NOTHING, 40);
    assert.equal(game.state.phase, 'fly', 'it waits');
    if (held < T.last.whole) assert.ok(Math.abs(end.held - held) < 2 * DT, `at ${at}: ${held} became ${end.held}`);
    else { assert.ok(end.held > NOTES[6].at && end.held < NOTES[7].at, 'back just before the eighth note'); assert.equal(count(events, 'returns'), 1); }
    assert.equal(count(events, 'lights') + count(events, 'note'), 0);
    const rest = run(game, () => ({ ...NOTHING, give: true }), 90, () => game.state.phase === 'after');
    assert.equal(game.state.phase, 'after', `and goes on from ${at}`);
    assert.equal(rest.filter(({ type }) => type === 'note').at(-1)?.i ?? 7, 7);
  }
});

test('the silence lasts five seconds of holding, with nothing in it', () => {
  const game = atRest();
  const events = run(game, () => ({ ...NOTHING, give: true }), 90, () => game.state.phase === 'after');
  const [hush, lights] = ['hush', 'lights'].map((type) => events.find((event) => event.type === type).time);
  assert.ok(Math.abs(lights - hush - T.last.hush) < 0.1);
  assert.deepEqual(events.filter(({ time, type }) => time > hush && time < lights && !['phase', 'hush'].includes(type)), []);
});

test('tapping instead of holding: a second press is the choice', () => {
  const game = atRest();
  const tap = { done: false };
  const press = () => { const give = !tap.done; tap.done = true; return { ...NOTHING, give, taps: true }; };
  run(game, press, 0.1);
  run(game, () => ({ ...NOTHING, taps: true }), 100);
  assert.equal(game.state.phase, 'fly');
  assert.ok(game.state.end.held >= T.last.whole && game.state.end.held < LIGHTS, 'it waits in the dark for the choice');
  tap.done = false;
  run(game, press, 0.1);
  run(game, () => ({ ...NOTHING, taps: true }), 6);
  assert.equal(game.state.phase, 'after');
});

test('afterward a new seed wakes, and breaks free when it wants to', () => {
  const game = createGame({ start: 'after' });
  run(game, () => ({ ...NOTHING, give: true }), 40, () => game.state.phase === 'after');
  run(game, () => NOTHING, AFTER + 1);
  assert.equal(game.state.phase, 'seed');
  run(game, () => NOTHING, 60);
  assert.equal(game.state.seed.part, 'asleep');
  const events = run(game, () => ({ ...NOTHING, thrust: true }), 60, game.isOver);
  assert.equal(count(events, 'hum'), 1);
  assert.ok(game.isOver());
});

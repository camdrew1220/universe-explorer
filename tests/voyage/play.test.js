// Plays the whole chapter without a screen: in every order, badly, blindly and in pieces.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createAutoplay } from '../../src/voyage/autoplay.js';
import { createGame } from '../../src/voyage/rules/game.js';
import { STARTS } from '../../src/voyage/rules/map.js';
import { createRandom } from '../../src/voyage/rules/math.js';

const ORDERS = [
  ['ring', 'storm', 'moon'], ['ring', 'moon', 'storm'], ['storm', 'ring', 'moon'],
  ['storm', 'moon', 'ring'], ['moon', 'ring', 'storm'], ['moon', 'storm', 'ring'],
];
const HOUR = 3600;

/** Plays until the end, or until `until` says stop. Returns everything that happened. */
function play(game, options, until = () => false) {
  const bot = createAutoplay(game, options);
  const happened = [];
  while (!game.isOver() && game.state.time < HOUR && !until(game)) {
    game.step(1 / 60, bot());
    happened.push(...game.events.splice(0).map((event) => ({ ...event, time: game.state.time })));
    if (!Number.isFinite(game.state.light + game.state.ship.position.x)) assert.fail('the ship is nowhere');
  }
  return happened;
}
const finished = (happened) => happened.filter(({ type }) => type === 'finished').map(({ place }) => place);

for (const order of ORDERS) {
  test(`the chapter can be finished: ${order.join(', ')}`, () => {
    const game = createGame();
    const happened = play(game, { order });
    assert.ok(game.isOver());
    assert.deepEqual(finished(happened), order);
    assert.ok(!happened.some(({ type }) => type === 'dormant'), 'who follows the light does not run out of it, whatever the order');
    const lines = happened.filter(({ type }) => type === 'line').map(({ id }) => id);
    assert.equal(new Set(lines).size, lines.length, 'a line is shown twice');
    for (const id of ['waking', 'growth', 'garden', 'star', 'end']) assert.ok(lines.includes(id), id);
    assert.ok(game.state.time > 240 && game.state.time < 15 * 60, `${game.state.time} s`);
    const { roots, shield, blossoms } = game.state.grown;
    assert.ok(roots && shield && blossoms, 'each place grows a part');
  });
}

test('it can be finished without ever strengthening anything', () => {
  for (const order of [ORDERS[2], ORDERS[5]]) {
    const game = createGame();
    play(game, { order, strengthen: null });
    assert.ok(game.isOver());
    assert.equal(game.state.grown.leaves, 0);
  }
});

test('a clumsy player gets there too, in every order', () => {
  for (const [i, order] of ORDERS.entries()) {
    const game = createGame({ seed: 7 + i });
    play(game, { order, skill: 0.2 + 0.1 * (i % 3), seed: i });
    assert.ok(game.isOver(), order.join());
  }
});

test('nothing done at random can spoil the chapter', () => {
  for (let run = 0; run < 4; run++) {
    const game = createGame({ seed: run });
    const random = createRandom(100 + run);
    let input = {};
    for (let i = 0; i < 60 * 180; i++) {
      if (i % 25 === 0) {
        input = {
          steerX: random() * 2 - 1, steerY: random() * 2 - 1, thrust: random() < 0.7, brake: random() < 0.15, give: random() < 0.5,
          burst: random() < 0.3, pulse: random() < 0.3,
        };
      }
      game.step(1 / 60, input);
    }
    game.events.length = 0;
    play(game, { order: ORDERS[run] });
    assert.ok(game.isOver(), `run ${run}`);
  }
});

test('it can be left and taken up again at any moment', () => {
  // Each visit starts at the last shelter and is a little longer than the one before.
  const order = ['moon', 'ring', 'storm'];
  let game = createGame();
  let next = 13;
  let visits = 0;
  let time = 0;
  while (!game.isOver() && time < HOUR) {
    play(game, { order }, ({ state }) => state.time > next);
    time += game.state.time;
    if (game.isOver()) break;
    game = createGame({ save: JSON.parse(JSON.stringify(game.save())) });
    next = 13 + 3 * visits;
    visits += 1;
  }
  assert.ok(game.isOver());
  assert.ok(visits > 8);
});

test('a save made at each great moment can be finished', () => {
  const moments = [['echo'], ['grow'], ['still'], ['dormant'], ['wake', 'star'], ['phase', 'dark']];
  for (const [type, value] of moments) {
    const game = createGame();
    let saved = null;
    const bot = createAutoplay(game, { order: ORDERS[1] });
    while (!saved && !game.isOver() && game.state.time < HOUR) {
      if (type === 'dormant' && game.state.time > 60) game.state.light = 0;
      game.step(1 / 60, bot());
      if (game.events.splice(0).some((event) => event.type === type && (!value || [event.id, event.phase].includes(value)))) saved = JSON.parse(JSON.stringify(game.save()));
    }
    assert.ok(saved, type);
    const again = createGame({ save: saved });
    play(again, { order: ORDERS[1] });
    assert.ok(again.isOver(), `${type} ${value ?? ''}`);
  }
});

test('each hidden start can be played to the end', () => {
  assert.deepEqual(Object.keys(STARTS).sort(), ['husk', 'moon', 'ring', 'star', 'storm']);
  for (const start of Object.keys(STARTS)) {
    const game = createGame({ start });
    play(game, { order: [start, 'ring', 'storm', 'moon'].filter((id, i, all) => ['ring', 'storm', 'moon'].includes(id) && all.indexOf(id) === i) });
    assert.ok(game.isOver(), start);
  }
});

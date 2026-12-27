// What there is to do in each place of Chapter 2 before its scene, and that it never takes anything
// back, never hurries, and never holds anybody for good.
import assert from 'node:assert/strict';
import test from 'node:test';
import { addScaled, distance, length, normalize, scale, sub, vec } from '../../src/core/vec3.js';
import { createAutoplay } from '../../src/voyage/autoplay.js';
import { LESSONS, PRESSING } from '../../src/voyage/story.js';
import { TUNING as T } from '../../src/voyage/tuning.js';
import { COURSE } from '../../src/voyage/two/course.js';
import { createGame } from '../../src/voyage/two/game.js';
import { at, GATES, gateWay, HOMES, PILLARS, PLACES, SLOW, THINGS } from '../../src/voyage/two/map.js';
import { nearestOn, pitchOf, yawOf } from '../../src/voyage/rules/math.js';
import { RINGS, ROOTS, SEEDS } from '../../src/voyage/two/play.js';
import { flareAt } from '../../src/voyage/two/sail.js';

const still = { steerX: 0, steerY: 0 };
const run = (game, seconds, input = still, each = () => {}) => { for (let t = 0; t < seconds; t += 1 / 30) { game.step(1 / 30, typeof input === 'function' ? input(game.state) : input); each(game); } };
const place = (game, position, velocity = vec()) => Object.assign(game.state.ship, { position: { ...position }, velocity });
const SCENES = { nursery: 'nursery-star', twins: 'twins-memory', slow: 'slow-ship', stay: 'stay-ship', center: 'center-heart' };

test('no scene can begin before something was done in its place', () => {
  for (const start of ['nursery', 'slow', 'stay', 'center']) {
    const game = createGame({ start });
    const goal = at(SCENES[start]);
    place(game, addScaled(goal, vec(0, 0, 1), 120));
    assert.equal(game.isReady(SCENES[start]), false, start);
    game.step(1 / 60, still);
    assert.ok(game.tally().of >= 3, start);
    const bot = createAutoplay(game, { course: COURSE, order: [start, ...['nursery', 'twins', 'slow'].filter((id) => id !== start)] });
    run(game, 200, () => (game.state.echo ? still : bot()));
    assert.ok(game.state.things[SCENES[start]].awake, `${start} can be done`);
  }
  assert.deepEqual(Object.keys(SCENES), [...PLACES]);
});

test('the shore is crossed by sailing: my own strength is a crawl there', () => {
  const cross = (steer) => { const game = createGame(); while (game.state.ship.position.z > -2000 && game.state.time < 400) game.step(1 / 30, steer(game)); return game.state; };
  const straight = cross(({ state: { ship } }) => ({ thrust: true, steerX: ship.yaw * 2 - ship.position.x * 0.004, steerY: -ship.pitch * 2 + (40 - ship.position.y) * 0.004 }));
  const game = createGame();
  const bot = createAutoplay(game, { course: COURSE });
  while (game.state.ship.position.z > -2000 && game.state.time < 400) game.step(1 / 30, bot());
  assert.ok(game.state.time < 45, `sailing ${game.state.time}`);
  assert.ok(straight.time > game.state.time * 2, `straight ${straight.time}`);
});

test('a burned-out star flares, goes dark, and can be lit again', () => {
  assert.equal(flareAt(0), 0);
  assert.equal(flareAt(T.flare.after + 2), 1);
  const game = createGame();
  game.state.phase = 'fly';
  const star = THINGS.find(({ id }) => id === 'shore-4');
  Object.assign(game.state.things[star.id], { awake: true, since: 0 });
  // Beyond it, with the star at my back, its light carries me without any key.
  place(game, addScaled(star.position, vec(0, 0, -1), 90));
  Object.assign(game.state.ship, { yaw: 0, pitch: 0 });
  let fastest = 0;
  run(game, 9, still, () => { fastest = Math.max(fastest, -game.state.ship.velocity.z); });
  assert.ok(fastest > 95, `${fastest}`);
  run(game, 6);
  assert.equal(game.state.things[star.id].awake, false);
  assert.ok(game.isReady(star.id));
});

test('seeds lie in the open behind the pillars, and one that follows me is never lost', () => {
  for (const id of SEEDS) for (const { foot, tip, radius } of PILLARS) assert.ok(distance(at(id), nearestOn(foot, tip, at(id))) > radius + 25, id);
  const game = createGame({ start: 'nursery' });
  const bot = createAutoplay(game, { course: COURSE });
  run(game, 60, () => (game.state.flock.length < 3 ? bot() : still));
  assert.equal(game.state.flock.length, 3);
  const save = JSON.parse(JSON.stringify(game.save()));
  // Hard turns, bursts, and even running out of light.
  run(game, 20, ({ time }) => ({ steerX: Math.sin(time), steerY: Math.cos(time * 0.7), thrust: true, burst: true }), ({ state }) => {
    for (const { position } of state.flock) assert.ok(distance(position, state.ship.position) < 60);
  });
  game.state.light = 0.01;
  run(game, 20);
  assert.equal(game.state.flock.length, 3);
  const again = createGame({ save });
  assert.deepEqual(again.state.flock.map(({ id }) => id), save.flock.map(({ id }) => id));
  again.step(1 / 30, still);
  assert.ok(again.state.flock.every(({ position }) => distance(position, again.state.ship.position) < 60));
  assert.equal(HOMES.length, SEEDS.length);
});

test('a ring of torn light lets me through its opening only, and throws nobody far', () => {
  const try_ = (off) => {
    const game = createGame({ start: 'slow' });
    const way = gateWay(0, game.state.time + 0.5);
    const from = normalize(vec(way.x * Math.cos(off) - way.z * Math.sin(off), way.y, way.x * Math.sin(off) + way.z * Math.cos(off)));
    place(game, addScaled(SLOW.center, from, GATES[0].radius + 40), scale(from, -90));
    Object.assign(game.state.ship, { yaw: yawOf(scale(from, -1)), pitch: pitchOf(scale(from, -1)) });
    run(game, 1.2, { ...still, thrust: true });
    return { gates: game.state.gates, far: distance(game.state.ship.position, SLOW.center) };
  };
  assert.equal(try_(0).gates, 1);
  for (const off of [0.8, Math.PI]) { const { gates, far } = try_(off); assert.equal(gates, 0); assert.ok(far >= GATES[0].radius && far < GATES[0].radius + 90); }
  // Each opening is slower than I am, so I can always catch it.
  for (const { radius, seconds } of GATES) assert.ok((radius * Math.PI * 2) / seconds < T.flight.topSpeed[1]);
});

test('the black hole hurries nobody: waiting costs no star', () => {
  const game = createGame({ start: 'slow' });
  game.state.gates = GATES.length;
  run(game, 240, (state) => { place(game, addScaled(SLOW.center, vec(0, 0, 1), 420)); state.light = 100; return still; });
  assert.equal(game.state.gone, 0);
  assert.equal(game.state.sawGone, false);
});

test('after its scene only a swing gets me out, and nobody is held for good', () => {
  const game = createGame({ start: 'slow' });
  game.state.gates = GATES.length;
  game.state.done.slow = true;
  const { ship } = game.state;
  place(game, addScaled(SLOW.center, vec(0, 0, 1), 380));
  Object.assign(ship, { yaw: Math.PI, pitch: 0 }); // straight away from it
  run(game, 10, { ...still, thrust: true });
  assert.ok(distance(ship.position, SLOW.center) < 520, 'straight up it holds me');
  const bot = createAutoplay(game, { course: COURSE, order: ['slow', 'nursery', 'twins'] });
  let out = null;
  run(game, 40, () => bot(), ({ state }) => { if (state.sawGone || state.echo) out ??= state.time; });
  assert.ok(out !== null, 'around it I get free');
});

test('the dust leads by a heartbeat, and thins with every root', () => {
  const game = createGame({ start: 'stay' });
  place(game, addScaled(at('stay-ship'), vec(0, 0, 1), 600));
  run(game, 8, () => { place(game, addScaled(at('stay-ship'), vec(0, 0, 1), 600)); return still; });
  const thick = game.state.murk;
  assert.ok(thick > 0.8);
  assert.ok(game.events.filter(({ type }) => type === 'heartbeat').length >= 2);
  assert.ok(game.state.gleam.strength < 0.3, 'nothing else shows the way');
  for (const id of ROOTS) game.state.things[id].awake = true;
  run(game, 6, () => { place(game, addScaled(at('stay-ship'), vec(0, 0, 1), 600)); return still; });
  assert.ok(game.state.murk < thick * 0.6);
  assert.ok(game.isReady('stay-ship'));
});

test('a save from before all this goes on where it was', () => {
  const game = createGame({ start: 'center' });
  const save = JSON.parse(JSON.stringify(game.save()));
  for (const id of [...SEEDS, ...ROOTS, ...RINGS]) delete save.things[id];
  delete save.flock;
  delete save.gates;
  save.arrived = true;
  const { state } = createGame({ save });
  assert.ok([...SEEDS, ...ROOTS].every((id) => state.things[id].awake));
  assert.equal(state.gates, GATES.length);
  assert.ok(state.flock.every(({ home }) => home !== null) && state.flock.length === SEEDS.length);
  assert.ok(RINGS.every((id) => !state.things[id].awake));
});

test('what to do in a place is said in few words, at once', () => {
  for (const id of ['calm', 'flare', 'seeds', 'bring', 'gates', 'climb', 'heartbeat', 'roots', 'circle']) {
    assert.ok(PRESSING.includes(id), id);
    assert.ok(LESSONS[id][1].length < 90, id);
  }
  assert.ok(length(sub(at('nursery-star'), HOMES[0])) < 260);
});

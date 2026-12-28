// The race through the storm (rules/race.js): three runs, each faster and tighter, and being caught costs nothing.
import assert from 'node:assert/strict';
import test from 'node:test';
import { distance, dot, normalize, sub } from '../../src/core/vec3.js';
import { createAutoplay } from '../../src/voyage/autoplay.js';
import { createGame } from '../../src/voyage/rules/game.js';
import { RUNS, STORM, THINGS } from '../../src/voyage/rules/map.js';
import { isRacing } from '../../src/voyage/rules/race.js';
import { TUNING as T } from '../../src/voyage/tuning.js';

const STILL = { steerX: 0, steerY: 0 };
const at = (id) => THINGS.find((thing) => thing.id === id).position;

/** Plays the storm. `each(game)` is called every step. */
function play({ skill = 1, seed = 3, roots = 0, until = 300, each = () => {} } = {}) {
  const game = createGame({ start: 'storm', seed });
  game.state.grown.roots = roots;
  const bot = createAutoplay(game, { order: ['storm', 'ring', 'moon'], skill, seed });
  const events = [];
  while (!game.state.done.storm && game.state.time < until) {
    game.step(1 / 40, bot());
    events.push(...game.events.splice(0).map((event) => ({ ...event, time: game.state.time })));
    each(game);
  }
  return { game, events };
}

test('the canyon leads from arch to arch, is wide enough, and never runs into itself', () => {
  assert.equal(RUNS.length, 3);
  RUNS.forEach((run, k) => {
    assert.ok(distance(run.points[0].position, at(run.from)) < 20 && distance(run.points.at(-1).position, at(run.to)) < 20);
    if (k) assert.ok(run.wide < RUNS[k - 1].wide && run.from === RUNS[k - 1].to, 'tighter each time');
    assert.ok(run.bends.length >= 4, 'it winds');
    // Nowhere can I see from one arch to the next: at some point the way leads clearly aside from the straight line.
    const line = normalize(sub(at(run.to), at(run.from)));
    assert.ok(Math.min(...run.points.map(({ ahead }) => dot(ahead, line))) < 0.2);
    for (const { position } of run.points) assert.ok(distance(position, STORM.center) > STORM.radius + 60);
  });
  const ends = ({ position }) => RUNS.some(({ from, to }) => [from, to].some((id) => distance(position, at(id)) < 230)); // around an arch it is wide open
  const all = RUNS.flatMap(({ points }, k) => points.map((point) => ({ ...point, far: k * 1e4 + point.s })));
  for (const a of all) for (const b of all) {
    if (b.far - a.far < 420 || ends(a) || ends(b)) continue;
    assert.ok(distance(a.position, b.position) > a.wide + b.wide + 20, `${a.far | 0} and ${b.far | 0}`);
  }
});

test('a steady flier gets through with any roots, and one who wanders after a few tries', () => {
  for (const [skill, roots, most] of [[1, 0, 0], [1, 1, 1], [1, 2, 2], [0.5, 1, 3], [0.1, 0, 4], [0, 2, 7]]) {
    const { game, events } = play({ skill, roots });
    const caught = events.filter(({ type }) => type === 'swallowed').length;
    assert.ok(game.state.done.storm, `skill ${skill}, roots ${roots}`);
    assert.ok(caught <= most, `caught ${caught} times with skill ${skill} and roots ${roots}`);
    assert.equal(events.filter(({ type }) => type === 'escaped').length, 3);
    assert.ok(!events.some(({ type }) => type === 'dormant'));
  }
});

test('each run is faster and tighter than the one before', () => {
  for (const key of ['speed', 'head', 'leash']) for (const k of [1, 2]) assert.ok(key === 'speed' ? T.race.speed[k] > T.race.speed[k - 1] : T.race[key][k] < T.race[key][k - 1], key);
});

test('when the storm has me I am back at the start of this run at once, with all my light, and the arches I reached stay mine', () => {
  const { game } = play({ until: 60, each: (one) => { if (one.state.race.run === 1 && one.state.race.s > 500) one.state.time += 1000; } });
  const { state } = game;
  assert.equal(state.race.run, 1);
  assert.ok(state.things['storm-2'].awake || state.race.through.includes('storm-2'));
  const before = state.race.light;
  let seconds = 0;
  for (; state.race.caught === null; seconds += 1 / 40) { game.step(1 / 40, { ...STILL, brake: true }); assert.ok(seconds < 12, 'whoever stops is caught'); }
  const asleep = Object.keys(state.things).filter((id) => state.things[id].awake);
  for (seconds = 0; state.race.caught !== null; seconds += 1 / 40) game.step(1 / 40, { ...STILL, thrust: true });
  assert.ok(seconds < 1.5, 'at once');
  assert.ok(distance(state.ship.position, at('storm-2')) < 90);
  assert.ok(state.light >= before - 1);
  for (const id of asleep) assert.ok(state.things[id].awake, id);
  for (let t = 0; t < 4 && !isRacing(state); t += 1 / 40) game.step(1 / 40, { ...STILL, thrust: true });
  assert.ok(isRacing(state), 'and it goes on without a key more than W');
});

test('close to the wall I am faster, and in the cloud slower', () => {
  // The same stretch, three times: in the middle, along the wall, and inside the cloud.
  const speedAt = (off) => {
    const game = createGame({ start: 'storm' });
    const { state } = game;
    state.things['storm-1'].awake = true;
    const point = RUNS[0].points.find(({ s }) => s > 330);
    Object.assign(state.race, { run: 0, last: 0, s: point.s, front: point.s - 200 });
    const { x, y, z } = point.right;
    for (let i = 0; i < 200; i++) {
      state.ship.position = { x: point.position.x + x * off * point.wide, y: point.position.y + y * off * point.wide, z: point.position.z + z * off * point.wide };
      state.race.front = point.s - 200;
      game.step(1 / 40, { ...STILL, thrust: true });
    }
    return state.ship.speed;
  };
  const middle = speedAt(0);
  assert.ok(speedAt(0.8) > middle * 1.2);
  assert.ok(speedAt(1.6) < middle * 0.75, String(speedAt(1.6) / middle));
});

test('an arch further on takes no light until I have flown there, and sends it to where the way begins', () => {
  const game = createGame({ start: 'storm' });
  const { state } = game;
  state.things['storm-1'].awake = true;
  Object.assign(state.ship, { position: { ...at('storm-3'), y: at('storm-3').y + 40 }, velocity: { x: 0, y: 0, z: 0 } });
  const events = [];
  for (let t = 0; t < 5; t += 1 / 40) { game.step(1 / 40, { ...STILL, give: true, brake: true }); events.push(...game.events.splice(0)); }
  assert.ok(!state.things['storm-3'].awake);
  assert.deepEqual(events.find(({ type }) => type === 'passed')?.to, ['storm-1']);
});

test('the arches I reached are kept in a save', () => {
  const { game } = play({ until: 45 });
  const kept = JSON.parse(JSON.stringify(game.save()));
  const again = createGame({ save: kept });
  assert.ok(again.state.things['storm-2'].awake || again.state.race.through.includes('storm-2'));
});

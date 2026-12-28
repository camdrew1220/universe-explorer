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
import { clamp, nearestOn, pitchOf, turnTo, yawOf } from '../../src/voyage/rules/math.js';
import { BEAMS, calmedOf, CHAIN, insideOf, pointOf, swungOf } from '../../src/voyage/two/beams.js';
import { NOTES, ORDER, PHRASES } from '../../src/voyage/two/song.js';
import { caughtOf, leap, RINGS, ROOTS, SEEDS } from '../../src/voyage/two/play.js';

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

/** The shore with its first star just lit, and me beside it. */
function beside() {
  const game = createGame();
  game.state.phase = 'fly';
  Object.assign(game.state.things['shore-1'], { awake: true, given: T.things.dead.needs, since: T.ride.opens + 1.5 });
  return { game, beam: BEAMS[0] };
}

test('a beam carries whoever turns with it, without any key, and rests on its goal so that they arrive', () => {
  const { game, beam } = beside();
  const { state } = game;
  const { ship } = state;
  place(game, pointOf(beam, 90, swungOf(state, beam)));
  ship.yaw = yawOf(insideOf(state, beam, ship.position).way);
  let fastest = 0;
  // Only steering: always at the middle of the beam a little farther on.
  run(game, 18, () => {
    if (distance(ship.position, at('shore-2')) < 110) return { ...still };
    const { along } = insideOf(state, beam, ship.position);
    const to = sub(pointOf(beam, along + 80, swungOf(state, beam), calmedOf(state, beam)), ship.position);
    return { steerX: -turnTo(ship.yaw, yawOf(to)) * 2.4, steerY: (pitchOf(to) - ship.pitch) * 2.4 };
  }, () => { fastest = Math.max(fastest, length(ship.velocity)); });
  assert.ok(fastest > 45, `${fastest}`);
  assert.ok(distance(ship.position, at('shore-2')) < 250, 'it brought me to the next star');
});

/** Rides the first beam for some seconds, and then lets go of it with a turn to the side. */
function fallOut(seconds) {
  const { game, beam } = beside();
  const { state } = game;
  place(game, pointOf(beam, 90, swungOf(state, beam)));
  state.ship.yaw = yawOf(insideOf(state, beam, state.ship.position).way);
  const bot = createAutoplay(game, { course: COURSE });
  run(game, 5, () => bot());
  assert.ok(state.ride.inside > 0.5);
  const before = length(state.ship.velocity);
  let least = Infinity; // of the speed in the first two seconds outside
  let out = 0;
  run(game, seconds, () => ({ steerX: out < 0.8 ? -1 : 0, steerY: 0, thrust: true }), () => { if (state.ride.touches < 0.05) { out += 1 / 30; if (out < 2) least = Math.min(least, length(state.ship.velocity)); } });
  assert.ok(state.ride.touches < 0.05, 'it is outside');
  return { game, beam, before, least };
}
const backInto = ({ ship, ride }) => ({ steerX: -turnTo(ship.yaw, yawOf(ride.back)) * 2.4, steerY: (pitchOf(ride.back) - ship.pitch) * 2.4, thrust: true });

test('whoever falls out of a beam glides on, is not pulled anywhere, and is soon back in', () => {
  for (const seconds of [2.5, 4, 7]) {
    const { game, before, least } = fallOut(seconds);
    const { state } = game;
    assert.ok(least > before * 0.4, `still fast: ${least} of ${before}`);
    let took = 0;
    run(game, 14, (now) => (now.ride.touches > 0.6 ? still : backInto(now)), () => { if (!took && state.ride.touches > 0.6) took = state.time; });
    assert.ok(took, `out for ${seconds} s, and back in`);
    assert.ok(state.ride.lost < 8);
  }
  // Without a key nothing moves me for some seconds.
  const { game } = fallOut(3);
  const { state } = game;
  state.ship.velocity = vec();
  const from = { ...state.ship.position };
  run(game, 4, still);
  assert.ok(distance(state.ship.position, from) < 5, 'no pull');
});

test('only somebody who stays lost in the dark is carried back, gently, and loses nothing', () => {
  const { game, beam } = beside();
  const { state } = game;
  place(game, addScaled(pointOf(beam, 380, 5), beam.side, 420));
  state.ship.yaw = yawOf(beam.side);
  let fastest = 0;
  let before = { ...state.ship.position };
  run(game, 90, still, () => { fastest = Math.max(fastest, distance(before, state.ship.position) * 30); before = { ...state.ship.position }; });
  assert.ok(fastest < 40, `${fastest}`);
  assert.equal(state.phase, 'fly');
  assert.ok(distance(state.ship.position, at('shore-1')) < 420);
  assert.ok(state.light >= 1);
});

test('seeds lie in the open behind the pillars, and one that follows me is never lost', () => {
  for (const id of SEEDS) for (const { foot, tip, radius } of PILLARS) assert.ok(distance(at(id), nearestOn(foot, tip, at(id))) > radius + 25, id);
  const game = createGame({ start: 'nursery' });
  const bot = createAutoplay(game, { course: COURSE });
  while (caughtOf(game.state) < 3 && game.state.time < 200) game.step(1 / 30, bot());
  assert.equal(caughtOf(game.state), 3);
  const save = JSON.parse(JSON.stringify(game.save()));
  // Hard turns, bursts, and even running out of light.
  run(game, 20, ({ time }) => ({ steerX: Math.sin(time), steerY: Math.cos(time * 0.7), thrust: true, burst: true }), ({ state }) => {
    for (const { position } of state.flock) assert.ok(distance(position, state.ship.position) < 60);
  });
  game.state.light = 0.01;
  run(game, 20);
  assert.equal(caughtOf(game.state), 3);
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

/** Beside the black hole, once its scene is over. `way`: which side of it I am on, `course`: where I look, in radians away from straight out. */
function heldAt(way, course = 0) {
  const game = createGame({ start: 'slow' });
  game.state.gates = GATES.length;
  game.state.done.slow = true;
  const out = vec(Math.sin(way), 0, Math.cos(way));
  place(game, addScaled(SLOW.center, out, 380));
  Object.assign(game.state.ship, { yaw: yawOf(vec(Math.sin(way + course), 0, Math.cos(way + course))), pitch: 0 });
  return { game, out };
}
const isOut = ({ sawGone, echo }) => sawGone || echo?.id === 'slow-after';

test('nobody gets away from the black hole without flying around it', () => {
  const tries = {
    'straight on': () => ({ ...still, thrust: true, burst: true }),
    'without the burst': () => ({ ...still, thrust: true }),
    'weaving to and fro': ({ time }) => ({ ...still, thrust: true, burst: true, steerX: Math.sin(time * 0.9) }),
    'always straight up': ({ ship }) => {
      const up = sub(ship.position, SLOW.center);
      return { steerX: clamp(-turnTo(ship.yaw, yawOf(up)) * 2.4, -1, 1), steerY: clamp((pitchOf(up) - ship.pitch) * 2.4, -1, 1), thrust: true, burst: true };
    },
  };
  for (const [name, input] of Object.entries(tries)) {
    for (const course of [0, 0.7, 1.5, -1.1]) {
      const { game } = heldAt(course * 2, course);
      let out = false;
      run(game, 120, input, ({ state }) => { out ||= isOut(state); });
      assert.ok(!out, `${name}, ${course} radians aside`);
      assert.ok(game.state.light > 0 && game.state.phase === 'fly', 'and I never go out there');
    }
  }
});

test('once around the black hole, either way, and it flings me out', () => {
  for (const sense of [1, -1]) {
    const { game } = heldAt(0, sense * 1.5);
    let out = null;
    const last = { gone: 0, lid: 0 };
    run(game, 60, ({ ship }) => { // always along it, a little outward
      const up = normalize(sub(ship.position, SLOW.center));
      const to = addScaled(vec(up.z * sense, 0, -up.x * sense), up, 0.25);
      return { steerX: clamp(-turnTo(ship.yaw, yawOf(to)) * 2.4, -1, 1), steerY: clamp((pitchOf(to) - ship.pitch) * 2.4, -1, 1), thrust: true };
    }, ({ state }) => {
      assert.ok(state.climb.gone >= last.gone, 'nothing takes it back');
      last.gone = state.climb.gone;
      if (isOut(state)) out ??= state.time;
    });
    assert.ok(out !== null && out > 8 && out < 45, `${out} s`);
  }
  const { game } = heldAt(0);
  const bot = createAutoplay(game, { course: COURSE, order: ['slow', 'nursery', 'twins'] });
  let out = false;
  run(game, 60, () => bot(), ({ state }) => { out ||= isOut(state); });
  assert.ok(out, 'and the gleam leads around it');
});

test('whoever leaves the game down there is still down there', () => {
  const { game } = heldAt(0);
  game.state.arrived = true;
  const { state } = createGame({ save: JSON.parse(JSON.stringify(game.save())) });
  assert.ok(distance(state.ship.position, SLOW.center) < T.climb.holds);
  assert.equal(state.climb.free, false);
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

test('a save from the moment before the helper lights up still has its beam', () => {
  const { game } = beside();
  for (const id of CHAIN) game.state.things[id].awake = true;
  game.state.arrived = true;
  const { state } = createGame({ save: JSON.parse(JSON.stringify(game.save())) });
  assert.ok(state.things['shore-5'].awake);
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

test('the song is played back note by note: a slip plays the phrase again, and what is finished stays', () => {
  const game = createGame({ start: 'center' });
  const { state } = game;
  const wait = (part) => { for (let t = 0; t < 40 && state.song.part !== part; t += 1 / 30) game.step(1 / 30, still); assert.equal(state.song.part, part); };
  const press = (id) => { // in front of a place, pointing at it
    place(game, addScaled(at(id), vec(0, 0, 1), 90));
    Object.assign(state.ship, { yaw: 0, pitch: 0 });
    game.step(1 / 30, still);
    assert.equal(state.give.target, id);
    game.step(1 / 30, { ...still, give: true });
    game.step(1 / 30, still);
  };
  for (const [k, many] of PHRASES.entries()) {
    game.events.length = 0;
    wait('mine');
    assert.deepEqual(game.events.filter(({ type }) => type === 'sings').map(({ id }) => id), ORDER.slice(0, many), 'it is heard first');
    press(ORDER[0]);
    press(ORDER[2]); // wrong
    assert.equal(state.song.part, 'slips');
    assert.equal(ORDER.filter((id) => state.things[id].awake).length, [0, ...PHRASES][k], 'nothing finished is lost');
    wait('mine');
    for (const id of ORDER.slice(0, many)) press(id);
    assert.equal(ORDER.filter((id) => state.things[id].awake).length, many);
  }
  run(game, 8, still); // they go to their places first
  assert.ok(game.isReady('center-heart'));
  assert.equal(NOTES.length, 8, 'the ninth is missing');
});

test('nobody has to hurry with the song: it plays again by itself, and forgets nothing meanwhile', () => {
  const game = createGame({ start: 'center' });
  const { state } = game;
  for (let t = 0; t < 40 && state.song.part !== 'mine'; t += 1 / 30) game.step(1 / 30, still);
  state.song.right = 2;
  run(game, 60, still);
  assert.equal(state.song.right, 2);
  assert.ok(game.events.filter(({ type }) => type === 'sings').length >= 9);
  // Left in the middle of a phrase, a save begins that phrase again.
  state.things[ORDER[3]].awake = true;
  for (const id of ORDER.slice(0, 3)) state.things[id].awake = true;
  state.arrived = true;
  const again = createGame({ save: JSON.parse(JSON.stringify(game.save())) });
  assert.deepEqual(ORDER.map((id) => again.state.things[id].awake), [true, true, true, false, false, false, false, false]);
});

test('what to do in a place is said in few words, at once', () => {
  for (const id of ['dead', 'ride', 'calm', 'cross', 'seeds', 'catch', 'bring', 'gates', 'climb', 'heartbeat', 'roots', 'listen', 'repeat', 'slip']) {
    assert.ok(PRESSING.includes(id), id);
    assert.ok(LESSONS[id][1].length < 90, id);
  }
  assert.ok(length(sub(at('nursery-star'), HOMES[0])) < 260);
});

test('a seed that wakes plays, waits for me when I fall behind, and can be caught', () => {
  const game = createGame({ start: 'nursery' });
  const { state } = game;
  place(game, addScaled(at(SEEDS[0]), vec(0, 1, 0), 60));
  state.things[SEEDS[0]].awake = true;
  leap(state, SEEDS[0]);
  const [seed] = state.flock;
  assert.ok(seed.run);
  run(game, 3);
  assert.ok(seed.run && distance(seed.position, at(SEEDS[0])) > 30, 'it runs');
  // Far away from it, it waits.
  place(game, addScaled(at(SEEDS[0]), vec(0, 1, 0), 900));
  run(game, 4, () => { place(game, addScaled(at(SEEDS[0]), vec(0, 1, 0), 900)); return still; });
  const waits = { ...seed.position };
  run(game, 4, () => { place(game, addScaled(at(SEEDS[0]), vec(0, 1, 0), 900)); return still; });
  assert.ok(distance(seed.position, waits) < 5);
  place(game, seed.position);
  run(game, 0.5);
  assert.equal(caughtOf(state), 1);
});

test('a great root takes light only in time with the heart, and never by holding the key', () => {
  const beside = (press) => {
    const game = createGame({ start: 'stay' });
    const spot = addScaled(at(ROOTS[0]), vec(0, 0, 1), 30);
    let was = false;
    run(game, 30, (state) => { place(game, spot); Object.assign(state.ship, { yaw: 0, pitch: 0 }); const give = press(state.heart, was); was = give; return { ...still, give }; });
    return game.state.things[ROOTS[0]].awake;
  };
  assert.equal(beside(() => true), false, 'held');
  assert.equal(beside((heart) => Math.min(heart.wait, heart.since) > 0.6), false, 'between the beats');
  assert.equal(beside((heart, was) => !was && heart.since < 0.1), true, 'in time');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { BREATH_SECONDS, HOME_PARTS, HOME_SECONDS, MOMENTS, OUT_PARTS, OUT_SECONDS, PROGRAMS, TRACKS, breathAt, createJourneyClock, lightsAt } from '../../src/journey/timeline.js';

const STEP = 1 / 60;
const run = (clock, seconds, options) => { for (let t = 0; t < seconds; t += STEP) clock.update(STEP, options); };

test('the parts follow each other without a gap, and last as long as they should', () => {
  for (const parts of [OUT_PARTS, HOME_PARTS]) {
    assert.equal(parts[0].start, 0);
    parts.slice(1).forEach((part, i) => assert.equal(part.start, parts[i].end));
  }
  const long = Object.fromEntries(OUT_PARTS.map(({ id, start, end }) => [id, end - start]));
  assert.deepEqual(long, { 'letting-go': 8, 'back-in-time': 50, wall: 12, turn: 25 });
  assert.ok(MOMENTS.home.arrived >= 57 && MOMENTS.home.arrived <= 64 && HOME_SECONDS - MOMENTS.home.arrived > 8);
  for (const moments of Object.values(MOMENTS)) {
    const times = Object.values(moments);
    assert.deepEqual(times, [...times].sort((a, b) => a - b));
  }
});

test('nothing jumps in brightness from one moment, or one phase, to the next', () => {
  for (const [phase, tracks] of Object.entries(TRACKS)) {
    for (const [name, track] of Object.entries(tracks)) {
      assert.ok(name in lightsAt('off', 0), name);
      track.slice(1).forEach(([time, value], i) => { assert.ok(time > track[i][0], `${phase} ${name}`); assert.ok(value >= 0 && value <= 1); });
    }
  }
  for (const [a, b] of [[lightsAt('off', 0), lightsAt('out', 0)], [lightsAt('out', OUT_SECONDS), lightsAt('still', 0)], [lightsAt('home', HOME_SECONDS), lightsAt('off', 0)]]) {
    for (const name of Object.keys(a)) assert.ok(Math.abs(a[name] - b[name]) < 1e-9, name);
  }
});

test('the story tells itself: the past fades before the wall, and home is gone before the stillness', () => {
  const { out } = MOMENTS;
  const dark = lightsAt('out', 54);
  assert.ok(dark.past === 0 && dark.today === 0 && dark.beyond === 0 && dark.wall > 0.2, 'nothing but the wall');
  assert.equal(lightsAt('out', out.facesHome).home, 1);
  const gone = lightsAt('out', out.gone);
  assert.ok(gone.home === 0 && gone.sunk === 1 && gone.red === 1 && gone.mist === 1);
  assert.ok(gone.bank > lightsAt('out', out.facesHome).bank * 1.5, 'the cloud brightens as home goes out');
  assert.equal(lightsAt('still', 30).home, 0);
  assert.ok(lightsAt('still', MOMENTS.still.homeIsBack).home > 0.8 && lightsAt('still', 600).home > 0.8);
});

test('it runs from start to stillness, and then waits', () => {
  const clock = createJourneyClock();
  clock.start();
  assert.equal(clock.state.part, 'letting-go');
  run(clock, 8.5);
  assert.equal(clock.state.part, 'back-in-time');
  run(clock, 88);
  assert.deepEqual([clock.state.phase, clock.state.part, clock.state.cuts], ['still', 'stillness', 0]);
  run(clock, 300);
  assert.equal(clock.state.phase, 'still');
  clock.goHome();
  run(clock, HOME_SECONDS + 1.5);
  assert.deepEqual([clock.state.phase, clock.state.part], ['off', null]);
});

test('setting off for home at any moment starts from what was shown', () => {
  const clock = createJourneyClock();
  clock.start();
  run(clock, 97);
  const before = { ...clock.state.lights };
  clock.goHome();
  clock.update(STEP);
  for (const name of Object.keys(before)) assert.ok(Math.abs(before[name] - clock.state.lights[name]) < 0.02, name);
});

test('skipping goes to the next part, and only jumps in the dark', () => {
  const clock = createJourneyClock();
  clock.start();
  run(clock, 3);
  const parts = [clock.state.part];
  let cuts = 0;
  while (clock.state.phase === 'out') {
    assert.ok(clock.skip());
    for (let t = 0; t < 1; t += STEP) {
      clock.update(STEP);
      if (clock.state.cuts > cuts) { cuts = clock.state.cuts; assert.ok(clock.state.dark > 0.9); }
    }
    parts.push(clock.state.part);
  }
  assert.deepEqual(parts, ['letting-go', 'back-in-time', 'wall', 'turn', 'stillness']);
  assert.equal(clock.skip(), false, 'there is nothing after the stillness');
});

test('it holds while the viewer is away, or a part is not ready, and goes on from there', () => {
  const clock = createJourneyClock();
  clock.start();
  run(clock, 5);
  run(clock, 2, { away: true });
  const { time } = clock.state;
  run(clock, 60, { away: true });
  assert.equal(clock.state.time, time);
  run(clock, 20, { ready: (id) => id !== 'back-in-time' });
  assert.equal(clock.state.part, 'letting-go');
  run(clock, 2);
  assert.equal(clock.state.part, 'back-in-time');
  const before = clock.state.time;
  clock.update(30);
  assert.ok(clock.state.time - before <= 0.1 + 1e-9, 'a hidden window does not skip ahead');
});

test('reduced motion shows the same story in still pictures', () => {
  for (const [phase, seconds] of [['out', OUT_SECONDS], ['home', HOME_SECONDS]]) {
    const list = PROGRAMS.reduced[phase];
    assert.equal(list[0].from, 0);
    assert.equal(list.at(-1).to, seconds);
    list.slice(1).forEach(({ from }, i) => assert.ok(from >= list[i].to));
  }
  const clock = createJourneyClock();
  clock.start({ reduced: true });
  let before = { ...clock.state };
  for (let t = 0; t < 120 && clock.state.phase === 'out'; t += STEP) {
    clock.update(STEP);
    if (clock.state.phase === 'out' && clock.state.time - before.time > 0.2) assert.ok(before.dark > 0.9, `a jump in the light at ${before.time}`);
    before = { ...clock.state };
  }
  assert.equal(clock.state.phase, 'still');
});

test('the breath rises and falls without a jolt, and rests before the next', () => {
  assert.deepEqual([breathAt(0), breathAt(BREATH_SECONDS * 0.95), breathAt(BREATH_SECONDS)], [0, 0, 0]);
  assert.ok(breathAt(BREATH_SECONDS * 0.42) > 0.999);
  for (let t = 0; t < BREATH_SECONDS * 2; t += 0.05) assert.ok(Math.abs(breathAt(t + 0.05) - breathAt(t)) < 0.03);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { BEGIN, DIVE, FADE, MOMENTS, REST, SCENES, STARTS, TEXT, TOLD_AT, createTitleClock, sceneAt, textAt } from '../../src/title/timeline.js';

const ready = () => true;
const run = (clock, seconds, sceneReady = ready, gameReady = true, dt = 1 / 60) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) clock.update(dt, sceneReady, gameReady);
  return clock.state;
};

test('the scenes fill the story with no gaps', () => {
  assert.equal(SCENES[0].start, 0);
  SCENES.slice(1).forEach((scene, i) => assert.equal(scene.start, SCENES[i].end));
  for (const time of Object.values(MOMENTS)) assert.ok(time >= 0 && time < SCENES.at(-1).end);
  assert.equal(sceneAt(25).id, 'cathedral');
});

test('the line follows the title, and the words come once', () => {
  const { skip, ...words } = TEXT;
  for (const track of [...Object.values(words), BEGIN]) {
    track.slice(1).forEach(([time, value], i) => assert.ok(time > track[i][0] && value >= track[i][1]));
    assert.equal(track.at(-1)[1], 1);
    assert.ok(track.at(-1)[0] < TOLD_AT + 2);
  }
  assert.ok(textAt(31).title === 1 && textAt(31).line === 0);
  assert.deepEqual(textAt(16), { title: 0, line: 0, imagined: 0, skip: 0.62, begin: 0 }, 'leaving early is a faint Skip');
  assert.equal(skip.at(-1)[1], 0);
});

test('return visits open with the title showing, reduced motion stays calm', () => {
  const back = createTitleClock('cathedral').state;
  assert.equal(back.text.begin, 1);
  assert.equal(back.scene, 'cathedral');
  assert.equal(back.text.title, 1);
  const calm = run(createTitleClock('calm'), 60);
  assert.equal(calm.time, STARTS.calm.time);
  assert.equal(calm.text.title, 1);
});

test('the story plays once in full, then settles and stays', () => {
  const clock = createTitleClock('intro');
  const { state } = clock;
  const seen = [];
  let before = { time: 0, move: 1 / 60, text: { ...state.text } };
  for (let i = 1; i < 60 * 300; i++) {
    clock.update(1 / 60, ready, true);
    if (seen.at(-1) !== state.scene) seen.push(state.scene);
    const move = state.time - before.time;
    assert.ok(Math.abs(move - before.move) < 0.0005, `the pace jumps at ${i / 60} s`);
    for (const name of Object.keys(before.text)) assert.ok(Math.abs(state.text[name] - before.text[name]) < 0.05, `${name} jumps at ${i / 60} s`);
    assert.ok(state.text.skip === 0 || state.text.begin === 0, 'never both');
    assert.ok(state.text.begin >= before.text.begin, 'Begin only gets brighter');
    before = { time: state.time, move, text: { ...state.text } };
    if (i / 60 > 45) {
      assert.ok(state.time >= REST.near - 1e-6 && state.time <= REST.far + 1e-6);
      assert.deepEqual(state.text, { title: 1, line: 1, skip: 0, begin: 1, imagined: 1, again: 1 });
      assert.equal(state.told, true);
    } else if (i / 60 < TOLD_AT - 0.1) assert.ok(!state.told && state.text.again === 0);
  }
  assert.deepEqual(seen, SCENES.map(({ id }) => id));
  assert.ok(state.resting > 200);
});

test('a return visit settles in the same place and keeps its words', () => {
  const clock = createTitleClock('cathedral');
  let before = clock.state.time;
  for (let i = 0; i < 60 * 200; i++) {
    clock.update(1 / 60, ready, true);
    assert.ok(Math.abs(clock.state.time - before) < 0.02);
    assert.equal(clock.state.scene, 'cathedral');
    const { again, ...words } = clock.state.text;
    assert.deepEqual(words, { title: 1, line: 1, skip: 0, begin: 1, imagined: 1 });
    before = clock.state.time;
  }
  assert.ok(before >= REST.near && before <= REST.far);
  assert.equal(clock.state.text.again, 1);
});

test('it waits at the edge of a scene that is not ready, then goes on', () => {
  const clock = createTitleClock('intro');
  const state = run(clock, 60, (id) => id !== 'cathedral');
  assert.equal(state.scene, 'web');
  assert.ok(state.holding && state.time > 23.6);
  run(clock, 2);
  assert.equal(state.scene, 'cathedral');
  assert.equal(state.holding, false);
});

test('Begin works in every scene, lasts as long as it says, and waits for the game', () => {
  for (const { start } of SCENES) {
    const clock = createTitleClock('intro', start + 1);
    clock.begin();
    assert.equal(clock.begin(), false);
    let seconds = 0;
    while (clock.state.phase !== 'off') { clock.update(1 / 60, ready, true); seconds += 1 / 60; }
    assert.ok(Math.abs(seconds - DIVE.seconds) < 0.05);
  }
  const settled = createTitleClock('intro', 30);
  run(settled, 60);
  settled.begin();
  assert.equal(run(settled, DIVE.seconds - 0.1).phase, 'diving');
  assert.equal(run(settled, 0.2).phase, 'off');
  const waiting = createTitleClock('intro', 20);
  waiting.begin();
  const state = run(waiting, 5, ready, false);
  assert.equal(state.phase, 'playing');
  assert.ok(state.holding && state.text.title === 0 && state.time < 21);
  run(waiting, 1);
  assert.equal(state.phase, 'diving');
  assert.equal(createTitleClock('calm').state.diveSeconds, FADE.seconds);
});

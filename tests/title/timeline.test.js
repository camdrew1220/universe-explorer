import test from 'node:test';
import assert from 'node:assert/strict';
import { DIVE, FADE, LOOP_SECONDS, MOMENTS, REST, RETURN, SCENES, STARTS, TEXT, createTitleClock, sceneAt, textAt } from '../../src/title/timeline.js';

const ready = () => true;
const run = (clock, seconds, sceneReady = ready, gameReady = true, dt = 1 / 60) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) clock.update(dt, sceneReady, gameReady);
  return clock.state;
};

test('the scenes fill the story with no gaps', () => {
  assert.equal(SCENES[0].start, 0);
  assert.equal(SCENES.at(-1).end, LOOP_SECONDS);
  SCENES.slice(1).forEach((scene, i) => assert.equal(scene.start, SCENES[i].end));
  for (const time of Object.values(MOMENTS)) assert.ok(time >= 0 && time < LOOP_SECONDS);
  assert.equal(sceneAt(13).id, 'cathedral');
});

test('text is the same at both ends of the story, and the line follows the title', () => {
  assert.deepEqual(textAt(0), textAt(LOOP_SECONDS));
  for (const track of Object.values(TEXT)) track.slice(1).forEach(([time], i) => assert.ok(time > track[i][0]));
  assert.ok(textAt(20).title === 1 && textAt(20).line === 0);
  const galaxy = textAt(33);
  assert.deepEqual([galaxy.title, galaxy.line, galaxy.imagined, galaxy.prompt], [0, 0, 0, 0.5], 'Begin stays quiet while there is more to see');
});

test('return visits open with the title showing, reduced motion stays calm', () => {
  const back = createTitleClock('cathedral').state;
  assert.equal(back.text.prompt, 1);
  assert.equal(back.scene, 'cathedral');
  assert.equal(back.text.title, 1);
  const calm = run(createTitleClock('calm'), 60);
  assert.equal(calm.time, STARTS.calm.time);
  assert.equal(calm.text.title, 1);
});

test('the story plays once in full, then comes back to the title and stays', () => {
  const clock = createTitleClock('intro');
  const { state } = clock;
  const seen = [];
  let before = { time: 0, text: { ...state.text } };
  for (let i = 0; i < 60 * 300; i++) {
    clock.update(1 / 60, ready, true);
    if (seen.at(-1) !== state.scene) seen.push(state.scene);
    const wrapped = before.time > 39 && state.time < 1;
    if (!wrapped) assert.ok(Math.abs(state.time - before.time) < 0.06, `the picture jumps at ${i / 60} s`);
    for (const name of Object.keys(before.text)) assert.ok(Math.abs(state.text[name] - before.text[name]) < 0.05, `${name} jumps at ${i / 60} s`);
    if (Math.abs(i / 60 - LOOP_SECONDS) > 0.05) assert.equal(state.told, i / 60 > LOOP_SECONDS, `told at ${i / 60} s`);
    before = { time: state.time, text: { ...state.text } };
    if (i / 60 > LOOP_SECONDS + RETURN.at(-1)[0]) {
      assert.ok(state.time >= REST.from - 1e-6 && state.time <= REST.to + 1e-6);
      assert.deepEqual(state.text, { title: 1, line: 1, prompt: 1, imagined: 1 });
    }
  }
  assert.deepEqual(seen, [...SCENES.map(({ id }) => id), 'blossom', 'leaving', 'cathedral']);
  assert.ok(state.resting > 200);
});

test('a return visit settles in the same place and keeps its words', () => {
  const clock = createTitleClock('cathedral');
  let before = clock.state.time;
  for (let i = 0; i < 60 * 200; i++) {
    clock.update(1 / 60, ready, true);
    assert.ok(Math.abs(clock.state.time - before) < 0.02);
    assert.equal(clock.state.scene, 'cathedral');
    assert.deepEqual(clock.state.text, { title: 1, line: 1, prompt: 1, imagined: 1 });
    before = clock.state.time;
  }
  assert.ok(before >= REST.from && before <= REST.to);
});

test('it waits at the edge of a scene that is not ready, then goes on', () => {
  const clock = createTitleClock('intro');
  const state = run(clock, 60, (id) => id !== 'cathedral');
  assert.equal(state.scene, 'leaving');
  assert.ok(state.holding && state.time > 12.6);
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
  const settled = createTitleClock('intro', 39);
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

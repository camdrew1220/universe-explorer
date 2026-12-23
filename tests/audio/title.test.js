import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOP_SECONDS, MOMENTS, SCENES, createTitleClock } from '../../src/title/timeline.js';
import { MOODS, createScore } from '../../src/audio/score.js';
import { TITLE_CHORDS, TITLE_LEVELS, calmMoment, restMoment, swellMoment, titleMoment } from '../../src/audio/title-score.js';

const PARTS = ['pedal', 'organ', 'choir', 'glass'];
const D_MAJOR = [2, 4, 6, 7, 9, 11, 1];
const inKey = (chord) => PARTS.every((part) => chord[part].every((note) => D_MAJOR.includes(note % 12)));
const loudness = ({ levels }) => levels.pedal + levels.organ + levels.choir;

test('title chords come in order, stay in D major and share the opening of Earth’s music', () => {
  TITLE_CHORDS.forEach(([from, chord], i) => {
    assert.ok(from >= 0 && from < LOOP_SECONDS && (i === 0 || from > TITLE_CHORDS[i - 1][0]), `chord ${i} at ${from}`);
    assert.ok(inKey(chord), `chord ${i} is in key`);
  });
  assert.equal(TITLE_CHORDS[0][1].pedal[0], MOODS.earth.root);
  assert.equal(createScore(Math.random, 0).next(MOODS.earth).notes[0], MOODS.earth.root);
});

test('levels run the whole story in order and meet where it ends', () => {
  for (const [part, track] of Object.entries(TITLE_LEVELS)) {
    assert.equal(track[0][0], 0, part);
    assert.equal(track.at(-1)[0], LOOP_SECONDS, part);
    assert.equal(track[0][1], track.at(-1)[1], `${part} joins up`);
    for (let i = 1; i < track.length; i++) assert.ok(track[i][0] > track[i - 1][0], `${part} key ${i} is out of order`);
  }
  for (let time = 0; time < LOOP_SECONDS; time += 0.1) {
    const [now, next] = [titleMoment(time), titleMoment((time + 0.1) % LOOP_SECONDS)];
    for (const part of Object.keys(now.levels)) assert.ok(Math.abs(now.levels[part] - next.levels[part]) < 0.1, `${part} jumps at ${time}`);
  }
});

test('the music is nearly silent at the first blossom and fullest in the cathedral', () => {
  const quietest = loudness(titleMoment(0));
  const fullest = loudness(titleMoment(MOMENTS.cathedralPeak + 1));
  assert.ok(quietest < fullest * 0.03);
  for (let time = 0; time < LOOP_SECONDS; time += 0.5) assert.ok(loudness(titleMoment(time)) <= fullest + 1e-9);
  assert.ok(loudness(titleMoment(SCENES.at(-1).end - 1)) < fullest * 0.1, 'thins out at the web');
});

test('Begin swells up from wherever the music was, and the calm scene never stops', () => {
  for (const time of [0, 10, 22, 33, 39]) {
    const { levels } = titleMoment(time);
    assert.deepEqual(swellMoment(0, levels).levels, { ...levels }, 'no jump when pressed');
    assert.ok(loudness(swellMoment(1, levels)) > 3);
  }
  assert.ok(inKey(swellMoment(0, titleMoment(0).levels).chord) && inKey(swellMoment(1, titleMoment(0).levels).chord));
  const chords = new Set();
  for (let seconds = 0; seconds < 80; seconds += 1) {
    const moment = calmMoment(seconds);
    chords.add(moment.chord);
    assert.ok(loudness(moment) > 1 && loudness(moment) < 2.5);
  }
  assert.equal(chords.size, 4);
});

test('after the story the music goes on without a jump, for as long as the viewer stays', () => {
  const clock = createTitleClock('intro', 39);
  const { state } = clock;
  const now = () => (state.resting > 0 ? restMoment(state.time, state.resting) : titleMoment(state.time));
  const chords = new Set();
  let before = now();
  for (let i = 0; i < 60 * 180; i++) {
    clock.update(1 / 60, () => true, true);
    const moment = now();
    for (const part of Object.keys(moment.levels)) assert.ok(Math.abs(moment.levels[part] - before.levels[part]) < 0.03, `${part} jumps at ${i / 60} s`);
    if (state.resting > 60) {
      chords.add(moment.chord);
      assert.ok(loudness(moment) > 1 && loudness(moment) < 2.5);
    }
    before = moment;
  }
  assert.equal(chords.size, 4);
});

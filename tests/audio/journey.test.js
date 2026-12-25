import test from 'node:test';
import assert from 'node:assert/strict';
import { HOME_CHORDS, HOME_LEVELS, OUT_CHORDS, OUT_LEVELS, engineAt, journeyMoment } from '../../src/audio/journey-score.js';
import { frequency } from '../../src/audio/score.js';
import { ARRIVE, CATHEDRAL_CHORDS, TITLE_CHORDS } from '../../src/audio/title-score.js';
import { HOME_SECONDS, MOMENTS, OUT_SECONDS, PROGRAMS } from '../../src/journey/timeline.js';

const PARTS = ['pedal', 'organ', 'choir', 'glass'];
const { out, still, home } = MOMENTS;
/** Roughly how much there is to hear: every note that sounds, as loud as its part. */
const loud = (phase, time) => {
  const { chord, levels } = journeyMoment(phase, time);
  return PARTS.reduce((sum, part) => sum + chord[part].length * levels[part], 0);
};

test('chords and levels come in order, and every note can be heard and played', () => {
  for (const [chords, levels, seconds] of [[OUT_CHORDS, OUT_LEVELS, OUT_SECONDS], [HOME_CHORDS, HOME_LEVELS, HOME_SECONDS]]) {
    assert.equal(chords[0][0], 0);
    chords.slice(1).forEach(([time], i) => assert.ok(time > chords[i][0] && time < seconds, `chord at ${time}`));
    for (const [part, track] of Object.entries(levels)) track.slice(1).forEach(([time], i) => assert.ok(time > track[i][0] && time <= seconds, `${part} at ${time}`));
    for (const [time, chord] of chords) for (const note of PARTS.flatMap((part) => chord[part])) assert.ok(frequency(note) > 35 && frequency(note) < 2100, `${note} at ${time}`);
  }
});

test('nothing jumps in loudness, not even from one phase to the next', () => {
  for (const [phase, seconds] of [['out', OUT_SECONDS], ['home', HOME_SECONDS]]) {
    for (let time = 0.1; time < seconds; time += 0.1) {
      const [a, b] = [journeyMoment(phase, time - 0.1).levels, journeyMoment(phase, time).levels];
      for (const part of Object.keys(a)) assert.ok(b[part] >= 0 && b[part] <= 1.2 && Math.abs(a[part] - b[part]) < 0.05, `${part} at ${time.toFixed(1)}`);
    }
  }
  for (const part of PARTS) assert.ok(Math.abs(journeyMoment('out', OUT_SECONDS).levels[part] - journeyMoment('still', 0).levels[part]) < 0.01, part);
});

test('sparse on the way, almost silent in the dark, one swell as the wall opens', () => {
  const most = (from, to) => { let top = 0; for (let time = from; time <= to; time += 0.1) top = Math.max(top, loud('out', time)); return top; };
  assert.ok(most(5, out.firstStars) < 1.3);
  assert.ok(most(out.dark + 1, out.dark + 4) < 0.15);
  let peak = 0;
  for (let time = 0; time < OUT_SECONDS; time += 0.1) if (loud('out', time) > loud('out', peak)) peak = time;
  assert.ok(peak > out.opens + 2 && peak < out.open, `the height of it is at ${peak.toFixed(1)}`);
  assert.equal(loud('out', OUT_SECONDS), 0);
  assert.ok(loud('still', still.homeReturns - 1) === 0 && loud('still', still.homeIsBack + 5) > 0.3);
  assert.ok(journeyMoment('still', 100, 1).levels.glass > 4 * journeyMoment('still', 100, 0).levels.glass, 'home breathes');
});

test('one note stands for home: it is there when the ship leaves it, when it hangs in view, and when it returns', () => {
  const [homeNote] = TITLE_CHORDS[0][1].glass; // the title's first
  for (const [phase, time] of [['out', out.turnedAway], ['out', out.facesHome], ['still', still.homeIsBack], ['home', 2], ['home', HOME_SECONDS]]) assert.ok(journeyMoment(phase, time).chord.glass.includes(homeNote), `${phase} ${time}`);
  let before = homeNote;
  for (let time = out.reddens + 1; time < out.gone; time += 0.1) {
    const [note] = journeyMoment('out', time).chord.glass;
    assert.ok(note <= before, 'it sinks with home');
    before = note;
  }
  assert.ok(before < homeNote - 8);
  assert.ok(!journeyMoment('out', out.gone + 1).chord.glass.length);
});

test('the way home builds into the title and resolves only at sunrise', () => {
  const played = HOME_CHORDS.map(([, chord]) => chord);
  const from = played.indexOf(CATHEDRAL_CHORDS[0]);
  assert.deepEqual(played.slice(from, from + 4), CATHEDRAL_CHORDS);
  const [resolves] = HOME_CHORDS.find(([, chord]) => chord === ARRIVE);
  assert.ok(resolves >= home.sunrise && resolves < home.sunrise + 1);
  assert.equal(played.at(-1), TITLE_CHORDS[0][1], 'the end meets the beginning');
  const steps = [home.firstStars + 1, home.young + 4, home.today + 2, home.milkyWay + 2, home.sunrise + 3].map((time) => loud('home', time));
  assert.deepEqual(steps, [...steps].sort((a, b) => a - b), 'it only grows');
});

test('the still views of reduced motion have their notes too', () => {
  const heard = PROGRAMS.reduced.out.slice(1).map(({ from }) => journeyMoment('out', from).chord);
  assert.equal(heard.filter((chord) => PARTS.some((part) => part !== 'pedal' && chord[part].length)).length, 6, 'all but the dark');
});

test('the engine is silent from the first minutes of the past until the view over Earth is held', () => {
  assert.equal(engineAt('off', 0), 1);
  assert.equal(engineAt('out', 0), 1);
  for (const [phase, time] of [['out', 20], ['out', 95], ['still', 0], ['still', 999], ['home', 0], ['home', home.sunrise]]) assert.equal(engineAt(phase, time), 0);
  assert.equal(engineAt('home', HOME_SECONDS), 1);
});

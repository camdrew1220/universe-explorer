// Listens to the whole of Chapter 3 without a loudspeaker. Here the missing note is found: when my star lights, alone, out
// of silence, and nowhere earlier. Only the star ever sings it: once more, to end the song of the young ones. See “The song” in VOYAGE.md.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ANSWERS, CUES } from '../../src/voyage/sound/answers.js';
import { createConductor } from '../../src/voyage/sound/conductor.js';
import { HARMONY } from '../../src/voyage/sound/score.js';
import { HUM } from '../../src/voyage/story.js';
import { TUNING as T } from '../../src/voyage/tuning.js';
import { createGame } from '../../src/voyage/three/game.js';
import { memoryOf, MUSIC } from '../../src/voyage/three/music.js';
import { createPlayer } from '../../src/voyage/three/player.js';
import { TALES } from '../../src/voyage/three/tales.js';

const MISSING = 74;
const isD = (note) => Math.round(note) % 12 === MISSING % 12;
const PARTS = ['pedal', 'organ', 'choir', 'glass'];
const notesOf = (chord) => PARTS.flatMap((part) => chord[part]);

/** @param lets seconds of giving at which Space is let go for two seconds */
function listen({ start = null, seed = 1, lets = [] } = {}) {
  const game = createGame({ start });
  const bot = createPlayer(game);
  const conductor = createConductor({ seed, chapter: MUSIC });
  const heard = { struck: [], songs: [], chords: [], events: [], moods: new Set() };
  const open = [...lets];
  let rests = 0;
  let time = 0;
  while (!game.isFinished() && time < 3600) {
    const input = bot();
    if (open.length && game.state.end.held > open[0]) { open.shift(); rests = 2; }
    rests -= 1 / 30;
    game.step(1 / 30, rests > 0 ? { ...input, give: false } : input);
    time += 1 / 30;
    const happened = game.events.splice(0);
    const now = conductor.step(time, { state: game.state, happened, ready: game.isReady });
    heard.moods.add(conductor.mood);
    heard.chords.push([time, now.chord, now.pads]);
    for (const one of now.play) if (one.tool === 'song') heard.songs.push(one); else if (one.tool !== 'hush') heard.struck.push(one);
    heard.events.push(...happened.map((one) => ({ ...one, time })));
  }
  return { ...heard, when: (type) => heard.events.filter((one) => one.type === type).map((one) => one.time), game };
}
const whole = listen();
const halting = listen({ start: 'end', seed: 2, lets: [3, 30, 66, 72] }); // lets go four times, once in the silence
const both = [whole, halting];

test('the missing note sounds for the first time when my star lights, and only my star sings it', () => {
  for (const { struck, songs, chords, when } of both) {
    const [lights] = when('lights');
    assert.ok(lights);
    for (const { note, tool, at } of struck) assert.ok(note === undefined || Math.round(note) !== MISSING, `${tool} at ${at}`);
    for (const [time, chord] of chords) assert.ok(!notesOf(chord).includes(MISSING), `chord at ${time}`);
    const found = songs.filter(({ song }) => song.some(([note]) => Math.round(note) === MISSING));
    assert.equal(found.length, 2);
    assert.ok(found.every(({ manner, song }) => manner === 'lit' && song.length === 1));
    assert.ok(Math.abs(found[1].at - when('morning')[0]) < 0.1);
    assert.ok(Math.abs(found[0].at - lights) < 0.1);
    assert.ok(songs.every((one) => found.includes(one) || one.song.every(([note]) => HUM.some(([own]) => own === note))));
  }
});

test('before it there is silence, and it sounds alone', () => {
  for (const { struck, songs, chords, when } of both) {
    const [hush, lights, resolves] = ['hush', 'lights', 'resolves'].map((type) => when(type).at(-1));
    assert.ok(Math.abs(lights - hush - T.last.hush) < 0.1 && Math.abs(resolves - lights - T.last.alone) < 0.1);
    for (const { at, tool, level } of struck) assert.ok(!(at > hush + 0.2 && at < resolves - 0.05) || level === 0, `${tool} ${(at - lights).toFixed(1)} s from the star`);
    for (const [time, , pads] of chords) if (time > hush + 0.1 && time < resolves - 0.1) assert.ok(PARTS.every((part) => pads[part] === 0), `chord ${(time - lights).toFixed(1)}`);
    const alone = songs.filter(({ at, song }) => at < resolves && at + song.reduce((sum, [, seconds]) => sum + seconds, 0) > lights);
    assert.equal(alone.length, 1);
  }
});

test('the harmony comes home beneath it, and only then', () => {
  for (const { chords, when } of both) {
    const [resolves] = when('resolves');
    const at = (time) => chords.find(([one]) => one >= time);
    const [, home, pads] = at(resolves + 8);
    assert.ok(home.pedal.every(isD) && home.tones.includes(6) && pads.choir > 0.3 && pads.pedal > 0.3);
    for (const [time, chord, now] of chords) if (time < resolves && PARTS.some((part) => now[part] > 0.02)) assert.ok(!(isD(chord.pedal[0])), `home too early, at ${time.toFixed(1)}`);
  }
});

test('the eight notes come in order, each answered by a friend, however often I let go', () => {
  for (const { songs, events, when } of both) {
    const notes = events.filter(({ type }) => type === 'note');
    assert.deepEqual(notes.slice(0, 8).map(({ note }) => note), HUM.map(([note]) => note));
    const from = when('begins')[0];
    const answers = songs.filter(({ at, manner }) => manner === 'alive' && at > from && at < when('lights')[0]);
    assert.equal(answers.length, notes.length);
    assert.deepEqual(answers.slice(0, 8).map(({ like }) => like), MUSIC.answerers);
    for (const { pan } of answers) assert.ok(Math.abs(pan) <= 1);
  }
  assert.ok(halting.when('returns').length === 1 && whole.when('returns').length === 0);
});

test('every event and cue of Chapter 3 has its sound, and every number is sound', () => {
  const silent = ['line', 'lesson', 'learned', 'save', 'finished', 'place', 'entered', 'over', 'echoed', 'cue', 'grown', 'phase', 'rest', 'leave'];
  for (const { struck, events } of both) {
    for (const { type } of events) assert.ok(type in ANSWERS || silent.includes(type), type);
    for (const { cue } of events.filter(({ type }) => type === 'cue')) assert.ok(cue in CUES, cue);
    for (const one of struck) for (const value of [one.at, one.level, one.pan ?? 0, one.note ?? 0, one.rate ?? 1]) assert.ok(Number.isFinite(value), JSON.stringify(one));
  }
  for (const mood of ['crossing', 'first', 'silent']) assert.ok(whole.moods.has(mood) && HARMONY[mood], mood);
  for (const mood of ['memory', 'giving', 'after', 'seed']) assert.ok(whole.moods.has(mood), mood);
});

test('the music of each scene and of the end never jumps, and no scene holds a D', () => {
  for (const [id, { seconds }] of Object.entries(TALES)) {
    let before = null;
    for (let t = 0; t < seconds; t += 1 / 60) {
      const { pads, chord } = memoryOf(id, t);
      assert.ok(!notesOf(chord).some(isD), `${id} at ${t.toFixed(1)}`);
      for (const part of PARTS) assert.ok(pads[part] >= 0 && pads[part] <= 1 && (!before || Math.abs(pads[part] - before[part]) < 0.12), `${id}: ${part} at ${t.toFixed(2)}`);
      before = pads;
    }
  }
  const lights = whole.when('lights')[0];
  let before = null;
  for (const [time, , pads] of whole.chords) if (time > lights) { for (const part of PARTS) assert.ok(!before || Math.abs(pads[part] - before[part]) < 0.1, `${part} ${(time - lights).toFixed(1)} s after the star`); before = pads; }
});

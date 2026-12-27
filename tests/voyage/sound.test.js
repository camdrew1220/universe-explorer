// Listens to the whole chapter without a loudspeaker: every note, chord and level.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createAutoplay } from '../../src/voyage/autoplay.js';
import { createGame } from '../../src/voyage/rules/game.js';
import { ECHOES } from '../../src/voyage/rules/echoes.js';
import { ANSWERS, CUES, tuned } from '../../src/voyage/sound/answers.js';
import { SONG_SECONDS, createConductor, panOf } from '../../src/voyage/sound/conductor.js';
import { makeSamples } from '../../src/voyage/sound/samples.js';
import { CYCLE, END_FROM, END_SONG, HARMONY, SINGS, SLOW_SONG, STEPS, cueAt, endMoment, levelsOf, memoryMoment } from '../../src/voyage/sound/score.js';
import { HUM } from '../../src/voyage/story.js';
import { TUNING as T } from '../../src/voyage/tuning.js';

const MISSING = 74; // see VOYAGE.md
const isD = (note) => Math.round(note) % 12 === MISSING % 12;
const PARTS = ['pedal', 'organ', 'choir', 'glass'];
const notesOf = (chord) => PARTS.flatMap((part) => chord[part]);
const D_MAJOR = [1, 2, 4, 6, 7, 9, 11];

/** Plays a whole chapter and keeps all that was heard. */
function listen(order, seed = 11) {
  const game = createGame();
  const bot = createAutoplay(game, { order });
  const conductor = createConductor({ seed });
  const heard = { struck: [], songs: [], hushed: [], chords: [], levels: [], events: [], moods: new Set() };
  const step = (dt, happened) => {
    const time = heard.time = (heard.time ?? 0) + dt;
    const now = conductor.step(time, { state: game.state, happened, ready: game.isReady });
    heard.moods.add(conductor.mood);
    heard.chords.push([time, now.chord, now.pads]);
    for (const one of now.play) {
      if (one.tool === 'song') heard.songs.push(one);
      else if (one.tool === 'hush') heard.hushed.push(one.at);
      else heard.struck.push(one);
    }
    for (const event of happened) heard.events.push({ ...event, time });
  };
  while (!game.isOver() && game.state.time < 3600) { game.step(1 / 30, bot()); step(1 / 30, game.events.splice(0)); }
  for (let i = 0; i < 30 * 30; i++) step(1 / 30, []);
  return heard;
}
const chapters = [['ring', 'storm', 'moon'], ['moon', 'storm', 'ring'], ['storm', 'moon', 'ring']].map((order, i) => listen(order, i + 1));

test('the song is never finished: its last note is never played, by anything', () => {
  assert.equal(HUM.length, 8);
  assert.ok(!HUM.some(([note]) => note >= MISSING));
  for (const { struck, songs, chords } of chapters) {
    for (const { note, tool } of struck) assert.ok(note === undefined || Math.round(note) !== MISSING, tool);
    for (const { song } of songs) assert.deepEqual(song.map(([note]) => note), SLOW_SONG);
    for (const [time, chord] of chords) assert.ok(!notesOf(chord).includes(MISSING), `chord at ${time}`);
  }
});

test('while a lost ship sings, and for some seconds after, there is no other D of any height', () => {
  for (const { struck, songs, chords, hushed } of chapters) {
    for (const { at, song } of songs) {
      const long = song.reduce((sum, [, seconds]) => sum + seconds, 0);
      const cut = hushed.find((time) => time > at && time < at + long);
      if (cut !== undefined) continue;
      // In my own ship's song at the end the harmony still moves; what counts is its last note.
      const from = long > SONG_SECONDS + 1 ? at + long - song.at(-1)[1] : at;
      const until = at + long + 5;
      for (const [time, chord, pads] of chords) if (time > from && time < until && PARTS.some((part) => pads[part] > 0.02)) assert.ok(!notesOf(chord).some(isD), `chord at ${(time - at).toFixed(1)} s of the song`);
      for (const { note, at: when, tool } of struck) if (when > from && when < until && note !== undefined) assert.ok(!isD(note), `${tool} at ${(when - at).toFixed(1)}`);
    }
  }
});

test('no answer to anything I do is ever a D', () => {
  for (const chord of [...Object.values(HARMONY).flat(), { tones: [] }]) {
    for (const [name, make] of [...Object.entries(ANSWERS), ...Object.entries(CUES)]) {
      const ways = [{}, { on: true }, { big: true }, { first: true }, { step: 1 }, { force: 1 }, { hit: true }, ...['blaze', 'dark', 'fly'].map((phase) => ({ phase })),
        ...['shelter', 'blossom', 'lamp', 'garden', 'seed', 'lost', 'star'].map((kind) => ({ kind, id: 'moon-hidden' })), ...Array.from({ length: 9 }, (_, i) => ({ i, run: i }))];
      for (const way of ways) {
        for (const one of make({ step: 1, force: 0.5, ...way }, { tones: chord.tones })) {
          assert.ok(one.note === undefined || !isD(one.note), `${name} ${JSON.stringify(way)}`);
          assert.ok(one.level > 0 && one.level <= 1, `${name} ${one.level}`);
        }
      }
    }
  }
  assert.deepEqual(tuned([57, 64, 69], [9, 1, 4]), [57, 64, 69]);
  const bent = tuned([57, 64, 69, 73], [7, 11, 2]);
  assert.ok(bent.every((note, i) => [7, 11].includes(note % 12) && (!i || note > bent[i - 1])));
});

test('the music hides the song: every place harmonizes its eight notes, waits, and never comes home', () => {
  assert.equal(STEPS.length, 9);
  assert.ok(STEPS.at(-1) >= 8, 'a breath where the last note should be');
  for (const [name, chords] of Object.entries(HARMONY)) {
    assert.equal(chords.length, STEPS.length, name);
    chords.forEach((chord, i) => {
      assert.equal(chord.song, SLOW_SONG[i] ?? null, name);
      if (chord.song) assert.equal(chord.choir.at(-1), chord.song, `${name} ${i}: the choir's top voice sings it`);
      for (const note of notesOf(chord)) assert.ok(D_MAJOR.includes(note % 12), `${name} ${i}: ${note}`);
      if (i >= 7) assert.ok(!notesOf(chord).some(isD), `${name}: a D after the last note`);
    });
    assert.ok(!isD(chords[0].pedal[0]), `${name} begins again somewhere else`);
  }
});

test('it starts thin and grows with the ship: each part brings its own players', () => {
  const at = (grown, light = 1) => levelsOf({ mood: 'open', light, grown: { roots: 0, leaves: 0, shield: 0, blossoms: 0, ...grown } });
  const { players, pads } = at({});
  assert.ok(players.bell > 0.5 && ['bass', 'harp', 'strings', 'high', 'own'].every((part) => players[part] === 0));
  for (const [part, player] of [['roots', 'bass'], ['leaves', 'harp'], ['shield', 'strings'], ['blossoms', 'high']]) {
    assert.ok(at({ [part]: 1 }).players[player] > 0.4, part);
    assert.ok(at({ [part]: 3 }).players[player] > at({ [part]: 1 }).players[player], part);
  }
  const whole = at({ roots: 2, leaves: 2, shield: 2, blossoms: 2 });
  assert.ok(whole.pads.choir > 3 * pads.choir && whole.pads.organ > 3 * pads.organ);
  // In a real chapter too: far more is played in the last third than in the first.
  for (const { struck, events } of chapters) {
    const born = events.find(({ type }) => type === 'hatch').time;
    const star = events.find(({ type, id }) => type === 'wake' && id === 'star').time;
    const count = (from, to) => struck.filter(({ music, at: when }) => music && when > from && when < to).length / (to - from);
    assert.ok(count(star - 60, star) > 4 * count(born, born + 40));
  }
});

test('as the light fades the music falls silent part by part, the lowest note last', () => {
  const grown = { roots: 1, leaves: 1, shield: 1, blossoms: 1 };
  const at = (light) => levelsOf({ grown, mood: 'open', light });
  const quiet = (light) => Object.entries({ ...at(light).players, ...at(light).pads }).filter(([part, level]) => !['quick', 'vowel', 'open'].includes(part) && level === 0).map(([part]) => part);
  assert.ok(!quiet(1).includes('high') && quiet(0.4).includes('high') && !quiet(0.4).includes('harp'));
  assert.ok(quiet(0.3).includes('harp') && !quiet(0.3).includes('strings'));
  assert.ok(quiet(0.25).includes('strings') && !quiet(0.25).includes('bass'));
  assert.ok(quiet(0.03).includes('bell') && !quiet(0.03).includes('pedal'));
  // And a rest that goes on too long is too quiet.
  const rest = (still) => levelsOf({ grown, mood: 'rest', light: 1, quiet: still });
  assert.ok(rest(1).pads.choir < rest(0).pads.choir * 0.3 && rest(1).players.harp < rest(0).players.harp * 0.3);
});

test('in its memory each lost ship sings the song to its end, and the garden never does', () => {
  for (const [id, cue] of Object.entries(SINGS)) {
    const starts = cueAt(id, cue);
    assert.ok(Number.isFinite(starts), `${id} has the cue ${cue}`);
    assert.ok(starts + SONG_SECONDS < ECHOES[id].seconds, id);
  }
  for (const { songs, events } of chapters) {
    assert.equal(songs.filter(({ manner }) => manner === 'alive').length, 2);
    for (const manner of ['star', 'mine']) assert.equal(songs.filter((one) => one.manner === manner).length, 1, manner);
    const blaze = events.find(({ type, phase }) => type === 'phase' && phase === 'blaze').time;
    const { at } = songs.find(({ manner }) => manner === 'star');
    assert.ok(Math.abs(at - blaze - T.star.song) < 0.1 && T.star.song + SONG_SECONDS < T.star.blaze);
  }
});

test('at the very end my ship flies off just after its last note begins, and does not wait long', () => {
  const flies = T.star.dark + T.star.end;
  const last = END_FROM + END_SONG.slice(0, -1).reduce((sum, [, seconds]) => sum + seconds, 0);
  assert.ok(flies - last >= 0 && flies - last < 2, `${flies - last} s after it`);
  assert.ok(Math.abs(flies - T.star.eyes[1] - 5) < 1, 'the galaxy is wholly out for about 5 seconds');
});

test('scenes are scored by their cues, and levels never jump or run over', () => {
  for (const [id, { seconds }] of Object.entries(ECHOES)) {
    let before = null;
    for (let t = -2; t < seconds + 4; t += 1 / 60) {
      const { pads, players } = memoryMoment(id, t);
      for (const [part, level] of Object.entries({ ...pads, ...players })) assert.ok(part === 'quick' || (level >= 0 && level <= 1), `${id} ${part} ${level}`);
      if (before) for (const part of PARTS) assert.ok(Math.abs(pads[part] - before[part]) < 0.12, `${id}: ${part} jumps at ${t.toFixed(2)}`);
      before = pads;
    }
  }
  for (const moment of [endMoment(0), endMoment(200)]) assert.ok(PARTS.every((part) => moment.pads[part] < 0.01), 'silence before and after the end');
});

test('every event of a chapter that can be heard is heard, and all numbers are sound', () => {
  const silent = ['line', 'lesson', 'learned', 'save', 'finished', 'place', 'entered', 'over', 'echoed', 'cue', 'grown', 'phase', 'rest', 'leave'];
  for (const { struck, events, moods } of chapters) {
    const kinds = new Set(events.map(({ type }) => type));
    for (const type of kinds) assert.ok(type in ANSWERS || silent.includes(type), type);
    for (const { cue } of events.filter(({ type }) => type === 'cue')) assert.ok(cue in CUES || cue in ANSWERS, cue);
    for (const one of struck) for (const value of [one.at, one.level, one.pan ?? 0, one.note ?? 0, one.rate ?? 1]) assert.ok(Number.isFinite(value), JSON.stringify(one));
    for (const mood of ['husk', 'open', 'ring', 'storm', 'moon', 'star', 'rest', 'memory', 'grow', 'blaze', 'end']) assert.ok(moods.has(mood), mood);
  }
  assert.equal(CYCLE, STEPS.reduce((a, b) => a + b));
});

test('what is on the right is heard on the right', () => {
  const ship = { position: { x: 0, y: 0, z: 0 }, yaw: 0 }; // looks along -Z
  assert.ok(panOf(ship, { x: 100, y: 0, z: 0 }) > 0.5);
  assert.ok(panOf({ ...ship, yaw: Math.PI }, { x: 100, y: 0, z: 0 }) < -0.5);
  assert.ok(Math.abs(panOf(ship, { x: 0, y: 0, z: -100 })) < 1e-9);
  assert.ok(panOf({ ...ship, yaw: Math.PI / 2 }, { x: 0, y: 0, z: -100 }) > 0.5, 'after a turn to the left');
});

test('every instrument is in tune and dies away', () => {
  const { tools, loops } = makeSamples();
  for (const [name, list] of Object.entries(tools)) {
    for (const { data } of list) {
      assert.ok(data.every(Number.isFinite), name);
      assert.ok(data.reduce((most, value) => Math.max(most, Math.abs(value)), 0) <= 1.0001, name);
      assert.ok(Math.abs(data.at(-1)) < 1e-3, `${name} ends in silence`);
    }
  }
  for (const data of Object.values(loops)) assert.ok(data.every((value) => Math.abs(value) <= 1));
});

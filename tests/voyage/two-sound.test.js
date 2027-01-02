// Listens to the whole of Chapter 2 without a loudspeaker. The rule of the missing note holds here too.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createAutoplay } from '../../src/voyage/autoplay.js';
import { ANSWERS, CUES } from '../../src/voyage/sound/answers.js';
import { createConductor, SONG_SECONDS } from '../../src/voyage/sound/conductor.js';
import { HARMONY, SLOW_SONG } from '../../src/voyage/sound/score.js';
import { HUM, MEMORIES } from '../../src/voyage/story.js';
import { COURSE } from '../../src/voyage/two/course.js';
import { createGame } from '../../src/voyage/two/game.js';
import { HUMS, memoryOf, MUSIC } from '../../src/voyage/two/music.js';
import { recallOf, TRACED, TRACES } from '../../src/voyage/two/band.js';
import { beforeOf, TALES } from '../../src/voyage/two/tales.js';

const MISSING = 74; // see VOYAGE.md
const isD = (note) => Math.round(note) % 12 === MISSING % 12;
const PARTS = ['pedal', 'organ', 'choir', 'glass'];
const notesOf = (chord) => PARTS.flatMap((part) => chord[part]);

function listen(order, seed) {
  const game = createGame();
  const bot = createAutoplay(game, { course: COURSE, order });
  const conductor = createConductor({ seed, chapter: MUSIC });
  const heard = { struck: [], songs: [], hushed: [], chords: [], events: [], moods: new Set() };
  let time = 0;
  const step = (dt, happened) => {
    time += dt;
    const now = conductor.step(time, { state: game.state, happened, ready: game.isReady });
    heard.moods.add(conductor.mood);
    heard.chords.push([time, now.chord, now.pads]);
    for (const one of now.play) {
      if (one.tool === 'song') heard.songs.push(one);
      else if (one.tool === 'hush') heard.hushed.push(one.at);
      else heard.struck.push(one);
    }
    heard.events.push(...happened);
  };
  while (!game.isOver() && game.state.time < 3600) { game.step(1 / 30, bot()); step(1 / 30, game.events.splice(0)); }
  for (let i = 0; i < 900; i++) step(1 / 30, []);
  return heard;
}
const chapters = [listen(['nursery', 'twins', 'slow'], 1), listen(['slow', 'twins', 'nursery'], 2)];

test('in Chapter 2 the last note of the song is never played either', () => {
  for (const { struck, songs, chords } of chapters) {
    for (const { note, tool } of struck) assert.ok(note === undefined || Math.round(note) !== MISSING, tool);
    for (const { song } of songs) for (const [note] of song) assert.ok(Math.round(note) !== MISSING && [...SLOW_SONG, ...HUM.map(([one]) => one)].includes(note), `${note}`);
    for (const [time, chord] of chords) assert.ok(!notesOf(chord).includes(MISSING), `chord at ${time}`);
  }
});

test('while a ship of Chapter 2 hums, and for some seconds after, there is no other D', () => {
  for (const { struck, songs, chords, hushed } of chapters) {
    assert.ok(songs.length > 6);
    for (const { at, song } of songs) {
      const long = song.reduce((sum, [, seconds]) => sum + seconds, 0);
      if (hushed.some((time) => time > at && time < at + long)) continue;
      // In my own ship's song at the end the harmony still moves; what counts is its last note.
      const from = long > SONG_SECONDS + 1 ? at + long - song.at(-1)[1] : at;
      const until = at + long + 5;
      for (const [time, chord, pads] of chords) if (time > from && time < until && PARTS.some((part) => pads[part] > 0.02)) assert.ok(!notesOf(chord).some(isD), `chord at ${(time - at).toFixed(1)} s of the song`);
      for (const { note, at: when, tool } of struck) if (when > from && when < until && note !== undefined) assert.ok(!isD(note), `${tool} at ${(when - at).toFixed(1)}`);
    }
  }
});

test('every ship hums in its own way, and is heard in its own scene', () => {
  assert.equal(new Set(Object.values(HUMS)).size, Object.keys(HUMS).length);
  for (const { songs } of chapters) for (const manner of Object.values(HUMS)) assert.ok(songs.some((one) => JSON.stringify(one).includes(`"${manner}"`)), manner);
});

test('every event and cue of Chapter 2 has its sound, and every number is sound', () => {
  const silent = ['line', 'lesson', 'learned', 'save', 'finished', 'place', 'entered', 'over', 'echoed', 'cue', 'grown', 'phase', 'rest', 'leave'];
  for (const { struck, events, moods } of chapters) {
    for (const { type } of events) assert.ok(type in ANSWERS || silent.includes(type), type);
    for (const { cue } of events.filter(({ type }) => type === 'cue')) assert.ok(cue in CUES || cue in ANSWERS, cue);
    for (const one of struck) for (const value of [one.at, one.level, one.pan ?? 0, one.note ?? 0, one.rate ?? 1]) assert.ok(Number.isFinite(value), JSON.stringify(one));
    for (const mood of ['shore', 'nursery', 'twins', 'slow', 'stay', 'center']) assert.ok(moods.has(mood) && HARMONY[mood], mood);
  }
});

test('the music of each scene never jumps, and holds no D', () => {
  for (const [id, { seconds }] of Object.entries(TALES)) {
    let before = null;
    for (let t = 0; t < seconds; t += 1 / 60) {
      const { pads, chord } = memoryOf(id, t);
      assert.ok(!notesOf(chord).some(isD), `${id} at ${t.toFixed(1)}`);
      for (const part of PARTS) assert.ok(pads[part] >= 0 && pads[part] <= 1 && (!before || Math.abs(pads[part] - before[part]) < 0.12), `${id}: ${part} at ${t.toFixed(2)}`);
      before = pads;
    }
    assert.ok(beforeOf(TALES[id]) >= 0);
  }
});

test('each returning ship brings its trace into its own scene, and all of them come together at the center', () => {
  const heardIn = (id) => new Set(TRACED[id].map(([who]) => who).filter((who) => typeof who === 'string'));
  assert.deepEqual([...heardIn('nursery-star')].sort(), ['small', 'turned']);
  assert.ok(heardIn('twins-memory').has('twins') && heardIn('slow-ship').has('know') && heardIn('stay-ship').has('stayed'));
  for (const who of ['held', 'turned', 'small', 'know', 'stayed', 'slept', 'twins']) assert.ok(heardIn('center-heart').has(who), who);
  for (const [id, figures] of Object.entries(TRACED)) for (const [who, track] of figures) {
    assert.ok(typeof who === 'function' || who in TRACES, `${id}: ${who}`);
    assert.equal(track.at(-1)[1], 0, `${id}: ${who} ends`);
    for (let i = 1; i < track.length; i++) assert.ok(track[i][0] > track[i - 1][0], `${id}: ${who} at ${track[i][0]}`);
  }
});

test('whoever I point at on the Memories page is heard, and never with a D', () => {
  for (const [id, { becomes }] of Object.entries({ ...MEMORIES.ships, all: {} })) for (const who of [id, becomes].filter(Boolean)) {
    const { chord, notes, song } = recallOf(who);
    assert.ok(notes.length > 3, who);
    assert.ok(![...notesOf(chord), ...notes.flatMap(({ note }) => (note === undefined ? [] : [note]))].some(isD), who);
    assert.equal(song === null, who === 'slept' || who === 'first'); // they never learned it
    if (song) assert.ok(song.song.every(([note]) => Math.round(note) !== MISSING), who);
  }
});

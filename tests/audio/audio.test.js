import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { createAtlas } from '../../src/core/atlas.js';
import { currentPlace, galacticPlace } from '../../src/core/navigation.js';
import { depthInto, cathedralMoment, REGION_CHORD_SECONDS } from '../../src/audio/region.js';
import { CATHEDRAL_CHORDS } from '../../src/audio/title-score.js';
import { moveKm } from '../../src/core/frames.js';
import { bestSpot } from '../../src/flight/arrival.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';
import { FADE_SECONDS, MOODS, createScore, frequency, moodAmongStars, moodFor, scaleNote } from '../../src/audio/score.js';
import { engineEffort } from '../../src/audio/ship.js';

/** Repeatable random numbers (mulberry32). */
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

test('every note stays in its scale and in a comfortable range', () => {
  for (const [name, mood] of Object.entries(MOODS)) {
    const score = createScore(seeded(7));
    for (let i = 0; i < 60; i++) {
      const { seconds, notes, bells } = score.next(mood);
      if (!mood.sparse) assert.ok(seconds >= 16 * (mood.slow ?? 1) && seconds <= 24 * (mood.slow ?? 1));
      for (const note of [...notes, ...bells.map((bell) => bell.note)]) {
        assert.ok(mood.scale.includes((((note - mood.root) % 12) + 12) % 12), `${name}: ${note} is out of key`);
        assert.ok(frequency(note) > 50 && frequency(note) < 2100, `${name}: ${frequency(note)} Hz`);
      }
      assert.ok(bells.every(({ after }) => after > 0 && after < seconds));
    }
  }
});

test('notes and scales', () => {
  assert.equal(frequency(69), 440);
  assert.equal(scaleNote(MOODS.earth, 7), MOODS.earth.root + 12);
  assert.equal(scaleNote(MOODS.earth, -7), MOODS.earth.root - 12);
});

test('every planet has its own mood, and open space has another', () => {
  const { bodies } = createSolarSystem(new Date('2026-12-22T19:00:00Z'));
  for (const { id, kind, radiusKm } of bodies) {
    if (kind !== 'moon') assert.equal(moodFor(id, 1000, radiusKm), MOODS[id], id);
  }
  assert.equal(moodFor('earth', 1e8, 6378), MOODS.deep);
});

test('engine effort rises with speed and stays between 0 and 1', () => {
  const efforts = [0, 0.05, 8, 192, 299792.458, 299792458].map(engineEffort);
  assert.equal(efforts[0], 0);
  for (let i = 1; i < efforts.length; i++) assert.ok(efforts[i] > efforts[i - 1]);
  assert.ok(efforts.at(-1) <= 1);
});

test('the music fits the place, all across the galaxy', () => {
  const atlas = createAtlas(createSolarSystem(new Date('2026-12-23T19:00:00Z')), PLACES.map((place) => ({ ...place, drawn: true })));
  const at = (position) => moodAmongStars(currentPlace({ position }, atlas), galacticPlace(position).centerLy);
  const visit = (id) => at(bestSpot(atlas.get('earth').position, atlas.get(id), atlas));
  assert.deepEqual(['vega', 'alpha-centauri-a', 'betelgeuse', 'orion-nebula', 'crab-nebula', 'pleiades', 'sagittarius-a', 'cathedral', 'milky-way'].map(visit),
    ['blue-star', 'sun-like', 'red-star', 'nebula', 'wreck', 'cluster', 'center', 'cathedral', 'galaxy']);
  assert.equal(at(moveKm(atlas.get('vega').position, { x: 1, y: 0, z: 0 }, 5e13)), 'between');
  assert.equal(at({ x: 300, y: 0, z: 0, frame: 'galaxy' }), 'center');
  for (const place of atlas.places) assert.ok(MOODS[visit(place.id)] || visit(place.id) === 'cathedral', place.id);
});

test('the Cathedral echoes the title, louder toward its middle, and never jumps', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map((turn) => cathedralMoment((turn + 0.5) * REGION_CHORD_SECONDS, 0.5).chord), [0, 1, 2, 3, 0].map((i) => CATHEDRAL_CHORDS[i]));
  assert.deepEqual([depthInto(400, 100), depthInto(300, 100), depthInto(0, 100)], [0, 0, 1]);
  for (const part of ['pedal', 'organ', 'choir', 'glass']) assert.equal(cathedralMoment(0, 1).levels[part], 0);
  assert.ok(cathedralMoment(30, 1).levels.choir > cathedralMoment(30, 0).levels.choir * 1.3);
  for (let i = 1; i < 1200; i++) {
    const [a, b] = [cathedralMoment((i - 1) / 10, 0.7).levels, cathedralMoment(i / 10, 0.7).levels];
    for (const part of Object.keys(a)) assert.ok(b[part] <= 1 && b[part] >= 0 && Math.abs(a[part] - b[part]) < 0.03, `${part} at ${i / 10}`);
  }
});

test('each Imagined galaxy has its own music, and between galaxies there is next to none', () => {
  const atlas = createAtlas(createSolarSystem(new Date('2026-12-24T19:00:00Z')), [...PLACES, ...UNIVERSE_PLACES].map((place) => ({ ...place, drawn: true })));
  const at = (position) => moodAmongStars(currentPlace({ position }, atlas), galacticPlace(position).centerLy);
  const visit = (id) => at(bestSpot(atlas.get('earth').position, atlas.get(id), atlas));
  assert.deepEqual(['tempest', 'duel', 'hearth', 'domes', 'pale-drifter', 'beneath-the-bell', 'andromeda', 'milky-way'].map(visit),
    ['tempest', 'duel', 'hearth', 'hearth', 'drifter', 'drifter', 'galaxy', 'galaxy']);
  assert.equal(at({ x: 0.4, y: 0.4, z: 0, frame: 'universe' }), 'void');
  for (const place of atlas.places) assert.ok(MOODS[visit(place.id)] || visit(place.id) === 'cathedral', place.id);
  assert.equal(moodAmongStars({ body: { id: 'edge', group: 'edge', kind: 'region' }, near: true }, 4.6e10), 'edge');
});

test('single notes come with silence between them and never clearly repeat', () => {
  for (const [mood, longestSilence] of [[MOODS.void, 11], [MOODS.edge, 20]]) {
    const score = createScore(seeded(3));
    const phrases = Array.from({ length: 200 }, () => score.next(mood));
    const all = phrases.flatMap(({ notes }) => notes);
    for (let i = 3; i < all.length; i++) assert.ok(!all.slice(i - 3, i).includes(all[i]), `note ${i} came back too soon`);
    for (const { seconds, notes, starts, holds } of phrases) {
      const silence = seconds - FADE_SECONDS - Math.max(...notes.map((_, i) => starts[i] + holds[i]));
      assert.ok(silence >= mood.sparse.silence[0] - 1e-9 && silence <= longestSilence);
      assert.ok(notes.length <= mood.sparse.notes[1]);
    }
    const tunes = new Set(all.map((_, i) => all.slice(i, i + 6).join()));
    assert.ok(tunes.size > all.length * 0.97, 'a run of six notes hardly ever comes twice');
  }
});

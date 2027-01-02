// Chapter 2 without a screen: played to its end in every order, badly, blindly and in pieces; its saves;
// how sailing, the pull of stars and slow time behave; and the promises its scenes must keep.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { distance, dot, normalize, sub, vec } from '../../src/core/vec3.js';
import { createAutoplay } from '../../src/voyage/autoplay.js';
import { cameraAt, ECHOES, shipAt } from '../../src/voyage/rules/echoes.js';
import { createRandom, facing } from '../../src/voyage/rules/math.js';
import { createReplay } from '../../src/voyage/replay.js';
import { createSaves } from '../../src/voyage/saves.js';
import { LESSONS, LINES, NAMES, VOICES } from '../../src/voyage/story.js';
import { TUNING as T } from '../../src/voyage/tuning.js';
import { COURSE } from '../../src/voyage/two/course.js';
import { createGame, placeMine } from '../../src/voyage/two/game.js';
import { ARC, CENTERS, NEST, OPEN, PLACES, placeOf, SLOW, standsAt, STARTS, THINGS, TWINS } from '../../src/voyage/two/map.js';
import { AWAY } from '../../src/voyage/two/path.js';
import { sail, starsOf, freshSail } from '../../src/voyage/two/sail.js';
import { beforeOf, COMES, glowAt, HERE, namesOf, partOf, pouredAt, sizeAt, sunAt, TALES, turnsAt } from '../../src/voyage/two/tales.js';

const ORDERS = [
  ['nursery', 'twins', 'slow'], ['nursery', 'slow', 'twins'], ['twins', 'nursery', 'slow'],
  ['twins', 'slow', 'nursery'], ['slow', 'nursery', 'twins'], ['slow', 'twins', 'nursery'],
];
const HOUR = 3600;
const NOTHING = { steerX: 0, steerY: 0 };
const copy = (value) => JSON.parse(JSON.stringify(value));

function play(game, options, until = () => false) {
  const bot = createAutoplay(game, { course: COURSE, ...options });
  const happened = [];
  while (!game.isOver() && game.state.time < HOUR && !until(game)) {
    game.step(1 / 30, bot());
    happened.push(...game.events.splice(0).map((event) => ({ ...event, time: game.state.time })));
    if (!Number.isFinite(game.state.light + game.state.ship.position.x)) assert.fail('the ship is nowhere');
  }
  return happened;
}
const of = (happened, type) => happened.filter((event) => event.type === type);

for (const order of ORDERS) {
  test(`Chapter 2 can be finished: ${order.join(', ')}`, () => {
    const game = createGame();
    const happened = play(game, { order });
    assert.ok(game.isOver());
    assert.deepEqual(of(happened, 'finished').map(({ place }) => place).filter((id) => id !== 'shore'), [...order, 'stay', 'center']);
    // Every line of the poem once, and every scene.
    const lines = of(happened, 'line').map(({ id }) => id);
    assert.deepEqual([...lines].sort(), ['are', 'leave', 'nursery', 'shore', 'slow', 'stay', 'twins']);
    assert.deepEqual([...new Set(of(happened, 'echo').map(({ id }) => id))].sort(), Object.keys(TALES).sort());
    assert.equal(lines.at(-1), 'leave');
    // The last ship gives me all it saved: I am fully grown.
    assert.ok(Object.values(game.state.grown).every((level) => level === T.growth.most));
    assert.ok(!of(happened, 'dormant').length, 'steady flying never runs out of light');
  });
}

test('a clumsy player gets to the end of Chapter 2 too', () => {
  for (const order of [ORDERS[1], ORDERS[4]]) {
    const game = createGame({ before: { grown: { roots: 1, leaves: 1, shield: 1, blossoms: 1 }, seen: {} } });
    play(game, { order, skill: 0.5, strengthen: null });
    assert.ok(game.isOver(), order.join());
  }
});

test('nothing done at random can spoil Chapter 2', () => {
  for (let run = 0; run < 2; run++) {
    const game = createGame({ seed: run });
    const random = createRandom(40 + run);
    let input = {};
    for (let i = 0; i < 30 * 180; i++) {
      if (i % 13 === 0) input = { steerX: random() * 2 - 1, steerY: random() * 2 - 1, thrust: random() < 0.7, brake: random() < 0.15, give: random() < 0.5, burst: random() < 0.3, pulse: random() < 0.3 };
      game.step(1 / 30, input);
    }
    game.events.length = 0;
    play(game, { order: ORDERS[run + 2] });
    assert.ok(game.isOver(), `run ${run}`);
  }
});

test('Chapter 2 can be left and taken up again, also in the middle of a scene', () => {
  const order = ORDERS[3];
  const moments = [['wake', 'shore-shelter'], ['echo', 'twins-memory'], ['echo', 'slow-ship'], ['echo', 'slow-after'], ['echo', 'nursery-star'], ['echo', 'stay-ship'], ['echo', 'center-heart'], ['phase', 'leaving']];
  let game = createGame();
  for (const [type, id] of moments) {
    const bot = createAutoplay(game, { course: COURSE, order });
    let seen = false;
    let time = 0;
    while (!seen && time < 900) {
      game.step(1 / 30, bot());
      time += 1 / 30;
      seen = game.events.splice(0).some((event) => event.type === type && [event.id, event.phase].includes(id));
    }
    assert.ok(seen, `${type} ${id}`);
    for (let i = 0; i < 60; i++) game.step(1 / 30, NOTHING);
    game = createGame({ save: copy(game.save()) });
  }
  play(game, { order });
  assert.ok(game.isOver());
});

test('the stars that went out stay out, in every later visit', () => {
  const game = createGame({ start: 'slow' });
  assert.equal(game.state.gone, 0);
  play(game, { order: ['slow', 'nursery', 'twins'] }, ({ state }) => state.sawGone && !state.echo);
  assert.equal(game.state.gone, 1);
  assert.equal(createGame({ save: copy(game.save()) }).state.gone, 1);
});

test('each place of Chapter 2 can be started directly, and played on from there', () => {
  assert.deepEqual(Object.keys(STARTS), ['shore', ...PLACES]);
  for (const start of ['stay', 'center']) {
    const game = createGame({ start });
    play(game, { order: ORDERS[0] });
    assert.ok(game.isOver(), start);
  }
  for (const start of OPEN) {
    const game = createGame({ start });
    const [first] = of(play(game, { order: [start, ...OPEN.filter((id) => id !== start)] }, ({ state }) => state.done[start]), 'finished').filter(({ place }) => place !== 'shore');
    assert.equal(first.place, start);
    assert.ok(first.time < 200, `${start} takes ${first.time} s`);
  }
});

test('nobody reaches the last two places before their time', () => {
  for (const [id, start] of [['stay', 'slow'], ['center', 'stay']]) {
    const game = createGame({ start });
    const { state } = game;
    let closest = Infinity;
    for (let i = 0; i < 30 * 40; i++) {
      const way = Math.atan2(-(CENTERS[id].x - state.ship.position.x), -(CENTERS[id].z - state.ship.position.z));
      state.ship.yaw = way;
      state.light = 60;
      game.step(1 / 30, { thrust: true, steerX: 0, steerY: 0 });
      if (state.echo) break;
      closest = Math.min(closest, distance(state.ship.position, CENTERS[id]));
    }
    assert.ok(closest > 470, `${id}: ${closest.toFixed(0)} m`);
  }
});

// The ship I bring ----------------------------------------------------------------------------------

test('my ship comes as I grew it, or well grown, and old saves of Chapter 1 still count', () => {
  const grown = { roots: 3, leaves: 1, shield: 2, blossoms: 1 };
  assert.deepEqual({ ...createGame({ before: { grown, seen: {} } }).state.grown }, grown);
  assert.ok(Object.values(createGame().state.grown).every((level) => level >= 2));
  // A save as Chapter 1 wrote it before there was a second chapter.
  const kept = new Map();
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
  const things = { 'ring-lost': { awake: true }, 'storm-lost': { awake: true }, 'moon-garden': { awake: true } };
  kept.set('universe-explorer.voyage.chapter-1', JSON.stringify({ version: 1, game: { ended: true, grown, seen: { lines: {}, lessons: {} }, things } }));
  const saves = createSaves(storage);
  const journey = saves.journey();
  assert.deepEqual(journey.before.grown, grown);
  assert.deepEqual([...journey.met].sort(), Object.keys(things).sort());
  assert.deepEqual(journey.ended, [1]);
  assert.equal(saves.load(1), null);
  // The record outlives "Begin again", and the two chapters never share a save.
  saves.keepJourney(journey);
  saves.clear(1);
  assert.deepEqual(saves.journey().before.grown, grown);
  saves.store({ played: 5 }, 2);
  assert.equal(saves.load(1), null);
  assert.equal(saves.load(2).played, 5);
});

// How it feels --------------------------------------------------------------------------------------

test('light carries a ship that flies with it, and holds back one that flies against it', () => {
  const fast = (yaw) => {
    const game = createGame({ start: 'shore' });
    const { state } = game;
    for (let i = 0; i < 300; i++) game.step(1 / 30, { ...NOTHING, thrust: true });
    const port = starsOf(state)[0];
    for (let i = 0; i < 90; i++) {
      Object.assign(state.ship, { position: { x: port.center.x, y: port.center.y, z: port.center.z + (yaw ? -1 : 1) * 700 }, yaw: 0, pitch: 0 });
      game.step(1 / 30, { ...NOTHING, thrust: true });
    }
    return state.ship.speed;
  };
  // Toward -Z: away from the star when I am past it, into its light before it.
  const [against, along] = [fast(0), fast(1)];
  assert.ok(along > against * 1.8, `${along.toFixed(0)} against ${against.toFixed(0)} m/s`);
});

test('leaves close in the dark, at rest and while I give', () => {
  const state = createGame({ start: 'shore' }).state;
  const stars = starsOf(state);
  const { center } = stars[0];
  Object.assign(state, { sail: freshSail() });
  Object.assign(state.ship, { position: vec(center.x, center.y, center.z - 600), yaw: 0, pitch: 0 });
  const after = (seconds, options) => { for (let i = 0; i < seconds * 30; i++) sail(state, 1 / 30, stars, options); return state.sail.open; };
  assert.ok(after(6) > 0.5);
  assert.ok(after(6, { held: true }) < 0.05);
  after(6);
  state.ship.position = vec(0, 9000, 9000);
  assert.ok(after(6) < 0.05);
});

test('the shore says how to sail, and does not take the words back unread', () => {
  const game = createGame({ start: 'shore' });
  const { state } = game;
  const said = [];
  const run = (seconds, input = NOTHING) => { for (let i = 0; i < seconds * 30; i++) { game.step(1 / 30, input); for (const { type, id } of game.events.splice(0)) if (type === 'lesson' || type === 'learned') said.push(`${type} ${id}`); } };
  run(T.arriving.opens);
  assert.ok(state.sail.open < 0.1);
  run(T.arriving.seconds - T.arriving.opens + 0.2);
  assert.equal(state.phase, 'fly');
  assert.ok(state.sail.open > 0.8 && state.sail.turn > 0.8, 'the last star is behind me, and my leaves are open');
  assert.ok(state.ship.speed > T.arriving.speed[1] * 0.9, 'the light goes on carrying me');
  run(3);
  assert.deepEqual(said, ['lesson sail']);
  state.ship.yaw = Math.PI;
  run(T.sail.wrong + 0.5);
  assert.deepEqual(said, ['lesson sail', 'learned sail', 'lesson into']);
  state.ship.yaw = 0;
  run(T.sail.learned + 1);
  assert.deepEqual(said.slice(3, 6), ['learned into', 'lesson sail', 'lesson dead']);
  state.things['shore-1'].awake = true;
  run(0.2);
  assert.deepEqual(said.slice(6), ['learned dead', 'learned sail', 'lesson ride'], 'from here on it is another way of flying');
});

/** Which words come and go on the way through one place, played by the automatic player. */
function wordsOf(place) {
  const game = createGame({ start: place });
  const player = createAutoplay(game, { course: COURSE, order: [place, ...COURSE.places.filter((id) => id !== place)] });
  const said = [];
  for (let i = 0; i < 260 * 30 && !(game.state.done[place] && !game.state.growing && !game.state.echo && game.state.toSay === null && (place !== 'slow' || game.state.sawGone) && said.length > 8); i++) {
    game.step(1 / 30, player(1 / 30));
    for (const { type, id } of game.events.splice(0)) if (type === 'lesson' || type === 'learned') said.push(`${type} ${id}`);
  }
  return said;
}

test('at the Twins the words say one thing after the other: find the two, follow them, then swing', () => {
  const said = wordsOf('twins');
  const order = ['lesson lights', 'learned lights', 'lesson follow', 'learned follow', 'lesson swing'].map((one) => said.indexOf(one));
  assert.ok(order.every((at, i) => at >= 0 && (!i || at > order[i - 1])), said.join(', '));
});

test('at the black hole the words say what it does to time, who is there, and what became of the stars', () => {
  const said = wordsOf('slow');
  const order = ['lesson slowly', 'learned slowly', 'lesson ages', 'learned ages'].map((one) => said.indexOf(one));
  assert.ok(order.every((at, i) => at >= 0 && (!i || at > order[i - 1])), said.join(', '));
});

test('going around a star wins speed, which stays a while and then fades', () => {
  const game = createGame({ start: 'twins' });
  const { state } = game;
  const orbit = (seconds, turning) => {
    for (let i = 0; i < seconds * 30; i++) {
      const [star] = starsOf(state).filter(({ id }) => id === 'hole');
      const a = turning * i / 30;
      const r = star.radius * 2.4;
      state.ship.position = { x: star.center.x + Math.cos(a) * r, y: star.center.y, z: star.center.z + Math.sin(a) * r };
      state.ship.velocity = vec(-Math.sin(a) * r * turning, 0, Math.cos(a) * r * turning);
      state.light = 60;
      game.step(1 / 30, NOTHING);
    }
    return state.swing.charge;
  };
  assert.ok(orbit(6, 0.5) > 0.8);
  state.ship.position = vec(0, 9000, 0);
  for (let i = 0; i < 30 * T.pull.lasts * 1.2; i++) game.step(1 / 30, NOTHING);
  assert.ok(state.swing.charge < 0.1);
});

test('the closer to the black hole, the faster the sky turns, and nobody falls in', () => {
  const game = createGame({ start: 'slow' });
  const { state } = game;
  const rate = (far) => {
    const from = state.slow.turned;
    for (let i = 0; i < 30; i++) {
      Object.assign(state.ship, { position: { x: SLOW.center.x + far, y: SLOW.center.y, z: SLOW.center.z }, velocity: vec() });
      state.light = 60;
      game.step(1 / 30, NOTHING);
    }
    return state.slow.turned - from;
  };
  const rates = [1400, 900, 600, 400].map(rate);
  assert.ok(rates.every((value, i) => !i || value >= rates[i - 1]), rates.join());
  assert.ok(rates.at(-1) > rates[0] * 10);
  for (let i = 0; i < 30 * 30; i++) {
    Object.assign(state.ship, { yaw: Math.atan2(-(SLOW.center.x - state.ship.position.x), -(SLOW.center.z - state.ship.position.z)), pitch: 0 });
    state.light = 60;
    game.step(1 / 30, { ...NOTHING, thrust: true });
    assert.ok(state.echo || distance(state.ship.position, SLOW.center) >= SLOW.floor - 1);
  }
});

// The scenes ----------------------------------------------------------------------------------------

test('every returning ship is first remembered as it was, under the name it had', () => {
  assert.deepEqual(Object.keys(TALES).filter((id) => TALES[id].recall), ['nursery-star', 'stay-ship']);
  for (const [id, name] of [['nursery-star', 'small'], ['stay-ship', 'leave']]) {
    const { recall } = TALES[id];
    assert.ok(recall.seconds >= 3 && recall.seconds <= 14, `${id}: long enough to know it again`);
    assert.ok(recall.from + recall.seconds <= ECHOES[recall.of].seconds);
    const start = -beforeOf(TALES[id]);
    assert.equal(partOf(id, start + 0.1).part, 'recall');
    const named = (from, until) => { for (let t = from; t < until; t += 0.1) { const [one] = namesOf(id, t); if (one) return one.id; } return null; };
    assert.equal(named(start, 0), name);
  }
  // The old ship keeps its name through all the ages, or it would seem to be another one.
  for (let t = -beforeOf(TALES['stay-ship']); t < TALES['stay-ship'].seconds; t += 0.05) for (const { id } of namesOf('stay-ship', t)) if (id !== 'slept') assert.equal(NAMES[id], 'The Last to Leave');
});

test('every scene has a name, its time, and cameras that are never inside anybody', () => {
  for (const [id, tale] of Object.entries(TALES)) {
    if (tale.sky) continue;
    assert.ok(tale.names.length || tale.recall || tale.arc, id);
    for (const { id: name } of tale.names) assert.ok(NAMES[name], name);
    // The seeds stand only in the glimpse of their garden: outside it there is nothing to hang their name under.
    for (const { of, from, until } of tale.names) if (of === 'seeds') assert.ok(tale.glimpses.some((one) => from >= one.from && until <= one.until), id);
    const long = tale.seconds;
    assert.ok(id === 'stay-ship' || id === 'center-heart' ? long <= 75 : long >= 30 && long <= 50, `${id}: ${long} s`);
    for (const { at } of tale.cues) assert.ok(at >= 0 && at < long, id);
    for (let t = 0; t < long; t += 0.1) {
      const { ex, ey, ez } = cameraAt(tale, t);
      assert.ok(Number.isFinite(ex + ey + ez));
      for (const ship of tale.ships) {
        const { x, y, z, grow = 1 } = shipAt(ship, t);
        assert.ok(Math.hypot(ex - x, ey - y, ez - z) > ship.size * grow * 2, `${id} at ${t.toFixed(1)} s`);
      }
    }
  }
});

test('each scene ends in what stands in front of me', () => {
  assert.equal(sunAt('nursery-star', 'pink', TALES['nursery-star'].seconds), 1);
  for (const who of ['blue', 'green']) assert.equal(sunAt('twins-memory', who, TALES['twins-memory'].seconds), 1);
  const ends = TALES['twins-memory'].ships.map((ship) => shipAt(ship, TALES['twins-memory'].seconds).x);
  assert.deepEqual(ends, [-TWINS.apart, TWINS.apart]);
  const old = shipAt(TALES['stay-ship'].ships[0], TALES['stay-ship'].seconds);
  assert.deepEqual([old.x, old.y, old.z, old.light, old.grow], [0, 0, 0, 0, 1]);
  assert.equal(NEST.length, 5);
});

test('sharing costs the strong one: a great star first, then dim, bare and closed, and the smaller star for good', () => {
  const { ships: [strong], gifts, seconds, suns } = TALES['twins-memory'];
  const first = Math.max(...Array.from({ length: 180 }, (_, i) => sizeAt('twins-memory', 'blue', i / 10) * sunAt('twins-memory', 'blue', i / 10)));
  assert.ok(first > 2, `its first blaze would have been ${first.toFixed(1)} times as large as its star is`);
  assert.equal(sizeAt('twins-memory', 'blue', seconds), 1);
  assert.ok(TWINS.radii[0] < 0.7 * TWINS.radii[1], 'and so they are today');
  const before = shipAt(strong, gifts[0].start);
  const after = shipAt(strong, gifts[1].end);
  for (const what of ['light', 'lit', 'open', 'leaves']) assert.ok(after[what] < 0.3 * before[what], what);
  // It stops half way, looks away, and then turns back and goes on.
  const spent = shipAt(strong, (gifts[0].end + gifts[1].start) / 2);
  assert.ok(gifts[1].start - gifts[0].end > 2 && Math.abs(spent.turn - before.turn) > 25 && spent.light > 2 * after.light);
  assert.ok(suns[1].swell === undefined);
  for (const [id, tale] of Object.entries(TALES)) for (const { who } of tale.suns ?? []) for (let t = 0; t < tale.seconds; t += 1) assert.ok(sizeAt(id, who, t) > 0, `${id} ${who}`);
});

test('at the center everybody comes, one after another they turn to the dark, and one place is empty', () => {
  assert.deepEqual(COMES.map(([id]) => id).sort(), Object.keys(ARC).sort());
  const turns = COMES.map(([id]) => turnsAt(id)).sort((a, b) => a - b);
  assert.ok(turns[0] > COMES.at(-1)[1] + 3 && turns.every((at, i) => !i || at - turns[i - 1] > 0.8));
  assert.ok(Object.values(ARC).every(({ x, z }) => Math.hypot(x, z) > 40), 'nobody stands in the middle');
});

test('at the center they stand like friends, not in a line: near and far, high and low, and nobody hides another from me', () => {
  const all = Object.values(ARC).sort((a, b) => a.x - b.x);
  const gaps = all.slice(1).map(({ x }, i) => x - all[i].x);
  assert.ok(Math.max(...gaps) > 2 * Math.min(...gaps), 'uneven');
  for (const axis of ['y', 'z']) {
    const steps = all.slice(1).map((one, i) => Math.sign(one[axis] - all[i][axis]));
    assert.ok(steps.slice(1).filter((way, i) => way !== steps[i]).length >= 3, `no slope and no bowl along ${axis}`);
  }
  for (const eye of [HERE, { x: 10, y: 190, z: -660 }, { x: 200, y: 205, z: 490 }]) {
    const ways = all.map((one) => normalize(sub(one, eye)));
    for (let i = 0; i < ways.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.acos(Math.min(1, dot(ways[i], ways[j]))) > 0.07);
  }
});

test('at the center nothing interrupts: no name and no words but the poem, and my light begins to fill the empty place', () => {
  const tale = TALES['center-heart'];
  assert.equal(tale.glimpses, undefined);
  assert.deepEqual([tale.names, tale.tells], [[], undefined]);
  assert.equal(tale.line.id, 'are');
  const poured = Array.from({ length: Math.ceil(tale.seconds * 10) }, (_, i) => pouredAt('center-heart', i / 10));
  assert.ok(Math.max(...poured) > 0.5 && Math.max(...poured) < 1, 'I begin, and do not finish');
  assert.equal(poured[0], 0);
  assert.ok(poured.at(-1) < 0.1);
});

test('the dark they face, and into which I sail, is not where I came from', () => {
  const game = createGame({ start: 'center' });
  const { state } = game;
  const come = normalize(sub(CENTERS.center, CENTERS.stay));
  play(game, {}, () => state.done.center);
  const ahead = normalize(sub(AWAY.position, CENTERS.center));
  assert.ok(dot(come, ahead) > 0.9);
  // I stand on the side I came from and look past them; the free place lies between them, before me.
  const { ship } = state;
  assert.ok(dot(normalize(sub(ship.position, CENTERS.center)), come) < -0.5, 'on the side I came from');
  assert.ok(dot(facing(ship.yaw, ship.pitch), ahead) > 0.9, 'facing them and the dark behind them');
  assert.ok(Math.abs(standsAt(null).x - CENTERS.center.x) < 30);
  play(game, {}, () => state.phase === 'end');
  assert.ok(dot(normalize(sub(ship.position, CENTERS.center)), ahead) > 0.95, 'and there I sail');
});

test('everybody says one thing, once, in its own scene', () => {
  const said = (tale) => new Set(tale.names.filter(({ says }) => says !== undefined).map(({ id }) => id));
  const scenes = new Set(Object.values({ ...ECHOES, ...TALES }).flatMap((tale) => [...said(tale)]));
  for (const who of ['held', 'turned', 'small', 'know', 'twins', 'stayed']) assert.ok(scenes.has(who), who);
  for (const id of scenes) assert.ok(VOICES[id] && VOICES[id].length < 60, id);
});

test('I grow with every place, up to the size of the others', () => {
  const game = createGame({ start: 'nursery' });
  const sizes = [game.size()];
  for (const place of PLACES.slice(0, 4)) { game.state.done[place] = true; sizes.push(game.size()); }
  assert.ok(sizes.every((size, i) => !i || size > sizes[i - 1]), sizes.join(' '));
  assert.ok(sizes.at(-1) >= 8 && sizes.at(-1) <= 10);
});

test('any scene can be played again, and that changes nothing in the game', () => {
  const game = createGame({ start: 'center' });
  const before = JSON.stringify(game.save());
  for (const id of [...Object.keys(TALES).filter((one) => !TALES[one].sky), 'ring-lost', 'storm-lost', 'moon-garden']) {
    const replay = createReplay([[id]], { two: { TALES, placeMine, glowAt, placeOf, pouredAt }, game });
    let frames = 0;
    while (!replay.done && frames++ < 6000) assert.ok(replay.step(1 / 30).state);
    assert.ok(replay.done, id);
  }
  assert.equal(JSON.stringify(game.save()), before);
});

test('Chapter 2 says little, and its rules use no page and no Three.js', () => {
  for (const text of [...Object.values(LINES).flat(), ...Object.values(NAMES), ...Object.values(LESSONS).flat()]) assert.ok(text && !/\d/.test(text), text);
  const folder = new URL('../../src/voyage/two/', import.meta.url);
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.js') && name !== 'index.js')) {
    const code = readFileSync(new URL(file, folder), 'utf8');
    assert.ok(!/from 'three'|document\.|window\./.test(code), file);
  }
  assert.ok(THINGS.every(({ id }) => typeof id === 'string'));
});

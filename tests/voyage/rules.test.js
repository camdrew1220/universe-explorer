// The rules one at a time: light, Give, growth, flight, saving and the song.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { addScaled, distance, dot, length, normalize, sub } from '../../src/core/vec3.js';
import { createGame } from '../../src/voyage/rules/game.js';
import { cameraAt, ECHOES, shipAt } from '../../src/voyage/rules/echoes.js';
import { FACES, ICE, STAR, THINGS } from '../../src/voyage/rules/map.js';
import { pitchOf, turnTo, yawOf } from '../../src/voyage/rules/math.js';
import { createSaves } from '../../src/voyage/saves.js';
import { CHORDS, levelsOf } from '../../src/voyage/sound/score.js';
import { HUM, LINES } from '../../src/voyage/story.js';
import { TUNING as T } from '../../src/voyage/tuning.js';

const NONE = { steerX: 0, steerY: 0, thrust: false, brake: false, give: false, burst: false, pulse: false };
const run = (game, seconds, input = {}, each = () => {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) { game.step(1 / 60, { ...NONE, ...input }); each(game.state); }
};
/** A ship in open space beside the shell, looking at a thing from `far` meters away. */
function beside(id, far, start = 'ring') {
  const game = createGame({ start });
  const { position } = game.things.get(id);
  const { ship } = game.state;
  const away = normalize({ x: 0.2, y: 0.3, z: 1 });
  ship.position = addScaled(position, away, far);
  const look = sub(position, ship.position);
  ship.yaw = yawOf(look);
  ship.pitch = pitchOf(look);
  ship.velocity = { x: 0, y: 0, z: 0 };
  return game;
}

test('the shell opens only by pushing', () => {
  const game = createGame();
  run(game, 12);
  assert.equal(game.state.phase, 'husk');
  run(game, T.husk.pushSeconds + 0.5, { thrust: true });
  assert.equal(game.state.phase, 'fly');
});

test('Give starts slowly, flows, and takes its light from the ship', () => {
  const game = beside('ring-shelter', 60);
  const before = game.state.light;
  const rates = [];
  run(game, 0.4, { give: true, brake: true }, ({ give }) => rates.push(give.rate));
  assert.ok(rates.at(-1) > rates[0]);
  assert.ok(game.state.light < before);
  assert.ok(game.state.things['ring-shelter'].given > 0);
  run(game, 3, { give: true, brake: true });
  assert.ok(game.state.things['ring-shelter'].awake);
});

test('what is awake gives light back', () => {
  const game = beside('ring-shelter', 40);
  run(game, 3, { give: true, brake: true });
  run(game, 3, { brake: true });
  const low = game.state.light = 20;
  run(game, 2, { brake: true });
  assert.ok(game.state.light > low + 20);
});

test('running out of light is no failure: it wakes at the last shelter and keeps everything', () => {
  const game = beside('ring-shelter', 40);
  run(game, 3, { give: true, brake: true });
  const awake = Object.entries(game.state.things).filter(([, now]) => now.awake).map(([id]) => id);
  game.state.ship.position = { x: 4000, y: 300, z: 1200 };
  game.state.light = 0.01;
  run(game, 0.5);
  assert.equal(game.state.phase, 'dormant');
  run(game, T.dormant.fade + T.dormant.drift + T.dormant.wake + 0.2);
  assert.equal(game.state.phase, 'fly');
  assert.ok(distance(game.state.ship.position, game.things.get('ring-shelter').position) < T.rest.radius);
  assert.ok(game.state.light > 40);
  for (const id of awake) assert.ok(game.state.things[id].awake);
});

test('each time the light runs out, it lasts longer', () => {
  const spent = (mercy) => {
    const game = createGame({ start: 'moon' });
    game.state.mercy = mercy;
    const before = game.state.light;
    run(game, 3);
    return before - game.state.light;
  };
  assert.ok(spent(4) < spent(0) * 0.6);
  assert.ok(spent(50) > 0, 'but it always matters');
});

test('a shelter can strengthen a part, once', () => {
  const game = beside('ring-shelter', 20);
  game.state.grown.leaves = 1;
  run(game, 3, { give: true, brake: true });
  const total = () => Object.values(game.state.grown).reduce((sum, level) => sum + level, 0);
  const before = total();
  for (let i = 0; i < 4; i++) { game.state.light = game.capacity(); run(game, 6, { give: true }); run(game, 1); }
  assert.equal(total(), before + T.growth.stock);
});

test('growth is felt: roots push, leaves hold light, shields keep storms out', () => {
  const rising = (list) => list.every((value, i) => i === 0 || value > list[i - 1]);
  for (const list of [T.flight.topSpeed, T.light.capacity, T.shield.storm, T.shield.heat, T.growth.size]) assert.ok(rising(list));
  const fastest = (roots) => {
    const game = createGame({ start: 'ring' });
    game.state.grown.roots = roots;
    Object.assign(game.state.ship, { position: { x: 0, y: 3000, z: 0 }, yaw: 0, pitch: 0 });
    let speed = 0;
    run(game, 4, { thrust: true }, ({ ship }) => { speed = Math.max(speed, length(ship.velocity)); });
    return speed;
  };
  assert.ok(fastest(2) > fastest(0) + 10);
});

test('burst and the call need their parts first', () => {
  const game = createGame({ start: 'ring' });
  game.step(1 / 60, { ...NONE, burst: true, pulse: true });
  assert.ok(!game.events.some(({ type }) => type === 'burst' || type === 'pulse'));
  game.state.grown.roots = game.state.grown.blossoms = 1;
  game.step(1 / 60, { ...NONE, burst: true, pulse: true });
  assert.ok(game.events.some(({ type }) => type === 'burst') && game.events.some(({ type }) => type === 'pulse'));
});

test('flight is the same at any frame rate', () => {
  const fly = (rate) => {
    const game = createGame({ start: 'ring' });
    Object.assign(game.state.ship, { position: { x: 0, y: 3000, z: 0 }, yaw: 0, pitch: 0 });
    for (let i = 0; i < 4 * rate; i++) game.step(1 / rate, { ...NONE, thrust: true, steerX: i < 2 * rate ? 0.6 : 0 });
    return game.state.ship.position;
  };
  assert.ok(distance(fly(60), fly(30)) < 0.5);
  assert.ok(distance(fly(60), fly(120)) < 4);
});

test('S stops the ship within about a second, and shows', () => {
  const game = createGame({ start: 'ring' });
  Object.assign(game.state.ship, { position: { x: 0, y: 3000, z: 0 }, yaw: 0, pitch: 0 });
  run(game, 3, { thrust: true });
  const fast = length(game.state.ship.velocity);
  run(game, 1, { brake: true });
  assert.ok(length(game.state.ship.velocity) < fast * 0.15);
  assert.ok(game.state.ship.brake > 0.95);
});

test('a shelter is a place to rest everywhere around it, also inside its arch', () => {
  for (const spot of [{ x: 0, y: 0, z: 0 }, { x: 0, y: 12, z: -52 }, { x: 60, y: 0, z: 30 }, { x: -40, y: 20, z: -60 }]) {
    const game = beside('ring-shelter', 60);
    game.state.things['ring-shelter'].awake = true;
    const { position } = game.things.get('ring-shelter');
    game.state.ship.position = { x: position.x + spot.x, y: position.y + spot.y, z: position.z + spot.z };
    game.state.ship.velocity = { x: 30, y: 0, z: 0 }; // still moving
    game.state.light = 20;
    run(game, 3, { brake: true });
    assert.equal(game.state.rest.at, 'ring-shelter', JSON.stringify(spot));
    assert.ok(game.state.light > 60, JSON.stringify(spot));
  }
});

test('a lost ship takes light, from wherever I give it, and never without an answer', () => {
  for (const [id, start] of [['ring-lost', 'ring'], ['storm-lost', 'storm']]) {
    const game = beside(id, 150, start);
    for (const flower of ['ring-1', 'ring-3', 'ring-4', 'ring-5']) game.state.things[flower].awake = true;
    game.state.seen.lessons.give = 'learned';
    game.state.weather.storm = 0;
    run(game, 2, { brake: true });
    assert.ok(game.events.some((event) => event.type === 'lesson' && event.id === 'wake'), 'the words come back');
    run(game, 6, { give: true, brake: true });
    assert.ok(game.state.things[id].awake, id);
    assert.equal(game.state.echo?.id, id);
    // The ship is held, and turns to watch, whatever is pressed.
    const { position } = game.state.ship;
    game.state.ship.yaw += 2;
    game.state.ship.velocity = { x: 0, y: 0, z: 0 };
    const light = game.state.light;
    run(game, 6, { thrust: true, steerX: 1, give: true });
    assert.ok(distance(position, game.state.ship.position) < 5, 'it stays');
    assert.ok(Math.abs(turnTo(game.state.ship.yaw, yawOf(sub(game.things.get(id).position, game.state.ship.position)))) < 0.2, 'it looks');
    assert.ok(game.state.light >= light, 'it costs nothing');
    run(game, 30);
    assert.ok(game.state.done[start]);
  }
});

test('without the frozen blossoms the ship in the ice passes the light on to them, and says so', () => {
  const game = beside('ring-lost', 100);
  game.state.things['ring-2'].awake = true;
  const before = game.state.light;
  run(game, 6, { give: true, brake: true });
  const passed = game.events.filter(({ type }) => type === 'passed');
  assert.equal(passed.length, 1, 'once for each time the key is held');
  assert.deepEqual(passed[0].to, ['ring-1', 'ring-3', 'ring-4', 'ring-5']);
  assert.ok(game.events.some((event) => event.type === 'lesson' && event.id === 'flowers'));
  assert.ok(!game.state.things['ring-lost'].awake);
  assert.ok(before - game.state.light < 12, 'it costs little');
  assert.ok(passed[0].to.includes(game.state.gleam.goal), 'the gleam leads to one of them');
});

test('what a lost ship remembers can be seen again, but only by giving again', () => {
  const game = beside('ring-lost', 100);
  for (const flower of ['ring-1', 'ring-3', 'ring-4', 'ring-5']) game.state.things[flower].awake = true;
  run(game, 4, { give: true, brake: true });
  const echoes = () => game.events.filter(({ type }) => type === 'echo').length;
  run(game, 40, { give: true, brake: true }); // never let go
  assert.equal(echoes(), 1);
  game.state.light = 90;
  run(game, 0.2);
  run(game, 3, { give: true, brake: true });
  assert.equal(echoes(), 2);
  assert.equal(game.events.filter(({ type }) => type === 'finished').length, 1);
});

test('the ship is turned back from the star until all three places are finished', () => {
  const game = createGame({ start: 'ring' });
  assert.equal(game.isReady('star'), false);
  const { position } = game.things.get('star');
  game.state.ship.position = addScaled(position, { x: 0, y: 0, z: 1 }, 1700);
  const nearest = [];
  run(game, 25, { thrust: true }, ({ ship }) => nearest.push(distance(ship.position, position)));
  assert.ok(Math.min(...nearest) > 1200);
});

test('saves are kept apart from Explore, and damage only means starting over', () => {
  const kept = new Map([['universe-explorer.settings', '{"muted":true}']]);
  const storage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
  const saves = createSaves(storage);
  assert.equal(saves.load(), null);
  const game = beside('ring-shelter', 40);
  saves.store(game.save());
  assert.ok(createGame({ save: saves.load() }).state.things['husk-shelter'].awake);
  assert.equal(saves.settings.getItem('universe-explorer.settings'), '{"muted":true}');
  saves.settings.setItem('universe-explorer.settings', '{}');
  assert.equal(kept.get('universe-explorer.settings'), '{"muted":true}');
  assert.ok([...kept.keys()].filter((key) => key !== 'universe-explorer.settings').every((key) => key.startsWith('universe-explorer.voyage.')));
  kept.set('universe-explorer.voyage.chapter-1', '{nonsense');
  assert.equal(saves.load(), null);
  saves.clear();
  assert.equal(saves.load(), null);
});

test('the song is never finished', () => {
  const MISSING = 74; // see VOYAGE.md
  assert.equal(HUM.length, 8);
  assert.ok(!HUM.some(([note]) => note >= MISSING));
  const notes = (mood) => CHORDS[mood].flatMap(({ pedal, organ, choir, glass }) => [...pedal, ...organ, ...choir, ...glass]);
  for (const mood of Object.keys(CHORDS)) assert.ok(!notes(mood).includes(MISSING), mood);
  // Around a lost ship, no D at all.
  for (const mood of ['ring', 'storm', 'rest', 'still']) assert.ok(notes(mood).every((note) => note % 12 !== MISSING % 12), mood);
  const played = readFileSync(new URL('../../src/voyage/sound/index.js', import.meta.url), 'utf8');
  assert.ok(!/\b74\b/.test(played));
});

test('as the light fades the music falls silent part by part, the lowest note last', () => {
  const grown = { roots: 1, leaves: 1, shield: 1, blossoms: 1 };
  const at = (light) => levelsOf({ grown, phase: 'fly', mood: 'open', light, flow: 0, quiet: 0 });
  assert.ok(at(1).choir > 0.1 && at(0.3).choir === 0 && at(0.3).organ > 0);
  assert.ok(at(0.1).organ === 0 && at(0.1).pedal > 0);
});

test('every line is from the poem, and short', () => {
  const story = readFileSync(new URL('../../VOYAGE.md', import.meta.url), 'utf8').replaceAll('’', "'").replaceAll('‘', "'");
  for (const line of Object.values(LINES).flat()) assert.ok(story.includes(line.replaceAll('’', "'").replace(/[,.!]$/, '')), line);
});

test('the rules use no page and no Three.js', () => {
  const folder = new URL('../../src/voyage/rules/', import.meta.url);
  for (const name of readdirSync(folder)) assert.ok(!/from 'three'|document\.|window\./.test(readFileSync(new URL(name, folder), 'utf8')), name);
  assert.ok(THINGS.length > 15);
});

test('resting never moves or turns the ship, and any push ends it', () => {
  const game = beside('ring-shelter', 60);
  const { ship, things, rest } = game.state;
  things['ring-shelter'].awake = true;
  run(game, 7, { brake: true });
  assert.equal(rest.at, 'ring-shelter');
  const { position, yaw } = structuredClone(ship);
  run(game, 8);
  assert.ok(distance(position, ship.position) < 0.5, 'it stays where it stopped');
  assert.ok(Math.abs(turnTo(yaw, ship.yaw)) < 0.01, 'it looks where I look');
  run(game, 1, { steerX: 1 });
  assert.ok(Math.abs(turnTo(yaw, ship.yaw)) > 1, 'it turns as quickly as ever');
  assert.equal(rest.at, 'ring-shelter');
  run(game, 0.1, { thrust: true });
  assert.equal(rest.at, null);
  run(game, 1.5, { thrust: true });
  assert.ok(length(ship.velocity) > 30);
});

test('at a shelter a tap picks a part, holding grows it, and the key that woke it grows nothing', () => {
  const game = beside('ring-shelter', 60);
  run(game, 8, { give: true, brake: true });
  assert.ok(game.state.things['ring-shelter'].awake);
  assert.deepEqual(game.state.buds, { roots: 0, leaves: 0, shield: 0, blossoms: 0 });
  game.state.grown.roots = 1;
  run(game, 6, { brake: true });
  const { rest } = game.state;
  assert.ok(rest.buds.length > 1);
  const light = game.state.light;
  const first = rest.choice;
  run(game, 0.1, { give: true });
  run(game, 0.1);
  assert.notEqual(rest.choice, first);
  assert.ok(game.state.light >= light - 0.1, 'a tap costs nothing');
  const part = rest.buds[rest.choice];
  const before = game.state.grown[part];
  run(game, 6, { give: true });
  assert.equal(game.state.grown[part], before + 1);
});

test('the chime for being full comes only to a ship that came low and rests, and only once a visit', () => {
  const game = beside('ring-shelter', 400);
  const { state } = game;
  state.things['ring-shelter'].awake = true;
  const count = (type) => game.events.splice(0).filter((event) => event.type === type).length;
  const { position } = game.things.get('ring-shelter');
  const go = (far, light) => { state.ship.position = addScaled(position, { x: 0, y: 0, z: 1 }, far); state.ship.velocity = { x: 0, y: 0, z: 0 }; state.light = light; run(game, 0.1); };
  go(60, 30);
  run(game, 6, { brake: true });
  assert.equal(count('full'), 1);
  // Using some and filling up again, over and over, right beside it.
  for (let i = 0; i < 5; i++) { state.light -= 50; run(game, 0.5, { thrust: true }); run(game, 4, { brake: true }); }
  assert.equal(count('full'), 0);
  go(900, 90); // away, and back with plenty
  go(60, 90);
  run(game, 4, { brake: true });
  assert.equal(count('full'), 0);
});

test('each arch stands still, whatever the ship does', () => {
  for (const { id, kind } of THINGS) if (kind === 'shelter') assert.ok(Number.isFinite(FACES[id]), id);
  assert.ok(Object.isFrozen(FACES));
});

test('a memory ends as the wreck that is there: facing the dark, roots spread, gone out', () => {
  for (const [id, scene] of Object.entries(ECHOES)) {
    const last = shipAt(scene.ships[0], scene.seconds);
    assert.deepEqual([last.x, last.y, last.z, last.turn % 360, last.spread, last.lit, last.light], [0, 0, 0, 0, 1, 0, 0], id);
    for (const list of [scene.camera, scene.cues, ...scene.ships.map((ship) => ship.moments)]) for (let i = 1; i < list.length; i++) assert.ok(list[i].at >= list[i - 1].at, id);
  }
  // The camera and the ship never pass through ice.
  const { position } = THINGS.find(({ id }) => id === 'ring-lost');
  const clear = (p, room, what) => { for (const ice of ICE) assert.ok(distance({ x: position.x + p.x, y: position.y + p.y, z: position.z + p.z }, ice.position) > ice.radius + room, what); };
  const scene = ECHOES['ring-lost'];
  for (let t = 0; t < scene.seconds; t += 0.1) {
    const view = cameraAt(scene, t);
    clear({ x: view.ex, y: view.ey, z: view.ez }, 8, `camera at ${t.toFixed(1)}`);
    clear(shipAt(scene.ships[0], t), 20, `ship at ${t.toFixed(1)}`);
  }
});

test('the far galaxy begins behind the dead star and comes out from behind its edge', () => {
  const game = createGame({ start: 'star' });
  const { state } = game;
  const { position } = game.things.get('star');
  state.ship.position = addScaled(position, normalize(sub(state.ship.position, position)), 1250);
  state.light = 100;
  for (let i = 0; i < 60 && state.phase !== 'dark'; i++) run(game, 1, { give: true, brake: true });
  assert.equal(state.phase, 'dark');
  const outside = () => {
    const away = sub(position, state.ship.position);
    return Math.acos(dot(normalize(away), state.far)) - Math.asin(STAR.radius / length(away));
  };
  assert.ok(length(sub(position, state.ship.position)) > 1900, 'all of the star is seen');
  assert.ok(outside() < -0.1);
  run(game, T.star.dark + T.star.rise);
  assert.ok(outside() > 0.15);
});

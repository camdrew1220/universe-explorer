// The parts of the interface that belong to the galaxy: history, the map, the picker, cards and the notice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAtlas } from '../../src/core/atlas.js';
import { KM_PER_LIGHT_YEAR as LY, directionFromGalactic, moveKm } from '../../src/core/frames.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { bestSpot } from '../../src/flight/arrival.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { buildPlaceCard, compared } from '../../src/ui/body-facts.js';
import { createCrossingWatch } from '../../src/ui/crossing.js';
import { HISTORY, formatYear, lightFromHome, yearOf } from '../../src/ui/history.js';
import { placeLabels } from '../../src/ui/label-layout.js';
import { MAP_VIEWS, mapLight, mapMiddle, onMap, toPixels } from '../../src/ui/map-math.js';
import { matches, pickerSections, plain } from '../../src/ui/picker-groups.js';
import { PLACE_FACTS } from '../../src/ui/place-facts.js';

const date = new Date('2026-12-23T19:00:00Z');
const atlas = createAtlas(createSolarSystem(date), PLACES.map((place) => ({ ...place, drawn: true })));
const sun = atlas.get('sun').position;

test('light from home is as old as it is far', () => {
  assert.ok(Math.abs(yearOf(date) - 2026.975) < 0.01);
  const at = (ly) => lightFromHome(ly, date);
  assert.deepEqual([at(25.04).ago, at(25.04).when], ['25 years ago', 'in 2001']);
  assert.match(at(25.04).event, /International Space Station/);
  assert.deepEqual([at(2000).ago, at(2000).when], ['about 2,000 years ago', 'around 30 AD']);
  assert.match(at(2000).event, /^Rome ruled/);
  assert.match(at(57.4).event, /walking on the Moon/); // the summer of 1969
  assert.equal(at(26670).when, 'around 24,600 BC');
  assert.equal(at(4.2465).ago, '4.2 years ago');
  assert.ok(at(1e6).event);
});

test('years have no year zero, and history is in order', () => {
  assert.equal(formatYear(1.5, 50), 'in 1 AD');
  assert.equal(formatYear(0.5, 50), 'in 1 BC');
  assert.equal(formatYear(-0.5, 50), 'in 2 BC');
  for (let i = 1; i < HISTORY.length; i++) assert.ok(HISTORY[i][0] > HISTORY[i - 1][0], HISTORY[i][1]);
  for (const [, event] of HISTORY) assert.ok(event.endsWith('.') && event.length < 110, event);
});

test('the map has the center above home, and the ship in the middle when close in', () => {
  const home = onMap(sun);
  assert.ok(Math.abs(home.x) < 1e-6 && Math.abs(home.y - 26670) < 1e-6);
  const left = onMap(moveKm(sun, directionFromGalactic(90, 0), 1000 * LY));
  assert.ok(left.x < -999, 'longitude 90 is to the left');
  const ship = { x: 3000, y: 9000 };
  assert.deepEqual(mapMiddle(ship, MAP_VIEWS[0].halfLy), { x: 0, y: 0 });
  assert.deepEqual(mapMiddle(ship, MAP_VIEWS[1].halfLy), ship);
  assert.deepEqual(toPixels(ship, ship, 100, 200), { x: 100, y: 100, inside: true });
  const edge = toPixels({ x: 3000, y: 1e6 }, ship, 100, 200);
  assert.ok(!edge.inside && edge.y < 200 && edge.y > 150);
  for (let x = -60000; x <= 60000; x += 3000) {
    for (let y = -60000; y <= 60000; y += 3000) for (const value of Object.values(mapLight(x, y))) assert.ok(value >= 0 && value <= 1);
  }
  assert.ok(mapLight(0, 0).bulge > 0.95 && mapLight(0, 59000).arms < 0.01);
});

test('the picker lists every place once, under the right tab', () => {
  const sections = pickerSections(atlas);
  const listed = sections.flatMap(({ groups }) => groups.flatMap(({ body, moons }) => [body, ...moons]));
  assert.equal(new Set(listed).size, listed.length);
  assert.equal(listed.length, atlas.system.bodies.length + atlas.places.length);
  for (const { tab, imagined, groups } of sections) {
    for (const { body } of groups) {
      assert.equal(tab === 'galaxy', Boolean(body.galactic), body.id);
      assert.equal(imagined, body.group === 'imagined', body.id);
    }
  }
});

test('search finds places by any name people use', () => {
  const best = (text) => pickerSections(atlas).flatMap(({ groups }) => groups.flatMap(({ body, moons }) => [body, ...moons]))
    .reduce((top, body) => (matches(body, plain(text)) > (top ? matches(top, plain(text)) : 0) ? body : top), null)?.id;
  for (const [text, id] of [['titan', 'titan'], ['Barnard\'s', 'barnard'], ['pillars of', 'pillars-of-creation'], ['north star', 'polaris'], ['black hole', 'sagittarius-a'],
    ['m42', 'orion-nebula'], ['seven sisters', 'pleiades'], ['milky', 'milky-way'], ['cathedral', 'cathedral'], ['earth', 'earth'], ['orion', 'orion-nebula']]) assert.equal(best(text), id, text);
  assert.equal(best('xyzzy'), undefined);
});

test('every place has a card that says what is real', () => {
  for (const place of atlas.places) {
    const card = buildPlaceCard(place, atlas, 'mi', { label: place.label, note: place.note });
    assert.ok(card.summary.length > 40, `${place.id} has no summary`);
    assert.ok(card.seen, `${place.id} does not say how it was seen`);
    assert.ok(card.truth.length > 0 && card.truth.every(({ label, text }) => ['real', 'modeled', 'imagined'].includes(label) && text), place.id);
    if (place.group === 'imagined') assert.ok(card.truth.every(({ label }) => label === 'imagined'), `${place.id} claims something real`);
    for (const [name, value] of card.rows) assert.ok(name && value && !/NaN|undefined/.test(value), `${place.id}: ${name} ${value}`);
  }
  for (const id of Object.keys(PLACE_FACTS)) assert.ok(atlas.has(id), `${id} is not a place`);
  assert.deepEqual([compared(24.74), compared(0.4981), compared(0.00151)], ['25 times the Sun', '50% of the Sun', '1/660 of the Sun']);
});

test('the notice comes once on entering an Imagined region, and not at real places', () => {
  const watch = createCrossingWatch();
  const at = (id, near = true) => ({ body: atlas.get(id), near });
  assert.equal(watch(at('earth')), null);
  assert.equal(watch(at('proxima-b')), null); // its look is Imagined, but the planet is real
  assert.deepEqual(watch(at('cathedral')), { entered: 'cathedral' });
  assert.equal(watch(at('cathedral')), null);
  assert.deepEqual(watch(at('cathedral', false)), { left: 'cathedral' });
  assert.equal(watch(at('orion-nebula')), null);
});

test('names of stars that crowd around a greater one are left out', () => {
  const item = (x, priority, crowd) => ({ x, y: 100, radiusPx: 0, width: 40, height: 16, priority, crowd });
  const kept = placeLabels([item(200, 10, 34), item(220, 5, 34), item(320, 4, 34)], { width: 640, height: 360 });
  assert.deepEqual(kept.map(({ x }) => x), [200, 320]);
});

test('arrival at each place is where its card and label belong', () => {
  for (const id of ['orion-nebula', 'cathedral', 'omega-centauri']) {
    const spot = atlas.rehome(bestSpot(atlas.get('earth').position, atlas.get(id), atlas));
    assert.ok(Math.abs(atlas.lyFromHome(spot) - atlas.lyFromHome(atlas.get(id).position)) < atlas.get(id).radiusLy * 3);
  }
});

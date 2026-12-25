// The parts of the interface that belong to the universe: Light from home, the map, the picker, cards and the notice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAtlas } from '../../src/core/atlas.js';
import { OLDEST_LIGHT_LY, distanceAtLookback } from '../../src/core/cosmology.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { PLACES } from '../../src/galaxy/places/index.js';
import { buildPlaceCard, kindOf } from '../../src/ui/body-facts.js';
import { createCrossingWatch } from '../../src/ui/crossing.js';
import { lightFromHome } from '../../src/ui/history.js';
import { MAP_VIEWS, WHOLE_GALAXY, mapMiddle, onMap, shortLy, viewFor } from '../../src/ui/map-math.js';
import { matches, pickerSections, plain } from '../../src/ui/picker-groups.js';
import { PLACE_FACTS } from '../../src/ui/place-facts.js';
import { isDisplayed } from '../../src/ui/journey.js';
import { UNIVERSE_PLACES } from '../../src/universe/places/index.js';

const date = new Date('2026-12-24T19:00:00Z');
const system = createSolarSystem(date);
const atlas = createAtlas(system, [...PLACES, ...UNIVERSE_PLACES].map((place) => ({ ...place, drawn: true })));
const beyond = atlas.places.filter(({ extragalactic }) => extragalactic);
const at = (id) => lightFromHome(atlas.lyFromHome(atlas.get(id).position), date);
const ALIVE = { // millions of years ago, from CREDITS.md
  tools: [2.6, 2.9], lastDinosaurs: [66, 70], barelyOnLand: [408, 428],
};
const isIn = (id, [last, first]) => {
  const years = (date.getUTCFullYear() - at(id).year) / 1e6;
  assert.ok(years > last && years < first, `${id}: ${years} million years`);
};

test('the light at each real galaxy left Earth when its card says', () => {
  for (const id of ['andromeda', 'm32', 'm110']) assert.match(at(id).event, /^Early humans in Africa were making simple stone tools/);
  isIn('andromeda', [1.8, ALIVE.tools[1]]);
  assert.equal(at('andromeda').ago, 'about 2.5 million years ago');
  assert.match(at('antennae').event, /age of dinosaurs was near its end/);
  isIn('antennae', ALIVE.lastDinosaurs);
  assert.match(at('cartwheel').event, /barely reached the land/);
  isIn('cartwheel', ALIVE.barelyOnLand);
  assert.match(at('large-magellanic-cloud').event, /our own species/); // younger than our species is old
});

test('farther out than Earth is old, no light from Earth has arrived', () => {
  const late = lightFromHome(distanceAtLookback(4.5e9), date);
  assert.ok(late.fromEarth && /newly formed/.test(late.event));
  const early = lightFromHome(distanceAtLookback(8e9), date);
  assert.ok(!early.fromEarth);
  assert.match(early.event, /set out about 8 billion years ago, before the Sun or Earth existed/);
  assert.match(lightFromHome(OLDEST_LIGHT_LY, date).event, /set out about 13.8 billion years ago, before Earth or the Milky Way existed/);
  for (const id of ['tempest', 'hearth', 'pale-drifter']) assert.ok(at(id).event.length < 120, id);
});

test('every place out there has a card that says what is real', () => {
  for (const place of beyond) {
    const card = buildPlaceCard(place, atlas, 'mi', { label: place.label, note: place.note });
    assert.ok(card.summary.length > 40, `${place.id} has no summary`);
    if (place.group === 'edge') continue;
    assert.ok(card.seen, `${place.id} does not say how it was seen`);
    if (place.group === 'imagined') assert.ok(card.truth.every(({ label }) => label === 'imagined'), `${place.id} claims something real`);
    for (const [name, value] of card.rows) assert.ok(name && value && !/NaN|undefined/.test(value), `${place.id}: ${name} ${value}`);
  }
  for (const id of Object.keys(PLACE_FACTS)) assert.ok(atlas.has(id), `${id} is not a place`);
  assert.deepEqual(['andromeda', 'tempest', 'duel', 'milky-way'].map((id) => kindOf(atlas.get(id), system)), ['Galaxy', 'Imagined galaxy', 'Imagined place', 'Our galaxy, from outside']);
});

test('the Universe tab lists every place once, small ones beside their large neighbor', () => {
  const sections = pickerSections(atlas).filter(({ tab }) => tab === 'universe');
  const listed = sections.flatMap(({ groups }) => groups.flatMap(({ body, moons }) => [body.id, ...moons.map(({ id }) => id)]));
  assert.deepEqual([...listed].sort(), beyond.filter(({ secret }) => !secret).map(({ id }) => id).sort());
  const beside = (id) => sections.flatMap(({ groups }) => groups).find(({ body }) => body.id === id).moons.map((moon) => moon.id).sort();
  assert.deepEqual([beside('andromeda'), beside('tempest')], [['m110', 'm32'], ['duel']]);
  const [galaxies] = sections;
  const far = galaxies.groups.map(({ body }) => atlas.lyFromHome(body.position));
  assert.ok(far.every((ly, i) => i === 0 || ly > far[i - 1]), 'nearest first');
});

test('search finds galaxies by any name people use', () => {
  const all = pickerSections(atlas).flatMap(({ groups }) => groups.flatMap(({ body, moons }) => [body, ...moons]));
  const best = (text) => all.reduce((top, body) => (matches(body, plain(text)) > (top ? matches(top, plain(text)) : 0) ? body : top), null)?.id;
  for (const [text, id] of [['m31', 'andromeda'], ['andromeda', 'andromeda'], ['M82', 'cigar'], ['messier 104', 'sombrero'], ['ngc 4038', 'antennae'], ['m87', 'm87'],
    ['cartwheel', 'cartwheel'], ['lmc', 'large-magellanic-cloud'], ['tempest', 'tempest'], ['jellyfish', 'pale-drifter'], ['hearth', 'hearth'], ['duel', 'duel']]) assert.equal(best(text), id, text);
});

test('the notice comes once on entering an Imagined galaxy, and not again inside it', () => {
  const watch = createCrossingWatch();
  const here = (id, near = true) => ({ body: atlas.get(id), near });
  assert.equal(watch(here('andromeda')), null);
  assert.deepEqual(watch(here('tempest')), { entered: 'tempest' });
  assert.equal(watch(here('duel')), null);
  assert.equal(watch(here('tempest')), null);
  assert.deepEqual(watch(here('tempest', false)), { left: 'tempest' });
  assert.deepEqual(watch(here('domes')), { entered: 'domes' });
});

test('the map opens on the closest view that shows the ship and our galaxy', () => {
  const nameFor = (id) => MAP_VIEWS[viewFor(onMap(atlas.get(id).position))].name;
  assert.deepEqual(['earth', 'andromeda', 'cigar', 'cartwheel', 'tempest'].map(nameFor),
    ['The whole galaxy', 'The nearest galaxies', 'Galaxies near ours', 'Threads and voids', 'Past the maps']);
  for (let i = 1; i < MAP_VIEWS.length; i++) assert.ok(MAP_VIEWS[i].halfLy < MAP_VIEWS[i - 1].halfLy);
  for (const place of beyond) {
    const ship = onMap(place.position);
    for (const { halfLy } of MAP_VIEWS.slice(0, WHOLE_GALAXY + 1)) {
      const middle = mapMiddle(ship, halfLy);
      assert.ok(Math.hypot(ship.x - middle.x, ship.y - middle.y) < halfLy * 0.73, `the ship at ${place.id} is on the map`);
    }
  }
  assert.deepEqual([shortLy(5000), shortLy(2e7), shortLy(1e10)], ['5,000 ly', '20 million ly', '10 billion ly']);
});

test('on The Last Journey the display stays away until it is asked for in the stillness', () => {
  assert.ok(isDisplayed('off', false, 100, false));
  for (const phase of ['out', 'home']) assert.ok(!isDisplayed(phase, true, 0, true), phase);
  assert.ok(!isDisplayed('still', false, 0, false), 'moving the mouse is not enough');
  assert.ok(isDisplayed('still', true, 1, false) && !isDisplayed('still', true, 30, false), 'it goes again by itself');
  assert.ok(isDisplayed('still', false, 100, true), 'but not from under an open panel');
});

test('no list gives the edge away', () => {
  const listed = pickerSections(atlas).flatMap(({ groups }) => groups.flatMap(({ body, moons }) => [body, ...moons]));
  assert.ok(listed.length > 60 && listed.every(({ id, secret }) => id !== 'edge' && !secret));
});

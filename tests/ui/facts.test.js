import test from 'node:test';
import assert from 'node:assert/strict';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { FACTS } from '../../src/ui/facts.js';
import { buildCard, orbitDays, spinDays, surfaceGravity } from '../../src/ui/body-facts.js';

const system = createSolarSystem(new Date('2026-12-22T19:00:00Z'));
const look = { label: 'modeled', note: 'A test look.' };
const near = (value, expected, tolerance, name) => assert.ok(Math.abs(value - expected) <= tolerance, `${name}: ${value}, expected ${expected}`);

test('every world has a complete card in both unit systems', () => {
  assert.deepEqual(Object.keys(FACTS).sort(), system.bodies.map(({ id }) => id).sort());
  for (const body of system.bodies) {
    for (const units of ['mi', 'km']) {
      const card = buildCard(body, system, units, look);
      const text = JSON.stringify(card);
      assert.ok(card.summary.length > 60 && card.seen.length > 10, body.id);
      assert.ok(card.rows.length >= 4, body.id);
      assert.ok(!/NaN|undefined|Infinity|null/.test(text), `${body.id}: ${text}`);
      assert.ok(units === 'mi' || !/\b(miles|feet|mi)\b/.test(text), `${body.id} shows miles in kilometers mode: ${text}`);
      assert.ok(units === 'km' || !/\b(km|meters)\b/.test(text), `${body.id} shows kilometers in miles mode: ${text}`);
    }
  }
});

test('moon positions are labeled Modeled and planet sizes Real data', () => {
  for (const body of system.bodies) {
    const { truth } = buildCard(body, system, 'mi', look);
    assert.equal(truth[0].label, 'real');
    assert.equal(truth.some(({ label, text }) => label === 'modeled' && /place/.test(text)), body.kind === 'moon', body.id);
    assert.equal(truth.at(-1).text, look.note);
  }
});

test('years, days and gravity match NASA figures', () => {
  // JPL planetary physical parameters: orbit in years, spin in days. Neptune's
  // day is the newer IAU 2015 value, from tracking its clouds.
  const expected = {
    mercury: [0.2408467, 58.6462], venus: [0.61519726, 243.018], earth: [1.0000174, 0.99726968],
    mars: [1.8808476, 1.02595676], jupiter: [11.862615, 0.41354], saturn: [29.447498, 0.44401],
    uranus: [84.016846, 0.71833], neptune: [164.79132, 0.66526], pluto: [247.92065, 6.3872], ceres: [4.61, 0.37809042],
  };
  for (const [id, [years, days]] of Object.entries(expected)) {
    near(orbitDays(system.get(id)) / 365.25, years, years * 0.005, `${id} year`);
    near(spinDays(system.get(id)), days, days * 0.001, `${id} day`);
  }
  near(surfaceGravity(system.get('moon')), 1.62, 0.01, 'Moon gravity');
  near(surfaceGravity(system.get('titan')), 1.35, 0.01, 'Titan gravity');
  near(orbitDays(system.get('titan')), 15.9454, 0.01, 'Titan orbit');
});

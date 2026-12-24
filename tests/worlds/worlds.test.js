import test from 'node:test';
import assert from 'node:assert/strict';
import { createSweep } from '../../src/worlds/sweep.js';
import { existsSync } from 'node:fs';
import { CATALOG } from '../../src/core/catalog.js';
import { createSolarSystem } from '../../src/core/solar-system.js';
import { AU_KM } from '../../src/core/units.js';
import { clearanceRadiusKm } from '../../src/core/collision.js';
import { LOOKS, isMagnified, shownAlbedo, wantedWidth } from '../../src/worlds/looks.js';
import { apparentMagnitude, matteSpherePhase, pointBrightness, sunMagnitude } from '../../src/worlds/brightness.js';
import { NEPTUNE_RINGS, RING_SYSTEMS, SATURN_GAPS, SATURN_RINGS, URANUS_RINGS, bakeRing, saturnRingAt } from '../../src/worlds/ring-profile.js';
import { KIRKWOOD_GAPS, kuiperBelt, mainBelt, trojans } from '../../src/worlds/belt-model.js';
import { isDeepEclipse, shadowCasters } from '../../src/worlds/eclipses.js';

const asset = (name) => existsSync(new URL(`../../assets/worlds/${name}`, import.meta.url));

test('every world except the Sun has a look, a note and all its map sizes', () => {
  for (const body of CATALOG) {
    if (body.id === 'sun') continue;
    const look = LOOKS[body.id];
    assert.ok(look, body.id);
    assert.ok(['real', 'modeled', 'imagined'].includes(look.label), body.id);
    assert.ok(look.note.length > 40, body.id);
    for (let w = 1024; w <= look.map; w *= 2) assert.ok(asset(`${body.id}-${w / 1024}k.webp`), `${body.id} ${w}`);
    for (let w = 1024; w <= (look.slopes ?? 0); w *= 2) assert.ok(asset(`${body.id}-n-${w / 1024}k.jpg`), `${body.id} slopes ${w}`);
    for (let w = 1024; w <= (look.masks ?? 0); w *= 2) assert.ok(asset(`${body.id}-masks-${w / 1024}k.jpg`), `${body.id} masks ${w}`);
    if (look.shape) assert.ok(asset(`${body.id}-shape.bin`), `${body.id} shape`);
  }
});

test('stand-in surfaces are never labeled as real data', () => {
  for (const id of ['deimos', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon', 'proteus', 'venus', 'uranus', 'neptune']) {
    assert.equal(LOOKS[id].label, 'modeled', id);
  }
});

test('the ship stays above clouds and haze that hide the ground', () => {
  for (const body of CATALOG) {
    assert.ok(clearanceRadiusKm(body) > body.radiusKm + (body.cloudTopKm ?? 0), body.id);
  }
});

test('brightness keeps its order from the darkest world to the brightest', () => {
  assert.ok(shownAlbedo(0.07) < shownAlbedo(0.12) && shownAlbedo(0.12) < shownAlbedo(0.5) && shownAlbedo(0.5) < shownAlbedo(1));
});

test('maps are picked by size on screen and by quality', () => {
  assert.equal(wantedWidth(4096, 4096, 0.5), 0);
  assert.equal(wantedWidth(4096, 4096, 50), 1024);
  assert.equal(wantedWidth(4096, 4096, 400), 4096);
  assert.equal(wantedWidth(4096, 1024, 400), 1024);
  assert.equal(wantedWidth(2048, 4096, 400), 2048);
  assert.equal(isMagnified(4096, 400), false);
  assert.equal(isMagnified(4096, 4000), true);
});

test('magnitudes match the real sky', () => {
  // Jupiter at opposition is about -2.9, the full Moon about -12.7.
  const jupiter = apparentMagnitude({ albedo: 0.538, radiusKm: 71492, sunKm: 4.95 * AU_KM, viewerKm: 3.95 * AU_KM, phaseAngle: 0 });
  assert.ok(Math.abs(jupiter + 2.9) < 0.15, `Jupiter ${jupiter}`);
  const moon = apparentMagnitude({ albedo: 0.12, radiusKm: 1737.4, sunKm: AU_KM, viewerKm: 384400, phaseAngle: 0 });
  assert.ok(Math.abs(moon + 12.7) < 0.15, `Moon ${moon}`);
  assert.ok(Math.abs(sunMagnitude(39.5 * AU_KM) + 18.8) < 0.1);
  assert.equal(matteSpherePhase(0), 1);
  assert.ok(Math.abs(matteSpherePhase(Math.PI)) < 1e-12);
  assert.ok(pointBrightness(-4) > pointBrightness(0) && pointBrightness(0) > pointBrightness(6));
  assert.equal(pointBrightness(12), 0);
});

test('Saturn rings: gaps are clear, the B ring is densest, edges are where they were measured', () => {
  const middle = ([a, b]) => (a + b) / 2;
  assert.equal(saturnRingAt(middle(SATURN_GAPS.encke)).tau, 0);
  assert.equal(saturnRingAt(SATURN_GAPS.keeler[0] + 5).tau, 0);
  assert.equal(saturnRingAt(77900).tau, 0);
  const average = ([a, b]) => {
    let sum = 0;
    for (let i = 0; i < 400; i++) sum += saturnRingAt(a + ((b - a) * (i + 0.5)) / 400).tau;
    return sum / 400;
  };
  const { c, b, cassini, a } = SATURN_RINGS;
  assert.ok(average(b) > 1.2 && average(b) > average(a) * 2);
  assert.ok(average(a) > 0.4 && average(a) < 0.9);
  assert.ok(average(c) < 0.35 && average(cassini) < 0.25);
  assert.equal(b[1], 117507);
  assert.equal(a[1], 136780);
});

test('baked rings hold light only between the measured edges', () => {
  for (const [name, system] of Object.entries(RING_SYSTEMS)) {
    const data = bakeRing(system, 2048);
    assert.ok(data.some((value, i) => i % 4 === 0 && value > 0), `${name} is visible`);
    assert.ok(CATALOG.find((body) => body.id === name).radiusKm < system.innerKm, `${name} rings are outside the planet`);
  }
  const uranus = RING_SYSTEMS.uranus;
  for (const [ring, center] of [...URANUS_RINGS]) assert.ok(uranus.at(center).tau > 0, `Uranus ${ring}`);
  for (const [ring, center] of [...NEPTUNE_RINGS]) assert.ok(RING_SYSTEMS.neptune.at(center).tau > 0, `Neptune ${ring}`);
  assert.equal(uranus.at(49000).tau, 0);
});

test('the main belt lies between Mars and Jupiter and keeps its gaps', () => {
  const points = mainBelt(4000);
  let inside = 0;
  for (let i = 0; i < points.length; i += 3) {
    const au = Math.hypot(points[i], points[i + 1], points[i + 2]) / AU_KM;
    if (au > 1.6 && au < 4.6) inside += 1;
  }
  assert.ok(inside / 4000 > 0.99);
  assert.equal(KIRKWOOD_GAPS.length, 4);
  assert.deepEqual(mainBelt(50), mainBelt(50), 'the same dots every time');
});

test('the Kuiper belt is beyond Neptune, and the Trojans share Jupiter\'s orbit', () => {
  const far = kuiperBelt(2000);
  let beyond = 0;
  for (let i = 0; i < far.length; i += 3) if (Math.hypot(far[i], far[i + 1], far[i + 2]) / AU_KM > 28) beyond += 1;
  assert.ok(beyond / 2000 > 0.97);
  const jupiter = createSolarSystem(new Date('2026-12-22T19:00:00Z')).get('jupiter').position;
  const swarm = trojans(1000, jupiter);
  const here = Math.atan2(jupiter.y, jupiter.x);
  let sum = 0;
  for (let i = 0; i < swarm.length; i += 3) {
    const apart = Math.abs(Math.atan2(Math.sin(Math.atan2(swarm[i + 1], swarm[i]) - here), Math.cos(Math.atan2(swarm[i + 1], swarm[i]) - here)));
    sum += apart;
    assert.ok(apart > 0.3, 'none sit on top of Jupiter');
  }
  assert.ok(Math.abs(sum / 1000 - Math.PI / 3) < 0.08);
});

test('the total solar eclipse of August 12, 2026 puts the Moon in front of the Sun', () => {
  const eclipse = createSolarSystem(new Date('2026-08-12T17:46:00Z'));
  assert.deepEqual(shadowCasters(eclipse.get('earth'), eclipse).map((body) => body.id), ['moon']);
  const ordinary = createSolarSystem(new Date('2026-08-20T17:46:00Z'));
  assert.deepEqual(shadowCasters(ordinary.get('earth'), ordinary), []);
});

test('the total lunar eclipse of June 26, 2029 puts the Moon in Earth\'s full shadow', () => {
  const system = createSolarSystem(new Date('2029-06-26T03:22:00Z'));
  assert.equal(isDeepEclipse(system.get('moon'), system.get('earth'), system.get('sun')), true);
});

test('looks that differ from what eyes would see say so', () => {
  assert.match(LOOKS.venus.note, /ultraviolet/);
  assert.match(LOOKS.venus.note, /human eye/);
  assert.match(LOOKS.earth.note, /brighter than the eye would see/);
  for (const id of ['pluto', 'charon', 'triton', 'mimas']) assert.match(LOOKS[id].note, /filled[ -]in/, id);
});

test('the picture of the streamers is used only once all of it fits the view', () => {
  const sweep = createSweep(120);
  const frames = (count, poseAt) => Array.from({ length: count }, (_, i) => sweep.next(poseAt(i)));
  const first = frames(20, () => [0, 1]);
  assert.deepEqual(first[0], { from: 0, to: 0, usable: false }, 'not before the view is known to rest');
  assert.equal(first.findIndex(({ usable }) => usable), 12, 'all of it is made in a few frames');
  assert.ok(first.at(-1).to - first.at(-1).from <= 2, 'then a few rows at a time');
  assert.ok(frames(400, (i) => [i * 2e-6, 1]).every(({ usable }) => usable), 'drifting slowly keeps it');
  assert.ok(frames(30, (i) => [i * 0.01, 1]).every(({ usable, to }) => !usable && to === 0), 'hurrying past does without it');
  assert.equal(frames(20, () => [0.29, 1]).at(-1).usable, true, 'and it comes back');
});

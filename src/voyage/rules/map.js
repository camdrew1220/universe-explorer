// Where everything in Chapter 1 is. Pure data, in meters: +Y is up, the Sinking Star
// lies along -Z, and +Z is the dark that every lost ship faces.

import { add, addScaled, cross, distance, normalize, scale, sub, vec } from '../../core/vec3.js';
import { createRandom } from './math.js';

export const HUSK = Object.freeze({
  center: vec(0, 0, 0),
  shellRadius: 13,
  ship: Object.freeze({ center: vec(0, 46, 250), length: 520, radius: 62 }), // the great ship around it
});

export const RING = Object.freeze({
  center: vec(-2600, 150, -1450), radius: 330, inner: 520, outer: 1010, reach: 1250,
});
export const STORM = Object.freeze({ center: vec(0, -1150, -2900), radius: 1100, reach: 1800 });
export const MOON = Object.freeze({ center: vec(2500, 40, -1400), radius: 300, dark: 820, reach: 1080 });
export const STAR = Object.freeze({ center: vec(0, 450, -6000), radius: 780, reach: 2300, heat: 1500, haven: 1380 });

/** The three that can be done in any order, and what each one grows. */
export const PLACES = Object.freeze(['ring', 'storm', 'moon']);
export const GROWS = Object.freeze({ ring: 'roots', storm: 'shield', moon: 'blossoms' });
export const PARTS = Object.freeze(['roots', 'leaves', 'shield', 'blossoms']);
export const CENTERS = Object.freeze({ husk: HUSK.center, ring: RING.center, storm: STORM.center, moon: MOON.center, star: STAR.center });
export const REACH = Object.freeze({ husk: 700, ring: RING.reach, storm: STORM.reach, moon: MOON.reach, star: STAR.reach });

// The rings lean, so that flying in from the Husk shows them as a wide road of light.
const flat = (v) => normalize({ x: v.x, y: 0, z: v.z });
const ringU = flat(sub(HUSK.center, RING.center));
const ringNormal = normalize(add(vec(0, 1, 0), scale(cross(ringU, vec(0, 1, 0)), 0.36)));
const ringV = normalize(cross(ringNormal, ringU));
export const RING_AXES = Object.freeze({ u: normalize(cross(ringV, ringNormal)), v: ringV, n: ringNormal });

/** A spot in the rings: degrees around from the first shelter, distance from the middle, height above. */
export function ringSpot(degrees, radius, height = 0) {
  const a = ((degrees - 58) * Math.PI) / 180;
  const { u, v, n } = RING_AXES;
  return add(RING.center, add(add(scale(u, Math.cos(a) * radius), scale(v, Math.sin(a) * radius)), scale(n, height)));
}

/** A spot above the storm: degrees from the top (toward the star is positive), meters to the right, height. */
export function stormSpot(degrees, right, height) {
  const a = (degrees * Math.PI) / 180;
  const r = STORM.radius;
  const direction = normalize({ x: right / r, y: Math.cos(a), z: -Math.sin(a) });
  return addScaled(STORM.center, direction, r + height);
}

/** A spot over the moon: degrees around from the side that faces the Husk, degrees up, height. */
const moonU = flat(sub(HUSK.center, MOON.center));
const moonV = cross(vec(0, 1, 0), moonU);
export function moonSpot(around, up, height) {
  const a = (around * Math.PI) / 180;
  const e = (up * Math.PI) / 180;
  const level = add(scale(moonU, Math.cos(a)), scale(moonV, Math.sin(a)));
  return addScaled(MOON.center, add(scale(level, Math.cos(e)), vec(0, Math.sin(e), 0)), MOON.radius + height);
}

/** Near the top of the moon, on the ground: meters toward the Husk and to the side. The middle of something 20 m tall. */
const beside = (toward, side) => {
  const at = add(scale(moonU, toward), scale(moonV, side));
  return add(MOON.center, vec(at.x, Math.sqrt(MOON.radius ** 2 - at.x ** 2 - at.z ** 2) + 9, at.z));
};

const towardHusk = normalize(add(flat(sub(HUSK.center, STAR.center)), vec(0, -0.12, 0)));

/** Everything that can be given light. `rest` marks safe places; `hidden` ones wait for the pulse. */
export const THINGS = Object.freeze([
  { id: 'husk-shelter', kind: 'shelter', place: 'husk', position: vec(120, 26, -400), stock: 0 },

  { id: 'ring-shelter', kind: 'shelter', place: 'ring', position: ringSpot(43, 1130, 10) },
  { id: 'ring-1', kind: 'blossom', place: 'ring', position: ringSpot(20, 880, 24) },
  { id: 'ring-2', kind: 'blossom', place: 'ring', position: ringSpot(44, 700, -26) },
  { id: 'ring-3', kind: 'blossom', place: 'ring', position: ringSpot(68, 860, 34) },
  { id: 'ring-4', kind: 'blossom', place: 'ring', position: ringSpot(92, 690, -20) },
  { id: 'ring-5', kind: 'blossom', place: 'ring', position: ringSpot(114, 850, 22) },
  { id: 'ring-lost', kind: 'lost', place: 'ring', position: ringSpot(140, 790, 0) },
  { id: 'ring-far-shelter', kind: 'shelter', place: 'ring', position: ringSpot(157, 960, 30) },
  { id: 'ring-hidden', kind: 'blossom', place: 'ring', position: ringSpot(128, 560, 60), hidden: true },

  { id: 'storm-1', kind: 'shelter', place: 'storm', position: stormSpot(-47, 0, 95) },
  { id: 'storm-2', kind: 'shelter', place: 'storm', position: stormSpot(-4, 170, 80) },
  { id: 'storm-3', kind: 'shelter', place: 'storm', position: stormSpot(36, -90, 90) },
  { id: 'storm-lost', kind: 'lost', place: 'storm', position: stormSpot(43, 60, 70) },
  { id: 'storm-hidden', kind: 'blossom', place: 'storm', position: stormSpot(17, -240, 50), hidden: true },

  { id: 'moon-shelter', kind: 'shelter', place: 'moon', position: moonSpot(0, 4, 590) },
  { id: 'moon-1', kind: 'lamp', place: 'moon', position: moonSpot(-24, 14, 40) },
  { id: 'moon-2', kind: 'lamp', place: 'moon', position: moonSpot(30, 22, 36) },
  { id: 'moon-3', kind: 'lamp', place: 'moon', position: moonSpot(-46, 48, 34) },
  { id: 'moon-4', kind: 'lamp', place: 'moon', position: moonSpot(52, 54, 34) },
  { id: 'moon-5', kind: 'lamp', place: 'moon', position: moonSpot(2, 56, 30) },
  { id: 'moon-garden', kind: 'garden', place: 'moon', position: moonSpot(0, 90, 34) },
  { id: 'moon-seed-1', kind: 'seed', place: 'moon', position: beside(-46, -6.5) },
  { id: 'moon-seed-2', kind: 'seed', place: 'moon', position: beside(-46, 6.5) },
  { id: 'moon-hidden', kind: 'blossom', place: 'moon', position: moonSpot(120, 40, 60), hidden: true },

  { id: 'star-shelter', kind: 'shelter', place: 'star', position: addScaled(STAR.center, towardHusk, STAR.haven), hidden: true },
  { id: 'star', kind: 'star', place: 'star', position: STAR.center },
].map((thing) => Object.freeze({ stock: thing.kind === 'shelter' ? 1 : 0, ...thing })));

/**
 * Which way each arch stands, as a yaw. It never moves, so it frames the same view from wherever I come.
 * The first arch of a place can be reached from any other place, so it stands (in degrees) between those
 * ways: seen from its side it would be no arch, only a pile.
 */
export const FACES = Object.freeze(Object.fromEntries(Object.entries({
  'husk-shelter': STAR.center, 'ring-shelter': 90, 'ring-far-shelter': STAR.center,
  'storm-1': -35, 'storm-2': 'storm-3', 'storm-3': STAR.center, 'moon-shelter': -95, 'star-shelter': STAR.center,
}).map(([id, to]) => {
  if (typeof to === 'number') return [id, (to * Math.PI) / 180];
  const at = (name) => THINGS.find((thing) => thing.id === name).position;
  const { x, z } = sub(typeof to === 'string' ? at(to) : to, at(id));
  return [id, Math.atan2(-x, -z)];
})));

/** Where the ship wakes in each place when it is opened directly, for testing. */
export const STARTS = Object.freeze({ husk: 'husk-shelter', ring: 'ring-shelter', storm: 'storm-1', moon: 'moon-shelter', star: 'star-shelter' });

/** Drifting sparks: first a trail that teaches gathering, then faint roads between the places. */
export const MOTES = Object.freeze((() => {
  const random = createRandom(7);
  const motes = [];
  const trail = (from, to, count, wander, skip = 0.12) => {
    const along = normalize(sub(to, from));
    const side = normalize(cross(along, vec(0, 1, 0)));
    const up = cross(side, along);
    for (let i = 0; i < count; i++) {
      const t = skip + ((1 - 2 * skip) * i) / Math.max(1, count - 1);
      const swing = t * 9;
      motes.push(addScaled(addScaled(addScaled(from, along, distance(from, to) * t), side, Math.sin(swing) * wander), up, Math.cos(swing * 0.8) * wander * 0.6));
    }
  };
  const at = (id) => THINGS.find((thing) => thing.id === id).position;
  trail(vec(0, 0, -30), at('husk-shelter'), 9, 14, 0.14);
  for (const id of ['ring-shelter', 'storm-1', 'moon-shelter']) trail(at('husk-shelter'), at(id), 12, 30);
  trail(at('ring-far-shelter'), at('storm-1'), 12, 30);
  trail(at('storm-1'), at('moon-shelter'), 12, 30);
  trail(at('moon-shelter'), at('ring-shelter'), 14, 40, 0.2);
  for (const id of ['ring-far-shelter', 'moon-garden']) trail(at(id), at('star-shelter'), 18, 34, 0.1);
  trail(at('storm-3'), at('star-shelter'), 7, 26, 0.15);
  // In the storm a few sparks hang off the straight way, for the brave.
  trail(stormSpot(-42, 20, 100), stormSpot(-9, 160, 90), 5, 60);
  trail(stormSpot(2, 150, 90), stormSpot(31, -70, 95), 5, 60);
  // Gold dust in the rings.
  for (let i = 0; i < 26; i++) motes.push(ringSpot(8 + random() * 145, 640 + random() * 300, (random() - 0.5) * 90));
  return motes.map((position) => Object.freeze({ ...position }));
})());

/** Ice big enough to bump into. */
export const ICE = Object.freeze((() => {
  const random = createRandom(31);
  const keepClear = THINGS.filter((thing) => thing.place === 'ring');
  const ice = [];
  while (ice.length < 210) {
    const position = ringSpot(random() * 360, 560 + 420 * Math.sqrt(random()), (random() - 0.5) * 110);
    const radius = 7 + 25 * random() ** 2.4;
    if (keepClear.some((thing) => distance(thing.position, position) < radius + (thing.kind === 'lost' ? 105 : 58))) continue;
    ice.push(Object.freeze({ position, radius, spin: random() * 6 }));
  }
  return ice;
})());

/** The opened shells of the garden, measured from it: where each stands, its size and how it leans. */
export const SHELLS = Object.freeze((() => {
  const random = createRandom(12);
  const garden = THINGS.find(({ id }) => id === 'moon-garden').position;
  const seeds = THINGS.filter(({ kind }) => kind === 'seed').map(({ position }) => sub(position, garden));
  return Array.from({ length: 15 }, (_, k) => {
    const a = ((k + 0.5 * random()) / 15) * Math.PI * 2;
    let r = 44 + 30 * random();
    while (seeds.some((seed) => Math.hypot(seed.x - Math.cos(a) * r, seed.z - Math.sin(a) * r) < 27)) r += 4;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    return Object.freeze({ x, y: Math.sqrt(MOON.radius ** 2 - x * x - z * z) - MOON.radius - 35, z, size: 2.6 + 0.9 * random(), turn: random() * 6.28, lean: 0.1 + 0.16 * random(), open: 0.72 + 0.28 * random() });
  });
})());

/** Spires of black glass on the moon, from foot to tip. */
export const SPIRES = Object.freeze((() => {
  const random = createRandom(52);
  const keepClear = THINGS.filter((thing) => thing.place === 'moon');
  const spires = [];
  while (spires.length < 90) {
    const around = random() * 360;
    const up = -30 + random() * 104;
    const tall = 18 + 70 * random() ** 1.8;
    const foot = moonSpot(around, up, -8);
    const tip = moonSpot(around + (random() - 0.5) * 5, up + (random() - 0.5) * 5, tall);
    if (keepClear.some(({ position }) => distance(position, foot) < 66 || distance(position, tip) < 50) || SHELLS.some((shell) => distance(add(moonSpot(0, 90, 34), shell), foot) < 24)) continue;
    spires.push(Object.freeze({ foot, tip, radius: 4 + tall * 0.12 }));
  }
  return spires;
})());

/** Worlds nobody can fly through. */
export const SOLID = Object.freeze([
  { center: RING.center, radius: RING.radius },
  { center: STORM.center, radius: STORM.radius + 14 },
  { center: MOON.center, radius: MOON.radius + 5 },
  { center: STAR.center, radius: STAR.radius + 90 },
].map(Object.freeze));

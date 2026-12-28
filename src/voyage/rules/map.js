// Where everything in Chapter 1 is. Pure data, in meters: +Y is up, the Sinking Star
// lies along -Z, and +Z is the dark that every lost ship faces.

import { add, addScaled, cross, distance, dot, normalize, scale, sub, vec } from '../../core/vec3.js';
import { createRandom, nearestOn } from './math.js';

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

/** The same from a flat map of its top: meters to the right, and meters toward the star. */
export const stormFlat = (right, on, height) => stormSpot((on / (STORM.radius + 90)) * (180 / Math.PI), right, height);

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
  { id: 'storm-4', kind: 'shelter', place: 'storm', position: stormFlat(-560, 130, 90), stock: 0 },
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
  { id: 'moon-hidden', kind: 'blossom', place: 'moon', position: moonSpot(-140, 40, 60), hidden: true },

  { id: 'star-shelter', kind: 'shelter', place: 'star', position: addScaled(STAR.center, towardHusk, STAR.haven), hidden: true },
  { id: 'star', kind: 'star', place: 'star', position: STAR.center },

  // Shards of black glass that float over the moon (rules/glass.js), the first where the light of the star still comes.
  { id: 'glass-1', kind: 'shard', place: 'moon', position: moonSpot(-62, 14, 62) },
  { id: 'glass-2', kind: 'shard', place: 'moon', position: moonSpot(-9, 22, 62) },
  { id: 'glass-3', kind: 'shard', place: 'moon', position: moonSpot(43, 26, 62) },
  { id: 'glass-4', kind: 'shard', place: 'moon', position: moonSpot(94, 30, 62) },
  { id: 'glass-5', kind: 'shard', place: 'moon', position: moonSpot(150, 49, 62) },
  { id: 'glass-6', kind: 'shard', place: 'moon', position: moonSpot(-74, 48, 62) }, // these two stand nearer to the garden, but behind cliffs
  { id: 'glass-7', kind: 'shard', place: 'moon', position: moonSpot(79, 58, 62) },
].map((thing) => Object.freeze({ stock: thing.kind === 'shelter' ? 1 : 0, ...thing })));

/**
 * The canyon of cloud that winds through the storm from arch to arch, in three runs, each tighter than the one before (rules/race.js).
 * `points`: every few meters `{ position, s, wide, ahead, right }`, `s` meters from its start and `wide` from its middle to the cloud.
 * `bends`: where it turns, `{ s, side, wall, inside }`: `side` is 1 for a turn to the left, then a spot in the wall just around the corner, where the light burns that shows the way, and one close to the wall on the short side.
 */
export const RUNS = Object.freeze([
  { from: 'storm-1', to: 'storm-2', wide: 80, way: [[0, -977, 95], [110, -820, 90], [255, -690, 85], [295, -520, 110], [130, -415, 120], [-85, -335, 90], [-120, -165, 75], [30, -60, 85], [170, -83, 80]] },
  { from: 'storm-2', to: 'storm-4', wide: 67, way: [[170, -83, 80], [305, 60, 80], [245, 230, 100], [45, 255, 125], [-95, 115, 105], [-270, 70, 80], [-345, -110, 85], [-505, -170, 115], [-650, -50, 110], [-560, 130, 90]] },
  { from: 'storm-4', to: 'storm-3', wide: 55, way: [[-560, 130, 90], [-650, 300, 85], [-540, 445, 110], [-370, 390, 130], [-250, 285, 95], [-130, 420, 80], [-270, 560, 100], [-420, 690, 125], [-290, 830, 110], [-90, 748, 90]] },
].map(({ from, to, wide, way }) => {
  const EACH = 8;
  const bend = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
  const dense = [];
  for (let i = 0; i < way.length - 1; i++) for (let k = 0; k < 40; k++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((n) => way[Math.min(way.length - 1, Math.max(0, i + n))]);
    dense.push(stormFlat(...[0, 1, 2].map((n) => bend(a[n], b[n], c[n], d[n], k / 40))));
  }
  dense.push(stormFlat(...way.at(-1)));
  const points = [{ position: dense[0], s: 0 }];
  let s = 0;
  for (let i = 1; i < dense.length; i++) {
    const part = distance(dense[i - 1], dense[i]);
    while (points.length * EACH <= s + part) points.push({ position: addScaled(dense[i - 1], sub(dense[i], dense[i - 1]), (points.length * EACH - s) / part), s: points.length * EACH });
    s += part;
  }
  const long = s;
  points.forEach((point, i) => {
    point.ahead = normalize(sub(points[Math.min(points.length - 1, i + 2)].position, points[Math.max(0, i - 2)].position));
    point.right = normalize(cross(point.ahead, sub(point.position, STORM.center)));
    const end = Math.min(point.s, long - point.s);
    point.wide = wide + (112 - wide) * (1 - Math.min(1, Math.max(0, (end - 60) / 110)));
  });
  // It turns most sharply where the way 40 meters on leads farthest from the way 40 meters back.
  const turn = points.map((_, i) => { const [a, b] = [points[Math.max(0, i - 5)], points[Math.min(points.length - 1, i + 5)]]; return dot(cross(a.ahead, b.ahead), normalize(sub(points[i].position, STORM.center))); });
  const bends = [];
  points.forEach((point, i) => {
    const near = turn.slice(Math.max(0, i - 7), i + 8).map(Math.abs);
    if (Math.abs(turn[i]) < 0.4 || Math.abs(turn[i]) < Math.max(...near) || point.s < 90 || long - point.s < 110) return;
    const side = Math.sign(turn[i]); // to the left is positive
    const beyond = points[Math.min(points.length - 1, i + 19)];
    bends.push(Object.freeze({ s: point.s, side, wall: addScaled(beyond.position, beyond.right, side * beyond.wide * 1.1), inside: addScaled(point.position, point.right, -side * point.wide * 0.8) }));
  });
  return Object.freeze({ from, to, wide, long, points: Object.freeze(points.map(Object.freeze)), bends: Object.freeze(bends) });
}));

/**
 * Which way each arch stands, as a yaw. It never moves, so it frames the same view from wherever I come.
 * The first arch of a place can be reached from any other place, so it stands (in degrees) between those
 * ways: seen from its side it would be no arch, only a pile.
 */
export const FACES = Object.freeze(Object.fromEntries(Object.entries({
  'husk-shelter': STAR.center, 'ring-shelter': 90, 'ring-far-shelter': STAR.center,
  'storm-1': -35, 'storm-2': -42, 'storm-4': 25, 'storm-3': STAR.center, 'moon-shelter': -95, 'star-shelter': STAR.center,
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
  // In the storm they lead around each bend, close to the wall on its short side: that is the quickest way.
  for (const { bends, points } of RUNS) for (const { s, inside, side } of bends) {
    motes.push(inside);
    for (const [on, share] of [[-52, 0.42], [44, 0.58], [88, 0.2]]) {
      const point = points[Math.min(points.length - 1, Math.round((s + on) / points[1].s))];
      motes.push(addScaled(point.position, point.right, -side * point.wide * share));
    }
  }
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

/** Cliffs of black glass, in rows of great spires that touch: `{ foot, tip, radius }`. Neither ship nor light gets through. */
export const CLIFFS = Object.freeze([
  { from: [-112, 66], to: [-40, 65], count: 7, tall: 95, radius: 17 }, // between the sixth shard and the garden
  { from: [24, 70], to: [112, 68], count: 8, tall: 95, radius: 16 }, // between the seventh and the garden
  { from: [106, 25], to: [138, 33], count: 5, tall: 120, radius: 18 }, // these two are a canyon, from the fourth to the fifth
  { from: [106, 49], to: [130, 59], count: 4, tall: 110, radius: 17 },
].flatMap(({ from, to, count, tall, radius }) => Array.from({ length: count }, (_, i) => {
  const [around, up] = [0, 1].map((n) => from[n] + ((to[n] - from[n]) * i) / (count - 1));
  return Object.freeze({
    foot: moonSpot(around, up, -12), tip: moonSpot(around + 2 * Math.sin(i * 5), up - 1.5 * Math.cos(i * 3), tall * (0.8 + 0.35 * Math.abs(Math.sin(i * 2.7 + from[0])))),
    radius: radius * (0.85 + 0.3 * Math.abs(Math.sin(i * 1.9))),
  });
})));

/** Spires of black glass on the moon, from foot to tip. */
export const SPIRES = Object.freeze((() => {
  const random = createRandom(52);
  const keepClear = THINGS.filter((thing) => thing.place === 'moon' && thing.kind !== 'shard');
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
  // None stands in the way of the light, nor inside a cliff: there only the cliffs and the moon itself end it.
  const shards = THINGS.filter(({ kind }) => kind === 'shard' || kind === 'garden').map(({ position }) => position);
  const lines = shards.flatMap((a, i) => shards.slice(i + 1).filter((b) => distance(a, b) < 360).map((b) => [a, b]));
  const inTheWay = ({ foot, tip, radius }) => lines.some(([a, b]) => Array.from({ length: 40 }, (_, k) => addScaled(a, sub(b, a), k / 39)).some((p) => distance(nearestOn(foot, tip, p), p) < radius + 9));
  return spires.filter((spire) => !inTheWay(spire) && !CLIFFS.some(({ foot, radius }) => distance(foot, spire.foot) < radius + 14));
})());

/** Worlds nobody can fly through. */
export const SOLID = Object.freeze([
  { center: RING.center, radius: RING.radius },
  { center: STORM.center, radius: STORM.radius + 14 },
  { center: MOON.center, radius: MOON.radius + 5 },
  { center: STAR.center, radius: STAR.radius + 90 },
].map(Object.freeze));

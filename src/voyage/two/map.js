// Where everything in Chapter 2 is. Pure data, in meters. As in Chapter 1, +Y is up and +Z is the
// dark. I arrive out of the dark at the shore and go on toward -Z, to the center.

import { add, addScaled, cross, distance, normalize, sub, vec } from '../../core/vec3.js';
import { createRandom, nearestOn } from '../rules/math.js';

export const SHORE = Object.freeze({ center: vec(0, 0, -900), reach: 1750 });
/** The last star that burns there: at my back when I begin to fly, so that its light carries me on. */
export const PORT = Object.freeze({ center: vec(-250, 150, 880), radius: 85 });
export const NURSERY = Object.freeze({ center: vec(-2500, 0, -3900), reach: 1250 });
export const TWINS = Object.freeze({
  center: vec(150, 330, -5050), reach: 1250,
  apart: 300, // from the middle to each
  radii: Object.freeze([62, 106]), seconds: 96, // of one turn. The strong one is the smaller star today: it gave most of itself away (tales.js)
});
/** The black hole. `edge`: no light comes back from inside. `floor`: no nearer than this. */
export const SLOW = Object.freeze({ center: vec(2500, -60, -3900), reach: 1350, edge: 95, floor: 205 });
export const STAY = Object.freeze({ center: vec(0, -140, -7300), reach: 1050 });
export const CENTER = Object.freeze({ center: vec(0, 200, -9700), reach: 1400 });

/** The way to the middle of the crown, nine bright stars around which the sky turns. */
export const CROWN = Object.freeze(normalize(vec(-0.5, 0.42, -0.77)));

/** Three that can be done in any order, and then two. */
export const OPEN = Object.freeze(['nursery', 'twins', 'slow']);
export const PLACES = Object.freeze(['nursery', 'twins', 'slow', 'stay', 'center']);
/** What each one grows by one level, if there is room. */
export const GROWS = Object.freeze({ nursery: 'shield', twins: 'roots', slow: 'blossoms' });
const PLACE = { shore: SHORE, nursery: NURSERY, twins: TWINS, slow: SLOW, stay: STAY, center: CENTER };
export const CENTERS = Object.freeze(Object.fromEntries(Object.entries(PLACE).map(([id, { center }]) => [id, center])));
export const REACH = Object.freeze(Object.fromEntries(Object.entries(PLACE).map(([id, { reach }]) => [id, reach])));

/** Where I am when the chapter begins. */
export const FIRST = vec(0, 10, 330);
const HUB = vec(0, 40, -2150);
/**
 * Where everyone who comes to the center stands, measured from its middle. Friends, not a parade: some near and some far ahead, some
 * high and some low, in small groups with open space between them. The Two are side by side, and the two who slept lie close to the one
 * who kept its light for them. All face the dark. The place in the middle is empty.
 * Here alone the dark lies ahead, on the side I do not know yet: whatever is measured from this middle is `turned` before it is placed.
 */
export const GAP = 12; // the free place among them, to the side
export const ARC = Object.freeze({
  held: vec(-318, 22, -128), turned: vec(-262, 104, 34), small: vec(-140, -18, -56), know: vec(-96, 62, 104),
  stayed: vec(124, 8, 34), slept: vec(178, -12, -72), blue: vec(262, 112, 78), green: vec(338, 76, 22),
});
export const turned = ({ x, y, z }) => vec(-x, y, -z);
/** The place of `who` in the arc, or the free one. */
export const standsAt = (who) => add(CENTER.center, turned(who ? ARC[who] : vec(GAP, 0, 0)));
/** Where their places stand at first: scattered before whoever comes, so that the song (song.js) leaps to and fro among them. My own is in the middle. */
const POINTS = Object.freeze({
  held: vec(-190, -110, 40), turned: vec(130, 150, -30), small: vec(-400, 20, -40), slept: vec(210, -100, 50),
  know: vec(-110, 160, -50), blue: vec(410, 10, -30), green: vec(-300, 190, 20), stayed: vec(330, 180, 30),
});
/** From a place toward the shelter from which all three can be seen. */
const back = (center, far, up = 0) => { const way = sub(HUB, center); return add(addScaled(center, normalize({ x: way.x, y: 0, z: way.z }), far), vec(0, up, 0)); };
/** Beside the way in: `far` from the middle, `side` to the right of somebody who comes in. */
const beside = (center, far, side, up) => {
  const way = normalize({ x: HUB.x - center.x, y: 0, z: HUB.z - center.z });
  return add(addScaled(addScaled(center, way, far), cross(vec(0, 1, 0), way), side), vec(0, up, 0));
};

/** Around the middle of the Nursery: `degrees` from the way in, as for the pillars. */
const among = (degrees, far, up) => { const way = Math.atan2(HUB.z - NURSERY.center.z, HUB.x - NURSERY.center.x) + (degrees * Math.PI) / 180; return add(NURSERY.center, vec(Math.cos(way) * far, up, Math.sin(way) * far)); };
const THE_STAR = add(NURSERY.center, vec(0, 30, -60));
const THE_SLOW = add(SLOW.center, vec(-150, 60, 300)); // on the side I come from
/**
 * Everything that can be given light. `kind` is as in Chapter 1, and: 'dead' a burned-out star, 'soul' a ship or
 * star with a story, 'elder' the great old ship, 'memory' the two lights to fly with, 'gather' the last place.
 */
export const THINGS = Object.freeze([
  { id: 'shore-1', kind: 'dead', place: 'shore', position: vec(90, 0, -260), radius: 34 },
  { id: 'shore-2', kind: 'dead', place: 'shore', position: vec(-560, 90, -640), radius: 42 },
  { id: 'shore-3', kind: 'dead', place: 'shore', position: vec(250, -90, -930), radius: 32 },
  { id: 'shore-4', kind: 'dead', place: 'shore', position: vec(-470, 60, -1330), radius: 44 },
  { id: 'shore-5', kind: 'dead', place: 'shore', position: vec(640, 60, -1000), radius: 38 }, // it wakes in the light of the fourth
  { id: 'shore-shelter', kind: 'shelter', place: 'shore', style: 'husk', position: HUB },
  { id: 'shore-hidden', kind: 'blossom', place: 'shore', style: 'mine', position: vec(560, 150, -1620), hidden: true },

  { id: 'nursery-shelter', kind: 'shelter', place: 'nursery', style: 'storm', position: back(NURSERY.center, 1010, 40) },
  { id: 'nursery-1', kind: 'lamp', place: 'nursery', position: beside(NURSERY.center, 610, 130, -10) },
  { id: 'nursery-2', kind: 'lamp', place: 'nursery', position: beside(NURSERY.center, 350, -140, 30) },
  // Asleep in the cold shadow of a pillar, where the star's light does not reach.
  ...[[-30, 838, -30], [58, 636, 150], [100, 838, -170], [180, 716, 90], [-106, 784, -80]].map((where, i) => ({ id: `nursery-seed-${i + 1}`, kind: 'seedling', place: 'nursery', position: among(...where) })),
  { id: 'nursery-star', kind: 'soul', place: 'nursery', color: 'sheltered', position: THE_STAR, radius: 60 },
  { id: 'nursery-hidden', kind: 'blossom', place: 'nursery', style: 'sheltered', position: beside(NURSERY.center, 330, 520, 120), hidden: true },

  { id: 'twins-shelter', kind: 'shelter', place: 'twins', style: 'ring', position: back(TWINS.center, 1020, -40) },
  { id: 'twins-memory', kind: 'memory', place: 'twins', position: back(TWINS.center, 700, 70) },
  { id: 'twins-hidden', kind: 'blossom', place: 'twins', style: 'ring', position: beside(TWINS.center, -420, 640, 90), hidden: true },

  { id: 'slow-shelter', kind: 'shelter', place: 'slow', style: 'moon', position: back(SLOW.center, 1080, 60) },
  { id: 'slow-ship', kind: 'soul', place: 'slow', color: 'know', position: THE_SLOW },
  { id: 'slow-hidden', kind: 'blossom', place: 'slow', style: 'husk', position: beside(SLOW.center, 460, -700, 130), hidden: true },

  { id: 'stay-shelter', kind: 'shelter', place: 'stay', style: 'star', position: add(STAY.center, vec(60, 50, 830)) },
  // The tips of its great roots: they lie around it in the dust.
  ...[[235, -60, 150], [-250, 40, 40], [120, 150, -250], [-140, -120, -270], [285, 20, -110]].map(([x, y, z], i) => ({ id: `stay-root-${i + 1}`, kind: 'root', place: 'stay', position: add(STAY.center, vec(x, y, z)) })),
  { id: 'stay-ship', kind: 'elder', place: 'stay', color: 'moon', position: STAY.center },

  // Until the song has been played they stand scattered around the middle. Then each goes to its place in the arc.
  ...Object.keys(ARC).map((who) => ({ id: `center-${who}`, kind: 'ring', place: 'center', who, position: add(CENTER.center, POINTS[who]) })),
  { id: 'center-heart', kind: 'gather', place: 'center', position: CENTER.center },
].map((thing) => Object.freeze({ stock: thing.kind === 'shelter' ? 1 : 0, ...thing })));
/** Where a thing is. */
export const at = (id) => THINGS.find((thing) => thing.id === id).position;
export const placeOf = (id) => THINGS.find((thing) => thing.id === id).place;

/**
 * The beams to ride over the shore, one after the other (beams.js): each goes `from` a light `to` the next. `swing`: radians to each side of
 * the straight way, in so many `seconds` there and back, and `turn` is the side it begins on. `lean` tilts that, `bow` bends the
 * beam so many meters to the side at its middle, `wide` is half its width. The last are two that cross.
 */
const CROSSES = (() => { // where the last two meet: 500 m along the second, which bends 330 m to the side
  const way = sub(HUB, at('shore-5'));
  return addScaled(addScaled(at('shore-5'), normalize(way), 500), normalize(cross(way, vec(0, 1, 0))), -330 * Math.sin((Math.PI * 500) / distance(HUB, at('shore-5'))));
})();
const ahead = (from, to, beam) => ({ from, to, beams: [beam] });
export const RIDES = Object.freeze([
  ahead('shore-1', 'shore-2', { swing: 0.5, seconds: 40, turn: 1, wide: 50, bow: -230 }),
  ahead('shore-2', 'shore-3', { swing: 0.42, seconds: 38, turn: -1, wide: 46, bow: 270, lean: 0.35 }),
  ahead('shore-3', 'shore-4', { swing: 0.46, seconds: 34, turn: 1, wide: 44, bow: -260, lean: -0.5 }),
  { from: 'shore-4', to: 'shore-shelter', partner: 'shore-5', beams: [
    { swing: 0.3, seconds: 34, turn: -1, wide: 48, bow: 190, end: CROSSES },
    { swing: 0.24, seconds: 42, turn: 1, wide: 48, bow: -330, start: at('shore-5') },
  ] },
]);

/** Which way each arch stands, as a yaw: it frames the way on. */
export const FACES = Object.freeze(Object.fromEntries(Object.entries({
  'shore-shelter': TWINS.center, 'nursery-shelter': NURSERY.center, 'twins-shelter': TWINS.center, 'slow-shelter': SLOW.center, 'stay-shelter': STAY.center,
}).map(([id, to]) => { const { x, z } = sub(to, at(id)); return [id, Math.atan2(-x, -z)]; })));

/** Where each place can be started directly, for testing. */
export const STARTS = Object.freeze({ shore: null, nursery: 'nursery-shelter', twins: 'twins-shelter', slow: 'slow-shelter', stay: 'stay-shelter', center: 'center-heart' });

/** The burned-out stars that only stand there: countless near me, and never on the way itself. */
export const DEAD = Object.freeze((() => {
  const random = createRandom(63);
  const list = [];
  const keepClear = THINGS.filter(({ place }) => place === 'shore');
  // None in the way of a beam, wherever it swings.
  const swept = RIDES.flatMap(({ from, to, beams }) => beams.flatMap(({ start = at(from), end = at(to), swing, bow = 0, lean = 0 }) => {
    const way = sub(end, start);
    const flat = normalize(cross(way, vec(0, 1, 0)));
    return [-0.75, -0.4, 0, 0.4, 0.75, 1].flatMap((share) => [0.12, 0.25, 0.38, 0.5, 0.62, 0.75, 0.88, 1].map((t) => {
      const aside = Math.tan(swing * share) * distance(start, end) * t + bow * Math.sin(Math.PI * t);
      return addScaled(addScaled(addScaled(start, way, t), flat, aside * Math.cos(lean)), vec(0, 1, 0), aside * Math.sin(lean));
    }));
  }));
  while (list.length < 110) {
    const position = vec((random() - 0.5) * 2600, (random() - 0.5) * 900, 420 - 2700 * random());
    const radius = 16 + 105 * random() ** 2.6;
    const lane = Math.hypot(position.x - 60 * Math.sin(position.z / 260), position.y - 10);
    if (lane < radius + 75 || distance(position, PORT.center) < radius + 330 || distance(position, FIRST) < radius + 120) continue;
    if (swept.some((p) => distance(p, position) < radius + 85)) continue;
    if (keepClear.some((one) => distance(one.position, position) < radius + 120)) continue;
    if (list.some((one) => distance(one.position, position) < one.radius + radius + 24)) continue;
    list.push(Object.freeze({ position, radius, turn: random() * 6.28 }));
  }
  return list;
})());
/** Four that were giants. They stand half sunk in the dust, far to the sides, where no way leads. */
export const GIANTS = Object.freeze([[-1950, -340, -150, 400, 0.71], [2050, -300, -420, 330, 3.3], [-1750, -420, -1650, 270, 5.1], [2450, -330, -1500, 460, 1.9]]
  .map(([x, y, z, radius, turn]) => Object.freeze({ position: vec(x, y, z), radius, turn })));

/** The dark pillars, from foot to top. They hide the star's light, and with it the wind in my leaves. */
export const PILLARS = Object.freeze((() => {
  const { center } = NURSERY;
  // Around the middle, in degrees from the way in; far from it; how thick; and how high its head is. They all lean a little the same way and
  // toward the star, whose light has carved them. The highest stand behind it, for whoever comes in.
  return [[24, 560, 105, 180], [-30, 640, 100, 330], [58, 470, 70, 200], [-68, 500, 85, 260], [96, 610, 128, 420], [-104, 590, 85, 210], [140, 560, 130, 590], [-146, 640, 165, 440], [180, 520, 75, 260], [12, 900, 110, -140], [-52, 960, 140, 380], [66, 930, 125, 110], [118, 1010, 170, 430], [-122, 1030, 160, 250], [172, 1000, 180, 470]]
    .map(([degrees, far, radius, high], i) => {
      const way = Math.atan2(HUB.z - center.z, HUB.x - center.x) + (degrees * Math.PI) / 180;
      const lean = 0.12 + 0.07 * Math.sin(i * 2.1);
      const at = (y) => add(center, vec(Math.cos(way) * (far - 0.1 * y) + 0.6 * lean * y, y, Math.sin(way) * (far - 0.1 * y) - 0.8 * lean * y));
      return Object.freeze({ foot: at(-760), tip: at(high), radius });
    });
})());

/** Where each seed runs when it plays: a figure of eight around two pillars, as points for a smooth line, and how long it is. */
export const RUNS = Object.freeze(Object.fromEntries([['nursery-seed-1', 1, 3], ['nursery-seed-2', 2, 0], ['nursery-seed-3', 4, 6], ['nursery-seed-4', 8, 6], ['nursery-seed-5', 5, 3]].map(([id, a, b], i) => {
  const height = at(id).y;
  // The middle of a pillar at a height, and how far around it is free.
  const middle = (k, y) => nearestOn(PILLARS[k].foot, PILLARS[k].tip, { ...PILLARS[k].foot, y });
  const wide = (k) => PILLARS[k].radius * 1.1 + 34;
  const from = middle(a, height);
  const to = middle(b, height);
  const way = Math.atan2(to.z - from.z, to.x - from.x);
  const points = [];
  const step = (k, start, sense) => {
    for (let n = 0; n <= 6; n++) {
      const turn = start + sense * (n / 6) * Math.PI * 1.35;
      const y = height + 48 * Math.sin((points.length / 14) * Math.PI * 4 + i);
      const { x, z } = middle(k, y);
      points.push(vec(x + Math.cos(turn) * wide(k), y, z + Math.sin(turn) * wide(k)));
    }
  };
  step(a, way + Math.PI * 0.325, 1);
  step(b, way + Math.PI - Math.PI * 0.325, -1);
  const long = points.reduce((sum, p, n) => sum + distance(p, points[(n + 1) % points.length]), 0);
  return [id, Object.freeze({ points: Object.freeze(points), long })];
})));

/** The sleeping seeds that the pink star woke, measured from it: they lie behind it, away from the dark, as The Small One once did. */
export const NEST = Object.freeze([[-46, -58, -104, 5.4], [-12, -62, -122, 4.6], [-78, -61, -128, 4.8], [-38, -64, -150, 4.2], [8, -65, -156, 3.8]].map(([x, y, z, size], i) => Object.freeze({ x, y, z, size, turn: i * 1.7, lean: 0.12 })));

/** Where the seeds that I bring settle: around the pink star, in its light, on the side I come from. */
export const HOMES = Object.freeze([-64, -32, 0, 32, 64].map((degrees, i) => sub(among(degrees, 150, -18 - 26 * (i % 2)), NURSERY.center)).map((to) => add(at('nursery-star'), to)));

/** Around the black hole: rings of torn light, each with one opening that goes around. `wide`: half its angle. */
export const GATES = Object.freeze([
  { radius: 880, wide: 0.3, seconds: 150, from: 0.5, tilt: 0.16 }, { radius: 670, wide: 0.33, seconds: 125, from: 2.4, tilt: -0.2 }, { radius: 485, wide: 0.37, seconds: 95, from: 4.2, tilt: 0.24 },
].map(Object.freeze));
/** The way from the black hole to the middle of an opening. */
export function gateWay(k, time) {
  const { seconds, from, tilt } = GATES[k];
  const a = from + (time / seconds) * Math.PI * 2;
  return normalize(vec(Math.cos(a), tilt * Math.sin(a * 2 + k), Math.sin(a)));
}

/** Where the two stars are, `turned` radians after their first place. */
export const twinAt = (which, turned) => {
  const a = turned + (which ? Math.PI : 0);
  return add(TWINS.center, vec(Math.cos(a) * TWINS.apart, 0, Math.sin(a) * TWINS.apart));
};
/** The path of the two lights: a figure of eight around both stars. `u` from 0 to 1 is once around it all. */
export function danceAt(u, turned) {
  const a = u * Math.PI * 2 + Math.PI / 2; // it begins and ends in the middle
  const x = 545 * Math.cos(a);
  const z = 262 * Math.sin(2 * a);
  const c = Math.cos(turned);
  const s = Math.sin(turned);
  return add(TWINS.center, vec(x * c - z * s, 70 * Math.sin(a * 3), x * s + z * c));
}


/** Drifting sparks: along the shore, and faint roads between the places. */
export const MOTES = Object.freeze((() => {
  const random = createRandom(17);
  const motes = [];
  const trail = (from, to, count, wander, skip = 0.12) => {
    const along = normalize(sub(to, from));
    const side = normalize(cross(along, vec(0, 1, 0)));
    const up = cross(side, along);
    for (let i = 0; i < count; i++) {
      const t = skip + ((1 - 2 * skip) * i) / Math.max(1, count - 1);
      motes.push(addScaled(addScaled(addScaled(from, along, distance(from, to) * t), side, Math.sin(t * 9 + random()) * wander), up, Math.cos(t * 7) * wander * 0.6));
    }
  };
  trail(FIRST, at('shore-1'), 9, 30, 0.1);
  for (const id of ['nursery-shelter', 'twins-shelter', 'slow-shelter']) trail(HUB, at(id), 12, 34);
  for (const id of ['nursery-star', 'slow-ship']) trail(at(id), at('twins-shelter'), 16, 40, 0.16);
  trail(at('nursery-shelter'), at('nursery-star'), 9, 40);
  trail(at('slow-shelter'), at('slow-ship'), 8, 30);
  for (const from of ['nursery-star', 'slow-ship', 'twins-memory']) trail(at(from), at('stay-shelter'), 16, 60, 0.15);
  trail(STAY.center, CENTER.center, 16, 40, 0.14);
  return motes.map((position) => Object.freeze({ ...position }));
})());

/** Solid balls. The two stars move, and are added by the rules. */
export const SOLID = Object.freeze([
  { center: PORT.center, radius: PORT.radius + 26 },
  { center: at('nursery-star'), radius: 74 },
  ...[...DEAD, ...GIANTS].map(({ position, radius }) => ({ center: position, radius: radius + 3 })),
  ...THINGS.filter(({ kind }) => kind === 'dead').map(({ position, radius }) => ({ center: position, radius: radius + 3 })),
].map(Object.freeze));


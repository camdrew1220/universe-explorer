// Where everything is in Chapter 3. Pure data, in meters. I sail on toward -Z, into the part of the sky that has
// no stars. First the Crossing, then a small frozen world with the first husk of all, then the galaxy where every
// star went out, and in its middle the sleeping seeds.

import { add, addScaled, cross, distance, normalize, scale, sub, vec } from '../../core/vec3.js';
import { createRandom } from '../rules/math.js';
import { HUM } from '../story.js';

export const CROSSING = Object.freeze({ center: vec(0, 0, -3200), reach: 4300 });
export const FIRST_HUSK = Object.freeze({ center: vec(-1000, -250, -12600), reach: 2100, radius: 430 }); // `radius` of the blue world
export const SILENT = Object.freeze({ center: vec(0, 0, -18600), reach: 3000, ring: 900 }); // the cradle: a ring of seeds around an empty place

const PLACE = { crossing: CROSSING, first: FIRST_HUSK, silent: SILENT };
export const PLACES = Object.freeze(['crossing', 'first', 'silent']);
export const CENTERS = Object.freeze(Object.fromEntries(Object.entries(PLACE).map(([id, { center }]) => [id, center])));
export const REACH = Object.freeze(Object.fromEntries(Object.entries(PLACE).map(([id, { reach }]) => [id, reach])));

/** Where I come out of the last starlight, and the last light behind me: an old arch. */
export const FIRST = vec(0, 30, 700);
export const LAST_LIGHT = vec(0, 0, 300);

// The Crossing ------------------------------------------------------------------------------------
/** The friends whose flowers I carry, in the order in which their ships sang at the Center. The Two Together share one flower. */
export const FRIENDS = Object.freeze(['held', 'turned', 'small', 'slept', 'know', 'twins', 'stayed']);
/** Which flower answers each of the eight notes. */
export const ANSWERS = Object.freeze(['held', 'turned', 'small', 'slept', 'know', 'twins', 'twins', 'stayed']);
if (ANSWERS.length !== HUM.length) throw new Error('One friend for each note');

/** The immense dead shapes. Light and ships stop at them. */
export const SHAPES = Object.freeze([
  [-150, -50, -1900, 620], [1750, 200, -2100, 500], [250, 160, -2760, 450], [900, -200, -3900, 600],
  [-100, 0, -4500, 520], [-1060, 0, -6080, 540], [700, -150, -5560, 560], [-470, 200, -7060, 420],
].map(([x, y, z, radius]) => Object.freeze({ center: vec(x, y, z), radius })));

/** Where the old ship flew, backward from here: its petals lie along it. */
const WAY = [[0, 20, -120], [0, 60, -900], [900, 180, -1700], [1050, 0, -2700], [150, -280, -3400], [-850, -150, -4100], [-900, 250, -5100], [-40, 420, -5850], [500, 150, -6750]].map(([x, y, z]) => vec(x, y, z));
/** Its fallen petals, from the first that I find to the last. */
export const PETALS = Object.freeze(WAY.flatMap((at, i) => (i ? [0.5, 1].map((t) => addScaled(WAY[i - 1], sub(at, WAY[i - 1]), t)) : [])).map((at, i) => Object.freeze(i === 15 ? at : add(at, vec(38 * Math.sin(i * 2.4), 26 * Math.cos(i * 1.7), 0)))));
export const LAST_PETAL = PETALS.at(-1);

// The First Husk -----------------------------------------------------------------------------------
/** The oldest and smallest husk. Its window faces the world. */
export const HUSK_AT = add(FIRST_HUSK.center, vec(-120, 860, 420));
/** From where each stone falls, as a direction from the world, and what part of it lights up when I catch it. */
export const STONES = Object.freeze([[0.35, 0.3, 0.9], [-0.9, 0.25, 0.35], [0.75, -0.3, -0.6], [0.05, 0.95, 0.3], [-0.55, -0.35, -0.8], [0.9, 0.3, 0.3]].map((d) => Object.freeze(normalize(vec(...d)))));

// The Silent Galaxy ----------------------------------------------------------------------------------
/** The ring lies tilted, so that it is an oval from where I come. */
const NORMAL = normalize(vec(0.12, 0.86, 0.5));
const U = normalize(cross(NORMAL, vec(0, 0, 1)));
export const RING_AXES = Object.freeze({ u: U, v: normalize(cross(NORMAL, U)), n: NORMAL });
/** A place on the ring, or beside it: `turn` in radians, `far` from the middle, `high` above the ring. */
export const onRing = (turn, far = SILENT.ring, high = 0) => add(add(add(SILENT.center, scale(RING_AXES.u, Math.cos(turn) * far)), scale(RING_AXES.v, Math.sin(turn) * far)), scale(RING_AXES.n, high));

/** The groups of seeds, scattered now, and where each will rest. `radius`: how wide it is before its thread gathers it. */
export const GROUPS = Object.freeze(Array.from({ length: 6 }, (_, i) => {
  const turn = ((i + 0.5) / 6) * Math.PI * 2;
  const out = [1180, 1020, 1240, 1060, 1200, 1100][i];
  const high = [150, -170, 90, 190, -120, 40][i];
  return Object.freeze({ id: `group-${i}`, turn, center: onRing(turn + [0.1, -0.12, 0.08, -0.06, 0.12, -0.1][i], out, high), home: onRing(turn), radius: 190 });
}));
/** The hollow where my own pod lay: between two groups, on the side I come from. */
export const HOLLOW_TURN = (() => {
  let best = 0;
  for (let i = 0; i < 6; i++) if (onRing((i / 6) * Math.PI * 2).z > onRing(best).z) best = (i / 6) * Math.PI * 2;
  return best;
})();
export const HOLLOW = Object.freeze(onRing(HOLLOW_TURN));

/** The seeds of each group: where each is before and after, from the middle of its group and along the ring. */
export const SEEDS = Object.freeze(GROUPS.map((group, k) => {
  const random = createRandom(900 + k);
  return Object.freeze(Array.from({ length: 110 }, (_, i) => {
    const way = normalize(vec(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1));
    const far = group.radius * (0.25 + 0.75 * Math.cbrt(random()));
    const turn = group.turn + ((i + random()) / 110 - 0.5) * (Math.PI / 3) * 0.94;
    const a = random() * Math.PI * 2;
    const wide = 92 * Math.sqrt(random());
    let home = onRing(turn, SILENT.ring + Math.cos(a) * wide, Math.sin(a) * wide * 0.72);
    if (distance(home, HOLLOW) < 62) home = add(HOLLOW, scale(normalize(sub(home, HOLLOW)), 62 + 20 * random()));
    return Object.freeze({ from: add(group.center, scale(way, far)), home, spin: random() * 6.283, tilt: random() * 3.14, size: 0.55 + 0.5 * random(), hue: random() });
  }));
}));

// What can be given light ---------------------------------------------------------------------------
export const THINGS = Object.freeze([
  { id: 'last-petal', kind: 'petal', place: 'crossing', position: LAST_PETAL },
  { id: 'first-ship', kind: 'oldest', place: 'first', position: HUSK_AT },
  { id: 'hollow', kind: 'hollow', place: 'silent', position: HOLLOW },
].map(Object.freeze));
export const at = (id) => THINGS.find((thing) => thing.id === id).position;
export const placeOf = (id) => THINGS.find((thing) => thing.id === id)?.place ?? 'silent';
/** Where a test may begin. */
export const STARTS = Object.freeze({ crossing: null, first: 'first-ship', silent: 'hollow', end: null, after: null, seed: null });

/** Sparks of light to gather, where the dark does not drain me. */
export const MOTES = Object.freeze((() => {
  const random = createRandom(31);
  const along = (from, to, count, wide) => Array.from({ length: count }, (_, i) => add(addScaled(from, sub(to, from), (i + 0.5) / count), vec((random() - 0.5) * wide, (random() - 0.5) * wide, (random() - 0.5) * wide)));
  return [
    ...along(vec(450, 120, -7500), vec(-700, -100, -11500), 30, 260),
    ...along(vec(-800, 60, -13500), vec(40, 260, -17300), 30, 300),
  ];
})());

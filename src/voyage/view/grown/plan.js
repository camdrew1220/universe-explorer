// Where everything on a tree-ship grows, and at which level: strands of the hull, boughs that sweep
// back like wings, vines, scales of the shield, leaves and blossoms. The same seed always grows the
// same ship, so a wreck and the ship it was are one plant.

import * as THREE from 'three';
import { createRandom, mix, smooth } from '../../rules/math.js';
import { hullPoint, hullRadius, NOSE, TAIL } from '../shapes.js';
import { createBuilder } from './build.js';
import { rootGeometry, rootSet } from './roots.js';

const STRANDS = 9;
const TWIST = 0.42;
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const TOP = Math.PI / 2;
/** Angles for hullPoint are measured before the grain winds, so this one ends up `off` from the top. */
const fromTop = (z, off) => TOP + off - z * TWIST;
/** 0 at the tail and 1 at the nose. */
const fillAt = (z) => (TAIL - z) / (TAIL - NOSE);

/** The hull: strands of wood side by side, wound around a seed, coming apart into roots at the tail. */
export function growHull(builder, { rows = 84, each = 12 } = {}) {
  const columns = STRANDS * each;
  builder.sheet(rows, columns, (i, j) => {
    const u = i / rows;
    const z = mix(NOSE, TAIL, 0.5 - 0.5 * Math.cos(Math.PI * u)); // closer together at both ends
    const angle = (j / columns) * Math.PI * 2;
    const across = (angle / (Math.PI * 2)) * STRANDS + 0.2 * Math.sin(angle * 2 + 1) + 0.12 * Math.sin(angle * 3 + 4);
    const inStrand = 2 * (across - Math.floor(across)) - 1;
    const bulge = Math.sqrt(Math.max(0, 1 - inStrand ** 2));
    const radius = hullRadius(z);
    const depth = 0.05 + 0.12 * smooth(-3.5, 3, z);
    const lumps = 0.022 * Math.sin(z * 2.4 + 3 * Math.sin(angle)) + 0.016 * Math.sin(angle * 4 + z * 3.3);
    const out = radius * (depth * (bulge - 0.72) * 1.7 + lumps);
    const p = hullPoint(z, angle, out);
    const up = Math.max(0, Math.sin(angle + z * TWIST));
    return { point: p, uv: [(j / columns) * 2, z * 0.2], ao: mix(0.25, 1, smooth(0, 0.7, bulge)), moss: 0.25 + 0.75 * up, fill: fillAt(z), across: across };
  }, { closed: true });
}

/** A round lip of wood around the window. */
function growWindow(builder) {
  const z = -2.9;
  const center = v(0, hullRadius(z) + 0.03, z);
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 - 0.5, 0, 0));
  const ring = Array.from({ length: 29 }, (_, k) => {
    const a = (k / 28) * Math.PI * 2;
    return v(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.02 * Math.sin(a * 3)).applyQuaternion(tilt).add(center);
  });
  builder.tube(ring, () => 0.085, { sides: 7, fill: () => fillAt(z), moss: 0.3 });
}

const BOUGHS = [ // z, off from the top, how far it leans out, length, thickness, the levels at which it grows
  [1.5, 0.62, 1.0, 3.7, 0.16, 0.0, 0.8], [1.2, -0.66, -1.0, 3.9, 0.16, 0.1, 0.9],
  [-0.1, 0.72, 1.0, 3.8, 0.17, 1.0, 1.8], [-0.4, -0.72, -1.0, 3.6, 0.17, 1.1, 1.9],
  [0.7, 0.05, 0.12, 2.7, 0.14, 1.5, 2.3],
  [-1.5, 0.8, 0.9, 3.1, 0.15, 2.0, 2.7], [-1.7, -0.8, -0.9, 3.2, 0.15, 2.1, 2.8],
];

/** Boughs low and wide, swept back as if by a long wind. They fill the ship's back and never its view. */
function growBoughs(builder, random, leaves, tips) {
  const between = (a, b) => a + (b - a) * random();
  const branch = (start, way, length, thick, depth, from, to, group) => {
    const steps = depth ? 7 : 14;
    const points = [start.clone()];
    const heading = way.clone().normalize();
    const drift = v(between(-0.4, 0.4), between(-0.25, 0.25), between(-0.2, 0.2));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      heading.addScaledVector(drift, 0.1).add(v(-Math.sign(heading.x) * 0.02, depth ? 0.03 : mix(0.05, -0.06, t), mix(0.06, 0.2, t))).add(v(Math.sin(t * 8 + group) * 0.07, Math.cos(t * 7 + group * 2) * 0.06, 0)).normalize();
      points.push(points[i - 1].clone().addScaledVector(heading, length / steps));
    }
    const born = (t) => mix(from, to, t);
    const foot = fillAt(start.z);
    builder.tube(points, (t) => thick * (depth ? 1 : 1 + 1.1 * (1 - smooth(0, 0.16, t))) * mix(1, 0.24, t) + 0.006, {
      sides: depth ? 5 : 8, born, moss: depth ? 0.3 : 0.9, seed: group + depth, fill: () => foot, ao: (t) => (depth ? 0.9 : mix(0.5, 1, smooth(0, 0.2, t))),
    });
    if (!depth) {
      for (let k = 0; k < 6; k++) {
        const t = mix(0.28, 0.98, (k + 0.5) / 6);
        const at = Math.round(t * steps);
        const s = k % 2 ? 1 : -1;
        const own = points[at].clone().sub(points[at - 1]).normalize();
        const side = v(0, 1, 0).cross(own).normalize();
        const out = own.multiplyScalar(0.8).addScaledVector(side, 0.85 * s).add(v(0, between(0.05, 0.5), 0));
        branch(points[at], out, length * mix(0.42, 0.24, t) * between(0.85, 1.2), thick * 0.42, 1, born(t), Math.min(3, born(t) + 0.35), group);
      }
    }
    // Leaves along it, and a spray at its end.
    const sprays = depth ? 9 : 5;
    for (let k = 0; k < sprays; k++) {
      const t = depth ? mix(0.35, 1, k / (sprays - 1)) : mix(0.4, 1, k / (sprays - 1));
      const p = points[Math.round(t * steps)];
      const a = k * 2.4 + group;
      const out = v(Math.cos(a), 0.55 + 0.5 * Math.sin(a * 1.7), Math.sin(a) * 0.5 + 0.7);
      leaves.push({ point: p.clone().addScaledVector(out, 0.03), axis: out.clone().normalize(), face: v(Math.cos(a) * 0.4, 1, -0.2).normalize(), size: between(0.42, 0.74), born: born(t) + 0.12, phase: random() * 6.28, tint: random(), order: random() });
    }
    tips.push({ point: points.at(-1), way: heading.clone().add(v(0, 0.7, 0)).normalize(), born: to });
  };
  BOUGHS.forEach(([z, off, lean, length, thick, from, to], group) => {
    const start = hullPoint(z, fromTop(z, -off), -0.12); // positive x is to the right
    branch(start, v(lean * 0.9, 0.62, 0.42), length, thick, 0, from, to, group);
  });
}

/** Scales that lie around the front like those of a bud, in rings. The window stays free. */
function growPlates(builder) {
  const hinges = [];
  const rings = [
    { count: 7, turn: 0, back: -1.15, tip: -4.5, wide: 0.86, lift: 0.1, born: 0 },
    { count: 8, turn: 0.2, back: 0.75, tip: -2.25, wide: 0.82, lift: 0.2, born: 1 },
    { count: 7, turn: 0.1, back: 2.4, tip: -0.35, wide: 0.8, lift: 0.27, born: 2 },
  ];
  for (const ring of rings) {
    for (let k = 0; k < ring.count; k++) {
      const middle = (k / ring.count) * Math.PI * 2 + ring.turn; // 0 is straight up
      const off = Math.atan2(Math.sin(middle), Math.cos(middle));
      if (Math.abs(off) < (ring.born ? 0.62 : 0.32)) continue; // the window, and the boughs on the back
      const half = (Math.PI / ring.count) * ring.wide;
      const vary = 0.5 + 0.5 * Math.sin(k * 12.9 + ring.born * 7);
      const tip = ring.tip + 0.5 * vary;
      const foot = hullPoint(ring.back, fromTop(ring.back, off), 0.02);
      const radial = v(foot.x, foot.y, 0).normalize();
      const axis = radial.clone().cross(v(0, 0, 1)).normalize(); // turning by it lifts the tip off the hull
      for (const skin of [1, -1]) {
        const rows = 20;
        const columns = 10;
        builder.sheet(rows, columns, (i, j) => {
          const t = i / rows; // 0 at the tip
          const u = (j / columns) * 2 - 1;
          const z = mix(tip, ring.back, t);
          const taper = Math.min(1, Math.sin(Math.min(1, t * 1.2 + 0.01) * Math.PI * 0.5) ** 0.75) * (1 - 0.3 * smooth(0.78, 1, t));
          const twist = (z - ring.back) * 0.12;
          const a = fromTop(z, off + skin * u * half * taper + twist);
          const keel = 0.06 * (1 - Math.abs(u)) ** 1.4 * smooth(1, 0.5, t) * smooth(0, 0.15, t);
          const thick = skin > 0 ? (0.05 * (1 - u * u) + 0.012) * smooth(0, 0.1, t) : -0.035 * (1 - u * u) * smooth(0, 0.1, t);
          const p = hullPoint(z, a, 0.05 + ring.lift * smooth(1.02, 0.7, t) + keel + thick);
          hinges.push(axis.x, axis.y, axis.z, 0.13 + 0.07 * vary + 0.05 * ring.born);
          const rim = Math.max(Math.abs(u) ** 3, smooth(0.16, 0, t));
          return { point: p, uv: [k * 0.31 + u * 0.16, z * 0.3 + k * 0.17], ao: skin > 0 ? mix(0.55, 1, smooth(1, 0.7, t)) : 0.4, moss: skin > 0 ? 0.35 * t : 0, fill: fillAt(z), across: rim, middle: foot, born: ring.born + 0.25 * vary };
        });
      }
    }
  }
  return hinges;
}

/** Around the two pale flowers of my own ship there is none of mine: whatever would sit nearer than this to its nose sits farther back. */
const BARE = -0.15;
function growBlossoms(random, tips, rich, bare) {
  const list = [];
  const moved = [];
  const COUNT = [6, 13, 22];
  for (let i = 0; i < 22; i++) {
    const level = COUNT.findIndex((n) => i < n);
    const z = -1.75 + 4.3 * ((i * 0.5698 + 0.62) % 1);
    const off = (((i * 0.7549 + 0.4) % 1) - 0.5) * 2.7;
    const foot = hullPoint(z, fromTop(z, off), 0);
    const out = v(foot.x, foot.y, 0.35).normalize();
    const high = 0.22 + 0.3 * random();
    if (bare && z < BARE) moved.push(list.length);
    list.push({ foot, point: foot.clone().addScaledVector(out, high), axis: out, size: 0.46 + 0.22 * random(), born: level + 0.5 * ((i * 0.382) % 1), index: i, phase: random() * 6.28 });
  }
  // Each to where there is the most room for it.
  const stay = list.filter((_, i) => !moved.includes(i));
  for (const i of moved) {
    let best = null;
    for (let k = 0; k < 120; k++) {
      const z = BARE + 0.25 + 2.6 * ((k * 0.618) % 1);
      const off = (((k * 0.7549) % 1) - 0.5) * 2.7;
      const foot = hullPoint(z, fromTop(z, off), 0);
      const room = Math.min(...stay.map((other) => foot.distanceTo(other.foot)));
      if (!best || room > best.room) best = { foot, room };
    }
    const one = list[i];
    const out = v(best.foot.x, best.foot.y, 0.35).normalize();
    Object.assign(one, { foot: best.foot, axis: out, point: best.foot.clone().addScaledVector(out, one.foot.distanceTo(one.point)) });
    stay.push(one);
  }
  if (rich) {
    tips.forEach(({ point, way, born }, k) => {
      if (k % 2) return;
      list.push({ foot: null, point: point.clone().addScaledVector(way, 0.08), axis: way, size: 0.42 + 0.24 * random(), born: Math.min(born, 2.6), index: list.length, phase: random() * 6.28 });
    });
  }
  return list;
}

/** What begins to grow at a level is done by the next whole one, or it would stay half grown and full of light. */
const settled = (born) => { const low = Math.min(2, Math.floor(born)); return born <= 0 ? born : low + 0.64 * Math.min(1, born - low); };
function settle(geometry) {
  const { grow } = geometry.attributes;
  for (let i = 0; i < grow.count; i++) grow.setW(i, settled(grow.getW(i)));
  return geometry;
}

const plans = new Map();
/**
 * @param seed 77 is my own ship @param rich more blossoms, at the ends of the boughs, as grown ships have
 * @param bare no blossoms near the nose, where my own ship carries the two pale ones
 * @returns `{ hull, boughs, plates, stalks, roots, rootSet, leaves, blossoms }`: geometries and lists of places
 */
export function growPlan(seed, rich = false, bare = false) {
  const key = `${seed}${rich}${bare}`;
  if (plans.has(key)) return plans.get(key);
  const random = createRandom(seed + 500);
  const between = (a, b) => a + (b - a) * random();
  const hull = createBuilder();
  growHull(hull);
  growWindow(hull);
  const boughs = createBuilder();
  const leaves = [];
  const tips = [];
  // The first two leaves, high behind the window. Every ship begins with them.
  for (const s of [-1, 1]) {
    const foot = hullPoint(-1.75, fromTop(-1.75, s * -0.28), 0);
    leaves.push({ point: foot, axis: v(s * 0.75, 0.8, 0.5).normalize(), face: v(-s * 0.4, 0.8, -0.5).normalize(), size: 1.25, born: -9, phase: s, tint: 0.95, order: 0.99 });
  }
  growBoughs(boughs, random, leaves, tips);
  // A mane along the back ties the boughs to the hull, and vines wind around it.
  for (let i = 0; i < 150; i++) {
    const z = -1.6 + 4.7 * random();
    const off = (random() + random() - 1) * 1.15;
    const foot = hullPoint(z, fromTop(z, off), 0.01);
    const out = v(foot.x, foot.y, 0).normalize();
    leaves.push({ point: foot, axis: out.clone().multiplyScalar(0.65).add(v(between(-0.3, 0.3), 0, between(0.5, 1.1))).normalize(), face: out, size: between(0.32, 0.6), born: 2.8 * ((i * 0.618) % 1), phase: random() * 6.28, tint: random(), order: random() });
  }
  for (let k = 0; k < 5; k++) {
    const start = between(-3, -1.2);
    const end = between(1.6, 3);
    const a0 = (k / 5) * Math.PI * 2 + 0.6;
    const wind = between(0.15, 0.34) * (k % 2 ? 1 : -1);
    const from = 0.4 * k;
    const points = Array.from({ length: 34 }, (_, i) => {
      const z = mix(end, start, i / 33);
      return hullPoint(z, a0 + wind * (z - end) + 0.14 * Math.sin(z * 2 + k), 0.05);
    });
    boughs.tube(points, (t) => 0.05 * mix(1, 0.4, t) + 0.004, { sides: 5, born: (t) => from + 0.8 * t, moss: 1, seed: k * 0.7, fill: (t) => fillAt(mix(end, start, t)) });
    for (let i = 3; i < 33; i += 2) {
      const p = points[i];
      const out = v(p.x, p.y, 0).normalize();
      const side = v(0, 0, 1).cross(out).multiplyScalar(i % 4 === 1 ? 1 : -1);
      leaves.push({ point: p, axis: side.clone().multiplyScalar(0.8).add(v(0, 0, 0.5)).addScaledVector(out, 0.35).normalize(), face: out, size: between(0.24, 0.42), born: from + 0.8 * (i / 33) + 0.08, phase: random() * 6.28, tint: random(), order: random() });
    }
  }
  const plates = createBuilder();
  const hinges = growPlates(plates);
  const plateGeometry = plates.geometry();
  plateGeometry.setAttribute('hinge', new THREE.Float32BufferAttribute(hinges, 4));
  const blossoms = growBlossoms(random, tips, rich, bare);
  const stalks = createBuilder();
  for (const { foot, point, born } of blossoms) {
    if (foot) stalks.tube([foot.clone().lerp(point, -0.2), foot.clone().lerp(point, 0.3), foot.clone().lerp(point, 0.65), point.clone()], (t) => 0.05 - 0.02 * t, { sides: 5, born: (t) => born - 0.3 + 0.25 * t, fill: () => fillAt(point.z) });
  }
  const set = rootSet(seed);
  for (const one of [...leaves, ...blossoms]) one.born = settled(one.born);
  const plan = { hull: hull.geometry(), boughs: settle(boughs.geometry()), plates: plateGeometry, stalks: settle(stalks.geometry()), roots: rootGeometry(set), rootSet: set, leaves, blossoms };
  plans.set(key, plan);
  return plan;
}

// The arches of the safe places. Each is made of what its place is made of: roots, ice, worn stone,
// black glass, charred stone. All stand on the same curve, so that resting feels the same everywhere.

import * as THREE from 'three';
import { clamp, createRandom, mix } from '../../rules/math.js';
import { merge } from '../shapes.js';
import { smoothTube } from './forms.js';
import { glassMaterial } from './glass.js';
import { barkMaterial, stoneMaterial } from './grown.js';
import { iceGeometry, iceMaterial } from './ice.js';

export const WIDE = 33; // from the middle to the stones
const FEET = 0.42; // how far it reaches below its middle, in radians
const Z = new THREE.Vector3(0, 0, 1);
/** A spot on the arch: `t` from one foot to the other, `out` beyond its curve, `side` toward the front. */
function spot(t, out = 0, side = 0) {
  const a = -FEET + (Math.PI + 2 * FEET) * t;
  const r = WIDE + out;
  return { at: new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 1.08 - 4, side), away: new THREE.Vector3(Math.cos(a), Math.sin(a) * 1.08, 0).normalize(), foot: 1 - Math.sin(clamp(a, 0, Math.PI)) };
}
const matrix = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const own = new THREE.Quaternion();
const size = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Many blocks in a few shapes. `put(i, random)` returns `{ at, way, spin, scale: [x, y, z] }`: Y of a block points along `way`. */
function blocks(shapes, material, count, random, put) {
  const group = new THREE.Group();
  const meshes = shapes.map((shape) => new THREE.InstancedMesh(shape, material, Math.ceil(count / shapes.length)));
  for (let i = 0; i < meshes.length * meshes[0].count; i++) {
    const { at, way, spin, scale } = put(i / count, random, i);
    turn.setFromUnitVectors(UP, way).multiply(own.setFromAxisAngle(UP, spin));
    meshes[i % meshes.length].setMatrixAt(Math.floor(i / meshes.length), matrix.compose(at, turn, size.set(...scale)));
  }
  for (const mesh of meshes) mesh.frustumCulled = false;
  group.add(...meshes);
  return group;
}
const near = (way, wide, random) => way.clone().add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(wide)).normalize();

/** Dead roots, wound around each other, with fine ones that let go and reach out. */
function roots(random) {
  const strands = [];
  const around = (t, k, r) => {
    const { at, away, foot } = spot(t);
    const a = k + t * 15;
    const wide = r * (1 + 1.1 * foot ** 2);
    return at.addScaledVector(away, Math.cos(a) * wide).addScaledVector(Z, Math.sin(a) * wide);
  };
  for (let i = 0; i < 9; i++) {
    const k = (i / 9) * 6.28 * 2;
    const r = i < 4 ? 1.7 : 3.1 + 0.8 * random();
    const from = i < 6 ? 0 : 0.3 * random();
    const to = i < 6 ? 1 : 1 - 0.3 * random();
    const thick = (i < 4 ? 2.1 : 1.1) * (0.8 + 0.4 * random());
    strands.push(smoothTube(Array.from({ length: 90 }, (_, j) => around(mix(from, to, j / 89), k, r).addScaledVector(Z, 0.7 * Math.sin(j * 0.21 + i))),
      (t, a) => thick * (0.72 + 0.28 * Math.sin(t * 40 + i * 2)) * (0.9 + 0.12 * Math.sin(a * 3)) * Math.min(1, 12 * t + 0.06, 12 * (1 - t) + 0.06) + 0.05, 9, Z));
  }
  for (let i = 0; i < 70; i++) {
    const t = random();
    const { away, foot } = spot(t);
    const start = around(t, random() * 6.28, 2.6);
    const way = near(away, 1.7, random).multiplyScalar(1);
    if (foot > 0.6) way.y -= 0.9;
    const long = 5 + 14 * random() ** 2 + 8 * foot;
    const curl = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(1.7);
    strands.push(smoothTube(Array.from({ length: 12 }, (_, j) => { const u = j / 11; return start.clone().addScaledVector(way, long * u).addScaledVector(curl, long * 0.4 * u * u + 0.5 * Math.sin(u * 7 + i)); }),
      (u) => 0.42 * (1 - u) ** 0.8 + 0.025, 5));
  }
  return new THREE.Mesh(merge(strands), barkMaterial({ tint: [0.19, 0.115, 0.075], rim: [0.3, 0.14, 0.07] }));
}

/** Long clear splinters that lean outward, and icicles that hang inside. */
function splinters(random) {
  const group = new THREE.Group();
  const material = iceMaterial({ clear: 0.7, scale: 0.09 });
  const shapes = [1, 2, 3].map((k) => iceGeometry(k + 60, 3, 10));
  group.add(blocks(shapes, material, 129, random, (t) => {
    const { at, away, foot } = spot(clamp(t + 0.01 * random()), 0.5 + 1.5 * random(), (random() - 0.5) * 4.5);
    const long = 3.2 + 5.5 * random() ** 2 + 5 * foot;
    return { at: at.addScaledVector(away, long * 0.3), way: near(away, 0.75, random), spin: random() * 6, scale: [1.3 + 1.1 * random() + 1.6 * foot, long * 1.15, 1.3 + 0.9 * random() + 1.2 * foot] };
  }));
  const thorn = new THREE.ConeGeometry(1, 1, 6, 1).toNonIndexed().translate(0, 0.5, 0);
  thorn.computeVertexNormals();
  group.add(blocks([thorn], material, 60, random, () => {
    const { at } = spot(0.2 + 0.6 * random(), -1.5, (random() - 0.5) * 4);
    return { at, way: new THREE.Vector3(0, -1, 0), spin: random() * 6, scale: [0.42, 2 + 5 * random() ** 2, 0.42] };
  }));
  return { object: group, material };
}

/** Worn stone in layers, thick at the feet and thin at the top. */
function stones(random, material, { lean = 0.5, thick = 1, count = 58 } = {}) {
  const shapes = [1, 2, 3, 4].map((k) => iceGeometry(k + 80, 4, 12));
  return blocks(shapes, material, count, random, (t) => {
    const { at, away, foot } = spot(t, (random() - 0.5) * 2.2, (random() - 0.5) * 3);
    const along = new THREE.Vector3(-away.y, away.x, 0);
    const wide = (2.9 + 1.7 * random() + 5 * foot ** 1.5) * thick;
    return { at, way: near(along, lean, random), spin: random() * 6, scale: [wide, 3.4 + 1.4 * random(), wide * (0.75 + 0.4 * random())] };
  });
}

/** Blades of black glass, standing outward like the rays of a crown. */
function blades(random) {
  const group = new THREE.Group();
  const material = glassMaterial({ scale: 0.05, waves: 0.09, rim: [0.05, 0.1, 0.11], flat: true });
  const shapes = [5, 6, 7].map((sides) => {
    const points = [[0, 0], [0.82, 0.02], [1, 0.12], [0.8, 0.62], [0.5, 0.86], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
    const shape = new THREE.LatheGeometry(points, sides).toNonIndexed();
    shape.computeVertexNormals();
    return shape;
  });
  group.add(blocks(shapes, material, 105, random, (t, r, i) => {
    const { at, away, foot } = spot(clamp(t), -1.5, (r() - 0.5) * 4);
    const long = 6 + 9 * r() ** 2 + 6 * foot + (i % 9 === 0 ? 8 : 0);
    const wide = 1 + 0.9 * r() + 1.4 * foot;
    return { at, way: near(away, 0.7, r), spin: r() * 6, scale: [wide, long, wide] };
  }));
  return group;
}

/** `{ object, glow(shine) }`: `shine` is 0 asleep and 1 awake. */
export function createArch(place, seed) {
  const random = createRandom(200 + seed);
  if (place === 'ring') {
    const { object, material } = splinters(random);
    const { uInner } = material.userData.uniforms;
    return { object, glow(shine) { uInner.value.setRGB(0.5, 0.3, 0.12).multiplyScalar(0.02 + 0.5 * shine); } };
  }
  if (place === 'storm') return { object: stones(random, stoneMaterial({ tint: [0.13, 0.11, 0.18], pale: [0.27, 0.25, 0.38], rim: [0.16, 0.1, 0.28], scale: 0.17 })), glow() {} };
  if (place === 'moon') return { object: blades(random), glow() {} };
  if (place === 'star') {
    const material = stoneMaterial({ tint: [0.1, 0.055, 0.045], pale: [0.2, 0.1, 0.075], rim: [0.42, 0.1, 0.035], ember: [1.6, 0.34, 0.07], scale: 0.12 });
    return { object: stones(random, material, { lean: 0.9, count: 64 }), glow() {} };
  }
  return { object: roots(random), glow() {} };
}

// Shapes that many things share: the seed-like hull, roots, leaves and flowers.
// The ship points along -Z with +Y up. The hull is 8 long and 2.4 wide before scaling.

import * as THREE from 'three';
import { createRandom } from '../rules/math.js';

export const NOSE = -4.6;
export const TAIL = 3.4;
/** Hull radius at `z`: a seed, blunt in front and drawn out behind. */
export function hullRadius(z) {
  const t = Math.min(1, Math.max(0, (z - NOSE) / (TAIL - NOSE)));
  return 1.2 * Math.sin(Math.PI * t ** 0.66) ** 0.8 * (1 - 0.3 * t) + 0.2 * t;
}
const TWIST = 0.42; // how far the grain winds around, in radians for each unit of length

export function hullPoint(z, angle, out = 0) {
  const a = angle + z * TWIST;
  const r = hullRadius(z) + out;
  return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
}

/** Nine strands of wood wound around a seed. @param open share left out at the top, for empty husks */
export function hullGeometry({ rings = 40, sides = 54, open = 0 } = {}) {
  const position = [];
  const along = [];
  const index = [];
  for (let i = 0; i <= rings; i++) {
    const z = NOSE + ((TAIL - NOSE) * i) / rings;
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2 * (1 - open) + Math.PI / 2 + open * Math.PI;
      const ridge = 0.13 * Math.abs(Math.cos(a * 4.5)) ** 0.7 * Math.sin((Math.PI * i) / rings);
      const p = hullPoint(z, a, ridge - 0.07);
      position.push(p.x, p.y, p.z);
      along.push(i / rings);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A thin tube through points, with `along` from 0 at its start to 1 at its end. */
export function tubeGeometry(points, radiusAt, sides = 5) {
  const position = [];
  const normal = [];
  const along = [];
  const index = [];
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const ahead = new THREE.Vector3();
  points.forEach((point, i) => {
    ahead.copy(points[Math.min(i + 1, points.length - 1)]).sub(points[Math.max(i - 1, 0)]).normalize();
    side.crossVectors(ahead, Math.abs(ahead.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : up).normalize();
    const over = new THREE.Vector3().crossVectors(side, ahead);
    const t = i / (points.length - 1);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const n = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a));
      const p = point.clone().addScaledVector(n, radiusAt(t));
      position.push(p.x, p.y, p.z);
      normal.push(n.x, n.y, n.z);
      along.push(t);
    }
  });
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  geometry.setIndex(index);
  return geometry;
}

/** Lines of sap that wind along the hull. */
export function veinGeometry() {
  return merge(Array.from({ length: 5 }, (_, i) => {
    const angle = (i / 5) * Math.PI * 2 + 0.35;
    const points = Array.from({ length: 34 }, (__, k) => {
      const z = TAIL - 0.1 - ((TAIL - NOSE - 0.55) * k) / 33;
      return hullPoint(z, angle + 0.16 * Math.sin(k * 0.55 + i), 0.035);
    });
    return tubeGeometry(points, (t) => 0.062 * (1 - 0.45 * t), 5);
  }));
}

/** Where one root goes. `spread` 0 trails straight behind and 1 opens wide. */
export function rootPoint(root, t, { spread, length, sway = 0, time = 0, bendX = 0, bendY = 0 }, target = new THREE.Vector3()) {
  const { angle, reach, phase, curl } = root;
  const long = length * reach;
  const open = 0.13 + spread * (0.95 + 0.25 * Math.sin(phase * 3)) * (1 - 0.35 * t * spread);
  const wave = sway * t * (Math.sin(time * 1.7 - t * 3.4 + phase) * 0.55 + Math.sin(time * 0.9 - t * 2 + phase * 2.3) * 0.45);
  const wave2 = sway * t * Math.sin(time * 1.3 - t * 3 + phase * 1.7) * 0.7;
  const out = 0.24 + long * Math.sin(open) * t ** (0.9 + spread * 0.2) + curl * t * t * 0.4;
  const a = angle + t * curl * 0.5;
  return target.set(
    Math.cos(a) * out + wave + bendX * t * t * long,
    Math.sin(a) * out + wave2 + bendY * t * t * long,
    TAIL - 0.35 + long * Math.cos(open) * t * (1 - 0.1 * spread * t),
  );
}
export function growRootSet(count, seed = 9) {
  const random = createRandom(seed);
  return Array.from({ length: count }, (_, i) => ({
    angle: i * 2.39996 + 0.4, reach: 0.72 + 0.4 * random(), phase: random() * 6.28, curl: (random() - 0.5) * 1.4, thick: 0.75 + 0.5 * random(),
  }));
}

/** A small leaf folded along its middle, growing along +Y. */
export function leafGeometry() {
  const geometry = new THREE.BufferGeometry();
  const p = [0, 0, 0, 0.24, 0.42, 0.07, 0, 0.45, 0, -0.24, 0.42, 0.07, 0.14, 0.78, 0.03, 0, 1.02, -0.05, -0.14, 0.78, 0.03];
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 6, 3, 2, 4, 5, 2, 5, 6]);
  geometry.computeVertexNormals();
  return geometry;
}

/** Five petals and a heart, opening toward +Z. `petal` is 0 at the heart and 1 at a tip; `bend` folds them shut. */
export function flowerGeometry({ petals = 5, layers = 1, wide = 0.62 } = {}) {
  const position = [];
  const petal = [];
  const spin = [];
  const index = [];
  const across = 4;
  const down = 6;
  for (let layer = 0; layer < layers; layer++) {
    for (let k = 0; k < petals; k++) {
      const a = ((k + layer * 0.5) / petals) * Math.PI * 2;
      const first = position.length / 3;
      for (let i = 0; i <= down; i++) {
        const t = i / down;
        const w = wide * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.07)) * (1 - layer * 0.2);
        for (let j = 0; j <= across; j++) {
          const s = (j / across) * 2 - 1;
          const r = 0.08 + t * (1 - layer * 0.28);
          position.push(r, s * w * 0.62, layer * 0.12 + 0.12 * s * s * t);
          petal.push(t);
          spin.push(a);
        }
      }
      for (let i = 0; i < down; i++) {
        for (let j = 0; j < across; j++) {
          const q = first + i * (across + 1) + j;
          index.push(q, q + across + 1, q + 1, q + 1, q + across + 1, q + across + 2);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('petal', new THREE.Float32BufferAttribute(petal, 1));
  geometry.setAttribute('spin', new THREE.Float32BufferAttribute(spin, 1));
  geometry.setIndex(index);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
  return geometry;
}

/** Joins geometries that have the same attributes. */
export function merge(list) {
  const names = Object.keys(list[0].attributes);
  const out = new THREE.BufferGeometry();
  const index = [];
  let first = 0;
  for (const geometry of list) {
    const own = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: geometry.attributes.position.count }, (_, i) => i);
    for (const i of own) index.push(i + first);
    first += geometry.attributes.position.count;
  }
  for (const name of names) {
    const { itemSize } = list[0].attributes[name];
    const data = new Float32Array(first * itemSize);
    let at = 0;
    for (const geometry of list) { data.set(geometry.attributes[name].array, at); at += geometry.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(data, itemSize));
  }
  out.setIndex(index);
  return out;
}

/** A lumpy rock or lump of ice. */
export function rockGeometry(seed = 1, detail = 1, rough = 0.32) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const { position } = geometry.attributes;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const n = Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 2.3) * Math.sin(v.z * 3.7 + seed * 0.7);
    v.multiplyScalar(1 + rough * n + rough * 0.4 * Math.sin(v.x * 9 + v.y * 7 + seed));
    position.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The empty hollow every ship has: a round window in the hull's upper front, big enough for one person. */
export function windowGeometry() {
  const frame = new THREE.TorusGeometry(0.36, 0.05, 6, 26);
  const glass = new THREE.CircleGeometry(0.35, 24);
  return { frame, glass };
}
export function placeWindow(object) {
  const z = -2.9;
  object.position.set(0, hullRadius(z) + 0.02, z);
  object.rotation.set(-Math.PI / 2 - 0.5, 0, 0);
}

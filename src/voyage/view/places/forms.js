// Shapes that the places share.

import * as THREE from 'three';
import { createRandom } from '../../rules/math.js';

/** A weathered crag about 1 in radius: worn into ledges, steep below them, and broken by a few clefts. @param fine facets around it */
export function cragGeometry(seed = 1, fine = 220) {
  const random = createRandom(seed * 57 + 5);
  const waves = Array.from({ length: 34 }, (_, i) => {
    const often = 1.5 * 1.13 ** i;
    return { way: new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.7, random() - 0.5).normalize().multiplyScalar(often), phase: random() * 6.28, strong: often < fine / 2.6 ? 0.2 / often ** 0.95 : 0 }; // no finer than its facets can show
  });
  const clefts = Array.from({ length: 5 }, () => ({ way: new THREE.Vector3(random() - 0.5, 0.25 * (random() - 0.5), random() - 0.5).normalize(), at: random() - 0.5, deep: 0.06 + 0.1 * random() }));
  const geometry = new THREE.SphereGeometry(1, fine, Math.round(fine * 0.68));
  const { position } = geometry.attributes;
  const v = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    let r = 0.92;
    for (const { way, phase, strong } of waves) r += strong * Math.sin(way.dot(v) * 2 + phase);
    for (const { way, at, deep } of clefts) r -= deep * Math.exp(-(((way.dot(v) - at + 0.05 * Math.sin(v.y * 9 + at * 20)) / 0.045) ** 2));
    p.copy(v).multiplyScalar(r);
    // Ledges: each layer keeps its height and drops off at its edge.
    const layer = p.y * 6 + 0.35 * Math.sin(p.x * 3 + seed) + 0.3 * Math.sin(p.z * 4);
    const step = layer - Math.floor(layer);
    p.y += ((step ** 3 - step) * 0.62) / 6;
    const out = 1 + 0.05 * Math.sin(step * Math.PI);
    position.setXYZ(i, p.x * out, p.y, p.z * out);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A tube that never twists: its frame is carried along from one point to the next. `along` runs from 0 to 1.
 * `fiber` is where a spot lies in the wood itself, in meters, with Y running with the grain (`barkMaterial`).
 */
export function smoothTube(points, radiusAt, sides = 8, first = new THREE.Vector3(0.31, 0.87, 0.39)) {
  const position = [];
  const normal = [];
  const along = [];
  const fiber = [];
  const shift = points[0].x * 3.7 + points[0].z * 5.3;
  let gone = 0;
  const index = [];
  const ahead = new THREE.Vector3();
  const side = first.clone();
  const over = new THREE.Vector3();
  const n = new THREE.Vector3();
  points.forEach((point, i) => {
    ahead.copy(points[Math.min(i + 1, points.length - 1)]).sub(points[Math.max(i - 1, 0)]).normalize();
    side.addScaledVector(ahead, -side.dot(ahead)).normalize();
    over.crossVectors(ahead, side);
    const t = i / (points.length - 1);
    if (i) gone += point.distanceTo(points[i - 1]);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a));
      const r = radiusAt(t, a);
      position.push(point.x + n.x * r, point.y + n.y * r, point.z + n.z * r);
      normal.push(n.x, n.y, n.z);
      along.push(t);
      const wide = Math.max(0.35, r);
      fiber.push(Math.cos(a + gone * 0.12) * wide + shift, gone, Math.sin(a + gone * 0.12) * wide);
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
  geometry.setAttribute('fiber', new THREE.Float32BufferAttribute(fiber, 3));
  geometry.setIndex(index);
  return geometry;
}

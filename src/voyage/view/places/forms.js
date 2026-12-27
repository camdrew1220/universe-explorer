// Shapes that the places share.

import * as THREE from 'three';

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

// Geometry: shared smooth spheres, and lumpy shapes for the smallest moons.

import * as THREE from 'three';

/** Smooth spheres in a few finenesses, shared by every round world. */
export function createSpheres(segments) {
  const cache = new Map();
  const sizes = [Math.max(24, segments / 4), segments, Math.max(segments * 2, 256)];
  return {
    /** @param {number} radiusPx apparent radius; very close worlds get a finer edge */
    pick(radiusPx) {
      const n = sizes[radiusPx < 24 ? 0 : radiusPx < 700 ? 1 : 2];
      if (!cache.has(n)) cache.set(n, new THREE.SphereGeometry(1, n, n / 2));
      return cache.get(n);
    },
    dispose() {
      for (const geometry of cache.values()) geometry.dispose();
    },
  };
}

const COLUMNS = 180;
const ROWS = 90;

/**
 * A sphere pushed in and out by a 180 x 90 grid of radius shares (see
 * tools/worlds/bake-maps.py). Positions are shares of each axis, like the
 * smooth spheres; normals are in true proportions.
 */
export function createLumpyGeometry(bytes, axes) {
  const at = (column, row) => {
    const c = ((column % COLUMNS) + COLUMNS) % COLUMNS;
    return bytes[Math.min(ROWS - 1, Math.max(0, row)) * COLUMNS + c];
  };
  const share = (longitude, latitude) => {
    const x = (longitude / (2 * Math.PI) + 0.5) * COLUMNS - 0.5;
    const y = (0.5 - latitude / Math.PI) * ROWS - 0.5;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const value = (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy;
    return (value / 255) * 0.6 + 0.6;
  };
  const geometry = new THREE.SphereGeometry(1, COLUMNS, ROWS);
  const position = geometry.attributes.position;
  const p = new THREE.Vector3();
  for (let n = 0; n < position.count; n++) {
    p.fromBufferAttribute(position, n);
    const latitude = Math.asin(Math.max(-1, Math.min(1, p.y)));
    // One value for the whole pole, so the surface closes.
    const longitude = Math.abs(p.y) > 0.9999 ? 0 : Math.atan2(-p.z, p.x);
    p.multiplyScalar(share(longitude, latitude)).multiply(axes);
    position.setXYZ(n, p.x, p.y, p.z);
  }
  geometry.computeVertexNormals();
  // The first and last columns are the same place: give them the same normal.
  const normal = geometry.attributes.normal;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (let row = 0; row <= ROWS; row++) {
    const first = row * (COLUMNS + 1);
    const last = first + COLUMNS;
    a.fromBufferAttribute(normal, first).add(b.fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, a.x, a.y, a.z);
    normal.setXYZ(last, a.x, a.y, a.z);
  }
  for (let n = 0; n < position.count; n++) {
    position.setXYZ(n, position.getX(n) / axes.x, position.getY(n) / axes.y, position.getZ(n) / axes.z);
  }
  geometry.computeBoundingSphere();
  return geometry;
}

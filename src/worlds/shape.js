// Geometry: shared smooth spheres, and lumpy shapes for the smallest moons.

import * as THREE from 'three';

/**
 * Smooth spheres in a few finenesses, shared by every round world. Flat facets
 * cut slightly inside a true sphere, so each is swollen by half that much and
 * the drawn edge is right on average, to a fraction of a pixel.
 */
export function createSpheres(segments) {
  const cache = new Map();
  const finest = Math.min(512, segments * 4);
  return {
    /**
     * @param {number} distance camera distance from the center, in radii
     * @param {number} focalPx pixels per unit of slope at the screen's center
     */
    pick(distance, focalPx) {
      const d2 = Math.max(distance * distance, 1.02);
      const pixelsPerRadius = (focalPx * d2) / (d2 - 1) ** 1.5; // how far the edge moves if the radius grows
      const needed = Math.PI * Math.sqrt(pixelsPerRadius / 0.4);
      let n = 32;
      while (n < needed && n < finest) n *= 2;
      if (!cache.has(n)) {
        const swell = 1 + 0.5 * (Math.PI / n) ** 2;
        cache.set(n, new THREE.SphereGeometry(swell, n, n / 2));
      }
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

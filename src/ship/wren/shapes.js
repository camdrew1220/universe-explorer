// Mesh building blocks for the ship. Sizes are in meters; the nose points to -Z.

import * as THREE from 'three';

/**
 * Skin a list of closed outlines that all have the same number of points.
 * Each outline runs counterclockwise seen from the end of the list, so faces
 * point outward when the list runs from nose to tail (or from wing root to tip).
 */
export function loft(outlines, { capStart = true, capEnd = true, uvScale = [1, 1] } = {}) {
  const columns = outlines[0].length;
  const positions = [];
  const uvs = [];
  const index = [];
  outlines.forEach((outline, row) => {
    for (let i = 0; i <= columns; i++) { // the first point repeats, to close the texture
      const [x, y, z] = outline[i % columns];
      positions.push(x, y, z);
      uvs.push((i / columns) * uvScale[0], (row / (outlines.length - 1)) * uvScale[1]);
    }
  });
  const stride = columns + 1;
  for (let row = 0; row < outlines.length - 1; row++) {
    for (let i = 0; i < columns; i++) {
      const a = row * stride + i;
      index.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }
  }
  const smooth = new THREE.BufferGeometry();
  smooth.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  smooth.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  smooth.setIndex(index);
  smooth.computeVertexNormals();
  // Match normals across the closing edge, so no seam shows.
  const normals = smooth.getAttribute('normal');
  const sum = new THREE.Vector3();
  for (let row = 0; row < outlines.length; row++) {
    const first = row * stride;
    const last = first + columns;
    sum.fromBufferAttribute(normals, first).add(new THREE.Vector3().fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, sum.x, sum.y, sum.z);
    normals.setXYZ(last, sum.x, sum.y, sum.z);
  }

  const parts = [smooth];
  if (capStart) parts.push(cap(outlines[0], true));
  if (capEnd) parts.push(cap(outlines.at(-1), false));
  return merge(parts);
}

function cap(outline, isStart) {
  const center = [0, 1, 2].map((axis) => outline.reduce((sum, point) => sum + point[axis], 0) / outline.length);
  const positions = [];
  outline.forEach((point, i) => {
    const next = outline[(i + 1) % outline.length];
    positions.push(...center, ...(isStart ? next : point), ...(isStart ? point : next));
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(outline.length * 6).fill(0.01), 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** Join geometries that have position, normal and uv. */
export function merge(geometries) {
  const flat = geometries.map((geometry) => (geometry.index ? geometry.toNonIndexed() : geometry));
  const merged = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    const total = flat.reduce((sum, geometry) => sum + geometry.getAttribute(name).array.length, 0);
    const data = new Float32Array(total);
    let offset = 0;
    for (const geometry of flat) {
      data.set(geometry.getAttribute(name).array, offset);
      offset += geometry.getAttribute(name).array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  return merged;
}

/** Mirror left to right, keeping faces outward. */
export function mirrorX(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of ['position', 'normal']) {
    const attribute = flat.getAttribute(name);
    for (let i = 0; i < attribute.count; i++) attribute.setX(i, -attribute.getX(i));
  }
  for (const { array, itemSize } of Object.values(flat.attributes)) {
    for (let triangle = 0; triangle < array.length; triangle += itemSize * 3) {
      for (let k = 0; k < itemSize; k++) {
        const b = triangle + itemSize + k;
        const c = b + itemSize;
        [array[b], array[c]] = [array[c], array[b]];
      }
    }
  }
  return flat;
}

/** Rounded cross-section at `z`. `square` above 1 makes it boxier. */
export function section(z, halfWidth, top, bottom, { x = 0, y = 0, square = 1.15, points = 48 } = {}) {
  return Array.from({ length: points }, (_, i) => {
    const angle = -Math.PI / 2 + (i / points) * 2 * Math.PI; // starts underneath, where the seam is hidden
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const round = (value) => Math.sign(value) * Math.abs(value) ** (1 / square);
    return [x + halfWidth * round(c), y + (s > 0 ? top : bottom) * round(s), z];
  });
}

/** Wing cross-section: `chord` long from `front`, `thick` at its thickest, in the YZ plane. */
export function airfoil(x, y, front, chord, thick, points = 28) {
  return Array.from({ length: points }, (_, i) => {
    const angle = (i / points) * 2 * Math.PI;
    const along = (1 - Math.cos(angle)) / 2;
    const shape = 1.6 * Math.sqrt(along) * (1 - along) ** 0.9;
    return [x, y + Math.sign(Math.sin(angle)) * shape * thick, front + along * chord];
  });
}

/** Smoothly interpolate rows of numbers, so a few key sections make a sleek hull. */
export function smoothRows(rows, count) {
  const value = (column, t) => {
    const at = Math.min(rows.length - 1.000001, t * (rows.length - 1));
    const i = Math.floor(at);
    const f = at - i;
    const p = (k) => rows[Math.max(0, Math.min(rows.length - 1, k))][column];
    return 0.5 * (2 * p(i) + (p(i + 1) - p(i - 1)) * f
      + (2 * p(i - 1) - 5 * p(i) + 4 * p(i + 1) - p(i + 2)) * f * f
      + (3 * p(i) - p(i - 1) - 3 * p(i + 1) + p(i + 2)) * f ** 3);
  };
  return Array.from({ length: count }, (_, k) => rows[0].map((_, column) => value(column, k / (count - 1))));
}

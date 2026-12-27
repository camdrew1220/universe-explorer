// Builds grown wood as plain arrays. Every point knows the middle of the branch it belongs to and
// the level at which it is born, so the graphics card can let a whole ship grow by itself.

import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const SIDE = new THREE.Vector3(1, 0, 0);

export function createBuilder() {
  const data = { position: [], normal: [], along: [], uv: [], shade: [], grow: [] };
  const index = [];

  /**
   * A sheet of points, rows along the grain. `at(row, column)` returns `{ point, uv, ao, moss, fill, across, middle, born }`:
   * `fill` is how far up the sap it is (0 at the tail, 1 at the nose), `across` counts the strands of a hull.
   */
  function sheet(rows, columns, at, { closed = false } = {}) {
    const first = data.position.length / 3;
    const stride = columns + 1;
    const grid = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) grid.push(at(i, j));
    const get = (i, j) => grid[THREE.MathUtils.clamp(i, 0, rows) * stride + (closed ? (j + columns) % columns : THREE.MathUtils.clamp(j, 0, columns))].point;
    const along = new THREE.Vector3();
    const around = new THREE.Vector3();
    const normal = new THREE.Vector3();
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= columns; j++) {
        const { point, uv, ao = 1, moss = 0, fill = 0, across = 0.5, middle = point, born = -9 } = grid[i * stride + j];
        along.subVectors(get(i + 1, j), get(i - 1, j)).normalize();
        around.subVectors(get(i, j + 1), get(i, j - 1));
        normal.crossVectors(around, along);
        if (normal.lengthSq() < 1e-12) normal.copy(along).multiplyScalar(-1); // the very tip
        normal.normalize();
        data.position.push(point.x, point.y, point.z);
        data.normal.push(normal.x, normal.y, normal.z);
        data.along.push(along.x, along.y, along.z);
        data.uv.push(uv[0], uv[1]);
        data.shade.push(ao, moss, fill, across);
        data.grow.push(middle.x, middle.y, middle.z, born);
        if (i && j) {
          const a = first + (i - 1) * stride + j - 1;
          index.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
        }
      }
    }
  }

  /** A tapering branch through points. `born(t)` is the level at which each part of it is there. */
  function tube(points, radius, { sides = 6, born = () => -9, moss = 0.5, fill = () => 0, ao = () => 1, seed = 0 } = {}) {
    const rows = points.length - 1;
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    let started = false;
    let long = 0;
    const frames = points.map((point, i) => {
      tangent.subVectors(points[Math.min(rows, i + 1)], points[Math.max(0, i - 1)]).normalize();
      if (!started) side.crossVectors(tangent, Math.abs(tangent.y) > 0.8 ? SIDE : UP);
      started = true;
      side.addScaledVector(tangent, -side.dot(tangent)).normalize();
      if (i) long += point.distanceTo(points[i - 1]);
      return { side: side.clone(), up: new THREE.Vector3().crossVectors(tangent, side), long };
    });
    sheet(rows, sides, (i, j) => {
      const frame = frames[i];
      const t = i / rows;
      const a = (j / sides) * Math.PI * 2;
      const r = radius(t) * (1 + 0.14 * Math.sin(a * 2 + frame.long * 3 + seed));
      return {
        point: points[i].clone().addScaledVector(frame.side, Math.cos(a) * r).addScaledVector(frame.up, Math.sin(a) * r),
        middle: points[i], born: born(t), uv: [(j / sides) * 0.25 + seed * 0.37, frame.long * 0.3 + seed], moss, fill: fill(t), ao: ao(t),
      };
    }, { closed: true });
  }

  return {
    sheet, tube,
    get empty() { return !index.length; },
    geometry() {
      const geometry = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['along', 3], ['uv', 2], ['shade', 4], ['grow', 4]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], size));
      geometry.setIndex(index);
      return geometry;
    },
  };
}

// Turns a swarm of particles into a cloud: a 3D texture that says how much is at each place.
// Where particles are few each one is spread wide, so a thin stream stays smooth instead of
// breaking into beads. Pure math up to `makeTexture`.

import * as THREE from 'three';

const NEIGHBORS = 30; // about how many particles share a spot
const ALONE = 6; // with fewer than this in a small box, each counts for less
const PIECE = 9e6; // cost of one slice of work: a few milliseconds (engine/work.js)
const PER_SLICE = 2e5; // cells written

/**
 * @param block { min, size, cell }: a box, and the side of its cells
 * @param swarm { count, positions, channel(i), weight?(i) }: `channel` is 0 to 3, or an array of several
 * @param widest how far one particle may be spread, in cells
 * @param smooth a channel that is spread wider and keeps its lone particles, for an even haze, or none
 * @returns {{ values: Float32Array[], dims }} by a generator that yields what each slice cost
 */
export function* splat({ min, size, cell }, { count, positions, channel, weight = () => 1 }, { channels = 4, widest = 6, narrowest = 1.1, smooth = -1 } = {}) {
  const dims = size.map((side) => Math.max(4, Math.ceil(side / cell / 4) * 4));
  const [nx, ny, nz] = dims;
  const values = Array.from({ length: channels }, () => new Float32Array(nx * ny * nz));
  // First, how crowded it is everywhere, in larger cells, separately for each channel.
  const wide = 3;
  const [cx, cy, cz] = dims.map((n) => Math.ceil(n / wide) + 1);
  const crowd = values.map(() => new Float32Array(cx * cy * cz));
  const listOf = (i) => { const c = channel(i); return Array.isArray(c) ? c : [c]; };
  const coarse = (i) => {
    const [x, y, z] = [0, 1, 2].map((k) => Math.floor((positions[i * 3 + k] - min[k]) / cell / wide));
    return x < 0 || y < 0 || z < 0 || x >= cx || y >= cy || z >= cz ? -1 : x + cx * (y + cy * z);
  };
  for (let i = 0; i < count; i++) {
    const at = coarse(i);
    if (at >= 0) for (const c of listOf(i)) crowd[c][at] += 1;
    if (i % 10000 === 9999) yield PIECE;
  }
  let written = 0;
  for (let i = 0; i < count; i++) {
    const at = coarse(i);
    if (at < 0) continue;
    const [px, py, pz] = [0, 1, 2].map((k) => (positions[i * 3 + k] - min[k]) / cell - 0.5);
    for (const c of listOf(i)) {
      const reach = Math.min(widest, Math.max(narrowest, Math.cbrt((NEIGHBORS * (c === smooth ? 3 : 1) * wide ** 3) / crowd[c][at] / 4.19)));
      // So that all of it together is the same however wide. A lone particle would only be a round blot.
      const share = (weight(i) / reach ** 3) * (c === smooth ? 1 : Math.min(1, crowd[c][at] / ALONE));
      const field = values[c];
      const [x0, y0, z0] = [px, py, pz].map((p) => Math.max(0, Math.ceil(p - reach)));
      const [x1, y1, z1] = [Math.min(nx - 1, Math.floor(px + reach)), Math.min(ny - 1, Math.floor(py + reach)), Math.min(nz - 1, Math.floor(pz + reach))];
      for (let z = z0; z <= z1; z++) {
        for (let y = y0; y <= y1; y++) {
          const d2 = (y - py) ** 2 + (z - pz) ** 2;
          for (let x = x0, n = x0 + nx * (y + ny * z); x <= x1; x++, n++) {
            const left = 1 - (d2 + (x - px) ** 2) / (reach * reach);
            if (left > 0) field[n] += share * left * left;
          }
        }
      }
      written += (x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) + 20;
    }
    if (written > PER_SLICE) { written = 0; yield PIECE; }
  }
  return { values, dims };
}

/** The shader reads the fourth root, so both a heart and its faintest tail fit in one byte. `full` is the value that becomes 1, per channel. */
export function* pack({ values, dims }, full) {
  const count = values[0].length;
  const bytes = new Uint8Array(count * values.length);
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < values.length; c++) bytes[i * values.length + c] = Math.min(255, 255 * Math.sqrt(Math.sqrt(values[c][i] / full[c])));
    if (i % 200000 === 199999) yield PIECE;
  }
  return { bytes, dims };
}

/** Runs a generator inside another as work of its own, and gives back what it returns. */
export function run(work, name, generator) {
  let result;
  return work.add(name, (function* () { result = yield* generator; })()).then(() => result);
}

export function makeTexture({ bytes, dims }) {
  const [x, y, z] = dims;
  const texture = new THREE.Data3DTexture(bytes, x, y, z);
  texture.format = { 1: THREE.RedFormat, 2: THREE.RGFormat, 4: THREE.RGBAFormat }[bytes.length / (x * y * z)];
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.ClampToEdgeWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
}

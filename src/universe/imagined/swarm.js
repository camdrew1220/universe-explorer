// The particles of a collision, as tools/imagined/tear-galaxies.mjs wrote them. Pure.

const UNIT = 0.02; // thousand light-years

/** @returns {{ count, positions: Float32Array, from: Uint8Array, born: Float32Array, gas: Uint8Array, third: number[] }} `from` is 0 to 2, `born` 0 (the middle of its galaxy) to 1 (the rim), `gas` 0 or 1 */
export function readSwarm(buffer) {
  const view = new DataView(buffer);
  const count = view.getUint32(0, true);
  const third = [4, 8, 12].map((at) => view.getFloat32(at, true));
  const raw = new Int16Array(buffer, 16, count * 3);
  const marks = new Uint8Array(buffer, 16 + count * 6, count);
  return {
    count, third,
    positions: Float32Array.from(raw, (x) => x * UNIT),
    from: marks.map((mark) => mark & 3),
    born: Float32Array.from(marks, (mark) => ((mark >> 3) + 0.5) / 32),
    gas: marks.map((mark) => (mark >> 2) & 1),
  };
}

// Which part of the screen a block of space covers. Pure math.

/**
 * @param eye the camera in the block's axes, @param turn three columns of nine numbers: the camera's axes in the block's
 * @param spread tangents of half the view, across and up
 * @param min, size the block: its lowest corner and how long its sides are
 * @returns `[left, bottom, right, top]` from -1 to 1, or null if it is out of view
 */
export function blockRect({ eye, turn, spread, min, size }) {
  if (eye.every((x, i) => x > min[i] - 0.02 * size[i] && x < min[i] + 1.02 * size[i])) return [-1, -1, 1, 1];
  let [x0, y0, x1, y1, behind] = [Infinity, Infinity, -Infinity, -Infinity, 0];
  for (let i = 0; i < 8; i++) {
    const corner = min.map((x, axis) => x + ((i >> axis) & 1) * size[axis] - eye[axis]);
    const [x, y, z] = [0, 3, 6].map((column) => corner[0] * turn[column] + corner[1] * turn[column + 1] + corner[2] * turn[column + 2]);
    if (z > -1e-3 * Math.hypot(x, y, z)) { behind += 1; continue; }
    [x0, x1] = [Math.min(x0, x / -z / spread[0]), Math.max(x1, x / -z / spread[0])];
    [y0, y1] = [Math.min(y0, y / -z / spread[1]), Math.max(y1, y / -z / spread[1])];
  }
  if (behind === 8) return null;
  if (behind) return [-1, -1, 1, 1];
  const seen = [Math.max(x0, -1), Math.max(y0, -1), Math.min(x1, 1), Math.min(y1, 1)];
  if (seen[2] <= seen[0] || seen[3] <= seen[1]) return null;
  return (seen[2] - seen[0]) * (seen[3] - seen[1]) < 2.6 ? seen : [-1, -1, 1, 1];
}

// Pure math for growing the tree-ship: seeded chance, curves and the hull's
// shape. No Three.js, so Node can test it. Meters; the nose points to -Z.

export function createRandom(seed) {
  let a = seed >>> 0;
  const next = () => { // mulberry32
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, { between: (low, high) => low + (high - low) * next() });
}

export const mix = (a, b, t) => a + (b - a) * t;
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (low, high, x) => {
  const t = clamp01((x - low) / (high - low));
  return t * t * (3 - 2 * t);
};
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Smooth curve through rows of numbers sorted by their first column. */
export function curve(rows) {
  return (x) => {
    let i = 0;
    while (i < rows.length - 2 && x > rows[i + 1][0]) i++;
    const row = (k) => rows[Math.max(0, Math.min(rows.length - 1, k))];
    const [a, b, c, d] = [row(i - 1), row(i), row(i + 1), row(i + 2)];
    const width = c[0] - b[0];
    const f = clamp01((x - b[0]) / width);
    return b.slice(1).map((value, k) => {
      const slopeB = i > 0 ? ((c[k + 1] - a[k + 1]) / (c[0] - a[0])) * width : c[k + 1] - value;
      const slopeC = i < rows.length - 2 ? ((d[k + 1] - value) / (d[0] - b[0])) * width : c[k + 1] - value;
      const f2 = f * f;
      const f3 = f2 * f;
      return (2 * f3 - 3 * f2 + 1) * value + (f3 - 2 * f2 + f) * slopeB
        + (3 * f2 - 2 * f3) * c[k + 1] + (f3 - f2) * slopeC;
    });
  };
}

export const HULL = Object.freeze({ front: -7.5, back: 6.6, strands: 9 });

// z, radius, center height: a long seed, fullest a third of the way back.
const seed = curve([
  [-8.4, 0.74, 0.0], [-7.5, 1.06, 0.0], [-6.0, 1.52, 0.0], [-4.0, 1.88, 0.0], [-1.8, 1.98, 0.02],
  [0.8, 1.76, 0.08], [3.0, 1.32, 0.18], [5.0, 0.78, 0.28], [6.6, 0.1, 0.34],
]);
export const seedAt = (z) => {
  const [radius, y] = seed(z);
  return { radius, y };
};

/** Angle of the grain at `z`: the wood winds slowly around the hull. */
export const grainTwist = (z) => 0.13 * z + 0.12 * Math.sin(z * 0.5);

/**
 * A point on the hull. Thick strands lie side by side with creases between
 * them, deepest at the tail where they come apart into roots.
 */
export function hullPoint(z, angle) {
  const { radius, y } = seedAt(z);
  const turned = angle - grainTwist(z);
  const across = (turned / (2 * Math.PI)) * HULL.strands + 0.22 * Math.sin(turned * 2 + 1) + 0.13 * Math.sin(turned * 3 + 4);
  const inStrand = 2 * (across - Math.floor(across)) - 1;
  const bulge = Math.sqrt(Math.max(0, 1 - inStrand ** 2 * 0.985));
  const depth = 0.07 + 0.12 * smooth(-5, 5.5, z);
  const lumps = 0.03 * Math.sin(z * 1.7 + 3 * Math.sin(angle)) + 0.02 * Math.sin(angle * 4 + z * 2.3);
  const r = radius * (1 + depth * (bulge - 0.72) * 1.6 + lumps * smooth(-7.6, -5.5, z));
  return { point: [Math.cos(angle) * r, y + Math.sin(angle) * r, z], bulge };
}

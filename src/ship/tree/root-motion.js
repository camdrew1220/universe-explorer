// How the roots move. Pure math, run once per frame for every root.
//
// Each root is walked from the hull to its tip in equal steps, turning a little
// at each one. Flying forward the roots spread and stream; in reverse they curl
// up like fern fronds. The result is a small table of points.

import { createRandom, mix, seedAt, smooth } from './growth.js';

export const ROOT_STEPS = 34;
const MAIN_ROOTS = 13;

export function growRoots(seed = 11) {
  const random = createRandom(seed);
  const roots = [];
  for (let i = 0; i < MAIN_ROOTS; i++) {
    const start = random.between(2.7, 4.7);
    const { radius, y } = seedAt(start);
    const root = {
      parent: -1, fork: 0, y, start,
      angle: ((i + random.between(-0.28, 0.28)) / MAIN_ROOTS) * Math.PI * 2,
      out: radius * 0.6,
      length: random.between(8.5, 12.5) - (start - 3) * 0.4,
      thickness: random.between(0.27, 0.46),
      open: random.between(0.55, 1.25), // how far it swings out
      curl: random.between(0.8, 1.15),
      lean: 0, side: 0,
      phase: random.between(0, 6.28),
    };
    roots.push(root);
  }
  // Side roots leave a main root part way along and follow it loosely.
  for (let i = 0; i < MAIN_ROOTS; i++) {
    const count = 2 + (random() < 0.5 ? 1 : 0);
    for (let k = 0; k < count; k++) {
      const fork = mix(0.16, 0.66, (k + random()) / count);
      const main = roots[i];
      roots.push({
        ...main, parent: i, fork,
        length: main.length * (1 - fork) * random.between(0.7, 1.05),
        thickness: main.thickness * (1 - fork) * random.between(0.42, 0.62),
        lean: random.between(-0.5, 0.5),
        side: (k % 2 ? 1 : -1) * random.between(0.25, 0.75),
        curl: main.curl * random.between(0.8, 1.3),
        phase: random.between(0, 6.28),
      });
    }
  }
  return roots;
}

/**
 * Fill `out` with x, y, z and progress (0 at the hull, 1 at the tip).
 * @param pose { spread: 0..1, curl: 0..1, sway: 0..1, clock, bendX, bendY }
 */
export function poseRoots(roots, pose, out) {
  const stride = (ROOT_STEPS + 1) * 4;
  roots.forEach((root, row) => {
    const { angle, phase, fork, parent } = root;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    let away = 0; // from the hull's axis, relative to the start
    let around = 0;
    let along = 0;
    let base = [c * root.out, root.y + s * root.out, root.start];
    if (parent >= 0) {
      const at = parent * stride + Math.round(fork * ROOT_STEPS) * 4;
      base = [out[at], out[at + 1], out[at + 2]];
    }
    const step = root.length / ROOT_STEPS;
    for (let i = 0; i <= ROOT_STEPS; i++) {
      const local = i / ROOT_STEPS;
      const t = fork + (1 - fork) * local;
      const at = row * stride + i * 4;
      const bend = parent < 0 ? t * t : t * t - fork * fork;
      out[at] = base[0] + c * away - s * around + pose.bendX * bend;
      out[at + 1] = base[1] + s * away + c * around + pose.bendY * bend;
      out[at + 2] = base[2] + along;
      out[at + 3] = t;

      const swing = mix(0.28, 0.95, pose.spread) * root.open;
      const stream = 0.16 + swing * (1 - 1.5 * t) * (1 - Math.exp(-t * 9)) + root.lean * (1 - local) * 0.8;
      const frond = 0.35 + (5.4 * t ** 1.7 + root.lean * local) * root.curl;
      const gnarl = mix(0.2, 0.08, pose.spread) * smooth(0, 0.15, t) * Math.sin(13 * t + phase * 2);
      const wave = pose.sway * t * mix(mix(0.5, 0.34, pose.spread), 0.2, pose.curl);
      const outward = mix(stream, frond, pose.curl) + gnarl + wave * Math.sin(6.5 * t - pose.clock * 1.6 + phase);
      const sideways = 0.1 * Math.sin(phase * 3) + mix(0.22, 0.1, pose.spread) * Math.sin(10 * t + phase * 4) * smooth(0, 0.2, t) + root.side * (1 - 0.7 * local)
        + wave * Math.sin(5.2 * t - pose.clock * 1.25 + phase * 1.7);
      away += Math.sin(outward) * Math.cos(sideways) * step;
      along += Math.cos(outward) * Math.cos(sideways) * step;
      around += Math.sin(sideways) * step;
    }
  });
  return out;
}

/** Numbers that `rootEnds` writes for each step of each root. */
export const END_FLOATS = 14;

/**
 * Turns the table into what the GPU draws. For each step of each root, `out` gets both its ends
 * (x, y, z, progress) and then the direction of the root at both ends.
 */
export function rootEnds(table, rootCount, out) {
  const at = (row, i) => (row * (ROOT_STEPS + 1) + i) * 4;
  let n = 0;
  for (let row = 0; row < rootCount; row++) {
    for (let i = 0; i < ROOT_STEPS; i++, n += END_FLOATS) {
      for (const end of [0, 1]) {
        const here = at(row, i + end);
        const before = at(row, Math.max(i + end - 1, 0));
        const after = at(row, Math.min(i + end + 1, ROOT_STEPS));
        const [x, y, z] = [table[after] - table[before], table[after + 1] - table[before + 1], table[after + 2] - table[before + 2]];
        const length = Math.hypot(x, y, z) || 1;
        for (let k = 0; k < 4; k++) out[n + end * 4 + k] = table[here + k];
        out[n + 8 + end * 3] = x / length;
        out[n + 9 + end * 3] = y / length;
        out[n + 10 + end * 3] = z / length;
      }
    }
  }
  return out;
}

/** A pose carries on from the one before, so one bad number would stay for good. Starts any such part again. */
export function mendPose(pose) {
  for (const key of Object.keys(pose)) if (!Number.isFinite(pose[key])) pose[key] = 0;
  return pose;
}

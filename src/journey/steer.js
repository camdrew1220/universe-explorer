// Curves and turns that both ways of the journey are made of. Pure math.

import { add, addScaled, cross, dot, length, normalize, quatNormalize, scale, vec } from '../core/vec3.js';

/** 0 to 1, starting and ending without a jolt. */
export const smooth = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** A curve through [x, y] points that never overshoots them, and is level at both ends. */
export function curveThrough(points) {
  const last = points.length - 1;
  const slope = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const tangent = points.map(([x], i) => {
    if (i === 0 || i === last || slope[i - 1] * slope[i] <= 0) return 0;
    const [before, after] = [x - points[i - 1][0], points[i + 1][0] - x];
    const [a, b] = [2 * after + before, after + 2 * before];
    return (a + b) / (a / slope[i - 1] + b / slope[i]);
  });
  return (x) => {
    const i = Math.max(0, Math.min(last - 1, points.findLastIndex(([start]) => start <= x)));
    const [[x0, y0], [x1, y1]] = [points[i], points[i + 1]];
    const h = x1 - x0;
    const t = Math.min(1, Math.max(0, (x - x0) / h));
    return y0 * (1 + 2 * t) * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + h * (tangent[i] * t * (1 - t) ** 2 - tangent[i + 1] * t * t * (1 - t));
  };
}

/** Some direction at a right angle to this one. */
export const anyAcross = (v) => normalize(cross(v, Math.abs(v.z) < 0.9 ? vec(0, 0, 1) : vec(1, 0, 0)));

/** What is left of `up` once it stands upright on `ahead`. */
export function upright(up, ahead) {
  const flat = addScaled(up, ahead, -dot(up, ahead));
  return length(flat) > 0.02 ? normalize(flat) : anyAcross(ahead);
}

/** Part of the way from one direction to another, at an even pace. */
export function between(from, to, share) {
  const cosine = Math.min(1, Math.max(-1, dot(from, to)));
  const angle = Math.acos(cosine);
  if (angle < 1e-9) return to;
  const flat = addScaled(to, from, -cosine);
  const side = length(flat) < 1e-6 ? anyAcross(from) : normalize(flat);
  return add(scale(from, Math.cos(angle * share)), scale(side, Math.sin(angle * share)));
}

/** The same for orientations. */
export function turnedBetween(a, b, share) {
  const cosine = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  const sign = cosine < 0 ? -1 : 1;
  const angle = Math.acos(Math.min(1, Math.abs(cosine)));
  const [p, q] = angle < 1e-6 ? [1 - share, share * sign] : [Math.sin(angle * (1 - share)) / Math.sin(angle), (Math.sin(angle * share) / Math.sin(angle)) * sign];
  return quatNormalize({ x: a.x * p + b.x * q, y: a.y * p + b.y * q, z: a.z * p + b.z * q, w: a.w * p + b.w * q });
}

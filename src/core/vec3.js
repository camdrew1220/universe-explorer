// Double-precision vector and quaternion helpers on plain {x,y,z} and
// {x,y,z,w} objects. No Three.js here, so physics can be tested in Node.

export const vec = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const addScaled = (a, b, s) => ({ x: a.x + b.x * s, y: a.y + b.y * s, z: a.z + b.z * s });
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
export const length = (a) => Math.hypot(a.x, a.y, a.z);
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export function normalize(a) {
  const n = length(a);
  return n > 0 ? scale(a, 1 / n) : vec();
}

export const quatIdentity = () => ({ x: 0, y: 0, z: 0, w: 1 });

export function quatNormalize(q) {
  const n = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n };
}

export function quatFromAxisAngle(axis, angle) {
  const s = Math.sin(angle / 2);
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(angle / 2) };
}

/** a * b: apply b first, then a. */
export function quatMultiply(a, b) {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

export function rotate(q, v) {
  const t = scale(cross(q, v), 2);
  return add(addScaled(v, t, q.w), cross(q, t));
}

/** Quaternion that turns local x, y, z into the given right-handed unit axes. */
export function quatFromBasis(x, y, z) {
  const trace = x.x + y.y + z.z;
  let q;
  if (trace > 0) {
    const s = 0.5 / Math.sqrt(trace + 1);
    q = { w: 0.25 / s, x: (y.z - z.y) * s, y: (z.x - x.z) * s, z: (x.y - y.x) * s };
  } else if (x.x > y.y && x.x > z.z) {
    const s = 2 * Math.sqrt(1 + x.x - y.y - z.z);
    q = { w: (y.z - z.y) / s, x: 0.25 * s, y: (y.x + x.y) / s, z: (z.x + x.z) / s };
  } else if (y.y > z.z) {
    const s = 2 * Math.sqrt(1 + y.y - x.x - z.z);
    q = { w: (z.x - x.z) / s, x: (y.x + x.y) / s, y: 0.25 * s, z: (z.y + y.z) / s };
  } else {
    const s = 2 * Math.sqrt(1 + z.z - x.x - y.y);
    q = { w: (x.y - y.x) / s, x: (z.x + x.z) / s, y: (z.y + y.z) / s, z: 0.25 * s };
  }
  return quatNormalize(q);
}

/** Orientation whose local -Z points along `direction`, with local +Y near `up`. */
export function quatLookAlong(direction, up = { x: 0, y: 0, z: 1 }) {
  const back = scale(normalize(direction), -1);
  let right = cross(up, back);
  if (length(right) < 1e-6) right = cross({ x: 0, y: 1, z: 0 }, back);
  if (length(right) < 1e-6) right = cross({ x: 1, y: 0, z: 0 }, back);
  right = normalize(right);
  return quatFromBasis(right, cross(back, right), back);
}

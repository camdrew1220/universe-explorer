// Small helpers for the rules. Pure, so Node can test them.

export const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
export const mix = (a, b, t) => a + (b - a) * t;
export function smooth(from, to, x) {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
}
/** Share of the way to go in `dt` when `rate` is one over the time it takes; the same at any frame rate. */
export const toward = (dt, rate) => 1 - Math.exp(-dt * rate);
/** The short way around from one angle to another. */
export const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** The way the ship faces. Yaw 0 looks along -Z, and turns to the left as it grows. */
export const facing = (yaw, pitch) => ({
  x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch),
});
export const yawOf = (d) => Math.atan2(-d.x, -d.z);
export const pitchOf = (d) => Math.atan2(d.y, Math.hypot(d.x, d.z));

/** Random numbers that come out the same every time. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Nearest point to `p` on the line from `a` to `b`. */
export function nearestOn(a, b, p) {
  const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const long = ab.x * ab.x + ab.y * ab.y + ab.z * ab.z;
  const t = long > 0 ? clamp(((p.x - a.x) * ab.x + (p.y - a.y) * ab.y + (p.z - a.z) * ab.z) / long) : 0;
  return { x: a.x + ab.x * t, y: a.y + ab.y * t, z: a.z + ab.z * t };
}

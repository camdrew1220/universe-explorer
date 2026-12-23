// Reading the cluster files that tools/stars/find-clusters.py writes, and the sums that
// clusters share. Pure math, so Node can test it.

const MAGNITUDE_STEP = 1 / 12;
const COLOR_STEP = 1 / 80;
const magnitude = (code) => code * MAGNITUDE_STEP - 2;
const colorIndex = (code) => code * COLOR_STEP - 0.5;

/**
 * The Pleiades: 16 bytes a star. Places are light-years from the middle, on the app's axes.
 * `tier` is the lowest quality level (0 to 2) at which the star catalog already draws the
 * star, or 3 if it never does.
 */
export function decodePleiades(buffer) {
  const view = new DataView(buffer);
  return Array.from({ length: buffer.byteLength / 16 }, (_, i) => ({
    x: view.getFloat32(i * 16, true), y: view.getFloat32(i * 16 + 4, true), z: view.getFloat32(i * 16 + 8, true),
    magnitude: magnitude(view.getUint8(i * 16 + 12)), colorIndex: colorIndex(view.getUint8(i * 16 + 13)), tier: view.getUint8(i * 16 + 14),
  }));
}

/** Omega Centauri: 6 bytes a star. East and north of the middle on Earth's sky, in light-years. */
export function decodeOmega(buffer) {
  const view = new DataView(buffer);
  return Array.from({ length: buffer.byteLength / 6 }, (_, i) => ({
    east: view.getInt16(i * 6, true) / 100, north: view.getInt16(i * 6 + 2, true) / 100,
    magnitude: magnitude(view.getUint8(i * 6 + 4)), colorIndex: colorIndex(view.getUint8(i * 6 + 5)),
  }));
}

/**
 * Plummer's law describes a round cluster: crowded in the middle, thin far out.
 * Distance from the middle within which a share of the stars lies.
 */
export const plummerRadius = (share, size) => size / Math.sqrt(share ** (-2 / 3) - 1);

/**
 * How deep a star lies, in front of or behind the middle, given how far from the middle it
 * looks on the sky. `share` from 0 to 1 is how many such stars lie nearer than it.
 */
export function plummerDepth(share, apart, size) {
  const wanted = 4 * share - 2; // solve 3 s - s^3 = wanted for the sine s of an angle
  let s = wanted / 3;
  for (let i = 0; i < 20; i++) s = Math.min(1, Math.max(-1, s - (3 * s - s ** 3 - wanted) / Math.max(3 - 3 * s * s, 0.05)));
  return (Math.hypot(size, apart) * s) / Math.sqrt(Math.max(1 - s * s, 1e-6));
}

// Where everything stands in the cathedral. Units are arbitrary: the open aisle is
// about 10 wide and the pillars about 25 tall. The camera looks along -Z, +Y is up,
// and the light that everything answers to is at the far end.

/** The block of space that is baked into 3D textures. */
export const BOX = Object.freeze({ min: Object.freeze([-17, -10, -36]), size: Object.freeze([34, 34, 50]) });

export const KEY_LIGHT = Object.freeze([0, 1.2, -37]);

/** The way toward a second cluster, high up and out of sight. Its light falls across the aisle in shafts. */
export const HIGH_LIGHT = Object.freeze([-0.60, 0.66, -0.45]);

/**
 * Pillars as [x, z, radius, height of the top, lean in x, lean in z, phase].
 * Nearly matched left and right, but no pair is the same: symmetry without a mirror.
 */
export const PILLARS = Object.freeze([
  // The aisle, from the camera toward the light: each pair lower than the last
  [-7.7, 6.5, 1.55, 34, 0.3, -0.3, 0.3], [7.9, 5.4, 1.65, 34, -0.2, -0.3, 2.1],
  [-6.7, -2.6, 1.3, 27, 0.25, -0.4, 4.4], [6.9, -3.8, 1.4, 25, -0.3, -0.4, 1.2],
  [-6.4, -11.4, 1.15, 19.5, 0.3, -0.5, 5.6], [6.3, -12.6, 1.2, 21.5, -0.2, -0.5, 3.3],
  [-6.1, -19.6, 1.05, 16.8, 0.2, -0.5, 0.9], [6.3, -20.8, 1.0, 14.6, -0.2, -0.5, 2.8],
  [-5.6, -27.2, 0.8, 11.0, 0.15, -0.3, 0.4], [5.7, -28.0, 0.85, 12.4, -0.15, -0.3, 2.2],
  // Behind them, seen through the gaps
  [-13.2, 1.6, 1.5, 24, 0.2, -0.3, 1.9], [13.6, 0.4, 1.5, 21, -0.2, -0.3, 5.1],
  [-12.6, -9.0, 1.3, 16.5, 0.2, -0.4, 3.7], [12.4, -10.4, 1.35, 18.5, -0.2, -0.4, 0.2],
  [-11.6, -21.4, 1.3, 13.0, 0.2, -0.4, 2.4], [12.0, -20.2, 1.2, 14.5, -0.2, -0.4, 4.9],
  // Slender fingers beside the great ones
  [-4.7, -7.6, 0.42, 3.4, 0.2, -0.5, 2.6], [4.6, -16.6, 0.44, 4.6, -0.15, -0.5, 1.6],
  [-4.4, -23.6, 0.42, 5.0, 0.15, -0.5, 3.0], [4.9, -8.4, 0.40, 2.2, -0.2, -0.5, 4.2],
  // Spires near the light, which break it into shafts down the aisle
  [-3.9, -31.0, 0.70, 8.6, 0.5, -0.2, 1.1], [3.5, -32.4, 0.66, 3.4, -0.4, -0.2, 3.9],
].map(Object.freeze));

/** Newborn stars inside or beside the pillars: position, color, strength. */
export const YOUNG_STARS = Object.freeze([
  { at: [-5.3, 5.4, -2.6], color: [1.0, 0.50, 0.46], power: 0.85 },
  { at: [5.3, 1.0, -4.2], color: [1.0, 0.42, 0.52], power: 0.36 },
  { at: [-5.0, 0.8, -11.0], color: [1.0, 0.58, 0.50], power: 1.0 },
  { at: [5.3, 7.6, -12.2], color: [0.72, 0.84, 1.0], power: 1.6 },
  { at: [-6.2, 12.4, 5.4], color: [1.0, 0.50, 0.46], power: 0.45 },
  { at: [5.4, 3.6, -20.6], color: [1.0, 0.74, 0.58], power: 1.4 },
  { at: [-5.2, 6.8, -19.4], color: [0.76, 0.86, 1.0], power: 1.4 },
].map(Object.freeze));

/** Twin jets from some of those stars: which star, direction, length each way. */
export const JETS = Object.freeze([
  { star: 0, direction: [0.86, 0.5, 0.12], lengths: [3.4, 1.9], width: 0.085 },
  { star: 3, direction: [-0.93, 0.32, 0.2], lengths: [3.0, 1.6], width: 0.08 },
  { star: 2, direction: [0.74, 0.66, -0.1], lengths: [1.9, 1.2], width: 0.05 },
].map(Object.freeze));

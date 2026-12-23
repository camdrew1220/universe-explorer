// Where everything stands in the cathedral. Units are arbitrary: the open aisle is
// about 10 wide and the pillars about 25 tall. The camera looks along -Z, +Y is up,
// and the light that everything answers to is at the far end.

/** The block of space that is baked into 3D textures. */
export const BOX = Object.freeze({ min: Object.freeze([-17, -7, -36]), size: Object.freeze([34, 31, 50]) });

export const KEY_LIGHT = Object.freeze([0, 0.6, -37]);

/**
 * Pillars as [x, z, radius, height of the top, lean in x, lean in z, phase].
 * Nearly matched left and right, but no pair is the same: symmetry without a mirror.
 */
export const PILLARS = Object.freeze([
  // The aisle, from the camera toward the light
  [-8.38, 5.5, 1.85, 27, 0.5, -0.5, 0.3], [8.76, 4.6, 1.96, 27, -0.4, -0.4, 2.1],
  [-7.49, -3.2, 1.54, 20.2, 0.35, -0.7, 4.4], [7.37, -4.4, 1.59, 17.9, -0.45, -0.6, 1.2],
  [-6.86, -12.2, 1.43, 16.2, 0.4, -0.8, 5.6], [7.24, -13.1, 1.48, 19.3, -0.3, -0.8, 3.3],
  [-7.11, -21.5, 1.38, 18.5, 0.3, -0.6, 0.9], [6.6, -22.4, 1.27, 15.1, -0.3, -0.6, 2.8],
  // Behind them, seen through the gaps
  [-14.22, 0.5, 1.7, 24.1, 0.2, -0.3, 1.9], [14.61, -0.8, 1.8, 21.3, -0.2, -0.3, 5.1],
  [-13.46, -9.5, 1.48, 18.5, 0.3, -0.4, 3.7], [13.21, -10.2, 1.59, 22.7, -0.3, -0.4, 0.2],
  [-12.95, -20, 1.59, 15.6, 0.2, -0.4, 2.4], [13.46, -19, 1.48, 17.8, -0.2, -0.4, 4.9],
  // Slender fingers beside the great ones
  [-5.4, -1.2, 0.48, 5.8, 0.25, -0.5, 2.6], [5.46, -7.4, 0.5, 7, -0.2, -0.6, 0.7],
  [-5.04, -9.4, 0.52, 6.6, 0.2, -0.6, 5.0], [5.16, -16.8, 0.52, 6.2, -0.15, -0.6, 1.6],
  [-5.16, -17.3, 0.48, 7.4, 0.15, -0.6, 3.0], [5.64, 0.9, 0.46, 4.4, -0.2, -0.5, 4.2],
  // Spires near the light, which break it into shafts down the aisle
  [-4.0, -30.5, 0.62, 7.4, 0.1, -0.2, 1.1], [4.5, -31.2, 0.6, 5.2, -0.1, -0.2, 3.9],
  [-5.04, -27.0, 0.6, 9.4, 0.1, -0.3, 0.4], [5.28, -27.6, 0.55, 8.2, -0.1, -0.3, 2.2],
].map(Object.freeze));

/** Newborn stars inside or beside the pillars: position, color, strength. */
export const YOUNG_STARS = Object.freeze([
  { at: [-6.25, 6.4, -2.2], color: [1.0, 0.62, 0.36], power: 1.5 },
  { at: [6.12, 3.2, -3.2], color: [1.0, 0.52, 0.34], power: 1.3 },
  { at: [-5.75, 1.6, -11.0], color: [1.0, 0.7, 0.46], power: 1.2 },
  { at: [6.25, 8.4, -12.0], color: [0.75, 0.86, 1.0], power: 1.6 },
  { at: [-7.5, 11.2, 3.6], color: [1.0, 0.56, 0.4], power: 1.4 },
  { at: [7.38, 0.6, 3.2], color: [1.0, 0.6, 0.42], power: 1.0 },
  { at: [5.75, 5.2, -21.0], color: [1.0, 0.8, 0.6], power: 1.4 },
  { at: [-6.25, 8.6, -20.2], color: [0.8, 0.88, 1.0], power: 1.4 },
].map(Object.freeze));

/** Twin jets from some of those stars: which star, direction, length each way. */
export const JETS = Object.freeze([
  { star: 0, direction: [0.86, 0.5, 0.12], lengths: [3.4, 1.9], width: 0.085 },
  { star: 3, direction: [-0.93, 0.32, 0.2], lengths: [3.0, 1.6], width: 0.08 },
  { star: 5, direction: [-0.72, 0.68, -0.1], lengths: [1.9, 1.2], width: 0.05 },
].map(Object.freeze));

// How the planets of other stars look. All of it is Imagined: nobody has seen them. Each look
// respects what is measured: its size, the light it gets, and that so close to its star it
// should always keep the same face toward it. So the star stands still in every sky, one half
// is always day, and the ring between them is a sunset that never ends.
//
// Colors are linear. `sun` numbers are cosines of the angle from the point right under the star:
// 1 there, 0 at the edge of night, -1 in the middle of the night side.
//
// ground: [low, middle, high]     rugged: relief             craters, cracks, lava, polygons: 0 to 1
// sea:    { color, level }        ice: { color, from }: covers everything darker than `from`
// clouds: amount, 0 to 1          haze: a thick bright layer hides the ground, 0 to 1
// aurora: 0 to 1, on the night side
// air:    as in src/worlds/looks.js

const air = (scatter, extra = {}) => ({
  topKm: 90, scaleKm: 9, scatter, haze: 0.04, hazeKm: 2.5, hazeColor: [1, 0.95, 0.9], forward: 0.74, absorb: [0, 0, 0], glow: 0.12,
  veil: scatter.map((s) => s * 0.7), veilKm: 80, ...extra,
});

export const PLANET_LOOKS = Object.freeze({
  'proxima-d': {
    ground: [[0.055, 0.030, 0.022], [0.17, 0.085, 0.050], [0.34, 0.21, 0.14]], rugged: 1.1, craters: 1,
  },
  'proxima-b': {
    ground: [[0.034, 0.013, 0.022], [0.075, 0.034, 0.034], [0.24, 0.19, 0.17]], rugged: 1.2, sea: { color: [0.006, 0.026, 0.040], level: 0.04 },
    ice: { color: [0.50, 0.60, 0.70], from: -0.12 }, clouds: 0.62, aurora: 1,
    air: air([0.045, 0.085, 0.20]),
  },
  'trappist-1b': {
    ground: [[0.018, 0.015, 0.015], [0.050, 0.041, 0.038], [0.12, 0.095, 0.08]], rugged: 1.2, craters: 0.5, lava: 1,
  },
  'trappist-1c': {
    ground: [[0.10, 0.055, 0.030], [0.26, 0.19, 0.095], [0.50, 0.43, 0.30]], rugged: 0.8, craters: 0.8, lava: 0.25,
  },
  'trappist-1d': {
    ground: [[0.12, 0.050, 0.026], [0.30, 0.14, 0.07], [0.44, 0.27, 0.17]], rugged: 0.9, craters: 0.35, ice: { color: [0.62, 0.62, 0.62], from: -0.45 }, clouds: 0.12,
    air: air([0.012, 0.020, 0.035], { haze: 0.12, hazeKm: 7, hazeColor: [1, 0.70, 0.46], veil: [0.06, 0.035, 0.02] }),
  },
  'trappist-1e': {
    ground: [[0.040, 0.036, 0.022], [0.13, 0.10, 0.060], [0.27, 0.23, 0.18]], rugged: 1.2, sea: { color: [0.004, 0.030, 0.050], level: 0.20 },
    ice: { color: [0.58, 0.68, 0.76], from: -0.05 }, clouds: 0.8, aurora: 0.4,
    air: air([0.035, 0.090, 0.23]),
  },
  'trappist-1f': {
    ground: [[0.20, 0.25, 0.28], [0.34, 0.40, 0.44], [0.56, 0.61, 0.64]], rugged: 0.45, sea: { color: [0.004, 0.034, 0.044], level: -0.2 },
    ice: { color: [0.52, 0.62, 0.69], from: 0.58 }, seed: 41.7, cracks: 1, clouds: 0.05,
    air: air([0.020, 0.055, 0.12]),
  },
  'trappist-1g': {
    ground: [[0.10, 0.17, 0.19], [0.20, 0.31, 0.33], [0.42, 0.52, 0.52]], rugged: 0.3, haze: 1,
    air: air([0.05, 0.11, 0.17], { topKm: 220, scaleKm: 24, haze: 0.18, hazeKm: 20, hazeColor: [0.72, 0.95, 1], veil: [0.03, 0.09, 0.11], veilKm: 160 }),
  },
  'trappist-1h': {
    ground: [[0.23, 0.15, 0.13], [0.46, 0.37, 0.33], [0.66, 0.61, 0.58]], rugged: 0.7, craters: 0.45, polygons: 1, ice: { color: [0.62, 0.60, 0.60], from: -0.3 },
    air: air([0.002, 0.004, 0.010], { topKm: 60, veil: [0.004, 0.010, 0.022] }),
  },
});

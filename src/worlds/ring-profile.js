// Ring systems as opacity and brightness against distance from the planet's
// center. Edges, gaps and typical depths are published measurements (see
// CREDITS.md); fine structure between them is filled in with repeatable noise.
// Pure math: no Three.js.

/** Repeatable noise in one dimension, about -1 to 1. */
function noise1(x, seed) {
  const hash = (n) => {
    const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const i = Math.floor(x);
  const f = x - i;
  const t = f * f * (3 - 2 * f);
  return hash(i) * (1 - t) + hash(i + 1) * t;
}
function ripple(r, scales, seed) {
  let sum = 0;
  let total = 0;
  scales.forEach((km, i) => {
    const weight = 1 / (1 + i * 0.35);
    sum += noise1(r / km, seed + i * 17) * weight;
    total += weight;
  });
  return sum / total;
}
const step = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

// Name, inner and outer edge in km. Used by the tests and by the profile below.
export const SATURN_RINGS = Object.freeze({
  d: [66900, 74658],
  c: [74658, 91975],
  b: [91975, 117507],
  cassini: [117507, 122340],
  a: [122340, 136780],
  f: [140150, 140250],
});
export const SATURN_GAPS = Object.freeze({
  colombo: [77800, 77950],
  maxwell: [87343, 87610],
  huygens: [117507, 117870],
  encke: [133423, 133745],
  keeler: [136487, 136522],
});
const within = ([a, b], r) => r >= a && r < b;

/** @returns {{tau: number, albedo: number, dust: number}} at r km from Saturn's center */
export function saturnRingAt(r) {
  const { d, c, b, cassini, a, f } = SATURN_RINGS;
  for (const gap of Object.values(SATURN_GAPS)) {
    if (!within(gap, r)) continue;
    // The Maxwell gap holds one narrow ringlet, and so does the Huygens gap.
    if (gap === SATURN_GAPS.maxwell && Math.abs(r - 87515) < 32) return { tau: 1.2, albedo: 0.42, dust: 0 };
    if (gap === SATURN_GAPS.huygens && Math.abs(r - 117815) < 14) return { tau: 0.9, albedo: 0.5, dust: 0 };
    return { tau: 0, albedo: 0.5, dust: 0 };
  }
  if (within(d, r)) {
    const bands = Math.exp(-(((r - 67580) / 60) ** 2)) + 1.6 * Math.exp(-(((r - 71710) / 90) ** 2)) + Math.exp(-(((r - 73200) / 150) ** 2));
    return { tau: 0.0015 + 0.004 * bands + 0.004 * step(72500, d[1], r), albedo: 0.4, dust: 0.8 };
  }
  if (within(c, r)) {
    // Smooth background with a dozen denser plateaus.
    const across = (r - c[0]) / (c[1] - c[0]);
    const plateau = step(0.32, 0.5, ripple(r, [900, 420], 3)) * step(0.05, 0.12, across);
    const tau = 0.05 + 0.06 * across + 0.03 * ripple(r, [260, 90, 40], 5) + plateau * 0.3;
    return { tau, albedo: lerp(0.22, 0.34, across) + plateau * 0.08, dust: 0.05 };
  }
  if (within(b, r)) {
    const across = (r - b[0]) / (b[1] - b[0]);
    const base = across < 0.29 ? lerp(0.95, 1.25, across / 0.29) : across < 0.62 ? 2.1 : lerp(3.2, 2.2, (across - 0.62) / 0.38);
    const waves = ripple(r, [700, 310, 130, 60, 26], 11);
    const rough = lerp(0.65, 1.15, step(0.2, 0.7, across));
    return {
      tau: Math.max(0.4, base * (1 + waves * rough)) * step(b[0], b[0] + 60, r),
      albedo: lerp(0.68, 0.88, step(0, 0.35, across)) + 0.09 * ripple(r, [520, 170, 70], 13), dust: 0.02,
    };
  }
  if (within(cassini, r)) {
    const bands = step(0.1, 0.5, ripple(r, [520, 230], 19));
    const outer = step(120250, 121900, r);
    return { tau: 0.05 + 0.07 * bands + 0.09 * outer + 0.02 * ripple(r, [70, 30], 21), albedo: 0.42 + 0.1 * outer, dust: 0.06 };
  }
  if (within(a, r)) {
    const across = (r - a[0]) / (a[1] - a[0]);
    const inner = Math.exp(-(((r - 123300) / 1100) ** 2));
    const waves = ripple(r, [380, 140, 55, 24], 23);
    // Density waves stirred up by the moons: sharp inner edge, fading outward.
    let wake = 0;
    for (const start of [125300, 128950, 130700, 131900, 132300, 134260, 135400]) {
      const x = r - start;
      if (x > 0 && x < 900) wake += Math.sin((x * x) / 5200 + x / 22) * Math.exp(-x / 170);
    }
    return { tau: Math.max(0.2, 0.5 + 0.45 * inner + 0.12 * waves + 0.22 * wake + 0.08 * step(0.75, 1, across)), albedo: 0.72 + 0.05 * waves + 0.04 * wake, dust: 0.03 };
  }
  // The F ring: a bright, narrow strand inside a faint skirt.
  const strand = Math.exp(-(((r - (f[0] + f[1]) / 2) / 40) ** 2));
  const skirt = Math.exp(-(((r - 140180) / 260) ** 2));
  return { tau: 0.35 * strand + 0.02 * skirt, albedo: 0.6, dust: 0.75 };
}

// Uranus's main rings: name, distance, width in km, optical depth.
export const URANUS_RINGS = Object.freeze([
  ['6', 41837, 2, 0.3], ['5', 42234, 2.5, 0.5], ['4', 42571, 2.5, 0.3], ['Alpha', 44718, 8, 0.4],
  ['Beta', 45661, 8, 0.3], ['Eta', 47176, 2, 0.4], ['Gamma', 47627, 3, 1.5], ['Delta', 48300, 6, 0.5],
  ['Lambda', 50024, 2, 0.1], ['Epsilon', 51149, 58, 1.5],
]);
export const NEPTUNE_RINGS = Object.freeze([
  ['Galle', 41900, 2000, 0.0001], ['Le Verrier', 53200, 110, 0.0062], ['Lassell', 55200, 4000, 0.0002],
  ['Arago', 57200, 100, 0.0005], ['Adams', 62932, 50, 0.011],
]);
const narrowRings = (rings, albedo, dust) => (r) => {
  let tau = 0;
  for (const [, center, width, depth] of rings) {
    // Flat across its width; soft edges of a tenth of the width.
    const off = Math.abs(r - center) - width / 2;
    tau += depth * (1 - step(-width * 0.1, width * 0.1, off));
  }
  return { tau, albedo, dust };
};
const jupiterRingAt = (r) => {
  const main = step(122400, 123500, r) * (1 - step(128600, 129000, r));
  const halo = Math.exp(-(((r - 119000) / 11000) ** 2)) * step(92000, 100000, r) * (1 - step(122400, 123500, r));
  const gossamer = (1 - step(129000, 181000, r)) * 0.1 * step(128000, 129500, r);
  return { tau: 6e-6 * (main * (1 + 0.3 * ripple(r, [700, 260], 31)) + 0.3 * halo + gossamer), albedo: 0.2, dust: 0.9 };
};

// `boost` multiplies the optical depth of rings that are too faint to see.
// The info notes say so. Saturn's rings are never boosted.
export const RING_SYSTEMS = Object.freeze({
  jupiter: { innerKm: 92000, outerKm: 181000, samples: 1024, boost: 2200, color: [1, 0.80, 0.62], at: jupiterRingAt },
  saturn: { innerKm: 66900, outerKm: 141000, samples: 8192, boost: 1, trace: 0.03, color: [1, 0.875, 0.71], at: saturnRingAt },
  uranus: { innerKm: 41500, outerKm: 51500, samples: 8192, boost: 1, color: [0.94, 0.97, 1], light: 6, at: narrowRings(URANUS_RINGS, 0.05, 0) },
  neptune: { innerKm: 40500, outerKm: 63500, samples: 8192, boost: 12, color: [1, 0.85, 0.78], light: 3, at: narrowRings(NEPTUNE_RINGS, 0.06, 0.6) },
});

/**
 * Samples a system into bytes for a texture: opacity seen straight on, albedo
 * and dustiness. Each sample averages `oversample` points so that narrow rings
 * keep their true total light instead of being missed.
 */
export function bakeRing(system, samples = system.samples, oversample = 4) {
  const data = new Uint8Array(samples * 4);
  const width = (system.outerKm - system.innerKm) / samples;
  for (let i = 0; i < samples; i++) {
    let opacity = 0;
    let albedo = 0;
    let dust = 0;
    let plain = 0;
    for (let k = 0; k < oversample; k++) {
      const here = system.at(system.innerKm + (i + (k + 0.5) / oversample) * width);
      const covered = 1 - Math.exp(-Math.max(0, here.tau) * system.boost);
      opacity += covered;
      albedo += here.albedo * covered;
      dust += here.dust * covered;
      plain += here.albedo;
    }
    data[i * 4] = Math.round((opacity / oversample) * 255);
    data[i * 4 + 1] = Math.round(Math.min(1, opacity > 0 ? albedo / opacity : plain / oversample) * 255);
    data[i * 4 + 2] = Math.round((opacity > 0 ? dust / opacity : 0) * 255);
    data[i * 4 + 3] = 255;
  }
  return data;
}

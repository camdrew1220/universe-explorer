// The Carina Nebula: a huge hollow, four times as wide as Orion's, blown out by some of the
// heaviest stars in the galaxy. Hubble's measured light covers the middle, with the dark
// Keyhole beside the star Eta Carinae. The outer walls and all depth are Modeled.

import { createCloud, onSky, skyAxes } from './cloud.js';
import { createRandom, scatterStars } from './cloud-stars.js';
import { HOLLOW } from './hollow.js';

const MAP_LY = 87.27; // 40 arcminutes at 7,500 light-years

const GLSL = `
  uniform sampler2D uMap; // brightness, how sure (1 inside Hubble's picture), fine contrast
  ${HOLLOW}
  // Lines of sight meet where the ship arrives, 125 light-years away on Earth's side.
  vec3 pictured(vec3 p, float lod) {
    vec2 uv = p.xy / (1.0 - p.z / 125.0) / ${MAP_LY} + 0.5;
    if (any(greaterThan(abs(uv - 0.5), vec2(0.497)))) return vec3(0.5, 0.0, 0.5);
    vec3 m = textureLod(uMap, uv, lod).rgb;
    return vec3(mix(0.5, m.r, m.g), m.g, mix(0.5, m.b, smoothstep(0.6, 1.0, m.g)));
  }`;

/** Pillars worn out of the southeastern wall, all pointing at the great stars. */
const PILLARS = [
  [[-13, -15, -4], [-27, -31, -12], 0.7, 4.5], [[-20, -10, 4], [-38, -20, -4], 0.8, 5],   [[-24, -20, 8], [-44, -36, 0], 0.7, 6], [[8, -27, -2], [11, -42, -12], 0.4, 3.0], [[-29, -3, -6], [-50, -8, -12], 0.9, 6],
  [[15, -17, 2], [27, -36, -6], 0.6, 5], [[13, 24, -6], [16, 40, -12], 0.5, 4], [[-10, 21, -8], [-20, 40, -14], 0.8, 5.5], [[29, 6, -8], [46, 8, -16], 0.8, 5.5],
];
const vec3 = (v) => `vec3(${v.map((x) => x.toFixed(2)).join(', ')})`;

const FIELD = `
  vec4 field(vec3 p) {
    vec4 cave = hollow(p, vec3(2.0, 3.0, -8.0), vec3(50.0, 44.0, 36.0), vec3(0.15, -0.1, 1.0), 0.61);
    vec4 big = noise(p * 0.017 + 0.3), rough = noise(p * 0.055 + 0.2), fine = noise(p * 0.16 + 0.6);
    vec3 q = p + stir(p * 0.045 + 0.3) * 5.0 + stir(p * 0.14) * 1.7;
    float near = 1e3;
    ${PILLARS.map(([head, foot, thin, wide]) => `near = smin(near, column(q, ${vec3(head)}, ${vec3(foot)}, ${thin.toFixed(2)}, ${wide.toFixed(2)}), 2.0);`).join('\n    ')}
    float worn = (rough.r - 0.42) * 5.0 + (fine.r - 0.42) * 3.0 + (fine.a - 0.6) * 1.6;
    float dust = clamp((worn - near) * 0.55 + 0.1, 0.0, 1.0);
    // The dark V: two great lanes that hang in front, and the Keyhole beside Eta Carinae
    float lane = min(column(q, vec3(-6.0, -13.0, 15.0), vec3(-46.0, 22.0, 10.0), 3.2, 9.5), column(q, vec3(-6.0, -13.0, 15.0), vec3(48.0, -20.0, 8.0), 3.0, 10.0));
    dust = max(dust, 0.75 * clamp((worn * 1.15 - lane) * 0.24, 0.0, 1.0) * smoothstep(0.34, 0.56, rough.b * 0.6 + big.r * 0.5));
    vec3 k = q - vec3(2.0, -0.6, 5.0);
    float hole = min(length(k * vec3(0.55, 1.0, 0.8) - vec3(-0.4, 1.2, 0.0)) - 1.5, column(k, vec3(0.8, 1.0, 0.0), vec3(1.4, -5.0, 0.0), 0.7, 0.9));
    dust = max(dust, 0.8 * clamp((worn * 0.35 - hole) * 1.1, 0.0, 1.0));
    float boil = smoothstep(5.0, 0.0, near) * (1.0 - dust) * smoothstep(0.35, 0.7, fine.a);
    return vec4(max(dust, cave.x * 0.85), cave.y, cave.z, boil);
  }`;
const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float away = min(length(p * vec3(1.0, 1.0, 0.8)), distance(p, vec3(18.6, 17.5, -2.0)) + 5.0);
    vec3 seen = pictured(p, max(log2(max(t * uPixel * 1536.0 / ${MAP_LY}, 1.0)), 5.0 * closeHere));
    float at = bump(p.z + 6.0, 15.0); // the picture belongs to the gas behind the stars, not to all of the depth
    float detail = mix(1.0, clamp(1.0 + (seen.b - 0.5) * 6.0, 0.10, 2.8) * mix(1.0, 0.45 + 1.1 * seen.r, seen.g), at);
    vec3 far = mix(vec3(0.85, 0.16, 0.20), vec3(0.42, 0.08, 0.16), smoothstep(30.0, 60.0, away));
    vec3 inner = mix(vec3(0.12, 0.44, 0.66), mix(vec3(0.84, 0.48, 0.30), far, smoothstep(20.0, 42.0, away)), smoothstep(8.0, 27.0, away + 12.0 * (n.b - 0.5)));
    vec3 c = gas.r * mix(vec3(1.0, 0.42, 0.22), vec3(0.85, 0.13, 0.17), smoothstep(16.0, 46.0, away)) * 0.0160 * (0.3 + 1.7 * exp(-away / 26.0));
    c += gas.g * inner * 0.0080 * (0.16 + 2.2 * exp(-away / 17.0)) * detail;
    return c + gas.b * vec3(0.36, 0.70, 0.86) * 0.022 * exp(-away / 26.0);
  }`;
const LOOK = `
  const float WEAR = 0.7, GRAIN = 0.85;
  const vec3 DUST_DARK = vec3(0.34, 0.15, 0.10), DUST_PALE = vec3(1.0, 0.64, 0.38);
  const float SCATTER = 0.26, FORWARD = 0.35, RELIEF = 2.8;
  const vec3 SKIN = vec3(1.0, 0.66, 0.40);
  const vec3 AMBIENT = vec3(0.007, 0.008, 0.014);`;

export async function create(ctx, place) {
  const random = createRandom(3372);
  const eta = [0, 0, 0];
  const cluster = [...onSky(place, 1, 160.983, -59.55), -2]; // Trumpler 14
  return createCloud(ctx, place, {
    unitLy: 1, axes: skyAxes(place),
    block: { min: [-88, -80, -62], size: [176, 160, 118], field: FIELD, rim: 0.08, fray: { at: [2, 3, -6], size: [84, 76, 58], from: 0.62, to: 1.04, sway: 1.3 } },
    halo: { at: [2, 3, -6], size: [70, 64, 50], tint: [1, 0.5, 0.4], dust: 1.2, glow: [0.030, 0.008, 0.011] },
    core: { min: [-17, -14, -13], size: [32, 28, 26], field: FIELD, rim: 0.001 },
    glsl: GLSL, glow: GLOW, look: LOOK,
    maps: { uMap: new URL('../../../assets/nebulae/carina.webp', import.meta.url) },
    dust: 0.85,
    lights: [
      { at: eta, color: [1, 0.88, 0.78], power: 330, soft: 11, reach: 60, ionizing: 46 },
      { at: cluster, color: [0.86, 0.92, 1], power: 150, soft: 5, reach: 50, ionizing: 26 },
      { at: [70, 90, -170], color: [1, 0.66, 0.5], power: 6500, soft: 40, share: 0.5 }, // starlight on its far side
    ],
    stars: [
      { at: eta, color: [1, 0.72, 0.48], light: 11, size: 4.2, spikes: 0.9 }, // Eta Carinae
      ...scatterStars(random, 70, { at: cluster, spread: 2.4, brightest: 4, heat: [0.7, 1], power: 3, size: 1.1 }),
      ...scatterStars(random, 60, { at: [-2, -2, 0], spread: 8, brightest: 4, heat: [0.65, 1], power: 3, size: 1.1 }),
      ...scatterStars(random, 700, { at: [0, 0, -4], spread: [46, 40, 30], brightest: 2, heat: [0.1, 0.95], power: 6 }),
    ],
    brighten: 0.54, inside: 0.95, vivid: 1.4, punch: 0.6, threads: 0.7, bentGas: true, near: 36, web: 30,
  });
}

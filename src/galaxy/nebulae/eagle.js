// The Eagle Nebula, and inside it the Pillars of Creation. The pillars stand where Webb sees
// them, with the light Webb measured on their near side. How deep each one lies is Modeled.

import { createCloud, skyAxes } from './cloud.js';
import { createRandom, scatterStars } from './cloud-stars.js';
import { HOLLOW } from './hollow.js';
import { EAGLE_UP, PILLARS_AT } from './sky-axes.js';

const [PX, PY] = PILLARS_AT;
const STAR = [3.7, 2.9, -1.5]; // W205, the hottest star of the cluster

const GLSL = `
  uniform sampler2D uPillars; // Webb: light of soot at 3.35 microns, and of hydrogen at 1.87
  const vec3 AT = vec3(${PX}, ${PY}, 0.0);
  ${HOLLOW}
  vec2 pictured(vec2 p, float lod) {
    vec2 uv = (p - AT.xy) / vec2(9.95, 11.94) + 0.5;
    return textureLod(uPillars, uv, lod).rg;
  }`;

const FIELD = `
  float pillars(vec3 p) {
    vec3 q = p + stir(p * 0.55) * vec3(0.20, 0.25, 0.35);
    // The great one, set back, with a heavy head that shelters its neck
    float a = column(q, vec3(-0.30, 2.86, -0.7), vec3(0.18, 2.98, -0.62), 0.34, 0.27);
    a = smin(a, column(q, vec3(-0.45, 2.75, -0.7), vec3(-0.62, 1.8, -0.55), 0.38, 0.33), 0.25);
    a = smin(a, column(q, vec3(-0.62, 1.8, -0.55), vec3(-0.78, 0.7, -0.3), 0.33, 0.38), 0.2);
    a = smin(a, column(q, vec3(-0.78, 0.6, -0.3), vec3(-1.02, 0.0, 0.0), 0.36, 0.42), 0.25);
    a = smin(a, column(q, vec3(-0.12, 0.84, -0.1), vec3(-0.55, 0.42, -0.1), 0.07, 0.17), 0.12);
    // The bridge to the second
    a = smin(a, column(q, vec3(-0.95, 0.05, 0.0), vec3(0.0, -0.25, 0.3), 0.42, 0.33), 0.25);
    a = smin(a, column(q, vec3(0.0, -0.25, 0.3), vec3(0.62, -0.75, 0.5), 0.32, 0.36), 0.2);
    a = smin(a, column(q, vec3(-0.85, -0.3, 0.0), vec3(-0.65, -2.6, -0.1), 0.50, 0.42), 0.4);
    float b = column(q, vec3(1.42, 1.93, 0.55), vec3(1.14, 1.34, 0.5), 0.10, 0.27);
    b = smin(b, column(q, vec3(1.14, 1.34, 0.5), vec3(0.93, 0.45, 0.5), 0.27, 0.29), 0.15);
    b = smin(b, column(q, vec3(0.93, 0.45, 0.5), vec3(0.74, -0.4, 0.5), 0.29, 0.32), 0.15);
    b = smin(b, column(q, vec3(0.74, -0.4, 0.5), vec3(0.85, -2.9, 0.1), 0.32, 0.40), 0.2);
    // The third, nearest to us
    float c = column(q, vec3(2.08, 0.64, 1.1), vec3(1.93, 0.15, 1.1), 0.15, 0.13);
    c = smin(c, column(q, vec3(1.93, 0.15, 1.1), vec3(2.05, -0.5, 1.05), 0.12, 0.14), 0.12);
    c = smin(c, column(q, vec3(2.05, -0.5, 1.05), vec3(1.85, -1.5, 0.8), 0.13, 0.10), 0.12);
    c = smin(c, column(q, vec3(1.24, 0.19, 0.65), vec3(1.93, 0.18, 1.1), 0.08, 0.08), 0.12);
    return min(smin(a, b, 0.2), c);
  }
  // The cloud they grow out of
  float footing(vec3 p) {
    vec3 q = p + stir(p * 0.30 + 0.4) * vec3(0.7, 0.8, 1.0);
    float top = -1.95 - 0.36 * (q.x + 1.2) - 0.10 * q.x * q.x - 0.45 * abs(q.z);
    float side = abs(q.x - 0.35) - (1.45 + 0.42 * max(-2.4 - q.y, 0.0));
    float d = max(max(q.y - top, side), abs(q.z + 0.4) - 1.0 - 0.45 * max(-2.2 - q.y, 0.0));
    d = smin(d, column(q, vec3(-1.24, -1.72, 0.3), vec3(-1.05, -2.6, 0.2), 0.08, 0.35), 0.3);
    return smin(d, column(q, vec3(0.42, -4.25, 1.1), vec3(0.55, -6.6, 0.9), 0.14, 0.62), 0.2);
  }
  vec4 field(vec3 at) {
    vec4 cave = hollow(at, vec3(1.0, 1.5, -3.0), vec3(17.0, 15.0, 14.0), vec3(0.45, 0.35, 1.0), 0.17);
    vec3 p = at - AT;
    float near = min(pillars(p), footing(p));
    vec4 rough = noise(p * vec3(0.7, 0.30, 0.7) + 0.2), fine = noise(p * vec3(1.35, 0.55, 1.35) + 0.6);
    float worn = (rough.r - 0.42) * 0.55 + (fine.r - 0.42) * 0.36 + (fine.a - 0.6) * 0.16;
    float dust = clamp((worn - near) * 6.0 + 0.1, 0.0, 1.0);
    dust = max(dust, 0.05 * smoothstep(0.5, 0.0, near) * smoothstep(0.55, 0.8, fine.a));
    // A second, slimmer spire far to the east, and dark knots drifting in the light
    vec3 s = at + stir(at * 0.2) * 1.6;
    float spire = column(s, vec3(-9.5, 3.5, 1.5), vec3(-13.5, -7.0, 0.0), 0.45, 2.0);
    dust = max(dust, smoothstep(0.15, -0.25, spire - (rough.r - 0.42) * 1.1));
    // Gas boils off every surface that faces the stars.
    float boil = smoothstep(1.1, 0.0, near) * (1.0 - dust) * smoothstep(-0.9, 0.5, dot(normalize(vec3(${STAR.join(', ')}) - at), normalize(p + vec3(0.0, 4.0, 0.0))));
    return vec4(max(dust, cave.x * 0.9), cave.y, max(cave.z, 0.0), boil * (0.4 + 0.8 * (fine.a - 0.4)));
  }`;

const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float away = distance(p, vec3(${STAR.join(', ')}));
    vec3 inner = mix(vec3(0.02, 0.40, 0.62), vec3(0.72, 0.20, 0.12), smoothstep(6.0, 17.0, away + 6.0 * (n.b - 0.5)));
    vec3 c = gas.r * mix(vec3(0.10, 0.44, 0.56), mix(vec3(1.0, 0.52, 0.22), vec3(1.0, 0.20, 0.13), smoothstep(11.0, 19.0, away)), smoothstep(5.0, 12.0, away + 4.0 * (n.b - 0.5))) * 0.021 * (0.25 + 1.6 * exp(-away / 16.0));
    c += gas.g * inner * 0.0110 * (0.35 + 1.9 * exp(-away / 9.0));
    return c + gas.b * vec3(0.30, 0.78, 0.92) * 0.22 * exp(-away / 7.0);
  }`;
// On their near side the pillars carry the light and shade that Webb measured.
const DYE = `
  vec3 dye(vec3 p, vec4 n, float t) {
    vec2 from = abs(p.xy - AT.xy) / vec2(4.6, 5.6);
    float inside = smoothstep(1.0, 0.8, max(from.x, from.y)) * smoothstep(3.2, 2.0, abs(p.z));
    if (inside <= 0.0) return vec3(1.0);
    vec2 seen = pictured(p.xy, log2(max(t * uPixel * 80.0, 1.0)));
    float light = 0.55 + 2.0 * seen.r;
    return mix(vec3(1.0), light * mix(vec3(1.0), vec3(1.08, 0.96, 0.84), smoothstep(0.1, 0.5, seen.r)), inside);
  }`;
const LOOK = `
  const float WEAR = 0.75, GRAIN = 0.9;
  const vec3 DUST_DARK = vec3(0.46, 0.30, 0.22), DUST_PALE = vec3(1.0, 0.80, 0.62);
  const float SCATTER = 0.80, FORWARD = 0.3, RELIEF = 3.0;
  const vec3 SKIN = vec3(1.0, 0.76, 0.52);
  const vec3 AMBIENT = vec3(0.016, 0.024, 0.032);`;

export async function create(ctx, place) {
  const random = createRandom(16);
  const stars = [
    { at: STAR, color: [0.66, 0.80, 1], light: 6, size: 2.8, spikes: 0.8 },
    ...scatterStars(random, 60, { at: [1.6, 1.6, -1.5], spread: [3.4, 3.2, 3], brightest: 4.5, heat: [0.6, 1], power: 3, size: 1.2 }),
    ...scatterStars(random, 420, { at: [0, 0, -1], spread: [15, 14, 11], brightest: 2.4, heat: [0.1, 0.9], power: 6 }),
    // Newborn stars at the tips of the pillars, still wrapped in dust
    { at: [PX + 0.05, PY + 3.05, -0.3], color: [1, 0.5, 0.36], light: 3, size: 1.6, spikes: 0.4 },
    { at: [PX + 1.42, PY + 1.98, 0.75], color: [1, 0.6, 0.42], light: 2.4, size: 1.4, spikes: 0.3 },
  ];
  return createCloud(ctx, place, {
    unitLy: 1, axes: skyAxes(place, EAGLE_UP),
    block: { min: [-32, -31, -27], size: [64, 62, 54], field: FIELD, rim: 0.08, fray: { at: [0, 0, -2], size: [31, 30, 26], from: 0.6, to: 1.02, sway: 1.4 } },
    halo: { at: [0, 0, -2], size: [26, 25, 22], tint: [1, 0.5, 0.35], light: 0.6, dust: 1.2, glow: [0.026, 0.008, 0.006] },
    core: { min: [PX - 3.3, PY - 6.5, -2.7], size: [6.6, 10.4, 5.2], field: FIELD, rim: 0.001 },
    streaks: [1, 0.75, 1], glsl: GLSL, glow: GLOW, dye: DYE, look: LOOK,
    maps: { uPillars: new URL('../../../assets/nebulae/pillars.webp', import.meta.url) },
    dust: 4.5,
    lights: [
      { at: STAR, color: [1, 0.93, 0.86], power: 95, soft: 2.5, reach: 40, ionizing: 14 },
      { at: [-1, 6, 3], color: [0.45, 0.75, 1], power: 9, soft: 3, reach: 30, share: 0.5 },
      { at: [-30, -40, -60], color: [1, 0.62, 0.45], power: 700, soft: 15, share: 0.5 }, // starlight on its far side
    ],
    stars, brighten: 0.8, vivid: 1.3, punch: 0.6, threads: 0.25, bentGas: true,
  });
}

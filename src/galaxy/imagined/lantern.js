// The Lantern: shell within shell of glowing dust around a dying star, each breathed out a few
// thousand years after the last and torn open in its own way, so the light inside escapes in
// beams. Inspired by Webb's rings around the star WR 140 and Hubble's Cat's Eye. Imagined.

import { createCloud, levelAxes } from '../nebulae/cloud.js';
import { createRandom, scatterStars } from '../nebulae/cloud-stars.js';
import { LANTERN_DEGREES } from './views.js';

// 1 unit is a light-year; the outermost shell is about 15 light-years from the star. Which
// parts of each shell are left is worked out once. The shells themselves are thinner than
// that can hold, so they are drawn from their own formula.
const GLSL = `
  const vec3 POLE = vec3(0.259, 0.940, 0.222);
  const float FIRST = 1.0, STEP = 0.40; // size of the first shell, and the log of the ratio between two
  // Counts shells outward: a shell lies wherever this is a whole number and a half
  float shellOf(vec3 p) {
    float c = dot(normalize(p + 1e-5), POLE);
    float wobble = 0.85 * (noise(p * 0.040 + 0.2).b - 0.5) + 0.22 * (noise(p * 0.12 + 0.5).b - 0.5);
    return log(length(p) / (1.0 + 0.45 * c * c * c * c - 0.10 * (1.0 - c * c)) / FIRST) / STEP + wobble;
  }`;
const FIELD = `
  vec4 field(vec3 p) {
    float r = length(p);
    vec3 way = p / max(r, 1e-3);
    vec4 mid = noise(p * 0.13 + 0.5), fine = noise(p * 0.37 + 0.1);
    float s = shellOf(p), n = floor(s), f = s - n;
    // Each shell is torn open in places of its own, and all of them at the poles
    vec3 own = way * 0.50 + vec3(0.137, 0.311, 0.193) * n;
    float cloth = noise(own).b * 0.72 + noise(own * 2.3 + 0.2).b * 0.24 + noise(own * 6.1 + 0.4).b * 0.10;
    float pole = abs(dot(way, POLE)) + 0.09 * (noise(own + 0.5).b - 0.5);
    float inside = smoothstep(-0.9, 0.1, s) * smoothstep(7.0, 5.8, s);
    float whole = smoothstep(0.485, 0.56, cloth) * smoothstep(0.945, 0.90, pole) * inside;
    // Torn edges glow brightest, where the wind catches them
    float hem = bump(cloth - 0.525, 0.030) * smoothstep(0.96, 0.91, pole) * inside;
    // Knots of dust left behind, each with a tail that points away from the star
    vec3 ray = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * way * 1.9 + 0.09 * n;
    float knots = smoothstep(0.66, 0.82, noise(ray).g * 0.62 + noise(ray * 2.1).g * 0.48) * smoothstep(0.46, 0.54, f) * smoothstep(1.0, 0.56, f) * inside * whole * smoothstep(1.8, 3.2, s);
    return vec4(0.6 * knots, whole, hem, smoothstep(0.45, 0.7, mid.b * 0.6 + fine.b * 0.4) * inside);
  }`;
const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float r = length(p), s = shellOf(p), f = fract(s) - 0.5;
    float size = FIRST * exp(STEP * s);
    // Hot and golden inside, then rose, then a violet that is almost dark
    vec3 tone = mix(vec3(1.0, 0.74, 0.36), vec3(1.0, 0.36, 0.17), smoothstep(0.3, 2.6, s));
    tone = mix(tone, vec3(0.90, 0.20, 0.20), smoothstep(2.4, 4.6, s));
    tone = mix(tone, vec3(0.30, 0.13, 0.48), smoothstep(4.4, 6.4, s));
    // A thin bright sheet, and light that fades slowly behind it
    float thin = 0.045, wide = max(thin, 0.38 * strideHere / (STEP * r)); // never thinner than a step
    float sheet = bump(f, wide) * thin / wide + 0.14 * smoothstep(-0.02, 0.05, f) * exp(-max(f, 0.0) * 5.0);
    vec3 c = tone * sheet * (gas.r * (0.35 + 0.9 * n.a) + 1.6 * gas.g) * 1.05 / pow(size, 0.82);
    // Cooler gas fills the space between
    c += gas.b * mix(vec3(0.10, 0.46, 0.44), vec3(0.04, 0.20, 0.34), smoothstep(1.4, 4.5, s)) * 0.05 / size;
    // Two beams get out at the poles and light the thin gas outside
    float along = dot(p / max(r, 1e-3), POLE), beam = smoothstep(0.935, 0.985, abs(along));
    float rays = noise(p / max(r, 1e-3) * 1.7 + 0.3).b * 0.6 + noise(p / max(r, 1e-3) * 4.3).b * 0.4;
    c += mix(vec3(1.0, 0.80, 0.54), vec3(0.56, 0.66, 1.0), smoothstep(3.0, 14.0, r)) * beam * smoothstep(0.38, 0.60, rays) * exp(-r / 8.0) * smoothstep(19.0, 12.0, r) * 0.075;
    return c;
  }`;
const LOOK = `
  const float WEAR = 0.45, GRAIN = 0.9;
  const vec3 DUST_DARK = vec3(0.50, 0.18, 0.16), DUST_PALE = vec3(1.0, 0.66, 0.46);
  const float SCATTER = 0.22, FORWARD = 0.45, RELIEF = 2.2;
  const vec3 SKIN = vec3(1.0, 0.62, 0.42);
  const vec3 AMBIENT = vec3(0.006, 0.004, 0.012);`;

export async function create(ctx, place) {
  const random = createRandom(140);
  return createCloud(ctx, place, {
    unitLy: 1, axes: levelAxes(LANTERN_DEGREES),
    block: { min: [-17, -20, -17], size: [34, 40, 34], field: FIELD, rim: 0.03 },
    core: { min: [-4.6, -5.4, -4.6], size: [9.2, 10.8, 9.2], field: FIELD, rim: 0.001 },
    detail: 1.15,
    glsl: GLSL, glow: GLOW, look: LOOK, dust: 2.4,
    lights: [{ at: [0, 0, 0], color: [1, 0.86, 0.66], power: 30, soft: 0.8, ionizing: 1 }],
    stars: [
      { at: [0.05, 0, 0], color: [1, 0.86, 0.62], light: 12, size: 3.4, spikes: 1 },
      { at: [-0.22, 0.09, 0.05], color: [0.70, 0.84, 1], light: 6, size: 2, spikes: 0.7 },
      ...scatterStars(random, 160, { at: [0, 0, 0], spread: 24, brightest: 1.4, heat: [0.1, 1], power: 7 }),
    ],
    brighten: 1, inside: 0.5,
  });
}

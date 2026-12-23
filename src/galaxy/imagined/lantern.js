// The Lantern: shell within shell of glowing dust around a dying star, each breathed out a few
// thousand years after the last and torn open in its own way, so the light inside escapes in
// beams. Inspired by Webb's rings around the star WR 140 and Hubble's Cat's Eye. Imagined.

import { createCloud, levelAxes } from '../nebulae/cloud.js';
import { createRandom, scatterStars } from '../nebulae/cloud-stars.js';
import { LANTERN_DEGREES } from './views.js';

// 1 unit is a light-year; the outermost shell is about 16 light-years from the star.
const GLSL = `
  const vec3 POLE = vec3(0.259, 0.940, 0.222);
  const float FIRST = 1.15, STEP = 0.262; // size of the first shell, and the log of the ratio between two
  float shellOf(vec3 p, float wobble) {
    float c = dot(normalize(p + 1e-5), POLE);
    return log(length(p) / (1.0 + 0.42 * c * c * c * c - 0.10 * (1.0 - c * c)) / FIRST) / STEP + wobble;
  }`;
const FIELD = `
  vec4 field(vec3 p) {
    float r = length(p);
    vec3 way = p / max(r, 1e-3);
    vec4 big = noise(p * 0.045 + 0.2), mid = noise(p * 0.13 + 0.5), fine = noise(p * 0.37 + 0.1);
    float s = shellOf(p, 0.95 * (big.b - 0.5) + 0.42 * (mid.b - 0.5) + 0.16 * (fine.b - 0.5));
    float n = floor(s), f = s - n;
    // Each shell is torn open in places of its own
    vec3 own = way * 0.55 + vec3(0.137, 0.311, 0.193) * n;
    float whole = smoothstep(0.40, 0.56, noise(own).b * 0.7 + noise(own * 2.3 + 0.2).b * 0.35);
    float sheet = bump(f - 0.5, 0.075), behind = smoothstep(0.5, 0.62, f) * smoothstep(1.0, 0.66, f);
    // Creases run across every sheet like the folds of a paper lamp
    float creases = 0.30 + 1.25 * smoothstep(0.42, 0.80, fine.a * 0.55 + mid.a * 0.5);
    float inside = smoothstep(-0.6, 0.3, s) * smoothstep(10.2, 8.4, s + 1.5 * (big.r - 0.45));
    float skin = sheet * whole * creases * inside;
    // Fingers of dust left standing where the light broke through, pointing at the star
    vec3 ray = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * way * 1.25 + 0.05 * n;
    float fingers = smoothstep(0.52, 0.70, noise(ray).g * 0.65 + noise(ray * 2.1).g * 0.45) * smoothstep(0.42, 0.52, f) * smoothstep(1.02, 0.55, f) * inside * whole;
    float dust = clamp(0.40 * skin + 0.62 * fingers * smoothstep(1.5, 3.5, s), 0.0, 1.0);
    float haze = smoothstep(15.5, 3.0, r) * (0.35 + 0.9 * mid.b);
    return vec4(dust, clamp(skin, 0.0, 1.0), clamp(fingers + 0.35 * behind * whole * creases * inside, 0.0, 1.0), haze);
  }`;
const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float s = shellOf(p, 0.0);
    // Hot and golden inside, then rose, then a violet that is almost dark
    vec3 tone = mix(vec3(1.0, 0.80, 0.46), vec3(1.0, 0.42, 0.30), smoothstep(0.0, 3.0, s));
    tone = mix(tone, vec3(0.86, 0.20, 0.44), smoothstep(2.6, 5.4, s));
    tone = mix(tone, vec3(0.32, 0.20, 0.78), smoothstep(5.0, 8.2, s));
    float size = FIRST * exp(STEP * s);
    float lit = 0.25 + 0.75 * clamp(lightHere.a * size * size * 0.9, 0.0, 1.6);
    vec3 c = gas.r * tone * lit * 0.95 / size * (1.0 + 0.10 * s);
    c += gas.g * mix(vec3(0.16, 0.66, 0.70), vec3(0.14, 0.30, 0.80), smoothstep(2.0, 7.0, s)) * lit * 0.22 / size;
    // Beams in the haze, where a tear lets the light out
    return c + gas.b * lightHere.rgb * 0.012;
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
    glsl: GLSL, glow: GLOW, look: LOOK, dust: 1.5,
    lights: [{ at: [0, 0, 0], color: [1, 0.86, 0.66], power: 22, soft: 0.5, ionizing: 1 }],
    stars: [
      { at: [0.05, 0, 0], color: [1, 0.86, 0.62], light: 12, size: 3.4, spikes: 1 },
      { at: [-0.22, 0.09, 0.05], color: [0.70, 0.84, 1], light: 6, size: 2, spikes: 0.7 },
      ...scatterStars(random, 160, { at: [0, 0, 0], spread: 24, brightest: 1.4, heat: [0.1, 1], power: 7 }),
    ],
    brighten: 1,
  });
}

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
  const float FIRST = 1.3, STEP = 0.50; // size of the first shell, and the log of the ratio between two
  // Counts shells outward: a shell lies wherever this is a whole number and a half
  float shellOf(vec3 p) {
    float c = dot(normalize(p + 1e-5), POLE);
    float wobble = 0.60 * (noise(p * 0.040 + 0.2).b - 0.5) + 0.16 * (noise(p * 0.12 + 0.5).b - 0.5);
    return log(length(p) / (1.0 + 0.45 * c * c * c * c - 0.10 * (1.0 - c * c)) / FIRST) / STEP + wobble;
  }`;
const FIELD = `
  vec4 field(vec3 p) {
    float r = length(p);
    vec3 way = p / max(r, 1e-3);
    vec4 mid = noise(p * 0.13 + 0.5), fine = noise(p * 0.37 + 0.1);
    float s = shellOf(p), n = floor(s), f = s - n;
    // Each shell is torn open in places of its own, and all of them at the poles
    vec3 own = way * 0.44 + vec3(0.137, 0.311, 0.193) * n;
    float cloth = noise(own).b * 0.74 + noise(own * 2.1 + 0.2).b * 0.26 + 0.05 * (fine.b - 0.5);
    float pole = abs(dot(way, POLE)) + 0.09 * (noise(own + 0.5).b - 0.5);
    float inside = smoothstep(-0.3, 0.2, s) * smoothstep(5.0, 4.95, s);
    float open = smoothstep(0.945, 0.90, pole) * inside;
    float whole = smoothstep(0.492, 0.525, cloth) * open;
    // Torn edges glow brightest, where the wind catches them
    float hem = bump(cloth - 0.505, 0.013) * open;
    // The middle shells are of dust, thick enough to hold back the light. The last is only thin gas.
    float dusty = smoothstep(0.9, 1.1, s) * smoothstep(4.02, 3.98, s);
    float skin = bump(f - 0.44, 0.11) * dusty * smoothstep(0.500, 0.54, cloth) * open;
    // Knots left behind, each with a tail that points away from the star
    vec3 ray = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * way * 1.9 + 0.09 * n;
    float knots = smoothstep(0.64, 0.80, noise(ray).g * 0.62 + noise(ray * 2.1).g * 0.48) * smoothstep(0.42, 0.50, f) * smoothstep(1.0, 0.52, f) * dusty * whole;
    // At the heart, a thick torn ring of dust girdles the star
    float along = dot(p, POLE), across = length(p - POLE * along);
    float girdle = smoothstep(0.10, -0.12, length(vec2(across - 0.86 - 0.25 * (mid.b - 0.5), (along - 0.35 * (noise(p * 0.21 + 0.6).b - 0.5)) * 1.25)) - 0.20 - 0.55 * (fine.r - 0.45) - 0.35 * (noise(p * 0.8).r - 0.45));
    return vec4(max(max(skin * (0.55 + 0.6 * mid.b), 0.8 * knots), girdle), whole, hem, (0.35 + 0.9 * smoothstep(0.40, 0.70, mid.b * 0.6 + fine.b * 0.4)) * smoothstep(5.2, 4.2, s));
  }`;
const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float r = length(p), s = shellOf(p), f = fract(s) - 0.5;
    // Hot and golden inside, then copper and red, then a blue that is almost dark
    vec3 tone = mix(vec3(1.0, 0.76, 0.40), vec3(1.0, 0.42, 0.15), smoothstep(0.6, 1.8, s));
    tone = mix(tone, vec3(0.78, 0.17, 0.13), smoothstep(2.4, 3.2, s));
    tone = mix(tone, vec3(0.075, 0.20, 0.40), smoothstep(3.7, 4.2, s));
    // A thin bright sheet, brightest where the line of sight runs along it
    float thin = 0.030, wide = max(thin, 0.38 * strideHere / (STEP * r)); // never thinner than a step
    float sheet = bump(f, wide) * thin / wide;
    vec3 c = tone * sheet * (gas.r * (0.55 + 0.6 * n.a) + 2.4 * gas.g) * 1.15 / pow(1.0 + 0.4 * r, 0.8);
    // The youngest breath: two thin bells of gas that open from the ring, pale gold outside and cool within
    if (r < 3.4) {
      vec3 bent = p + swirl(p * 0.30 + 0.2) * 0.60 * smoothstep(0.1, 1.2, r);
      float up = abs(dot(bent, POLE)), out_ = length(bent - POLE * dot(bent, POLE));
      float bell = 0.16 + 0.95 * smoothstep(0.0, 1.9, up) * (1.0 - 0.75 * smoothstep(1.5, 2.9, up));
      vec4 cloth = noise(TURN_B * bent * 0.75);
      float ends = smoothstep(3.0, 1.9, up) * smoothstep(3.4, 2.6, r);
      float skin = bump(out_ - bell, 0.045) + 0.35 * bump(out_ - bell * 0.62, 0.04);
      c += mix(vec3(1.0, 0.80, 0.50), vec3(1.0, 0.45, 0.26), smoothstep(0.6, 2.6, up)) * skin * (0.12 + 1.5 * smoothstep(0.6, 0.97, cloth.a)) * ends * 1.0 / (0.6 + up);
      c += vec3(0.20, 0.62, 0.72) * smoothstep(bell, bell * 0.3, out_) * ends * (0.25 + 1.1 * smoothstep(0.4, 0.75, cloth.b)) * 0.17 / (0.5 + up);
    }
    // Thin gas between the shells shows every beam that gets out through a tear
    vec3 beam = lightHere.rgb * r * r / (r + 2.0);
    c += gas.b * beam * mix(vec3(1.0, 0.70, 0.40), vec3(0.42, 0.55, 0.95), smoothstep(3.0, 13.0, r)) * 0.0075;
    // The two at the poles are the strongest
    float along = dot(p / max(r, 1e-3), POLE);
    c += mix(vec3(1.0, 0.80, 0.54), vec3(0.56, 0.66, 1.0), smoothstep(3.0, 14.0, r)) * smoothstep(0.955, 0.995, abs(along)) * exp(-r / 9.0) * smoothstep(19.0, 11.0, r) * 0.16 / (1.0 + 0.2 * r);
    return c;
  }`;
const LOOK = `
  const float WEAR = 0.45, GRAIN = 0.9;
  const vec3 DUST_DARK = vec3(0.40, 0.09, 0.05), DUST_PALE = vec3(1.0, 0.50, 0.22);
  const float SCATTER = 0.22, FORWARD = 0.45, RELIEF = 3.4;
  const vec3 SKIN = vec3(1.0, 0.62, 0.42);
  const vec3 AMBIENT = vec3(0.006, 0.004, 0.012);`;

export async function create(ctx, place) {
  const random = createRandom(140);
  return createCloud(ctx, place, {
    unitLy: 1, axes: levelAxes(LANTERN_DEGREES),
    block: { min: [-17, -20, -17], size: [34, 40, 34], field: FIELD, rim: 0.03, fray: { at: [0, 0, 0], size: [17, 20, 17], from: 0.72, to: 1 } },
    halo: { at: [0, 0, 0], size: [16, 19, 16], tint: [0.55, 0.7, 1], glow: [0.006, 0.014, 0.030], dust: 0.25 },
    core: { min: [-4.6, -5.4, -4.6], size: [9.2, 10.8, 9.2], field: FIELD, rim: 0.001 },
    detail: 1.15,
    glsl: GLSL, glow: GLOW, look: LOOK, dust: 6.5, near: 5, web: 7, soot: 0.25,
    lights: [{ at: [0, 0, 0], color: [1, 0.86, 0.66], power: 62, soft: 2.0, ionizing: 1 }],
    stars: [
      { at: [0.05, 0, 0], color: [1, 0.86, 0.62], light: 12, size: 3.4, spikes: 1 },
      { at: [-0.22, 0.09, 0.05], color: [0.70, 0.84, 1], light: 6, size: 2, spikes: 0.7 },
      ...scatterStars(random, 160, { at: [0, 0, 0], spread: 24, brightest: 1.4, heat: [0.1, 1], power: 7 }),
    ],
    brighten: 1, inside: 0.34,
  });
}

// The Helix Nebula, the nearest large one of its kind: two tilted rings of gas around a dying
// star, with some 40,000 comet-shaped knots whose tails all point away from it. Colors
// follow Hubble's measurements; the depth is Modeled (O'Dell and others, 2004).

import { createCloud, skyAxes } from './cloud.js';
import { createRandom, scatterStars } from './cloud-stars.js';
import { KNOTS } from './knots.js';

// 1 unit is a light-year. The inner disk is about 1.1 light-years in radius with its rings.
const GLSL = `
  ${KNOTS}
  vec3 leaning(vec3 p, float lean, float way) {
    p.xy = mat2(cos(way), -sin(way), sin(way), cos(way)) * p.xy;
    p.yz = mat2(cos(lean), -sin(lean), sin(lean), cos(lean)) * p.yz;
    return p;
  }`;
const FIELD = `
  vec4 field(vec3 p) {
    vec3 loose = TURN_A * p;
    vec4 big = noise(loose * 0.55 + 0.2), mid = noise(loose * 1.7 + 0.5), fine = noise(loose * 5.3 + 0.1);
    vec3 way = normalize(p + 1e-5);
    float far = length(p);
    // Streaks along each line from the star: the same all the way out, drifting slowly.
    vec3 ray = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * way * 2.3 + far * 0.55;
    vec4 thin = noise(ray), thinner = noise(ray * 3.1 + 0.3);
    float streak = smoothstep(0.36, 0.74, thin.b * 0.5 + thinner.a * 0.32 + thinner.b * 0.25);
    vec3 a = leaning(p, 0.42, 0.5), b = leaning(p, 0.95, 2.3);
    float ra = length(a.xy * vec2(1.0, 0.93)), rb = length(b.xy * vec2(1.0, 0.95));
    // Neither round nor even: the rings bulge, thin out and brighten along their way.
    vec4 wide = noise(TURN_B * p * 0.42 + 0.35);
    float sway = 0.42 * (wide.b - 0.5) + 0.22 * (big.b - 0.5) + 0.08 * (mid.b - 0.5), uneven = 0.25 + 1.9 * smoothstep(0.34, 0.68, wide.b * 0.55 + big.r * 0.5);
    // An inner disk with a thick rim, and an outer ring at an angle to it
    float inner = bump(ra - 0.66 - sway, 0.10 + 0.10 * wide.r) * bump(a.z - sway, 0.20);
    float body = smoothstep(0.50, 0.78, ra + sway) * exp(-max(ra - 0.78, 0.0) * 3.4) * bump(a.z, 0.08 + 0.17 * ra);
    float outer = bump(rb - 1.06 - sway * 1.5, 0.15) * bump(b.z + sway, 0.15);
    float veil = bump(far - 1.28 - 0.3 * (big.r - 0.45), 0.16) * smoothstep(0.42, 0.75, streak * 0.4 + mid.a * 0.6) * smoothstep(0.0, 0.5, dot(way, normalize(vec3(-0.6, 0.7, 0.2))));
    // The gas itself is clumped, so the rings are cloud first and streaks second.
    float clumps = smoothstep(0.30, 0.68, mid.b * 0.6 + fine.b * 0.4);
    float red = (inner * 0.95 + body * 0.24 + outer * 1.25) * (0.22 + 0.70 * clumps + 0.25 * streak * streak) * mix(1.0, strands(p * 1.9 + 0.4), 0.8) * uneven + 0.25 * veil;
    // Comet knots: heads facing the star, where the disk begins
    float start = 0.44 + 0.34 * noise(way * 3.1 + 0.7).b;
    float comet = smoothstep(start - 0.05, start + 0.06, far) * exp(-max(far - start, 0.0) * 5.5) * bump(a.z, 0.30);
    float heart = smoothstep(0.92, 0.25, length(p * vec3(1.0, 1.0, 0.75)) + sway) * (0.30 + 1.6 * max(mid.b - 0.3, 0.0) + 0.5 * (big.b - 0.4));
    return vec4(0.0, clamp(red, 0.0, 1.0), clamp(comet, 0.0, 1.0), heart);
  }`;
const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float far = length(p);
    // Comet knots and streaks: fine, and the same all along each line from the star
    vec3 ray = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * p / far;
    float sharp = log2(max(t * uPixel * 64.0 * 9.0 / far, 1.0)); // which copy of the noise suits this distance
    vec4 thin = textureLod(uNoise, ray * 3.0 + far * 0.60, sharp - 1.5), knot = textureLod(uNoise, ray * 1.9 + far * 0.55, sharp - 2.0);
    float comb = smoothstep(0.42, 0.80, thin.a * 0.55 + thin.b * 0.55);
    // Up close the streaks come apart into single knots, each with its own tail.
    float close = min(closeHere * 1.5, 1.0);
    vec3 bead = vec3(0.0);
    if (close > 0.0 && gas.g > 0.002) {
      vec3 bent = p + (textureLod(uNoise, p * 0.7 + 0.2, 1.5).rgb - 0.5) * 0.055;
      bead = knots(bent, 15.0, 0.46, 0.34) + 0.8 * knots(bent.yzx, 31.0, 0.44, 0.42);
    }
    gas.r *= mix(0.80 + 0.45 * comb * comb, 0.55, close);
    gas.g *= mix(2.6 * smoothstep(0.50, 0.72, knot.g) + 0.08 * comb, 0.06, close);
    // Colors change with distance from the star, but not in even circles.
    float drift = textureLod(uNoise, TURN_B * p * 0.42 + 0.35, 0.0).b + 0.6 * textureLod(uNoise, TURN_A * p * 1.3 + 0.2, 0.0).b - 0.8;
    float out_ = far + 1.1 * drift;
    vec3 red = mix(mix(vec3(1.0, 0.62, 0.34), vec3(1.0, 0.34, 0.13), smoothstep(0.45, 0.80, out_)), vec3(0.86, 0.09, 0.11), smoothstep(0.70, 1.15, out_));
    vec3 c = gas.r * red * 0.34 + gas.g * vec3(1.0, 0.58, 0.32) * 0.9;
    c += close * (bead.x * vec3(1.0, 0.80, 0.56) * 110.0 + (0.25 + 1.5 * smoothstep(0.35, 0.65, n.b)) * bead.y * mix(vec3(1.0, 0.40, 0.20), vec3(0.95, 0.62, 0.42), smoothstep(0.8, 0.5, far)) * 22.0);
    vec3 heart = mix(vec3(0.05, 0.22, 0.75), vec3(0.10, 0.72, 0.80), smoothstep(0.15, 0.6, out_));
    return c + gas.b * heart * 0.20;
  }`;
const LOOK = `
  const float WEAR = 0.3, GRAIN = 1.3;
  const vec3 DUST_DARK = vec3(0.4, 0.2, 0.14), DUST_PALE = vec3(0.95, 0.65, 0.45);
  const float SCATTER = 0.2, FORWARD = 0.35, RELIEF = 2.0;
  const vec3 SKIN = vec3(1.0, 0.6, 0.36);
  const vec3 AMBIENT = vec3(0.004);`;

export async function create(ctx, place) {
  const random = createRandom(7293);
  return createCloud(ctx, place, {
    unitLy: 1, axes: skyAxes(place),
    block: { min: [-1.7, -1.7, -1.3], size: [3.4, 3.4, 2.6], field: FIELD, rim: 0.06, fray: { at: [0, 0, 0], size: [1.7, 1.7, 1.35], from: 0.74, to: 1.02, sway: 0.7 } },
    halo: { at: [0, 0, 0], size: [1.4, 1.4, 1.1], reach: 2.2, tint: [0.9, 0.3, 0.2], glow: [0.030, 0.004, 0.005], dust: 0 },
    glsl: GLSL, glow: GLOW, look: LOOK, dust: 6,
    lights: [{ at: [0, 0, 0], color: [0.8, 0.9, 1], power: 0.22, soft: 0.2, ionizing: 0.05 }],
    stars: [
      { at: [0, 0, 0], color: [0.70, 0.83, 1], light: 3, size: 1.8, spikes: 0.5 },
      ...scatterStars(random, 24, { at: [0, 0, 0], spread: 2.2, brightest: 0.6, heat: [0.1, 0.6] }),
    ],
    brighten: 0.9, inside: 0.7, vivid: 1.15, punch: 0.3, near: 0.8, web: 0.75, steps: 1.25, beads: [0.004, 0.9],
  });
}

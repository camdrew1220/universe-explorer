// The Ring Nebula: gas thrown off by a dying star like the Sun. Webb and Hubble show a
// barrel of gas seen almost end-on, studded with some 20,000 dense knots, with a rounder
// blue glow inside it and faint petals and arcs outside. The depth is Modeled on
// measurements of how fast each part moves (O'Dell and others, 2013).

import { createCloud, skyAxes } from './cloud.js';
import { createRandom, scatterStars } from './cloud-stars.js';
import { KNOTS } from './knots.js';

// 1 unit is a light-year. The bright ring is about 0.9 by 0.7 light-years across.
const FIELD = `
  vec4 field(vec3 p) {
    // Along the barrel's axis, which leans 30 degrees from our line of sight.
    vec3 q = turned(p);
    float around = atan(q.y, q.x), r = length(q.xy);
    vec3 way = normalize(q + 1e-5);
    vec4 big = noise(p * 0.8 + 0.2), mid = noise(p * 2.6 + 0.5), fine = noise(p * 7.0 + 0.1);
    float bend = 0.05 * (big.b - 0.5) + 0.018 * sin(around * 3.0 + 0.8);
    float waist = 0.335 * sqrt(max(1.0 - pow(abs(q.z) / 0.78, 2.4), 0.0)) + bend;
    float d = r - waist;
    // Its two ends are open and torn, some strands reaching farther than others
    float reach = abs(q.z) + 0.55 * (big.b - 0.5) + 0.35 * (mid.b - 0.5) + 0.16 * (fine.a - 0.6) + 0.05 * sin(around * 2.0 + q.z * 3.0);
    float ends = smoothstep(0.62, 0.22, reach), cap = smoothstep(0.80, 0.46, reach);
    // The wall of the barrel: thickest at the waist, torn into strands and knots
    float wall = (bump(d - 0.035, 0.050) + 0.38 * smoothstep(0.17, 0.02, d) * smoothstep(-0.03, 0.03, d)) * (0.10 + 0.90 * ends) * cap;
    float knots = smoothstep(0.42, 0.72, fine.r * 0.6 + mid.r * 0.45);
    float strands = 0.10 + 1.5 * smoothstep(0.45, 0.78, fine.a * 0.5 + mid.a * 0.5);
    float red = 0.5 * wall * strands;
    // The barrel as Webb sees it end-on; how it is spread along its length is Modeled.
    float green = bump(q.z, 0.33 - 0.30 * r * r + 0.10 * (mid.b - 0.5)) * smoothstep(0.74, 0.30, reach) * smoothstep(0.72, 0.58, r) * (0.35 + 1.1 * knots + 0.3 * strands);
    float blue = smoothstep(0.03, -0.20, d) * smoothstep(0.80, 0.34, reach) * (0.55 + 0.9 * (mid.b - 0.3));
    // Rays that point straight away from the star, and two generations of faint arcs
    vec3 ray = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6) * way * 1.9;
    float rays = smoothstep(0.50, 0.86, noise(ray + 0.3).a * 0.6 + noise(ray * 2.7).b * 0.55);
    float far = length(p);
    float petals = smoothstep(1.02, 0.42, far) * smoothstep(0.36, 0.50, far) * rays;
    float arcs = 0.0;
    for (int i = 0; i < 6; i++) {
      vec3 c = vec3(sin(float(i) * 2.4), cos(float(i) * 2.4), 0.6 * sin(float(i) * 1.7)) * 0.14;
      arcs += bump(length(p - c) - (0.72 + 0.055 * float(i)) - 0.06 * (big.b - 0.5), 0.017) * smoothstep(0.35, 0.65, mid.b + 0.2 * (big.r - 0.4));
    }
    red = max(red, 0.13 * petals + 0.10 * arcs);
    float dust = knots * bump(d - 0.05, 0.05) * smoothstep(0.55, 0.75, fine.r) * 0.6;
    return vec4(dust, red, green, blue);
  }`;
const GLSL = `
  ${KNOTS}
  uniform sampler2D uMap; // Webb: light of soot at 3.35 microns, 2.3 arcminutes across
  // Lines of sight meet where the ship arrives, 2.6 light-years away on Earth's side.
  // The barrel narrows toward its ends, or from the side it would be a tube cut from the picture.
  float pictured(vec3 p, float lod) {
    float narrow = 1.0 - 0.8 * max(abs(p.z) - 0.12, 0.0);
    return textureLod(uMap, p.xy / (1.0 - p.z / 2.6) / max(narrow, 0.4) / 1.7194 + 0.5, lod).r;
  }
  vec3 turned(vec3 p) {
    const float A = 0.52, B = 1.05; // lean, and which way
    p.xy = mat2(cos(B), -sin(B), sin(B), cos(B)) * p.xy;
    p.yz = mat2(cos(A), -sin(A), sin(A), cos(A)) * p.yz;
    return p * vec3(0.84, 1.0, 1.0);
  }`;
const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float far = length(mix(turned(p).xy, p.xy / (1.0 - p.z / 2.6), 0.6));
    float seen = pictured(p, max(log2(max(t * uPixel * 960.0 / 1.7194, 1.0)), 5.0 * closeHere));
    // Oxygen glows green nearest the star, then hydrogen gold, then nitrogen red.
    vec3 tone = mix(vec3(0.16, 0.78, 0.60), vec3(1.0, 0.66, 0.24), smoothstep(0.25, 0.36, far));
    tone = mix(tone, vec3(1.0, 0.22, 0.10), smoothstep(0.36, 0.50, far));
    vec3 c = gas.g * tone * pow(seen, 1.8) * mix(2.7, 1.5, closeHere);
    if (closeHere > 0.03 && gas.g + gas.r > 0.004) {
      vec3 bent = p + (textureLod(uNoise, p * 1.4 + 0.2, 1.5).rgb - 0.5) * 0.03;
      vec3 bead = knots(bent, 14.0, 0.24, 0.24) + 0.8 * knots(bent.yzx, 27.0, 0.22, 0.30);
      c += min(closeHere * 1.5, 1.0) * smoothstep(0.0, 0.2, gas.g + gas.r) * tone * (bead.x * 130.0 + bead.y * (0.25 + 1.5 * smoothstep(0.35, 0.65, n.b)) * 24.0);
    }
    c += gas.r * mix(vec3(1.0, 0.34, 0.12), vec3(0.85, 0.10, 0.13), smoothstep(0.35, 0.60, far)) * 0.55;
    return c + gas.b * vec3(0.02, 0.20, 0.60) * 0.34;
  }`;
const LOOK = `
  const float WEAR = 0.3, GRAIN = 1.7;
  const vec3 DUST_DARK = vec3(0.4, 0.2, 0.14), DUST_PALE = vec3(0.9, 0.6, 0.4);
  const float SCATTER = 0.2, FORWARD = 0.35, RELIEF = 2.0;
  const vec3 SKIN = vec3(1.0, 0.55, 0.30);
  const vec3 AMBIENT = vec3(0.004);`;

export async function create(ctx, place) {
  const random = createRandom(57);
  return createCloud(ctx, place, {
    unitLy: 1, axes: skyAxes(place),
    block: { min: [-1.1, -1.1, -1.1], size: [2.2, 2.2, 2.2], field: FIELD, rim: 0.05 },
    halo: { at: [0, 0, 0], size: [0.85, 0.85, 0.85], reach: 2.2, tint: [0.9, 0.3, 0.2], glow: [0.022, 0.003, 0.003], dust: 0 },
    maps: { uMap: new URL('../../../assets/nebulae/ring.webp', import.meta.url) },
    glsl: GLSL, glow: GLOW, look: LOOK, dust: 9,
    lights: [{ at: [0, 0, 0], color: [0.8, 0.9, 1], power: 0.10, soft: 0.12, ionizing: 0.02 }],
    stars: [
      { at: [0, 0, 0], color: [0.72, 0.84, 1], light: 2.6, size: 1.7, spikes: 0.5 }, // the white dwarf it all came from
      ...scatterStars(random, 14, { at: [0, 0, 0], spread: 1.6, brightest: 0.5, heat: [0.1, 0.6] }),
    ],
    brighten: 1, inside: 0.6, near: 0.42, web: 0.5, beads: [0.003, 0.5],
  });
}

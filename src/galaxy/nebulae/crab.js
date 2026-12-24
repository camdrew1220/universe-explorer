// The Crab Nebula: the wreck of a star seen to explode in the year 1054, still racing
// outward. A cage of glowing filaments holds a blue-white fog of electrons blown out by the
// pulsar at its heart. Filaments and fog follow what Webb and Hubble see; depth is Modeled.

import { createCloud, skyAxes } from './cloud.js';
import { createRandom, scatterStars } from './cloud-stars.js';

// 1 unit is a light-year. The cage is about 11 by 7.5 light-years, longer from northwest to southeast.
const GLSL = `
  uniform sampler2D uMap; // Webb: filaments at 18 microns, and the fog at 4.8; 7.2 arcminutes across
  // Lines of sight meet where the ship arrives, 12 light-years away on Earth's side.
  vec2 pictured(vec3 p, float lod) { return textureLod(uMap, p.xy / (1.0 - p.z / 12.0) / 13.61 + 0.5, lod).rg; }
  // Along the long axis (x), and the axis of the pulsar's spin
  vec3 lying(vec3 p) { const float A = 0.78; p.xy = mat2(cos(A), sin(A), -sin(A), cos(A)) * p.xy; return p; }
  const vec3 SPIN = vec3(-0.52, -0.68, 0.51);
  vec4 cells(vec3 p, float seed) {
    // Distance to the walls and to the seams between cells, for a net of filaments
    vec3 i = floor(p), f = fract(p);
    float a = 9.0, b = 9.0, c = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 o = vec3(x, y, z);
      vec3 h = fract(sin(vec3(dot(i + o, vec3(127.1, 311.7, 74.7)), dot(i + o, vec3(269.5, 183.3, 246.1)), dot(i + o, vec3(113.5, 271.9, 124.6))) + seed) * 437.585);
      float d = length(o + h * 0.92 - f);
      if (d < a) { c = b; b = a; a = d; } else if (d < b) { c = b; b = d; } else if (d < c) c = d;
    }
    return vec4(a, b - a, c - a, 0.0);
  }`;
const FIELD = `
  vec4 field(vec3 p) {
    vec3 q = lying(p);
    vec3 loose = TURN_A * p; // or the grid inside the noise would line up with the view from Earth
    vec4 big = noise(loose * 0.12 + 0.2), mid = noise(loose * 0.38 + 0.5), fine = noise(loose * 1.1 + 0.1);
    vec3 bent = p + stir(p * 0.13 + 0.2) * 1.8 + stir(p * 0.42 + 0.6) * 0.65;
    vec3 e = q / vec3(5.1, 3.55, 3.7);
    float r = length(e) + 0.34 * (big.b - 0.5) + 0.12 * (mid.b - 0.5);
    // Filaments run along the seams of a foam of bubbles, in a thick shell
    vec4 net = cells(bent * 0.56 + 3.0, 1.0), small = cells(bent * 1.25 + 8.0, 2.0);
    float shell = smoothstep(0.40, 0.70, r) * smoothstep(1.10, 0.86, r);
    float seams = bump(net.z, 0.085) + 0.6 * bump(small.z, 0.11) * smoothstep(0.30, 0.0, net.y);
    float sheets = 0.05 * bump(net.y, 0.05) * smoothstep(0.35, 0.65, fine.a);
    // Fingers that point back toward the middle, where light gas pushes on heavy
    vec3 ray = normalize(p) * 2.6;
    float fingers = smoothstep(0.66, 0.84, noise(ray).g * 0.6 + noise(ray * 1.9 + 0.3).g * 0.5) * bump(r - 0.72, 0.17);
    float threads = clamp((seams + sheets + 0.5 * fingers) * shell * (0.15 + 1.3 * fine.a * fine.a), 0.0, 1.0);
    // The filaments Webb sees lie on the near or the far side of the shell; which one is Modeled.
    float e2 = dot(q.xy / vec2(5.4, 4.2), q.xy / vec2(5.4, 4.2));
    float deep = 3.3 * sqrt(max(1.0 - e2, 0.0)) * (0.62 + 0.5 * noise(vec3(p.xy * 0.16, 0.4)).b);
    float side = smoothstep(0.44, 0.56, noise(vec3(p.xy * 0.11, 0.8)).b);
    float lid = max(bump(p.z - deep, 0.15) * side, bump(p.z + deep, 0.15) * (1.0 - side)) * smoothstep(1.15, 0.9, e2);
    threads *= 0.42;
    float warm = smoothstep(0.40, 0.62, mid.b * 0.5 + big.r * 0.5);
    // The fog: thin crumpled veils, one behind the other, in a fainter haze that is thickest around the pulsar
    float thick = 1.1 + 1.3 * smoothstep(1.3, 0.0, length(q.xy / vec2(4.8, 3.2)));
    float fold = 2.6 * (noise(TURN_B * vec3(p.xy * 0.10, 0.3)).b - 0.5) + 0.9 * (mid.b - 0.5);
    float veils = max(bump(p.z - fold * thick, 0.24), 0.7 * bump(p.z + 0.9 * thick + fold, 0.20));
    float fog = 0.80 * veils + 0.16 * bump(p.z + 1.2 * (big.b - 0.5), thick) * (0.6 + 0.8 * mid.b);
    float dust = threads * smoothstep(0.55, 0.8, mid.r + 0.3 * fine.r) * 0.5;
    return vec4(dust, threads * mix(0.4, 1.0, warm), lid, clamp(fog, 0.0, 1.0));
  }`;
// Close to the pulsar: a bright ring where its wind slows down, ripples outside it, and two jets.
const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float lod = max(log2(max(t * uPixel * 960.0 / 13.61, 1.0)), 4.5 * max(closeHere, asideHere)); // up close, and from the side, the threads have detail of their own
    vec3 tone = mix(vec3(1.0, 0.24, 0.07), mix(vec3(1.0, 0.66, 0.26), vec3(0.40, 0.80, 0.55), smoothstep(0.52, 0.66, n.b)), smoothstep(0.42, 0.56, n.b));
    // From inside, the eye gets used to the fog, and the cage around it stands out.
    float within = smoothstep(7.5, 3.0, length(uEye));
    vec3 c = gas.r * tone * mix(0.6, 1.2, within) * mix(vec3(1.0), vec3(1.5, 1.05, 1.0), closeHere);
    float thread = gas.g > 0.003 ? pictured(p, lod).r : 0.0;
    c += gas.g * pow(thread, 1.25) * mix(vec3(1.0, 0.30, 0.10), vec3(1.0, 0.78, 0.46), smoothstep(0.2, 0.8, thread)) * mix(4.0, 7.0, within) * (0.4 + 0.9 * n.a);
    // Fibers are combed by magnetism and lie at many depths, so nudge the picture along the way.
    vec3 sway = gas.b > 0.003 || length(p) < 1.6 ? swirl(p * 0.23 + 0.3) : vec3(0.0);
    if (gas.b > 0.003) {
      vec3 at = p + sway * 0.25 * min(abs(p.z), 1.5);
      float fog = pictured(at, lod).g, broad = pictured(at, lod + 4.0).g;
      // The middle is far brighter than the rest. Hold it back, and let its bays, loops and fibers stand out.
      float light = pow(fog, 1.9) / (1.0 + 3.0 * broad * broad) * clamp(pow((fog + 0.01) / (broad + 0.01), 2.6), 0.0, 3.0);
      vec3 bent = p + sway * 1.5;
      float fineness = log2(max(t * uPixel * 64.0, 1e-4));
      vec4 long_ = textureLod(uNoise, TURN_A * bent * vec3(0.30, 0.13, 0.30), fineness - 1.7);
      float fiber = closeHere > 0.5 ? n.a : textureLod(uNoise, TURN_C * bent * 0.52 + 0.4, fineness - 0.9).a; // beside the ship the gas has threads already
      float comb = pow(smoothstep(0.50, 0.98, long_.a), 2.0) * (0.35 + 1.5 * smoothstep(0.55, 0.97, fiber));
      vec3 blue = mix(vec3(0.03, 0.13, 0.85), vec3(0.30, 0.62, 1.0), smoothstep(0.25, 0.95, fog));
      c += gas.b * light * (blue * mix(0.75, 0.16, within) + mix(blue, vec3(0.62, 0.84, 1.0), 0.6) * comb * mix(0.9, 0.55, within)) * 0.55;
    }
    float r = length(p);
    if (r < 1.6) {
      float along = dot(p, SPIN), across = length(p - SPIN * along);
      // Its wind lights a thick, torn disk; the gas itself is bent into wisps, never into even rings.
      vec3 bent = p + swirl(p * 0.55 + 0.1) * 0.55 + sway * 0.3;
      vec4 torn = noise(TURN_A * bent * 0.62), shred = noise(TURN_B * bent * 1.9 + 0.4);
      float wisp = smoothstep(0.62, 0.97, torn.a) * (0.25 + 1.4 * smoothstep(0.55, 0.96, shred.a));
      float disk = exp(-along * along / (0.010 + 0.10 * across * across)) * exp(-across * 2.3) * smoothstep(0.03, 0.22, across);
      float off = length(p - SPIN * along - 0.10 * swirl(vec3(along * 0.7, 0.2, 0.6)) * abs(along));
      float jet = exp(-off * off / (0.0010 + 0.010 * abs(along))) * smoothstep(1.35, 0.1, abs(along)) * (along > 0.0 ? 1.0 : 0.5);
      c += vec3(0.50, 0.74, 1.0) * (disk * (0.10 + 1.6 * wisp) * 1.3 + jet * (0.2 + 0.9 * wisp) * 0.55) * smoothstep(1.6, 0.9, r);
    }
    return c;
  }`;
const LOOK = `
  const float WEAR = 0.3, GRAIN = 1.4;
  const vec3 DUST_DARK = vec3(0.4, 0.2, 0.14), DUST_PALE = vec3(0.9, 0.6, 0.4);
  const float SCATTER = 0.14, FORWARD = 0.35, RELIEF = 2.0;
  const vec3 SKIN = vec3(1.0, 0.55, 0.30);
  const vec3 AMBIENT = vec3(0.003);`;

export async function create(ctx, place) {
  const random = createRandom(1054);
  return createCloud(ctx, place, {
    unitLy: 1, axes: skyAxes(place),
    block: { min: [-5.6, -5.6, -4.6], size: [11.2, 11.2, 9.2], field: FIELD, rim: 0.04, fray: { at: [0, 0, 0], size: [5.6, 5.6, 4.6], from: 0.72, to: 1 } },
    halo: { at: [0, 0, 0], size: [4.6, 4.6, 3.8], reach: 2.2, light: 0.6, tint: [0.5, 0.65, 1], dust: 0.2, glow: [0.010, 0.012, 0.024] },
    maps: { uMap: new URL('../../../assets/nebulae/crab.webp', import.meta.url) },
    glsl: GLSL, glow: GLOW, look: LOOK, dust: 2.2,
    lights: [{ at: [0, 0, 0], color: [0.7, 0.85, 1], power: 2, soft: 0.8, ionizing: 0.1 }],
    stars: [
      { at: [0, 0, 0], color: [0.74, 0.86, 1], light: 3.4, size: 1.6, spikes: 0.5 }, // the pulsar
      ...scatterStars(random, 40, { at: [0, 0, 0], spread: 7, brightest: 0.8, heat: [0.1, 0.7] }),
    ],
    brighten: 1, inside: 0.5, vivid: 1.3, punch: 0.25, near: 2.4, web: 3.2, atHeart: 0.22,
  });
}

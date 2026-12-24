// The Antennae: two galaxies in the middle of colliding. Their gas runs together between the two
// hearts and lights up thousands of new star clusters, and two streams of stars, thrown out like water
// from a spinning bucket, curve away over hundreds of thousands of light-years.
//
// Hubble's picture gives the light, the gas, the dust and every bright cluster. The course of the tails is
// traced from the Pan-STARRS survey. How it all reaches toward us and away is Modeled after
// simulations of the collision: two tilted disks that cut into each other, and one tail on each side.

import { createIsland, makeDots } from '../island.js';
import { ANTENNAE } from '../places/galaxies.js';
import { file } from './file.js';
import { loadKnots } from './knots.js';

const MAP_HALF = 42;
// Everything in thousands of light-years: x is north, y is east and z is toward Earth.
/** How near us the two disks are at a place on the sky. Written twice, here and as GLSL. */
const northern = (x, y) => 2.0 + 0.80 * (x - 12) - 0.45 * (y + 3) - 0.010 * (x - 12) ** 2 * Math.sign(x - 12);
const southern = (x, y) => -1.0 - 0.50 * (x + 9) + 0.62 * y - 0.006 * y * Math.abs(y);
const share = (x, y) => { // of the northern one
  const t = Math.min(1, Math.max(0, (x - 0.10 * y + 4) / 8));
  return t * t * (3 - 2 * t);
};

const TAILS = `
  // The tails: how far along (0 to 1), how far off to the side, and how far in front.
  vec3 tailNorth(vec3 p) {
    vec2 d = p.xy - vec2(125.3, -48.3);
    float s = (atan(d.x, d.y) + 0.89) / 1.02;
    float c = clamp(s, 0.0, 1.0);
    return vec3(s, length(d) - 135.0, p.z - (4.0 - 58.0 * pow(c, 1.35)));
  }
  vec3 tailSouth(vec3 p) {
    vec2 d = p.xy - vec2(-20.8, -127.0);
    float a = atan(-d.x, d.y), s = a / 1.66;
    float c = clamp(s, 0.0, 1.0);
    return vec3(s, length(d) - (169.0 - 29.0 * smoothstep(0.1, 1.6, a)), p.z - (6.0 + 66.0 * pow(c, 1.4)));
  }`;

const LEAP = `
  float leap(vec3 p) {
    vec3 a = tailNorth(p), b = tailSouth(p);
    float core = length(p * vec3(1.0, 1.0, 0.9)) - 46.0;
    float north = a.x < -0.3 || a.x > 1.25 ? 1e3 : length(a.yz) - 24.0;
    float south = b.x < -0.2 || b.x > 1.2 ? 1e3 : length(b.yz) - 26.0;
    return clamp(min(core, min(north, south) * 0.6), 0.0, 40.0);
  }`;

const MATTER = `${TAILS}
  const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  float northern(vec2 q) { float d = q.x - 12.0; return 2.0 + 0.80 * d - 0.45 * (q.y + 3.0) - 0.010 * d * abs(d); }
  float southern(vec2 q) { return -1.0 - 0.50 * (q.x + 9.0) + 0.62 * q.y - 0.006 * q.y * abs(q.y); }
  vec3 stream(vec3 a, float wide, float deep, float blur, float tip) {
    float off = a.y / wide, front = a.z / deep, m = off * off + front * front;
    if (m > 9.0) return vec3(0.0);
    vec4 big = lumps(vec3(a.x * 1.7, a.y * 0.012, a.z * 0.015) + tip, blur * 0.012);
    vec4 fine = lumps(vec3(a.x * 3.1, a.y * 0.045 + big.r * 0.35, a.z * 0.05 + big.g * 0.35), blur * 0.045);
    float edge = exp(-m * (0.7 + 0.9 * big.b));
    float comb = 0.35 + 1.5 * smoothstep(0.38, 0.68, fine.b * 0.6 + big.b * 0.4);
    float clots = smoothstep(0.56, 0.74, fine.b * 0.5 + fine.a * 0.5) * exp(-m * 2.2);
    return mix(vec3(0.94, 0.88, 0.86), vec3(0.66, 0.80, 1.0), clamp(a.x * 0.8 + 0.1, 0.0, 1.0)) * edge * comb / deep
      + vec3(0.42, 0.64, 1.0) * clots * (0.15 + tip * smoothstep(0.80, 0.97, a.x)) * 2.0 / deep;
  }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    vec3 a = tailNorth(p), b = tailSouth(p);
    if (a.x > -0.3 && a.x < 1.3) light += stream(a, 5.0 + 5.0 * max(a.x, 0.0), 4.0 + 3.0 * max(a.x, 0.0), blur, 0.0) * smoothstep(-0.3, 0.05, a.x) * pow(smoothstep(1.2, 0.2, a.x), 1.3) * 0.025;
    if (b.x > -0.2 && b.x < 1.2) light += stream(b, 5.5 + 4.5 * max(b.x, 0.0), 4.5 + 3.0 * max(b.x, 0.0), blur, 1.6) * smoothstep(-0.2, 0.05, b.x) * smoothstep(1.10, 0.92, b.x) * (0.75 + 0.5 * smoothstep(0.7, 0.95, b.x)) * 0.028;
    float r = length(p.xy);
    if (r > 42.0 || abs(p.z) > 40.0) return;
    vec4 wide = lumps(TURN * p * 0.041, blur * 0.041);
    vec4 fine = lumps(p * TURN * 0.13 + wide.rgb * 0.35, blur * 0.13);
    float whose = smoothstep(-4.0, 4.0, p.x - 0.10 * p.y);
    vec2 h = vec2(p.z - northern(p.xy), p.z - southern(p.xy)) * vec2(0.74, 0.79) + (wide.g - 0.5) * 1.6;
    vec2 part = vec2(whose, 1.0 - whose);
    float near = min(length(p.xy - vec2(12.1, -2.8)), length(p.xy - vec2(-9.3, -0.5)));
    // Old stars: a thick sheet, thicker still in the loose loops outside.
    float thick = 1.1 + 0.13 * near;
    float all = dot(part, exp(-abs(h) / thick)) / thick;
    float thin = dot(part, exp(-pow(abs(h) / 0.62, vec2(1.4))));
    if (all < 0.002) return;
    vec2 q = p.xy + (vec2(wide.b, fine.b) - 0.5) * 0.8;
    float lod = max(log2(max(blur, 0.03) / 0.0547), 0.0);
    vec3 seen = textureLod(uLight, q / 84.0 + 0.5, lod).rgb, soft = textureLod(uLight, p.xy / 84.0 + 0.5, max(lod, 3.0)).rgb;
    seen *= seen; soft.b = max(soft.b, 1e-4); soft *= soft;
    float soot = textureLod(uDust, q / 84.0 + 0.5, max(lod - 0.6, 0.0)).r * 1.8;
    vec3 gold = mix(vec3(0.86, 0.88, 0.94), vec3(1.0, 0.78, 0.52), exp(-near / 5.0) * 0.8 + 0.12);
    float high = min(abs(whose > 0.5 ? h.x : h.y) / thick, 1.6);
    float old = mix(textureLod(uLight, q / 84.0 + 0.5, max(lod, 1.6 * high)).b, sqrt(soft.b), 0.3 * high);
    light += gold * pow(old, 2.7) * (0.72 + 0.56 * wide.b) * exp(soot * 0.6) * all * 0.58;
    if (thin < 0.003) return;
    vec4 wisp = lumps(TURN * p.zxy * 0.43 + fine.rgb * 0.4, blur * 0.43);
    float torn = smoothstep(0.36, 0.64, fine.b * 0.5 + wisp.b * 0.5);
    light += mix(vec3(0.40, 0.62, 1.0), vec3(0.78, 0.89, 1.0), min(seen.g * 1.5, 1.0)) * seen.g * (0.35 + 1.3 * torn) * thin * 1.7;
    light += mix(vec3(1.0, 0.16, 0.27), vec3(1.0, 0.42, 0.46), smoothstep(0.1, 0.7, seen.r)) * seen.r * (0.35 + 1.3 * torn) * thin * 2.3;
    float veins = smoothstep(0.38, 0.64, fine.r * 0.4 + wisp.r * 0.3 + wisp.a * 0.3);
    dust = soot * thin * (0.35 + 1.5 * veins) * 2.1 * vec3(0.55, 1.0, 1.6);
  }`;

export async function create(ctx, place) {
  let state = 4038;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  // Hubble's clusters are flat on the sky, so each is given a place in the disk it belongs to.
  const bag = makeDots();
  const add = bag.add;
  await loadKnots(file('antennae.bin'), MAP_HALF, {
    bag: {
      add([x, y], ...rest) {
        const z = (random() < share(x, y) ? northern(x, y) : southern(x, y)) + (random() - 0.5) * 0.7;
        add([x, y, z], ...rest);
      },
    },
  });
  return createIsland(ctx, place, {
    unitLy: 1000,
    axes: ANTENNAE.axes,
    block: { min: [-190, -165, -78], size: [365, 272, 172] },
    glsl: MATTER,
    leap: LEAP,
    maps: { uLight: file('antennae.webp'), uDust: file('antennae-dust.webp') },
    dots: bag.dots,
    exposure: ({ radii }) => 1.2 + 0.4 * Math.min(1, radii / 3),
  });
}

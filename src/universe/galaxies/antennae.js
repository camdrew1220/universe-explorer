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
import { greatness, share } from './sprinkle.js';
import { createRandom } from '../imagined/random.js';

const MAP_HALF = 42;
// Everything in thousands of light-years: x is north, y is east and z is toward Earth.
/** How near us the two disks are at a place on the sky. Written twice, here and as GLSL. */
const northern = (x, y) => 2.0 + 0.80 * (x - 12) - 0.45 * (y + 3) - 0.010 * (x - 12) ** 2 * Math.sign(x - 12);
const southern = (x, y) => -1.0 - 0.50 * (x + 9) + 0.62 * y - 0.006 * y * Math.abs(y);
const northernShare = (x, y) => { // of the northern one
  const t = Math.min(1, Math.max(0, (x - 0.10 * y + 4) / 8));
  return t * t * (3 - 2 * t);
};

/** Where the tails run: s is 0 where one leaves its disk and 1 near its end. Each is an arc on the sky, as the survey shows it. */
const northTail = (s) => {
  const a = 1.02 * s - 0.89;
  return { at: [125.3 + 135 * Math.sin(a), -48.3 + 135 * Math.cos(a), -1 + 13 * Math.min(s, 0) - 53 * Math.max(s, 0) ** 1.35], out: [Math.sin(a), Math.cos(a), 0] };
};
const southTail = (s) => {
  const a = 1.66 * s;
  const t = Math.min(1, Math.max(0, (a - 0.1) / 1.5));
  const r = 169 - 29 * t * t * (3 - 2 * t);
  return { at: [-20.8 - r * Math.sin(a), -127 + r * Math.cos(a), -2 + 72 * Math.max((s + 0.2) / 1.2, 0) ** 1.6], out: [-Math.sin(a), Math.cos(a), 0] };
};
/** A tail is a ribbon that turns a little on its way: how far, and half its width. Written twice, here and as GLSL. */
const twist = (s, seed) => 0.75 * Math.sin(s * 4.2 + seed * 3);
const width = (s) => 6.5 + 5.5 * Math.max(s, 0) + 3.5 * Math.exp(-(((s + 0.1) / 0.13) ** 2));

const TAILS = `
  // The same the other way around: how far along, how far off to the side, and how far in front.
  vec3 tailNorth(vec3 p) {
    vec2 d = p.xy - vec2(125.3, -48.3);
    float s = (atan(d.x, d.y) + 0.89) / 1.02;
    return vec3(s, length(d) - 135.0, p.z - (-1.0 + 13.0 * clamp(s, -0.4, 0.0) - 53.0 * pow(clamp(s, 0.0, 1.2), 1.35)));
  }
  vec3 tailSouth(vec3 p) {
    vec2 d = p.xy - vec2(-20.8, -127.0);
    float a = atan(-d.x, d.y), s = a / 1.66;
    return vec3(s, length(d) - (169.0 - 29.0 * smoothstep(0.1, 1.6, a)), p.z - (-2.0 + 72.0 * pow(clamp((s + 0.2) / 1.2, 0.0, 1.2), 1.6)));
  }`;

const LEAP = `
  float leap(vec3 p) {
    vec3 a = tailNorth(p), b = tailSouth(p);
    float core = length(p * vec3(1.0, 1.0, 0.9)) - 46.0;
    float north = a.x < -0.34 || a.x > 1.27 ? 1e3 : length(a.yz) - 27.0;
    float south = b.x < -0.32 || b.x > 1.14 ? 1e3 : length(b.yz) - 27.0;
    return clamp(min(core, min(north, south) * 0.6), 0.0, 40.0);
  }`;

const MATTER = `${TAILS}
  const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  float northern(vec2 q) { float d = q.x - 12.0; return 2.0 + 0.80 * d - 0.45 * (q.y + 3.0) - 0.010 * d * abs(d); }
  float southern(vec2 q) { return -1.0 - 0.50 * (q.x + 9.0) + 0.62 * q.y - 0.006 * q.y * abs(q.y); }
  /** Stars thrown out of a disk run on side by side, in thin streams, and crowd along the outer edge of their ribbon. */
  vec3 stream(vec3 a, float blur, float seed, float tip) {
    float turn = 0.75 * sin(a.x * 4.2 + seed * 3.0), wide = 6.5 + 5.5 * max(a.x, 0.0) + 3.5 * exp(-pow((a.x + 0.1) / 0.13, 2.0));
    float u = (cos(turn) * a.y + sin(turn) * a.z) / wide, v = (cos(turn) * a.z - sin(turn) * a.y) / (wide * 0.45);
    if (u * u + v * v > 7.0) return vec3(0.0);
    vec4 big = lumps(vec3(a.x * 1.3, u * 0.10, v * 0.09) + seed, blur * 0.012);
    u += (big.r - 0.5) * 1.5; v += (big.g - 0.5) * 1.8;
    vec4 mid = lumps(vec3(a.x * 2.2, u * 0.42, v * 0.26) + seed * 1.7, blur * 0.42 / wide);
    u += (mid.r - 0.5) * 0.35;
    vec4 fine = lumps(vec3(a.x * 4.7, u * 1.25, v * 0.8) + seed * 2.3, blur * 1.25 / wide);
    float across = smoothstep(1.25, 0.72, u) * exp(-pow(max(0.72 - u, 0.0) / 1.05, 1.5)) * exp(-v * v * 1.1);
    float edge = exp(-pow((u - 0.66) / 0.17, 2.0)) * exp(-v * v * 2.0);
    float threads = smoothstep(0.45, 0.95, mid.a) * 1.1 + smoothstep(0.45, 0.95, fine.a) * 1.3;
    float clots = smoothstep(0.57, 0.74, fine.b * 0.5 + mid.b * 0.5) * across;
    vec3 old = mix(vec3(0.98, 0.88, 0.80), vec3(0.55, 0.74, 1.0), smoothstep(-0.1, 0.9, a.x + (mid.g - 0.5) * 0.8));
    return (old * (across * (0.05 + 1.0 * threads * threads) + edge * (0.06 + 1.1 * threads * threads) * smoothstep(-0.1, 0.25, a.x))
      + vec3(0.30, 0.56, 1.0) * clots * (0.5 + 3.0 * tip * smoothstep(0.78, 0.95, a.x))) / (wide * 0.45);
  }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    vec3 a = tailNorth(p), b = tailSouth(p);
    if (a.x > -0.32 && a.x < 1.25) light += stream(a, blur, 0.21, 0.0) * smoothstep(-0.24, 0.10, a.x) * pow(smoothstep(1.2, 0.2, a.x), 1.3) * 0.010;
    if (b.x > -0.3 && b.x < 1.12) light += stream(b, blur, 0.63, 1.0) * smoothstep(-0.20, 0.12, b.x) * smoothstep(1.12, 0.90, b.x) * (0.75 + 0.5 * smoothstep(0.7, 0.95, b.x)) * 0.0105;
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

/**
 * The stars of the tails. Those that left a disk together stay together, so a tail is a bundle of long, thin streams that
 * drift apart and cross. Most of its stars are old, with young blue clusters toward the ends, above all where the
 * southern tail gathers into a small galaxy of its own.
 */
function tailStars(bag, random, share) {
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  for (const [tail, seed, end, long, tip] of [[northTail, 0.21, 1.15, 138, 0], [southTail, 0.63, 1.08, 265, 1]]) {
    const fadeAt = (s, start) => Math.min(1, Math.max(0, (s - start) / 0.12)) * Math.min(1, Math.max(0, (end - s) / 0.3));
    /** A place in the ribbon, u across and v through it, in shares of its half width. */
    const put = (s, u, v, ...rest) => {
      const { at, out } = tail(s);
      const wide = width(s), turn = twist(s, seed);
      const off = (Math.cos(turn) * u - Math.sin(turn) * v) * wide, front = (Math.cos(turn) * v + Math.sin(turn) * u) * wide;
      bag.add([at[0] + out[0] * off, at[1] + out[1] * off, at[2] + front], ...rest);
    };
    for (let n = Math.round(64 * share); n > 0; n--) {
      const u0 = random() < 0.35 ? 0.70 + 0.16 * bell() : 0.9 - 2.3 * random(), v0 = 0.42 * bell();
      const phase = [0, 0, 0].map(() => 6.283 * random());
      const start = -0.13 + 0.2 * random(), last = Math.min(end, start + 0.35 + 1.1 * random());
      const rich = (0.10 + 0.9 * random() ** 3) / share, wide = 0.7 + 1.4 * random();
      const blue = random();
      const color = [1 - 0.58 * blue, 0.82 - 0.14 * blue, 0.66 + 0.34 * blue];
      let clot = 1;
      for (let s = start; s < last;) {
        const size = (0.30 + 0.35 * Math.max(s, 0)) * wide;
        clot = Math.max(0.02, clot + (random() - 0.5) * 0.9 + (1 - clot) * 0.06);
        const apart = 0.55 + 0.6 * Math.max(s, 0);
        const u = u0 * apart + 0.16 * Math.sin(s * 7 + phase[0]) + 0.07 * Math.sin(s * 17 + phase[1]);
        const v = v0 * apart + 0.10 * Math.sin(s * 6 + phase[2]);
        put(s, u, v, color, size * (1 + 0.8 * random()), 0.0055 * rich * clot * fadeAt(s, start) * Math.min(1, (last - s) / 0.12));
        s += (size * 1.2) / long;
      }
    }
    for (let i = 0; i < 3200 * share; i++) {
      const s = tip && random() < 0.16 ? 0.93 + 0.045 * bell() : -0.2 + (end + 0.2) * random() ** (tip ? 1 : 1.25);
      const u = random() < 0.4 ? 0.62 + 0.16 * bell() : 0.75 - 1.5 * random() ** 1.3 + 0.2 * bell();
      const young = random() < 0.12 + 0.5 * Math.max(0, s);
      const great = greatness(random);
      put(s, u, bell() * 0.3, young ? [0.42 + 0.2 * random(), 0.68, 1] : [1, 0.84 + 0.1 * random(), 0.70 + 0.2 * random()],
        0.09 * great ** 0.3, (young ? 0.12 : 0.04) * fadeAt(s, -0.2) * great ** 0.8, true);
    }
  }
}

export async function create(ctx, place) {
  const random = createRandom(4038);
  // Hubble's clusters are flat on the sky, so each is given a place in the disk it belongs to.
  const bag = makeDots();
  const add = bag.add;
  await loadKnots(file('antennae.bin'), MAP_HALF, {
    bag: {
      add([x, y], ...rest) {
        const z = (random() < northernShare(x, y) ? northern(x, y) : southern(x, y)) + (random() - 0.5) * 0.7;
        add([x, y, z], ...rest);
      },
    },
  });
  tailStars(bag, random, share(ctx.settings));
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

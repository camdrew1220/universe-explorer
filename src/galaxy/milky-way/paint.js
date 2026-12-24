// The Milky Way seen from above, painted once: old stars, young stars, glowing gas and dust
// for each place in the disk. Modeled: the arms and bar lie where measurements put them, and
// their detail follows what Webb and Hubble see in galaxies like ours. Dust gathers in lanes
// along the inner edge of each arm, feathers reach out from them, and bubbles blown by young
// stars leave a net of filaments.
//
// Patterns are looked up in wound-up space, where a spiral is a straight line, so they are
// drawn out along the arms the way a turning disk shears its clouds.

import { SHAPE, SHAPE_GLSL } from './model.js';

/** The width of the map in thousands of light-years. */
export const MAP_WIDTH = 120;

export const PAINT = `
  precision highp float;
  precision highp int;
  in vec2 vUv;
  out vec4 outColor;
  ${SHAPE_GLSL}
  uint mixBits(uvec2 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * 1664525u; v.y += v.x * 1664525u;
    v ^= v >> 16u;
    v.x += v.y * 1664525u; v.y += v.x * 1664525u;
    return v.x ^ (v.y >> 16u);
  }
  vec2 slope(ivec2 i) { float a = float(mixBits(uvec2(i + 4096)) & 0xffffu) * 9.58738e-5; return vec2(cos(a), sin(a)); }
  // Smooth noise, about -1 to 1. Repeats every \`wrap\` cells of x.
  float noise(vec2 p, int wrap) {
    ivec2 i = ivec2(floor(p));
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    int x0 = ((i.x % wrap) + wrap) % wrap, x1 = (x0 + 1) % wrap;
    return 1.5 * mix(
      mix(dot(slope(ivec2(x0, i.y)), f), dot(slope(ivec2(x1, i.y)), f - vec2(1, 0)), u.x),
      mix(dot(slope(ivec2(x0, i.y + 1)), f - vec2(0, 1)), dot(slope(ivec2(x1, i.y + 1)), f - vec2(1, 1)), u.x), u.y);
  }
  float flat_(vec2 p) { return noise(p, 4096); }
  float cloud(vec2 p) { return flat_(p) * 0.5 + flat_(p.yx * 2.03 + 11.3) * 0.28 + flat_(p * 4.1 + 5.7) * 0.16 + flat_(p.yx * 8.3 + 2.9) * 0.09; }

  // A place in wound-up space: x runs around the center, y runs out along the spiral.
  // \`around\` is how many cells fit in one turn, \`drawn\` how many times longer than wide they are.
  vec2 wound(vec2 p, float around, float drawn, float pitch) {
    float out_ = log(length(p) + 0.05);
    float lean = pitch / sqrt(1.0 + pitch * pitch); // sine of the angle
    return vec2((atan(p.y, p.x) + out_ / pitch) * around / 6.2831853, out_ * around / (6.2831853 * lean * lean * drawn));
  }
  float streaks(vec2 p, float around, float drawn, float pitch, float seed) {
    vec2 w = wound(p, around, drawn, pitch);
    int n = int(around);
    return noise(w + vec2(0.0, seed), n) * 0.6 + noise(w * 2.0 + vec2(0.0, seed + 31.0), n * 2) * 0.3 + noise(w * 4.0 + vec2(0.0, seed + 77.0), n * 4) * 0.17;
  }
  // Walls between bubbles, 0 to 1.
  float bubbles(vec2 p, float around, float drawn, float pitch, float thin) {
    vec2 w = wound(p, around, drawn, pitch);
    int n = int(around);
    ivec2 i = ivec2(floor(w));
    vec2 f = fract(w);
    float a = 9.0, b = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      ivec2 o = ivec2(x, y);
      uint h = mixBits(uvec2(ivec2(((i.x + x) % n + n) % n, i.y + y) + 9000));
      float d = length(vec2(o) + vec2(h & 0xffu, (h >> 8u) & 0xffu) / 255.0 - f);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    return smoothstep(thin, 0.0, b - a);
  }
  float ridge(float n, float thin) { return exp(-pow(n / thin, 2.0)); }
  float bell(float x, float width) { return exp(-pow(x / width, 2.0)); }

  void main() {
    vec2 p = (vUv - 0.5) * ${MAP_WIDTH.toFixed(1)};
    float far = length(p);
    // Nothing in a real galaxy is a perfect curve.
    vec2 bend = vec2(cloud(p * 0.055 + 3.1), cloud(p * 0.055 + 41.7)) * 2.5 + vec2(cloud(p * 0.16 + 7.0), cloud(p * 0.16 + 63.0)) * 0.8
      + vec2(cloud(p * 0.7 + 17.0), cloud(p * 0.7 + 29.0)) * 0.22;
    vec2 q = p + bend * smoothstep(5.0, 18.0, far);
    float r = length(q);

    // The arms: two great ones, two lesser ones, and pieces between them.
    float turn = armPhase(q);
    float across = r * LEAN; // light-years (thousands) across an arm for each radian of phase
    float young = 0.0, broad = 0.0, lane = 0.0;
    float begin = smoothstep(6.0, 14.5, r + 2.0 * cloud(p * 0.2 + 33.0));
    for (int k = 0; k < 4; k++) {
      float great = k % 2 == 0 ? 1.0 : 0.42;
      float d = mod(turn - 1.5707963 * float(k) + 3.1415927, 6.2831853) - 3.1415927;
      d += 0.10 * noise(vec2(log(r + 1.0) * 5.0, float(k) * 9.7), 4096);
      float x = d * across; // outward from the middle of the arm
      // Arms brighten, fade and break up along their length.
      float lively = 0.72 + 0.85 * noise(vec2(log(r + 1.0) * 6.5 + float(k) * 3.7, float(k) * 5.3 + 0.5), 4096);
      float wide = 0.75 + 0.022 * r;
      young = max(young, great * clamp(lively, 0.18, 1.3) * (x > 0.0 ? exp(-x / (wide * 1.7)) : bell(x, wide * 0.7)));
      broad = max(broad, (0.35 + 0.65 * great) * bell(x - 0.5, wide * 2.6));
      // Its dust lane thickens, thins and frays.
      float thick = 0.62 + 0.9 * noise(vec2(log(r + 1.0) * 11.0 + float(k) * 7.1, float(k) * 2.9 + 40.5), 4096);
      float fray = 0.5 * streaks(q, 34.0, 4.0, PITCH * 1.8, 9.0 + float(k));
      lane = max(lane, (0.4 + 0.6 * great) * clamp(thick, 0.1, 1.2) * bell(x + wide * 0.95 + fray, 0.20 + 0.36 * clamp(thick, 0.1, 1.0) + 0.008 * r));
    }
    young *= begin; broad *= begin; lane *= begin;
    // The Orion Spur, the short piece of arm that the Sun is in.
    vec2 spur = q - vec2(26.4, 1.5);
    vec2 lie = vec2(cos(1.30), sin(1.30)) * vec2(-1.0, 1.0);
    float beside = dot(spur, vec2(lie.y, -lie.x)), along = dot(spur, lie);
    young = max(young, 0.55 * bell(beside, 0.75) * bell(along, 6.0));

    // Clumps and streaks of young stars.
    float clump = cloud(p * 0.62 + 90.0), grain = cloud(p * 2.3 + 13.0), speck = cloud(p * 7.0 + 55.0);
    float flow = streaks(q, 26.0, 3.5, PITCH, 3.0);
    float fine = streaks(q, 90.0, 3.0, PITCH * 1.25, 12.0);
    float patches = smoothstep(-0.30, 0.62, clump * 0.85 + flow * 0.55 + grain * 0.45);
    float loose = smoothstep(0.05, 0.75, flow * 0.8 + clump * 0.55 + grain * 0.25); // stars born between the arms
    float reach = exp(-r / 19.0) * smoothstep(57.0, 37.0, far + 5.0 * cloud(p * 0.06 + 5.0));
    float bright = (young * (0.22 + 1.75 * patches * patches) + 0.16 * loose * begin) * reach * (1.0 + 0.6 * fine) * max(1.0 + 1.7 * speck + 0.6 * grain, 0.1) + 0.085 * broad * reach;

    // The bar, and the dust lanes along its leading edges.
    const float LIE = ${((SHAPE.barDegrees * Math.PI) / 180).toFixed(4)};
    vec2 b = vec2(dot(p, vec2(cos(LIE), sin(LIE))), dot(p, vec2(-sin(LIE), cos(LIE))));
    vec2 rough = b + vec2(cloud(p * 0.35 + 1.0), cloud(p * 0.35 + 8.0)) * 0.7;
    float half_ = ${(SHAPE.barLength / 1000).toFixed(1)};
    float bar = exp(-pow(pow(abs(b.x) / (half_ * 0.66), 2.6) + pow(abs(b.y) / 2.1, 2.0), 0.85));
    float s = sign(rough.x);
    float bow = rough.y * s - (0.35 + 1.5 * pow(abs(rough.x) / half_, 1.5)); // each lane is offset toward the way the bar turns
    float barLane = bell(bow + 0.35 * cloud(p * 1.1 + 4.0), 0.22 + 0.035 * abs(rough.x)) * smoothstep(half_ * 0.98, half_ * 0.55, abs(rough.x));
    // Where the bar ends, a ring of gas makes stars.
    float ring = bell(far + 1.0 * cloud(p * 0.16 + 21.0) - 14.2, 1.7);
    bright += ring * 0.20 * (0.15 + 1.3 * patches);

    float disk = exp(-far / 10.5) * smoothstep(58.0, 38.0, far + 5.0 * cloud(p * 0.05 + 2.0));
    // Around the bar the disk is thin: its stars have been swept into the bar and the ring.
    float swept = mix(0.42, 1.0, smoothstep(4.0, 14.0, far));
    float old = disk * swept * (0.50 + 0.62 * broad + 0.20 * flow * begin) + bar * (0.62 + 0.14 * grain) + 0.5 * exp(-far / 0.9);

    // Dust: lanes, feathers that cross from arm to arm, and a net of bubbles.
    float feather = ridge(streaks(q, 22.0, 5.0, PITCH * 2.7, 51.0), 0.085) * smoothstep(-0.25, 0.35, cloud(p * 0.17 + 71.0));
    float thread = ridge(streaks(q, 48.0, 4.0, PITCH * 1.5, 23.0), 0.10);
    float net = bubbles(q + bend * 0.25, 74.0, 1.5, PITCH, 0.15) * 0.75 + bubbles(q + bend * 0.4, 190.0, 1.4, PITCH, 0.2) * 0.45;
    float gasDisk = smoothstep(54.0, 26.0, far) * mix(0.35, 1.0, smoothstep(4.0, 12.0, far)) * smoothstep(0.6, 3.0, far);
    float smooth_ = 0.55 + 0.75 * clump;
    float dust = lane * (0.55 + 0.75 * smoothstep(-0.35, 0.45, clump * 0.6 + fine * 0.6)) * 1.5
      + gasDisk * (0.55 * feather + 0.34 * thread * (0.4 + broad) + (0.46 * net + 0.17) * (0.30 + 1.1 * broad)) * max(smooth_, 0.15)
      + barLane * 1.25 * (0.6 + 0.8 * smoothstep(-0.3, 0.4, cloud(p * 0.9)));
    dust *= smoothstep(55.0, 34.0, far) * (0.75 + 0.5 * grain + 0.5 * speck);

    // Gas set glowing by newborn stars, along the lanes. The brightest clouds are drawn one by one (sparks.js).
    // Stars are born in bursts: some stretches of an arm blaze and others are nearly bare.
    float burst = 0.12 + 1.9 * pow(smoothstep(-0.40, 0.62, cloud(p * 0.24 + 120.0) + 0.35 * clump), 1.6);
    float glow = (lane * 0.7 + young * young) * burst * smoothstep(0.12, 0.75, grain * 0.7 + clump * 0.55 + 0.12) * reach * 1.3 + ring * 0.10 * patches;
    outColor = vec4(sqrt(clamp(vec4(old, bright, glow, dust * 0.5), 0.0, 1.0))); // square roots, to keep faint parts smooth
  }`;

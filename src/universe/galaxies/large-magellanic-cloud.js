// The Large Magellanic Cloud, the brightest companion of our own galaxy: a small, ragged disk with a
// bar of old stars across it and the Tarantula Nebula at one end.
//
// It is so close that its stars can be told apart. The 26,000 brightest ones here are real, each at
// its measured place on the sky; so are the maps of its blue stars and its old ones (Gaia) and
// of its clouds (WISE). What is filled in is how far each star is from the middle of the disk.

import { createIsland } from '../island.js';
import { LARGE_CLOUD } from '../places/galaxies.js';
import { file } from './file.js';
import { loadKnots } from './knots.js';
import { greatness, height, share, sprinkle } from './sprinkle.js';

// Everything in thousands of light-years.
const MATTER = `
  const float HALF = 20.0; // of the map
  const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  vec3 disk(vec2 q, float blur) { vec3 c = textureLod(uDisk, q / (2.0 * HALF) + 0.5, max(log2(blur / 0.0195), 0.0)).rgb; return c * c; }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    float r = length(p.xy);
    if (r > 19.5) return;
    p.z -= 0.004 * r * r * sin(atan(p.y, p.x) * 2.0 + 0.6) * smoothstep(6.0, 18.0, r); // it is warped
    float h = abs(p.z);
    // Old stars, in a thick and slightly lumpy sheet.
    if (h > 5.0) return;
    vec4 wide = lumps(TURN * p * 0.23, blur * 0.23);
    float old = disk(p.xy + (wide.rg - 0.5) * 1.2, max(blur, 0.35)).b;
    light += vec3(1.0, 0.85, 0.69) * pow(old, 2.0) * (exp(-h / 0.75) * 0.075 + exp(-h / 1.8) * smoothstep(5.0, 3.0, h) * 0.010) * (0.8 + 0.4 * wide.b);
    if (h > 1.9) return;
    vec4 fine = lumps(p * TURN * 0.95 + wide.rgb * 0.25, blur * 0.95);
    vec4 wisp = lumps(TURN * p.zxy * 3.3 + fine.rgb * 0.25, blur * 3.3);
    // Higher clouds have wandered from their place on the map, or they would stand up as curtains.
    vec2 q = p.xy + (vec2(wide.b, fine.b) - 0.5) * 0.16 + (vec2(fine.g, wisp.b) - 0.5) * 0.10;
    vec3 seen = disk(q, max(blur, 0.03));
    vec3 around = disk(q, 0.30);
    float torn = smoothstep(0.34, 0.64, fine.b * 0.5 + wisp.b * 0.5);
    float veins = smoothstep(0.40, 0.62, fine.r * 0.4 + wisp.r * 0.3 + wisp.a * 0.3);
    light += vec3(0.42, 0.62, 1.0) * (seen.g * 0.55 + around.g * 0.9) * exp(-h / 0.30) * (0.12 + 1.6 * torn * torn) * 0.62;
    // Gas that hot young stars make glow: brightest in the Tarantula. It hangs in thin, torn sheets and
    // bubbles at different heights, or every cloud would look like a column from the side.
    float level = (wide.g - 0.5) * 0.9 + (fine.b - 0.5) * 0.35;
    float film = exp(-pow(abs(p.z - level) / 0.11, 1.5));
    float threads = smoothstep(0.42, 0.70, fine.a * 0.35 + wisp.a * 0.35 + wisp.b * 0.30);
    float gas = pow(seen.r, 1.25) * film;
    float hot = smoothstep(0.10, 0.70, seen.r) * (0.35 + around.g * 5.0);
    light += (vec3(1.0, 0.14, 0.27) + vec3(0.0, 0.34, 0.46) * smoothstep(0.45, 1.1, seen.r * (0.6 + 0.8 * threads))) * gas * hot * (0.12 + 2.6 * threads * (0.4 + torn)) * 2.1;
    dust = seen.r * exp(-pow(abs(p.z - level * 0.6) / 0.17, 1.5)) * (0.10 + 2.3 * veins * (0.4 + fine.g)) * 3.6 * vec3(0.62, 1.0, 1.46);
  }`;

export async function create(ctx, place) {
  const bag = await loadKnots(file('large-magellanic-cloud.bin'), 24, { light: 0.8 });
  // The bar and the disk are old, faint stars by the billion. These stand for the brightest of them.
  await sprinkle(bag, file('large-magellanic-cloud.webp'), {
    half: 20, channel: 2, power: 3, count: 16000 * share(ctx.settings), seed: 1987,
    dot: (random) => {
      const great = greatness(random);
      return { z: height(random, 0.55), color: [1, 0.72 + 0.16 * random(), 0.46 + 0.3 * random()], size: 0.012 * great ** 0.3, light: 0.17 * great ** 0.8 };
    },
  });
  return createIsland(ctx, place, {
    unitLy: 1000,
    axes: LARGE_CLOUD.axes,
    block: { min: [-19.5, -19.5, -13], size: [39, 39, 26] },
    fade: 19.5,
    leap: 'float leap(vec3 p) { return max(abs(p.z) - 5.2, 0.0); }', // above and below there is only the round glow
    layer: 0.55,
    glsl: MATTER,
    maps: { uDisk: file('large-magellanic-cloud.webp') },
    balls: [{ size: 9, squash: [1, 1.1, 1.5], color: [1, 0.86, 0.7], light: 0.004 }],
    dots: bag.dots,
    exposure: ({ radii }) => 1.3 + 0.5 * Math.min(1, radii / 3),
  });
}

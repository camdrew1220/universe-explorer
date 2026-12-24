// The Cartwheel Galaxy: another galaxy fell straight through it some 300 million years ago, and
// the shock still spreads outward like a ripple on a pond, lighting up new stars as it goes.
//
// Webb's picture, turned until we look straight down on the wheel, gives the ring, the spokes, the
// inner ring and every bright cluster in them. How thick it is, and its finest detail, are filled in. Its two
// companions stand where they are on the sky; how far in front or behind is not known, so they
// lie in the plane of the wheel here.

import { createIsland } from '../island.js';
import { CARTWHEEL } from '../places/galaxies.js';
import { loadKnots } from './knots.js';
import { createCompanion } from './companion.js';
import { file } from './file.js';

const FIRST = [-20, -149.6]; // the ragged blue companion, in the plane, in thousands of light-years
const SECOND = [27.7, -160]; // and the smooth golden one

// Everything in thousands of light-years.
const MATTER = `
  const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  const vec2 FIRST = vec2(${FIRST.map((x) => x.toFixed(2)).join(', ')});
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    float h = abs(p.z), r = length(p.xy), r2 = length(p.xy - FIRST);
    bool beside = p.y < -104.0;
    if (beside ? r2 > 31.0 : r > 99.0) return;
    if (h > 6.0) return;
    vec4 wide = lumps(TURN * p * 0.029, blur * 0.029);
    vec4 fine = lumps(p * TURN * 0.093 + wide.rgb * 0.35, blur * 0.093);
    vec4 wisp = lumps(TURN * p.zxy * 0.31 + fine.rgb * 0.45, blur * 0.31);
    // Higher clouds have wandered from their place on the map, or they would stand up as curtains.
    vec2 q = p.xy + (vec2(wide.b, fine.b) - 0.5) * 0.9 * min(h, 1.0) + (vec2(fine.g, wisp.b) - 0.5) * 0.5;
    vec3 seen, soft;
    if (beside) {
      seen = textureLod(uBeside, (q - FIRST) / 64.0 + 0.5, max(log2(max(blur, 0.1) / 0.125), 0.0)).rgb;
      soft = textureLod(uBeside, (p.xy - FIRST) / 64.0 + 0.5, 3.0).rgb;
    } else {
      seen = textureLod(uDisk, q / 200.0 + 0.5, max(log2(max(blur, 0.1) / 0.130), 0.0)).rgb;
      soft = textureLod(uDisk, p.xy / 200.0 + 0.5, 3.5).rgb;
    }
    seen *= seen; soft *= soft;
    float torn = smoothstep(0.34, 0.64, fine.b * 0.45 + wisp.b * 0.55);
    float veins = smoothstep(0.40, 0.62, fine.r * 0.4 + wisp.r * 0.35 + wisp.a * 0.25);
    // Old stars, golden and in a thicker sheet; near the middle they swell into a bulge.
    float thick = 0.9 + 1.7 * exp(-r * r / 90.0);
    vec3 gold = mix(vec3(0.92, 0.86, 0.84), vec3(1.0, 0.76, 0.48), beside ? 0.4 : smoothstep(34.0, 8.0, r));
    light += gold * (seen.b * 0.55 + soft.b * 0.45) * exp(-h / thick) * smoothstep(6.0, 2.5, h) * 0.36;
    // The young ones, in the ring above all.
    light += mix(vec3(0.36, 0.58, 1.0), vec3(0.72, 0.86, 1.0), min(seen.g * 1.4, 1.0)) * (pow(seen.g, 1.4) * (0.45 + 1.1 * torn) + soft.g * soft.g * torn * 0.3) * exp(-h / 0.55) * 0.42 * (beside ? 1.0 : smoothstep(6.0, 24.0, r));
    // Clouds of gas that they make glow, and soot, which hides what is behind it.
    light += mix(vec3(1.0, 0.17, 0.28), vec3(1.0, 0.45, 0.50), smoothstep(0.2, 0.8, seen.r)) * seen.r * (0.25 + 1.5 * torn * wisp.a) * exp(-h / 0.42) * (0.10 + 1.6 * soft.g) * 1.5 * (beside ? 1.0 : smoothstep(6.0, 20.0, r));
    dust = seen.r * exp(-pow(h / 0.45, 1.5)) * (0.15 + 1.9 * veins * (0.4 + fine.g)) * 5.5 * vec3(0.60, 1.0, 1.45);
  }`;

export async function create(ctx, place) {
  const { dots } = await loadKnots(file('cartwheel.bin'), 170);
  const island = await createIsland(ctx, place, {
    unitLy: 1000,
    axes: CARTWHEEL.axes,
    block: { min: [-99, -181, -36], size: [198, 280, 72] },
    leap: 'float leap(vec3 p) { return max(abs(p.z) - 6.1, 0.0); }', // above and below there is only the round glow
    layer: 0.8,
    glsl: MATTER,
    maps: { uDisk: file('cartwheel.webp'), uBeside: file('cartwheel-companion.webp') },
    balls: [
      { size: 0.8, color: [1, 0.86, 0.68], light: 0.9 },
      { size: 5, squash: [1, 1, 1.4], color: [1, 0.79, 0.54], light: 0.22 },
      { size: 60, squash: [1, 1, 9], color: [0.9, 0.86, 0.9], light: 0.0012 },
    ],
    dots,
    fade: 98,
    exposure: ({ radii }) => 1.3 + 0.5 * Math.min(1, radii / 3),
  });
  const second = createCompanion(island, {
    at: [...SECOND, 0], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], reach: 46,
    parts: [
      { size: 1.3, squash: [1, 1, 1.4], color: [1, 0.84, 0.64], light: 1.5 },
      { size: 5.5, squash: [1.2, 0.9, 2.4], color: [1, 0.80, 0.58], light: 0.42 },
      { size: 19, squash: [1, 1, 3.2], color: [1, 0.83, 0.66], light: 0.07 },
    ],
  });
  island.object.add(second.object);
  return {
    ...island,
    update(state) {
      island.update(state);
      second.update(state.share);
    },
    dispose() {
      island.dispose();
      second.dispose();
    },
  };
}

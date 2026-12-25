// The Andromeda Galaxy: a large, orderly spiral, tilted so far that we see it almost from the side.
//
// Its dust and its young stars are measured: the WISE and GALEX space telescopes saw them from our
// side, and the map turns that view until we look straight down on the disk. So its broken rings
// are the real ones. How high each cloud lies, and its finest detail, are filled in. Its two small
// companions are drawn here too.

import { createIsland } from '../island.js';
import { ANDROMEDA_AXES, M110, M32 } from '../places/galaxies.js';
import { offsetIn } from '../tilt.js';
import { addGiants, createCompanion } from './companion.js';
import { file } from './file.js';
import { loadKnots } from './knots.js';
import { greatness, height, share, sprinkle } from './sprinkle.js';

// Everything in thousands of light-years.
const MATTER = `
  const float HALF = 88.0; // of the map
  const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  // From our side its clouds are told apart along the disk far better than across it. Seen from anywhere
  // else that would show as streaks, so there they are softened along the disk too.
  vec3 disk(vec2 q, float blur) {
    vec2 at = q / (2.0 * HALF) + 0.5;
    float lod = max(log2(blur / 0.115), 0.0);
    vec3 c = textureLod(uDisk, at, lod).rgb;
    float aside = smoothstep(0.985, 0.90, dot(normalize(uEye), cross(uNorth, uEast)));
    if (aside > 0.0) {
      vec2 step_ = vec2(0.42 / (2.0 * HALF), 0.0);
      lod = max(lod, 1.4);
      c = mix(c, (textureLod(uDisk, at, lod).rgb + textureLod(uDisk, at - step_, lod).rgb + textureLod(uDisk, at + step_, lod).rgb) / 3.0, aside);
    }
    return c * c;
  }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    float r = length(p.xy);
    if (r > 87.0) return;
    p.z -= 0.0007 * smoothstep(48.0, 88.0, r) * r * r * sin(atan(p.y, p.x) + 0.6); // the rim is bent
    float h = abs(p.z), rim = smoothstep(87.0, 60.0, r);
    vec3 warm = mix(vec3(1.0, 0.73, 0.46), vec3(0.90, 0.82, 0.76), smoothstep(6.0, 45.0, r));
    light += warm * (exp(-r / 15.0) * exp(-h / 0.85) * 0.115 + exp(-r / 26.0) * exp(-h / 2.4) * 0.0035) * rim;
    if (h > 2.6) return;
    // Real clouds as far as telescopes tell them apart, and finer ones inside.
    vec4 wide = lumps(TURN * p * 0.095, blur * 0.095);
    vec4 fine = lumps(p * TURN * 0.37 + wide.rgb * 0.2, blur * 0.37);
    vec4 wisp = lumps(TURN * p.zxy * 1.31 + fine.rgb * 0.25, blur * 1.31);
    vec2 q = p.xy + (wide.rg - 0.5) * 0.9 + (fine.rg - 0.5) * 0.7;
    vec3 seen = disk(q, max(blur, 0.16));
    float knot = fine.b * 0.5 + wisp.b * 0.35 + wide.b * 0.15;
    float torn = smoothstep(0.36, 0.64, knot);
    float veins = smoothstep(0.40, 0.60, fine.r * 0.45 + wisp.r * 0.30 + wisp.a * 0.25);
    light += vec3(0.40, 0.60, 1.0) * seen.g * exp(-h / 0.40) * (0.10 + 2.6 * torn * torn * (0.3 + wisp.a)) * 0.62 * rim;
    light += vec3(1.0, 0.24, 0.36) * seen.r * seen.g * exp(-h / 0.28) * smoothstep(0.56, 0.72, fine.g * 0.5 + wisp.g * 0.5) * 5.0;
    float soot = seen.r * exp(-pow(h / 0.40, 1.5));
    dust = soot * (0.10 + 2.3 * veins * (0.35 + 0.9 * fine.g)) * 6.4 * vec3(0.62, 1.0, 1.46) * rim;
  }`;

/** Its swarm of about 460 globular clusters, all around. */
function addSwarm(bag) {
  let state = 31031;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  for (let i = 0; i < 460; i++) {
    const r = 12 / Math.sqrt((0.02 + 0.95 * random()) ** (-2 / 3) - 1);
    const z = 2 * random() - 1;
    const angle = 2 * Math.PI * random();
    const flat = Math.sqrt(1 - z * z);
    bag.add([r * flat * Math.cos(angle), r * flat * Math.sin(angle), r * z], [1, 0.8, 0.56], 0.03, 0.2 + 0.7 * random() ** 3);
  }
}

export async function create(ctx, place) {
  const bag = await loadKnots(file('andromeda.bin'), 90);
  addSwarm(bag);
  // Young clusters in the rings, too small for a survey to tell apart.
  await sprinkle(bag, file('andromeda.webp'), {
    half: 88, channel: 1, power: 2.6, count: 13000 * share(ctx.settings), seed: 224,
    dot: (random) => {
      const great = greatness(random);
      return { z: height(random, 0.25), color: [0.48 + 0.3 * random(), 0.72, 1], size: 0.04 * great ** 0.3, light: 0.13 * great ** 0.8 };
    },
  });
  // Messier 32 is small, dense and golden; Messier 110 wide and faint, with a few last clouds of dust.
  const own = (axes) => axes.map((axis) => offsetIn(ANDROMEDA_AXES, axis));
  const at = ({ at: spot }) => offsetIn(ANDROMEDA_AXES, spot, place).map((ly) => ly / 1000);
  addGiants(bag, { at: at(M32), axes: own(M32.axes), size: 0.9, squash: [1, 1.15, 1.2], count: 900, seed: 32 });
  addGiants(bag, { at: at(M110), axes: own(M110.axes), size: 3.4, squash: [1, 1.7, 2.1], count: 1500, seed: 110 });
  const island = await createIsland(ctx, place, {
    unitLy: 1000,
    axes: ANDROMEDA_AXES,
    block: { min: [-88, -88, -36], size: [176, 176, 72] },
    fade: 88,
    leap: 'float leap(vec3 p) { return max(abs(p.z) - 14.1, 0.0); }', // above and below there is only the round glow
    layer: 0.7,
    glsl: MATTER,
    maps: { uDisk: file('andromeda.webp') },
    balls: [
      { size: 0.55, squash: [1, 1.1, 1.25], color: [1, 0.80, 0.56], light: 1.6 },
      { size: 3.6, squash: [0.90, 1.05, 1.35], color: [1, 0.76, 0.5], light: 0.40 },
      { size: 11, squash: [0.94, 1.0, 1.3], color: [1, 0.77, 0.54], light: 0.040 },
      { size: 34, squash: [1, 1, 1.9], color: [0.95, 0.8, 0.66], light: 0.0011 },
    ],
    dots: bag.dots,
    exposure: ({ radii }) => 1.6 + 0.6 * Math.min(1, radii / 3),
  });
  const companions = [
    createCompanion(island, {
      at: at(M32), axes: own(M32.axes), reach: 4.6,
      parts: [
        { size: 0.07, squash: [1, 1.15, 1.2], color: [1, 0.80, 0.56], light: 2.4 },
        { size: 0.34, squash: [1, 1.15, 1.2], color: [1, 0.78, 0.53], light: 0.55 },
        { size: 1.2, squash: [1, 1.15, 1.2], color: [1, 0.77, 0.54], light: 0.055 },
      ],
    }),
    createCompanion(island, {
      at: at(M110), axes: own(M110.axes), reach: 12,
      parts: [
        { size: 0.10, squash: [1, 1.7, 2.1], color: [0.96, 0.88, 0.80], light: 0.35 },
        { size: 1.5, squash: [1, 1.7, 2.1], color: [1, 0.83, 0.64], light: 0.13 },
        { size: 4.6, squash: [1, 1.7, 2.1], color: [1, 0.80, 0.62], light: 0.050 },
      ],
      soot: [{ at: [-0.35, 0.2, 0.7], size: 0.42, depth: 1.1 }, { at: [0.42, -0.1, 0.6], size: 0.24, depth: 0.9 }],
    }),
  ];
  for (const { object } of companions) {
    object.userData.apart = true; // each has a small picture of its own in the field
    island.object.add(object);
  }
  return {
    ...island,
    update(state) {
      island.update(state);
      for (const companion of companions) companion.update(state.share);
    },
    dispose() {
      island.dispose();
      for (const companion of companions) companion.dispose();
    },
  };
}

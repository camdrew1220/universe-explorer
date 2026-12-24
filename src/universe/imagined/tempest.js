// The Tempest: three galaxies tearing each other apart. Imagined, but the way their stars were thrown about
// comes from a small simulation (tools/imagined/tear-galaxies.mjs): two of them have just become one, and the
// third is being torn as it swings past. Where the gas of two galaxies meets, it is shocked and glows red.

import { createRandom } from '../../galaxy/nebulae/cloud-stars.js';
import { createIsland, makeDots } from '../island.js';
import { jets } from './jets.js';
import { makeTexture, pack, run, splat } from './splat.js';
import { readSwarm } from './swarm.js';
import { TEMPEST_AXES } from './views.js';

// Everything in thousands of light-years, from where the two hearts have met.
const BLOCK = { min: [-385, -135, -215], size: [660, 460, 320] };
const HEART = { min: [-80, -70, -55], size: [160, 170, 110] }; // where the fight is, in finer cells
const CELLS = { low: [4.4, 1.9], medium: [3.6, 1.4], high: [3, 1.1] };
const FULL = [16, 16, 16, 40]; // particles in a cell of one unit: gas of each galaxy, and all stars
const BURST = 7; // the widest crowd of newborn clusters
const GAS_FROM = 0.28; // of a galaxy's radius: inside this it has little gas

const vec3 = (v) => `vec3(${v.map((x) => x.toFixed(3)).join(', ')})`;
const SWARM = `
  uniform sampler3D uAll, uHeart;
  const mat3 TURN_A = mat3(0.32551, 0.76786, 0.55175, -0.47404, -0.37237, 0.79789, 0.81812, -0.52127, 0.24279);
  const mat3 TURN_B = mat3(-0.28940, 0.76594, -0.57410, -0.55765, 0.35256, 0.75148, 0.77799, 0.53762, 0.32510);
  /** Gas of the three galaxies, and stars, in particles for each cubic unit. */
  vec4 swarm(vec3 p) {
    vec3 u = (p - ${vec3(HEART.min)}) / ${vec3(HEART.size)}, side = min(u, 1.0 - u);
    float in_ = smoothstep(0.0, 0.12, min(side.x, min(side.y, side.z)));
    vec4 c = vec4(0.0);
    if (in_ < 1.0) c = textureLod(uAll, (p - ${vec3(BLOCK.min)}) / ${vec3(BLOCK.size)}, 0.0);
    if (in_ > 0.0) c = mix(c, textureLod(uHeart, u, 0.0), in_);
    vec3 end = (p - ${vec3(BLOCK.min)}) / ${vec3(BLOCK.size)};
    end = smoothstep(vec3(0.0), vec3(0.08), min(end, 1.0 - end));
    c *= c * end.x * end.y * end.z;
    return c * c * vec4(${FULL.map((x) => x.toFixed(1)).join(', ')});
  }
`;

/** Dust in front of a single cluster, in coarser clouds than those drawn. */
const VEIL = `${SWARM}
  vec3 veil(vec3 from, vec3 to) {
    vec3 way = from - to;
    float far = length(way), sum = 0.0;
    way /= far;
    float reach = min(far, 60.0), before = 0.0;
    for (int i = 1; i <= 14; i++) {
      float at = reach * pow(float(i) / 14.0, 1.7);
      vec3 p = to + way * mix(before, at, 0.5);
      vec4 c = swarm(p);
      float gas = c.x + c.y + c.z;
      if (gas > 1e-4) {
        vec4 broad = lumps(TURN_A * p * 0.021 + 0.2, 0.0);
        sum += (at - before) * pow(gas, 0.62) * smoothstep(0.50, 0.62, lumps(TURN_B * (p + (broad.rgb - 0.5) * 9.0) * 0.062, 0.03).b);
      }
      before = at;
    }
    return exp(-sum * 2.0 * vec3(0.60, 1.0, 1.5));
  }`;

const GLSL = `${SWARM}
  /** Where the gas of two galaxies is equally strong they push against each other: a thin sheet. */
  float wall(float a, float b, float bend) {
    float r = log((a + 1e-5) / (b + 1e-5)) + bend;
    return exp(-r * r * 1.6) * sqrt(a * b);
  }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    vec4 c = swarm(p);
    if (c.w < 2e-6) return;
    vec4 broad = lumps(TURN_A * p * 0.021 + 0.2, blur * 0.021);
    vec3 q = p + (broad.rgb - 0.5) * 9.0;
    vec4 mid = lumps(TURN_B * q * 0.062, blur * 0.062);
    vec4 fine = lumps(TURN_A * (q + (mid.rgb - 0.5) * 3.0) * 0.19 + 0.4, blur * 0.19);
    vec4 grain = lumps(TURN_B * (q + (fine.rgb - 0.5) * 1.6) * 0.61 + 0.7, blur * 0.61);
    c.xyz = swarm(p + (mid.rgb - 0.5) * 5.0 + (fine.rgb - 0.5) * 1.6).xyz; // the gas is torn finer than the stars
    float gas = c.x + c.y + c.z;
    float thread = smoothstep(0.45, 0.95, mid.a) * (0.2 + 1.5 * smoothstep(0.42, 0.92, fine.a)) * (0.45 + 1.0 * smoothstep(0.42, 0.95, grain.a));
    float clot = smoothstep(0.42, 0.68, mid.b * 0.5 + fine.b * 0.5);

    // Old stars: gold where they crowd. Each galaxy keeps its own color in its tail: one was old, one young, one in between.
    float crowd = pow(c.w, 0.70) / (1.0 + 4.0 * sqrt(c.w)); // the eye is not blinded by the middle
    vec3 kin = (c.x * vec3(1.0, 0.72, 0.46) + c.y * vec3(0.50, 0.68, 1.0) + c.z * vec3(0.80, 0.62, 0.92) + 1e-6) / (gas + 1e-6);
    vec3 old = mix(kin, vec3(1.0, 0.66, 0.34), smoothstep(0.02, 0.35, c.w));
    light += old * crowd * 0.045 * (0.6 + 0.8 * fine.r);

    // Young stars, along the threads of the gas, and in bursts where it is squeezed hardest.
    float g = pow(gas, 0.70) / (1.0 + 2.0 * sqrt(gas));
    float burst = smoothstep(0.54, 0.74, broad.r * 0.7 + mid.r * 0.3) * smoothstep(0.004, 0.03, gas);
    light += vec3(0.16, 0.40, 1.0) * g * thread * clot * (0.35 + 5.0 * burst);

    // Walls of shocked gas.
    float bend = (mid.g - 0.45) * 2.6 + (fine.g - 0.45) * 1.4;
    float hit = wall(c.x, c.y, bend) + wall(c.y, c.z, bend) + wall(c.z, c.x, bend);
    hit *= mix(0.03, 1.0, smoothstep(0.10, 0.012, c.w)); // in the middle all is mixed already
    float shock = sqrt(hit) / (1.0 + 2.0 * sqrt(hit)) * smoothstep(0.0001, 0.0014, hit);
    light += (vec3(1.0, 0.05, 0.10) * (0.10 + 2.4 * thread) + vec3(1.0, 0.30, 0.12) * 1.5 * thread * thread * fine.g) * shock * 1.6 * (1.0 - 0.7 * burst);

    // Dust, torn out with the gas: lanes across the bright middle.
    float soot = smoothstep(0.49, 0.62, mid.b * 0.56 + fine.b * 0.30 + grain.b * 0.14 + (broad.b - 0.5) * 0.5);
    dust = (pow(gas, 0.62) * soot * (0.2 + 1.8 * fine.g) * 9.0 + shock * soot * 5.0) * vec3(0.60, 1.0, 1.5);
    light *= 1.0 - 0.88 * soot * smoothstep(0.001, 0.02, gas); // stars glow between the clouds, not in them
  }`;

/** Single clusters: blue ones born where gas was squeezed, pink clouds around the youngest, and old stars in the tails. */
function clusters({ count, positions, from, born }, share) {
  const bag = makeDots();
  const random = createRandom(4038);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const most = Math.round(count * share);
  for (let i = 0; i < most; i++) {
    const at = [0, 1, 2].map((k) => positions[i * 3 + k]);
    const luck = random();
    const far = Math.min(1, Math.hypot(...at) / 90); // in the crowded middle, single stars are lost in the glow
    if (born[i] > GAS_FROM && luck < 0.05) {
      const great = Math.min(9, (1 - random()) ** -0.6);
      const pink = random() < 0.2;
      bag.add(at, pink ? [1, 0.16, 0.30] : [0.36 + 0.2 * random(), 0.62, 1], (pink ? 0.2 : 0.085) * great ** 0.4, 0.34 * great ** 0.6);
    } else if (born[i] > 0.2 && random() < 0.25 + 0.75 * far) {
      bag.add(at, [[1, 0.78, 0.56], [0.66, 0.80, 1], [0.88, 0.76, 1]][from[i]], 0.12, 0.05 + 0.08 * far);
    }
  }
  // Bursts: where gas was squeezed, whole crowds of clusters were born at once. They follow the streams their gas is in.
  const seeds = new Map();
  const cellOf = (at) => at.map((x) => Math.floor(x / BURST)).join();
  for (let n = 0, i = 0; n < 260 && i < most; i++) {
    if (born[i] < 0.42 || random() > 0.006) continue;
    n += 1;
    const at = [0, 1, 2].map((k) => positions[i * 3 + k]);
    const seed = { at, wide: BURST * (0.25 + 0.75 * random() ** 2), rich: 0.3 + 0.7 * random() };
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
      const cell = cellOf([at[0] + dx * BURST, at[1] + dy * BURST, at[2] + dz * BURST]);
      seeds.set(cell, [...seeds.get(cell) ?? [], seed]);
    }
  }
  for (let i = 0; i < count; i++) {
    if (born[i] < GAS_FROM) continue;
    const at = [0, 1, 2].map((k) => positions[i * 3 + k]);
    for (const { at: middle, wide, rich } of seeds.get(cellOf(at)) ?? []) {
      const near = 1 - Math.hypot(...at.map((x, k) => x - middle[k])) / wide;
      if (near <= 0 || random() > near * rich * 3 * share) continue;
      for (let n = 0; n < 3; n++) {
        const great = Math.min(10, (1 - random()) ** -0.6);
        const pink = random() < 0.09;
        bag.add(at.map((x) => x + bell() * 0.4), pink ? [1, 0.10, 0.24] : [0.12 + 0.2 * random(), 0.42, 1], (pink ? 0.26 : 0.07) * great ** 0.4, (pink ? 0.16 : 0.26) * great ** 0.55);
      }
    }
  }
  return bag;
}

export async function create(ctx, place) {
  const { work, settings } = ctx;
  const quality = settings.get('quality');
  const response = await fetch(new URL('../../../assets/imagined/tempest.bin', import.meta.url));
  if (!response.ok) throw new Error(`tempest.bin: HTTP ${response.status}`);
  const swarm = readSwarm(await response.arrayBuffer());
  const { from, born } = swarm;
  const [wide, near] = CELLS[quality] ?? CELLS.medium;
  const cloud = async (box, cell) => {
    const full = FULL.map((x) => x * cell ** 3);
    return makeTexture(await run(work, 'tempest', (function* () {
      const field = yield* splat({ ...box, cell }, { ...swarm, channel: (i) => (born[i] > GAS_FROM ? [from[i], 3] : 3) });
      return yield* pack(field, full);
    })()));
  };
  const all = await cloud(BLOCK, wide);
  const heart = await cloud(HEART, near);
  const bag = clusters(swarm, { low: 0.35, medium: 0.7, high: 1 }[quality] ?? 0.7);
  jets(bag);

  const scene = await createIsland(ctx, place, {
    unitLy: 1000,
    axes: TEMPEST_AXES,
    block: BLOCK,
    glsl: GLSL,
    veil: VEIL,
    uniforms: { uAll: { value: all }, uHeart: { value: heart } },
    balls: [
      { size: 1.0, light: 0.8, color: [1, 0.82, 0.62] },
      { size: 5, light: 0.03, color: [1, 0.72, 0.44] },
    ],
    dots: bag.dots,
    exposure: 1,
  });
  return { ...scene, dispose() { scene.dispose(); all.dispose(); heart.dispose(); } };
}

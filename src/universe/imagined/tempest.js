// The Tempest: three galaxies tearing each other apart. Imagined, but the way their stars were thrown about
// comes from a small simulation (tools/imagined/tear-galaxies.mjs): two of them have just become one, and the
// third is being torn as it swings past. Where the gas of two galaxies meets, it is shocked and glows red.

import { createRandom } from './random.js';
import { createIsland, makeDots } from '../island.js';
import { jets } from './jets.js';
import { makeTexture, pack, run, splat } from './splat.js';
import { readSwarm } from './swarm.js';
import { TEMPEST_AXES } from './views.js';

// Everything in thousands of light-years, from where the two hearts have met.
const BLOCK = { min: [-385, -135, -215], size: [660, 460, 320] };
const HEART = { min: [-80, -70, -55], size: [160, 170, 110] }; // where the fight is, in finer cells
const CELLS = { low: [4, 1.8], medium: [3, 1.3], high: [2.3, 1] };
const FULL = [16, 16, 16, 40]; // particles in a cell of one unit: gas of each galaxy, and all stars
const BURST = 7; // the widest crowd of newborn clusters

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
    return exp(-r * r * 3.2) * sqrt(a * b);
  }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    vec4 c = swarm(p);
    if (c.w < 2e-6) return;
    vec4 broad = lumps(TURN_A * p * 0.0173 + 0.2, blur * 0.0173);
    vec3 q = p + (broad.rgb - 0.5) * 16.0;
    vec4 mid = lumps(TURN_B * q * 0.047, blur * 0.047);
    vec4 fine = lumps(TURN_A * (q + (mid.rgb - 0.5) * 5.0) * 0.139 + 0.4, blur * 0.139);
    vec4 grain = lumps(TURN_B * (q + (fine.rgb - 0.5) * 2.2) * 0.43 + 0.7, blur * 0.43);
    vec4 stars = c;
    c = swarm(p + (mid.rgb - 0.5) * 3.0 + (fine.rgb - 0.5) * 1.6); // the gas is torn finer than the stars
    float gas = c.x + c.y + c.z;
    float m = smoothstep(0.42, 0.95, mid.a), f = smoothstep(0.42, 0.95, fine.a), g = smoothstep(0.42, 0.95, grain.a);
    float thread = (0.15 + 1.3 * smoothstep(0.40, 0.66, mid.b)) * (0.10 + 1.7 * f) * (0.25 + 1.4 * g);

    // Around the hearts the dust has settled into two warped rings that cross each other, one from each galaxy, as in
    // Centaurus A. From any side they are dark bands across the glow, and there is no loose dust to make holes in it.
    float core = smoothstep(80.0, 45.0, length(p)), arcs = 0.0;
    if (core > 0.0) {
      vec3 bent = p + (broad.rgb - 0.5) * 13.0 + (mid.rgb - 0.5) * 3.0;
      for (int i = 0; i < 2; i++) {
        vec3 q = i == 0 ? vec3(bent.x, 0.866 * bent.y + 0.5 * bent.z, 0.866 * bent.z - 0.5 * bent.y) : vec3(0.643 * bent.x - 0.766 * bent.z, bent.y, 0.643 * bent.z + 0.766 * bent.x);
        float rho = length(q.xy), turn = atan(q.y, q.x);
        float off = (q.z - 0.16 * rho * sin(turn + 0.045 * rho + float(i) * 2.0)) / (1.1 + 0.045 * rho);
        float ring = i == 0 ? smoothstep(4.0, 9.0, rho) * smoothstep(48.0, 26.0, rho) : smoothstep(12.0, 18.0, rho) * smoothstep(62.0, 38.0, rho);
        arcs += exp(-off * off) * ring * (0.30 + 1.0 * f + 0.5 * m);
      }
      arcs = min(arcs, 1.3);
    }

    // Old stars: gold where they crowd. Each galaxy keeps its own color in its tail: one was old, one young, one in between.
    float crowd = pow(stars.w, 0.95) / (1.0 + 0.9 * sqrt(stars.w)); // the eye is not blinded by the middle
    vec3 kin = (stars.x * vec3(1.0, 0.74, 0.52) + stars.y * vec3(0.42, 0.62, 1.0) + stars.z * vec3(0.62, 0.42, 1.0) + vec3(1.0, 0.64, 0.42) * 1e-5) / (stars.x + stars.y + stars.z + 1e-5);
    vec3 old = mix(kin, vec3(1.0, 0.62, 0.28), smoothstep(0.01, 0.10, stars.w));
    crowd *= smoothstep(5e-5, 6e-3, stars.w); // where only a few are left, they are single dots and no haze
    // In the tails the stars are few enough to be told apart, so there they are dots, and this is only the shimmer between them.
    float thin = smoothstep(0.05, 0.004, stars.w);
    crowd *= mix(1.0, 0.22 + 0.75 * smoothstep(0.38, 0.66, broad.b * 0.35 + mid.b * 0.35 + fine.b * 0.3), core);
    light += old * crowd * mix(0.03 + 0.19 * f * (0.4 + mid.b * 1.2) + 0.10 * g, (0.012 + 0.22 * f * (0.3 + g) + 0.10 * smoothstep(0.45, 0.7, mid.b)) * 0.75, thin);

    // Young stars, along the threads of the gas, and in bursts where it is squeezed hardest.
    float young = pow(gas, 0.66) / (1.0 + 9.0 * sqrt(gas));
    float burst = smoothstep(0.52, 0.72, broad.r * 0.65 + mid.r * 0.35);
    light += vec3(0.13, 0.36, 1.0) * young * thread * (0.12 + 1.8 * burst) * 0.95;

    // Walls of shocked gas.
    float bend = (mid.g - 0.5) * 1.4 + (fine.g - 0.5) * 0.7;
    float hit = wall(c.x, c.y, bend) + wall(c.y, c.z, bend) + wall(c.z, c.x, bend);
    float shock = sqrt(hit) * smoothstep(0.0006, 0.006, hit) * mix(0.30, 1.0, smoothstep(0.25, 0.03, stars.w));
    light += mix(vec3(1.0, 0.035, 0.07), vec3(1.0, 0.22, 0.10), f * g) * shock * thread * (0.35 + thread) * 30.0;

    // Dust, torn out with the gas: lanes across the bright middle.
    float lane = max(smoothstep(0.48, 1.12, broad.a + (fine.b - 0.5) * 0.45 + (mid.b - 0.5) * 0.25), 0.20 * smoothstep(0.50, 0.95, mid.a) * smoothstep(0.10, 0.01, stars.w)) * (0.25 + 1.1 * f + 0.4 * g);
    lane *= (1.0 - core) * mix(0.42, 1.0, smoothstep(0.004, 0.05, stars.w)); // thinner in the tails, or it would look like holes
    float soot = min(lane, 1.0) * smoothstep(0.003, 0.05, gas) * smoothstep(1.0, 9.0, length(p));
    dust = pow(gas, 0.62) * soot * 9.0 * vec3(0.60, 1.0, 1.5);
    dust += arcs * core * 0.75 * vec3(0.55, 1.0, 1.6);
    light *= 1.0 - max(0.62 * soot, 0.85 * min(arcs, 1.0) * core); // stars glow between the clouds, not in them
  }`;

/** Single clusters: blue ones born where gas was squeezed, pink clouds around the youngest, and old stars in the tails. */
function clusters({ count, positions, from, gas }, share) {
  const bag = makeDots();
  const random = createRandom(4038);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const most = Math.round(count * share);
  for (let i = 0; i < most; i++) {
    const at = [0, 1, 2].map((k) => positions[i * 3 + k]);
    const luck = random();
    const far = Math.min(1, Math.hypot(...at) / 90); // in the crowded middle, single stars are lost in the glow
    if (gas[i] && luck < 0.06) {
      const great = Math.min(9, (1 - random()) ** -0.6);
      const pink = random() < 0.05 + 0.15 * far;
      bag.add(at, pink ? [1, 0.16, 0.30] : [0.36 + 0.2 * random(), 0.62, 1], (pink ? 0.2 : 0.085) * great ** 0.4, (0.10 + 0.26 * far) * great ** 0.6, !pink);
    } else if (random() < 0.25 + 0.75 * far) {
      const great = Math.min(26, (1 - random()) ** -0.62);
      const heat = random();
      bag.add(at, [[1, 0.62 + 0.24 * heat, 0.34 + 0.32 * heat], [0.46 + 0.3 * heat, 0.70 + 0.12 * heat, 1], [0.92, 0.66 + 0.16 * heat, 1]][from[i]], 0.12, (0.012 + 0.18 * far) * great, true);
    }
  }
  // Bursts: where gas was squeezed, whole crowds of clusters were born at once. They follow the streams their gas is in.
  const seeds = new Map();
  const cellOf = (at) => at.map((x) => Math.floor(x / BURST)).join();
  for (let n = 0, i = 0; n < 260 && i < most; i++) {
    if (!gas[i] || random() > 0.006) continue;
    n += 1;
    const at = [0, 1, 2].map((k) => positions[i * 3 + k]);
    const seed = { at, wide: BURST * (0.25 + 0.75 * random() ** 2), rich: 0.3 + 0.7 * random() };
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
      const cell = cellOf([at[0] + dx * BURST, at[1] + dy * BURST, at[2] + dz * BURST]);
      seeds.set(cell, [...seeds.get(cell) ?? [], seed]);
    }
  }
  for (let i = 0; i < count; i++) {
    if (!gas[i]) continue;
    const at = [0, 1, 2].map((k) => positions[i * 3 + k]);
    for (const { at: middle, wide, rich } of seeds.get(cellOf(at)) ?? []) {
      const near = 1 - Math.hypot(...at.map((x, k) => x - middle[k])) / wide;
      if (near <= 0 || random() > near * rich * 3 * share) continue;
      for (let n = 0; n < 3; n++) {
        const great = Math.min(10, (1 - random()) ** -0.6);
        const pink = random() < 0.05;
        bag.add(at.map((x) => x + bell() * 0.4), pink ? [1, 0.10, 0.24] : [0.12 + 0.2 * random(), 0.42, 1], (pink ? 0.26 : 0.07) * great ** 0.4, (pink ? 0.16 : 0.26) * great ** 0.55, !pink);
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
  const { from, gas } = swarm;
  const [wide, near] = CELLS[quality] ?? CELLS.medium;
  const cloud = async (box, cell) => {
    const full = FULL.map((x) => x * cell ** 3);
    return makeTexture(await run(work, 'tempest', (function* () {
      const field = yield* splat({ ...box, cell }, { ...swarm, channel: (i) => (gas[i] ? [from[i], 3] : 3) }, { widest: 11, smooth: 3 });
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
      { size: 1.2, light: 2.6, color: [1, 0.84, 0.62] },
      { size: 5, light: 2.0, color: [1, 0.70, 0.40] },
      { size: 17, light: 0.15, color: [1, 0.56, 0.28] },
      { size: 3.2, light: 1.1, color: [1, 0.74, 0.46], at: swarm.third },
    ],
    dots: bag.dots,
    // The eye gets used to the light inside it, and most of all beside the two black holes.
    exposure: ({ eye }) => { const far = Math.hypot(...eye); return (0.003 + 0.357 * Math.min(1, far / 25) ** 1.1) + 0.64 * Math.min(1, far / 260) ** 1.5; },
  });
  return { ...scene, dispose() { scene.dispose(); all.dispose(); heart.dispose(); } };
}

// The Pale Drifter: a jellyfish galaxy, larger and more even than any that is known. Imagined.
// It falls through the hot gas of a galaxy cluster along Z, and that gas blows its own out behind it.
// The bell is thin veils of stars, drawn exactly where the ray meets them. New stars are born all along its tentacles.

import { createRandom } from './random.js';
import { createIsland, makeDots } from '../island.js';
import { makeTexture, pack, run, splat } from './splat.js';
import { BELL, strands } from './strands.js';
import { DRIFTER_AXES } from './views.js';

const BLOCK = { min: [-170, -170, -425], size: [340, 340, 790] };
const CELLS = { low: 4.6, medium: 3.4, high: 2.7 };
const HEART = [0, 0, BELL.middle + 42];
const REVEAL = { from: 9, to: 2.9 }; // radii: the bell comes out of the dark first, then the tentacles, from the top down

const vec3 = (v) => `vec3(${v.map((x) => x.toFixed(3)).join(', ')})`;

// `veil(eye, ray, middle, size, from)`: one thin veil, part of an egg, from its top down to \`from\` (1 is the top, 0 its widest place)
const SHEETS = `
  vec3 sheets(vec3 eye, vec3 ray, out float far) {
    vec3 sum = vec3(0.0);
    float weight = 1e-6;
    far = 0.0;
    for (int i = 0; i < 5; i++) {
      // The skin of the bell, three layers beneath it, and the lining around the heart
      vec3 S = i == 0 ? vec3(110.0, 110.0, 104.0) : i == 1 ? vec3(106.0, 106.0, 92.0) : i == 2 ? vec3(97.0, 97.0, 76.0) : i == 3 ? vec3(80.0, 80.0, 57.0) : vec3(46.0, 46.0, 40.0);
      float middle = ${BELL.middle.toFixed(1)} + (i == 0 ? 0.0 : i == 1 ? 1.0 : i == 2 ? 6.0 : i == 3 ? 14.0 : 26.0);
      float low = i < 2 ? -0.17 : i == 2 ? 0.06 : i == 3 ? 0.16 : -0.25;
      vec3 o = (eye - vec3(0.0, 0.0, middle)) / S, d = ray / S;
      float dd = dot(d, d), b = dot(o, d) / dd, left = b * b - (dot(o, o) - 1.0) / dd;
      if (left <= 0.0) continue;
      left = sqrt(left);
      for (int k = 0; k < 2; k++) {
        float t = -b + (k == 0 ? -left : left);
        if (t <= 0.0) continue;
        vec3 q = o + d * t;
        if (q.z < low - (i < 2 ? 0.2 : 0.9)) continue;
        float round_ = length(q.xy), turn = atan(q.y, q.x);
        vec2 way = q.xy / max(round_, 1e-3);
        // Everything on it runs from the top to the rim: folds, and fine canals that fork on their way.
        float seed = float(i) * 0.37;
        vec4 fold = lumps(vec3(way * 0.36, q.z * 0.10 + seed), 0.0);
        vec4 vein = lumps(vec3(way * (1.05 + 0.2 * round_), q.z * 0.16 + seed * 2.1), 0.0);
        vec4 mist = lumps(q * 0.31 + seed, 0.0);
        vec4 star = lumps(q * 2.3 + seed, 0.0);
        // The rim hangs in even lappets, a little torn.
        float lappet = pow(abs(sin(turn * 13.0 + fold.r * 0.8)), 0.6);
        float edge = low + (i < 2 ? 0.10 * (1.0 - lappet) : 1.5 * (vein.b - 0.5) + 0.8 * (fold.b - 0.5)) + 0.05 * (vein.b - 0.5);
        float soft = i < 2 ? 1.0 : 9.0;
        float cover = smoothstep(edge - 0.015 * soft, edge + 0.035 * soft, q.z);
        if (cover <= 0.0) continue;
        float canal = smoothstep(0.52, 0.95, vein.a) * smoothstep(0.05, 0.35, round_);
        float ray_ = exp(-pow(sin(turn * 13.0 + (fold.r - 0.5) * 1.2) / 0.10, 2.0)) * smoothstep(0.12, 0.5, round_);
        float slope = abs(dot(normalize(q / S), ray));
        float thick = i == 0 ? 0.30 + 0.35 * fold.b + 0.5 * canal : i == 1 ? 0.18 + 0.9 * canal + 1.0 * ray_ : i == 2 ? 0.10 + 1.3 * canal * mist.b + 0.4 * ray_ : i == 3 ? 0.9 * smoothstep(0.35, 0.7, mist.b) * (0.3 + canal) : 0.5 * mist.b + 0.5 * canal;
        thick *= 0.75 + 0.5 * star.b;
        if (i < 2) thick += 1.1 * exp(-pow((q.z - edge) / 0.030, 2.0)); // the rim itself glows
        float light = thick * cover / sqrt(slope * slope + 0.004) * smoothstep(0.0, 9.0, t);
        vec3 tint = mix(vec3(0.62, 0.80, 1.0), vec3(0.92, 0.90, 1.0), smoothstep(0.3, 1.0, q.z)); // moonlight, paler toward the top
        tint = mix(tint, vec3(0.78, 0.66, 1.0), 0.45 * smoothstep(0.45, 0.7, mist.r));
        sum += (i == 4 ? vec3(1.0, 0.84, 0.74) : tint) * light;
        weight += light;
        far += light * t;
      }
    }
    far /= weight;
    return sum * 0.030;
  }`;

const MATTER = `
  uniform sampler3D uStrands;
  uniform float uReveal;
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    vec2 c = textureLod(uStrands, (p - ${vec3(BLOCK.min)}) / ${vec3(BLOCK.size)}, 0.0).rg;
    // A ring of light around the heart, with four brighter bows
    vec3 h = p - ${vec3([0, 0, BELL.middle + 36])};
    float r = length(h.xy), ring = exp(-pow(length(vec2(r - 36.0 - 3.0 * cos(4.0 * atan(h.y, h.x)), h.z * 1.5)) / 7.0, 2.0));
    if (c.r + c.g < 0.004 && ring < 0.01) return;
    c *= c; c *= c;
    // Fine threads that run along the strands
    vec4 broad = lumps(vec3(p.xy * 0.030, p.z * 0.006) + 0.2, blur * 0.03);
    vec3 q = vec3(p.xy + (broad.rg - 0.5) * 9.0, p.z);
    vec4 mid = lumps(vec3(q.xy * 0.10, q.z * 0.016), blur * 0.10);
    vec4 fine = lumps(vec3(q.yx * 0.31 + mid.rg * 0.2, q.z * 0.045 + 0.4), blur * 0.31);
    float a = smoothstep(0.40, 0.92, mid.a), b = smoothstep(0.40, 0.95, fine.a);
    float thread = (0.06 + 2.4 * a * a) * (0.14 + 2.0 * b * b);
    float down = clamp((${BELL.middle.toFixed(1)} - p.z) / 690.0, 0.0, 1.0);
    float shown = smoothstep(down - 0.02, down + 0.30, uReveal * 1.32);
    float knot = smoothstep(0.42, 0.78, lumps(vec3(p.xy * 0.055, p.z * 0.034) + 0.6, 0.0).b * 0.7 + fine.b * 0.3);
    float strand = c.r * 12.0, arm = c.g * 12.0;
    strand = strand * strand / (0.004 + strand * strand) * sqrt(strand);
    arm = arm * arm / (0.006 + arm * arm) * sqrt(arm);
    vec3 cool = mix(vec3(0.40, 0.66, 1.0), vec3(0.62, 0.56, 1.0), smoothstep(0.2, 0.9, down));
    light += cool * strand * thread * (0.45 + 1.5 * knot) * 0.10;
    light += vec3(1.0, 0.42, 0.62) * strand * thread * thread * knot * 0.05; // gas that glows around the newest stars
    light += vec3(0.80, 0.82, 1.0) * arm * thread * 0.034;
    light *= shown;
    light += vec3(0.86, 0.82, 1.0) * ring * (0.45 + 0.55 * cos(4.0 * atan(h.y, h.x))) * smoothstep(0.35, 0.75, lumps(h * 0.045, blur * 0.045).b) * (0.1 + thread) * 0.012;
  }`;

/** Particles along every strand, for the texture. */
function swarmOf(all, random, bell) {
  const positions = [];
  const arms = [];
  for (const { points, width, arm } of all) {
    for (let i = 0; i < points.length - 1; i++) {
      const [x, y, z, deep] = points[i];
      const wide = width * (1.15 - 0.55 * deep);
      const many = Math.max(arm ? 0 : 2, Math.round((arm ? 6 : 8) * (1 - 0.8 * deep) * Math.min(1, (points.length - i) / 14) * (arm ? Math.min(1, (i + 1) / 22) : 1)));
      for (let n = 0; n < many; n++) {
        const t = random();
        positions.push(...[x, y, z].map((v, k) => v + (points[i + 1][k] - v) * t + bell() * wide * (k === 2 ? 0.3 : 1)));
        arms.push(arm ? 1 : 0);
      }
    }
  }
  return { count: arms.length, positions, channel: (i) => arms[i] };
}

/** Fine threads of gas wound around each strand: what makes a tentacle look like silk and not like a string. */
function silk(bag, all, random, bell, share) {
  for (const { points, width, arm, young } of all) {
    const many = Math.max(1, Math.round((arm ? 1 : 1.4 + 2.2 * young) * share));
    for (let n = 0; n < many; n++) {
      const phase = 6.283 * random(), turns = (0.05 + 0.10 * random()) * (random() < 0.5 ? 1 : -1), rich = 0.12 + 1.0 * random() ** 3;
      const from = Math.floor(points.length * 0.35 * random() ** 2), to = Math.floor(points.length * (0.55 + 0.45 * random()));
      const fine = 0.24 + 0.34 * random();
      let clot = 1;
      for (let i = from; i < to - 1; i++) {
        const [a, b] = [points[i], points[i + 1]];
        const steps = Math.ceil(3 / (fine * 2.3));
        for (let k = 0; k < steps; k++) {
          const t = k / steps, along = i + t;
          const wide = width * (0.9 + 0.7 * Math.sin(along * 0.11 + phase)) * (1 + 0.5 * a[3]);
          clot = Math.max(0.02, clot + (random() - 0.5) * 0.5 + (0.9 - clot) * 0.03);
          const fade = Math.min(1, (along - from) / 10) * Math.min(1, (to - along) / 22);
          const at = [0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * t);
          bag.add([at[0] + wide * Math.cos(along * turns + phase), at[1] + wide * Math.sin(along * turns + phase), at[2]],
            [0.52 + 0.22 * a[3], 0.74 - 0.10 * a[3], 1], fine, (0.075 * rich * clot * fade * (arm ? 0.6 : 1)) / share ** 0.5);
        }
      }
    }
  }
}

/** Newborn clusters: beads along the strands, blue, some still in a pink cloud. And the older stars of the bell. */
function newborn(all, random, bell, share) {
  const bag = makeDots();
  for (const { points, width, arm, young } of all) {
    let next = 0;
    for (let i = 2; i < points.length - 1; i++) {
      const [x, y, z, deep] = points[i];
      const fade = Math.min(1, (points.length - i) / 20) * Math.min(1, i / 8);
      const each = (arm ? 1.2 : 2.6) * share * (0.4 + young);
      for (let n = random() < each % 1 ? -1 : 0; n < Math.floor(each); n++) {
        const at = [x, y, z].map((v, k) => v + bell() * width * (k === 2 ? 1 : 0.55));
        const great = Math.min(9, (1 - random()) ** -0.6);
        bag.add(at, [0.50 + 0.3 * random(), 0.74, 1], 0.085 * great ** 0.35, 0.22 * fade * great ** 0.6, true);
      }
      // Now and then a knot: a crowd of them, with a bright head toward the bell and a tail behind.
      next -= 1;
      if (arm || next > 0 || i < 10) continue;
      next = 9 + 26 * random();
      const rich = 0.4 + random() ** 2;
      const pink = random() < 0.4;
      bag.add([x, y, z], pink ? [1, 0.40, 0.62] : [0.55, 0.78, 1], 0.8 * rich + 0.4, 0.07 * fade);
      for (let n = 0; n < 34 * rich * share; n++) {
        const back = (random() ** 2) * 9 * rich;
        const at = [x + bell() * 0.5, y + bell() * 0.5, z - back + bell() * 0.4];
        bag.add(at, random() < 0.12 ? [1, 0.36, 0.58] : [0.56 + 0.3 * random(), 0.80, 1], 0.09, 0.9 * fade * (1 - back / 12) * (0.3 + random()) * (1 - 0.4 * deep), true);
      }
    }
  }
  silk(bag, all, random, bell, share);
  // The veils are made of stars, so up close they break up into clusters.
  for (let i = 0; i < 15000 * share; i++) {
    const [wide, high, lift, low] = [[110, 104, 0, -0.1], [106, 92, 1, -0.1], [97, 76, 6, 0.15], [80, 57, 14, 0.25], [46, 40, 26, 0]][Math.floor(random() * 5)];
    const z = low + (1 - low) * random();
    const rib = random() < 0.4 ? (Math.floor(random() * 26) / 26) * 2 * Math.PI + bell() * 0.02 : 2 * Math.PI * random();
    const flat = Math.sqrt(1 - z * z);
    bag.add([wide * flat * Math.cos(rib) + bell(), wide * flat * Math.sin(rib) + bell(), BELL.middle + lift + high * z + bell()], [0.80, 0.90, 1], 0.075, 0.07 + 0.45 * random() ** 6, true);
  }
  // Old star clusters in and around the bell, faint and pale.
  for (let i = 0; i < 3800 * share; i++) {
    const z = 2 * random() - 1;
    const angle = 2 * Math.PI * random();
    const r = 130 * random() ** 0.8;
    const flat = Math.sqrt(1 - z * z);
    bag.add([r * flat * Math.cos(angle), r * flat * Math.sin(angle), HEART[2] - 20 + r * z * 0.85], [1, 0.90, 0.84], 0.07, 0.10 + 0.5 * random() ** 4, true);
  }
  return bag.dots;
}

export async function create(ctx, place) {
  const quality = ctx.settings.get('quality');
  const random = createRandom(1001);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const all = strands();
  const cell = CELLS[quality] ?? CELLS.medium;
  const cloud = makeTexture(await run(ctx.work, 'drifter', (function* () {
    const field = yield* splat({ ...BLOCK, cell }, swarmOf(all, random, bell), { channels: 2, widest: 2.6, narrowest: 1.3 });
    return yield* pack(field, [12 * cell ** 3, 12 * cell ** 3]);
  })()));
  const scene = await createIsland(ctx, place, {
    unitLy: 1000,
    axes: DRIFTER_AXES,
    block: BLOCK,
    glsl: MATTER,
    sheets: SHEETS,
    uniforms: { uStrands: { value: cloud }, uReveal: { value: 1 } },
    balls: [
      { at: HEART, size: 4, squash: [1, 1, 1.2], color: [1, 0.86, 0.74], light: 0.8 },
      { at: HEART, size: 17, squash: [1, 1, 1.3], color: [0.96, 0.84, 0.90], light: 0.13 },
      { at: [0, 0, BELL.middle + 20], size: 85, squash: [1, 1, 1.2], color: [0.55, 0.66, 1.0], light: 0.016 },
    ],
    dots: newborn(all, random, bell, { low: 0.45, medium: 0.8, high: 1 }[quality] ?? 0.8),
    exposure: ({ radii }) => 1 + 0.45 * Math.min(1, radii / 2.4), // it is faint, and the eye gets used to the dark around it
  });
  const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  return {
    ...scene,
    update(state) {
      scene.uniforms.uReveal.value = smooth((Math.log(REVEAL.from) - Math.log(state.radii)) / Math.log(REVEAL.from / REVEAL.to));
      scene.update(state);
    },
    dispose() { scene.dispose(); cloud.dispose(); },
  };
}

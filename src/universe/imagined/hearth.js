// The Hearth: an old giant without arms, dust or young stars, wrapped in shells. Imagined, but built as real ones are.
// When a small galaxy falls into a large one, its stars swing back and forth through the middle.
// They are slowest where they turn around, so they pile up there, in one thin shell after another,
// in turn on either side. Many galaxies have fallen in here, most of them along the same line (Z).

import * as THREE from 'three';
import { createRandom } from './random.js';
import { createIsland, makeDots } from '../island.js';
import { HEARTH_AXES } from './views.js';

const SHELLS = { low: 26, medium: 36, high: 44 };
const REVEAL = { from: 9, to: 2.7 }; // radii: from far away only the globe shows, and the shells come out one by one as the eye gets used to it

/** From the smallest to the largest. Each is part of an egg around `axis`, `angle` radians wide each way. `bend` moves its middle and draws it out. */
export function shells(count) {
  const random = createRandom(474);
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const radius = 26 * (300 / 26) ** (t ** 0.92) * (0.97 + 0.06 * random());
    const side = i % 2 ? 1 : -1;
    // One in five came from another direction.
    const stray = random() < 0.2;
    const lean = stray ? 0.5 + 0.9 * random() : 0.16 * random();
    const turn = 2 * Math.PI * random();
    const axis = [Math.sin(lean) * Math.cos(turn), Math.sin(lean) * Math.sin(turn), Math.cos(lean) * side];
    const strength = (stray ? 0.55 : 1) * (0.55 + 0.75 * random()) * (1 - 0.35 * t);
    return { radius, flat: 0.86 + 0.12 * random(), angle: (stray ? 0.35 : 0.95 - 0.5 * t) + 0.4 * random(), strength, axis, seed: random(),
      bend: [0.05 * (random() - 0.5), 0.05 * (random() - 0.5), -side * 0.06 * random(), 0.93 + 0.13 * random()] };
  });
}

const sheets = (count) => `
  uniform vec4 uShell[${count}], uShellAxis[${count}], uShellBend[${count}];
  uniform float uReveal;
  vec3 sheets(vec3 eye, vec3 ray, out float far) {
    vec3 sum = vec3(0.0);
    float weight = 1e-6;
    far = 0.0;
    for (int i = 0; i < ${count}; i++) {
      vec4 shell = uShell[i], axis = uShellAxis[i], bend = uShellBend[i];
      float shown = smoothstep(float(i) / ${count}.0, float(i) / ${count}.0 + 0.25, uReveal * 1.25);
      if (shown <= 0.0) continue;
      vec3 S = shell.x * vec3(bend.w, 1.0, shell.y);
      vec3 o = eye / S - bend.xyz, d = ray / S;
      float dd = dot(d, d), b = dot(o, d) / dd, left = b * b - (dot(o, o) - 1.0) / dd;
      if (left <= 0.0) continue;
      left = sqrt(left);
      for (int k = 0; k < 2; k++) {
        float t = -b + (k == 0 ? -left : left);
        if (t <= 0.0) continue;
        vec3 q = o + d * t;
        float along = dot(q, axis.xyz);
        if (along < shell.z - 0.35) continue;
        vec4 n = lumps(q * 0.23 + axis.w, 0.0), m = lumps(q.zxy * 0.71 + axis.w * 3.1, 0.0);
        // It thins out toward its rim, raggedly, and is never quite even.
        float cover = smoothstep(shell.z - 0.22, shell.z + 0.30, along + (n.b - 0.5) * 0.9 + (m.b - 0.5) * 0.3);
        if (cover <= 0.0) continue;
        float slope = abs(dot(normalize(q / S), ray));
        float light = shell.w * cover * shown * (0.55 + 0.9 * m.b) / sqrt(slope * slope + 0.0005) * smoothstep(0.0, shell.x * 0.06, t);
        float out_ = shell.x / 300.0;
        sum += mix(vec3(1.0, 0.66, 0.36), vec3(1.0, 0.36, 0.17), smoothstep(0.1, 0.9, out_)) * light;
        weight += light;
        far += light * t;
      }
    }
    far /= weight;
    return sum * 0.019;
  }`;

const MATTER = `
  /** Thin threads of old gas that never cooled enough to make stars. */
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    float r = length(p);
    if (r > 74.0) return;
    vec3 s = p / (12.0 + 0.55 * r); // drawn out, away from the middle
    vec4 broad = lumps(s * 0.33 + 0.2, blur * 0.02);
    vec4 mid = lumps(s.yzx * 0.9 + broad.rgb * 0.5, blur * 0.05);
    vec4 fine = lumps(s.zxy * 2.6 + mid.rgb * 0.35, blur * 0.13);
    float thread = smoothstep(0.62, 0.98, mid.a) * smoothstep(0.45, 0.95, fine.a);
    light = vec3(1.0, 0.20, 0.06) * thread * smoothstep(0.45, 0.65, broad.b) * exp(-r / 22.0) * smoothstep(74.0, 50.0, r) * 0.10;
  }`;

/** Tens of thousands of star clusters, and thin streams of stars that small galaxies left behind. */
function embers(share) {
  const bag = makeDots();
  const random = createRandom(4874);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const warm = (heat) => [1, 0.34 + 0.42 * heat, 0.10 + 0.40 * heat * heat];
  for (let i = 0; i < 26000 * share; i++) {
    const r = 30 / Math.sqrt((0.004 + 0.985 * random()) ** (-2 / 3) - 1);
    if (r > 330) continue;
    const z = 2 * random() - 1;
    const angle = 2 * Math.PI * random();
    const flat = Math.sqrt(1 - z * z);
    const great = Math.min(14, (1 - random()) ** -0.62);
    bag.add([r * flat * Math.cos(angle), r * flat * Math.sin(angle), r * z * 0.9], warm(random() ** 1.6), 0.09 * great ** 0.3, 0.42 * great ** 0.8, true);
  }
  for (let n = 0; n < 12; n++) stream(bag, random, bell, share);
  return bag.dots;
}

/** One small galaxy, drawn out along its path around the middle: a rosette, because the pull of a halo never closes an orbit. */
function stream(bag, random, bell, share) {
  const far = 95 + 190 * random();
  const angle = 2 * Math.PI * random();
  const z = 1.6 * random() - 0.8;
  const flat = Math.sqrt(1 - z * z);
  const out = [flat * Math.cos(angle), flat * Math.sin(angle), z];
  const other = [bell(), bell(), bell()];
  const along = other.reduce((sum, x, k) => sum + x * out[k], 0);
  const side = other.map((x, k) => x - along * out[k]);
  const size = Math.hypot(...side);
  const at = out.map((x) => x * far);
  const push = 0.46 + 0.42 * random();
  const speed = side.map((x) => (x / size) * push);
  const steps = 1500;
  const step = (far * 2.6 * (1.1 + random())) / steps;
  const body = 0.35 + 0.3 * random(); // where what is left of the galaxy itself is now
  const width = 1.1 + 1.9 * random() ** 2;
  const each = Math.max(1, Math.round(5 * share));
  for (let i = 0; i < steps; i++) {
    const r2 = at.reduce((sum, x) => sum + x * x, 0) + 90;
    for (let k = 0; k < 3; k++) { speed[k] -= (at[k] / r2) * step * 0.62; at[k] += speed[k] * step; }
    const t = Math.abs(i / steps - body) / (i / steps < body ? body : 1 - body);
    const faint = (1 - t) ** 2.2;
    for (let n = 0; n < each; n++) {
      const wide = width * (0.35 + 2.4 * t);
      bag.add(at.map((x) => x + bell() * wide * 0.8), [1, 0.56 - 0.16 * t, 0.30 - 0.12 * t], wide * (0.7 + 0.9 * random()), (0.0042 * faint * 5 * (0.4 + 1.2 * random())) / each);
      if (random() < 0.12) bag.add(at.map((x) => x + bell() * wide * 1.2), [1, 0.62, 0.34], 0.10, 0.30 * faint * random(), true);
    }
    if (Math.abs(i / steps - body) < 0.5 / steps) {
      bag.add(at, [1, 0.70, 0.42], 0.5, 1.6);
      bag.add(at, [1, 0.62, 0.34], 1.8, 0.35);
    }
  }
}

export async function create(ctx, place) {
  const quality = ctx.settings.get('quality');
  const all = shells(SHELLS[quality] ?? SHELLS.medium);
  const scene = await createIsland(ctx, place, {
    unitLy: 1000,
    axes: HEARTH_AXES,
    block: { min: [-75, -75, -75], size: [150, 150, 150] },
    seen: { min: [-420, -420, -420], size: [840, 840, 840] },
    glsl: MATTER,
    sheets: sheets(all.length),
    uniforms: {
      uShell: { value: all.map(({ radius, flat, angle, strength }) => new THREE.Vector4(radius, flat, Math.cos(angle), strength)) },
      uShellAxis: { value: all.map(({ axis: [x, y, z], seed }) => new THREE.Vector4(x, y, z, seed)) },
      uShellBend: { value: all.map(({ bend }) => new THREE.Vector4(...bend)) },
      uReveal: { value: 1 },
    },
    balls: [
      { size: 1.5, squash: [1, 1, 1.12], color: [1, 0.84, 0.60], light: 1.3 },
      { size: 11, squash: [1, 1.05, 1.16], color: [1, 0.70, 0.38], light: 0.8 },
      { size: 38, squash: [1, 1.06, 1.18], color: [1, 0.52, 0.23], light: 0.5 },
      { size: 90, squash: [1, 1.04, 1.12], color: [1, 0.33, 0.13], light: 0.10 },
    ],
    levels: { low: { rays: 0.14e6, steps: 24 }, medium: { rays: 0.4e6, steps: 32 }, high: { rays: 1.0e6, steps: 44 } },
    dots: embers({ low: 0.5, medium: 0.8, high: 1 }[quality] ?? 0.8),
    exposure: ({ radii }) => 0.55 + 0.45 * Math.min(1, radii / 0.8),
  });
  const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  return {
    ...scene,
    update(state) {
      scene.uniforms.uReveal.value = smooth((Math.log(REVEAL.from) - Math.log(state.radii)) / Math.log(REVEAL.from / REVEAL.to));
      scene.update(state);
    },
  };
}

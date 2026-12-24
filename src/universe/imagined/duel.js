// The Duel: the two black holes at the heart of the Tempest. Imagined, and in light-years this time.
//
// Each black hole is far too small to see: its own shadow is a thousandth of a light-year wide. What shows is what it
// does to the gas. A thick ring of dust hides it, lit from inside; its jets leave through the holes in the ring, and the
// light that escapes with them makes the thin gas above and below glow. Around both lies a wide disk with a hole swept
// clear in its middle, and two streams of gas fall across the gap, as ALMA has seen around young double stars.

import { createRandom } from '../../galaxy/nebulae/cloud-stars.js';
import { createIsland, makeDots } from '../island.js';
import { TEMPEST_AXES } from './views.js';

export const APART = 7.5; // light-years from the middle to each black hole
const BLOCK = { min: [-52, -52, -30], size: [104, 104, 60] };
const LEAN = [0.30, -0.22]; // how far each ring of dust is tipped, in radians
const GAP = 17; // the inner edge of the wide disk

const GLSL = `
  const mat3 TURN_A = mat3(0.32551, 0.76786, 0.55175, -0.47404, -0.37237, 0.79789, 0.81812, -0.52127, 0.24279);
  const mat3 TURN_B = mat3(-0.28940, 0.76594, -0.57410, -0.55765, 0.35256, 0.75148, 0.77799, 0.53762, 0.32510);
  /** Winds a pattern up, as gas closer in turns faster. */
  vec3 wound(vec3 q, float rho, float how) {
    float a = how * log(rho + 0.05), s = sin(a), c = cos(a);
    return vec3(c * q.x - s * q.y, s * q.x + c * q.y, q.z);
  }
  /** One black hole's ring of dust, and the glow above and below it. */
  void ring(vec3 q, float seed, float blur, inout vec3 light, inout vec3 dust) {
    float r = length(q), rho = length(q.xy), high = abs(q.z);
    if (r > 22.0) return;
    float slope = high / (rho + 0.02);
    if (r < 7.5) {
      vec3 w = wound(q, rho, 2.6);
      vec4 broad = lumps(TURN_A * w * 0.085 + seed, blur * 0.085);
      vec4 mid = lumps(TURN_B * (w + (broad.rgb - 0.5) * 1.1) * 0.23 + seed, blur * 0.23);
      vec4 fine = lumps(TURN_A * (w + (mid.rgb - 0.5) * 0.5) * 0.71 + seed, blur * 0.71);
      float bump = (mid.b - 0.5) * 0.9 + (fine.b - 0.5) * 0.45;
      // Its hole is a funnel: narrow in the middle, wide at the top.
      float inner = 0.55 + 1.15 * high + bump * 0.8, outer = 5.2 + bump * 3.4;
      float body = smoothstep(inner, inner + 0.35, rho) * smoothstep(outer, outer - 2.2, rho);
      float tall = 0.30 * rho * (1.0 + 1.2 * bump) + 0.12;
      body *= smoothstep(1.25, 0.65, high / tall);
      float clump = smoothstep(0.34, 0.62, mid.b * 0.6 + fine.b * 0.4);
      float gas = body * (0.10 + 1.5 * clump) * (0.35 + 1.0 * smoothstep(0.4, 0.95, fine.a));
      // Lit from the middle. Deep in the ring only the red gets through, and then nothing.
      float deep = max(rho - inner, 0.0) + 1.4 * max(0.75 - high / tall, 0.0) * smoothstep(0.7, 2.0, rho);
      vec3 through = exp(-deep * vec3(0.72, 1.45, 2.9)) * 5.0 / (0.25 + r * r);
      light += gas * through * vec3(1.0, 0.80, 0.62) * 2.4;
      light += gas * vec3(0.30, 0.055, 0.012) * 0.16; // its own warmth
      dust += gas * vec3(1.5, 2.1, 2.9);
    }
    // Thin gas in the two cones of light that get out: teal, as oxygen glows.
    float cone = smoothstep(1.05, 1.7, high / (rho + 0.25)) * smoothstep(22.0, 7.0, r) * smoothstep(0.4, 2.2, high);
    if (cone > 0.001) {
      vec4 a = lumps(TURN_B * q * vec3(1.0, 1.0, 0.55) * 0.060 + seed, blur * 0.060);
      vec4 b = lumps(TURN_A * (q * vec3(1.0, 1.0, 0.55) + (a.rgb - 0.5) * 3.0) * 0.17 + seed, blur * 0.17);
      vec4 c = lumps(TURN_B * (q * vec3(1.0, 1.0, 0.55) + (b.rgb - 0.5) * 1.2) * 0.50 + seed, blur * 0.50);
      float veil = smoothstep(0.40, 0.95, a.a) * (0.12 + 1.9 * smoothstep(0.42, 0.95, b.a)) * (0.25 + 1.4 * smoothstep(0.42, 0.95, c.a)) + 0.02;
      veil *= veil * 1.5 * (0.35 + 1.5 * smoothstep(2.4, 1.5, high / (rho + 0.25))); // the gas is brightest along the sides
      light += cone * veil * mix(vec3(0.22, 0.68, 0.80), vec3(0.95, 0.30, 0.34), smoothstep(0.46, 0.66, b.r) * 0.8) * 0.17 / (1.0 + 0.05 * r * r);
    }
  }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    ${LEAN.map((lean, i) => `{ vec3 q = p - vec3(${(i ? -APART : APART).toFixed(3)}, 0.0, 0.0);
      ring(vec3(q.x, ${Math.cos(lean).toFixed(5)} * q.y + ${Math.sin(lean).toFixed(5)} * q.z, ${Math.cos(lean).toFixed(5)} * q.z - ${Math.sin(lean).toFixed(5)} * q.y), ${(0.17 + 0.43 * i).toFixed(2)}, blur, light, dust); }`).join('\n    ')}

    // The wide disk, and the two streams that fall in from its edge.
    float rho = length(p.xy), high = abs(p.z);
    float thick = 0.5 + 0.055 * rho;
    if (rho > 50.0 || high > thick * 4.5) return;
    vec3 w = wound(p, rho, 2.3);
    vec4 broad = lumps(TURN_A * w * 0.021 + 0.3, blur * 0.021);
    vec4 mid = lumps(TURN_B * (w + (broad.rgb - 0.5) * 7.0) * 0.062, blur * 0.062);
    vec4 fine = lumps(TURN_A * (w + (mid.rgb - 0.5) * 2.4) * 0.19 + 0.6, blur * 0.19);
    vec4 grain = lumps(TURN_B * (w + (fine.rgb - 0.5) * 0.9) * 0.60 + 0.1, blur * 0.60);
    float bump = (broad.b - 0.5) + (mid.b - 0.5) * 0.6;
    float edge = ${GAP.toFixed(1)} + bump * 7.0;
    float disk = smoothstep(edge, edge + 2.2, rho) * smoothstep(50.0, 27.0, rho + bump * 12.0);
    // Two arms, one behind each black hole.
    float turn = atan(p.y, p.x);
    float lag = turn + 2.3 * log(max(rho, 4.0) / ${(APART + 3).toFixed(1)});
    float off = abs(sin(lag)) * rho * 0.40;
    float stream = exp(-off * off / (0.5 + 0.0035 * rho * rho)) * smoothstep(9.0, 12.0, rho) * (0.35 + 1.1 * smoothstep(0.42, 0.9, fine.a)) * smoothstep(edge + 7.0, edge - 1.0, rho);
    disk *= 0.45 + 0.95 * exp(-off * off / (5.0 + 0.05 * rho * rho));
    float z = p.z - (mid.r - 0.5) * thick * 1.6;
    float flat_ = exp(-z * z / (thick * thick * mix(0.8, 0.22, min(stream, 1.0))));
    float clump = smoothstep(0.36, 0.64, mid.b * 0.45 + fine.b * 0.35 + grain.b * 0.20);
    float thread = smoothstep(0.42, 0.95, mid.a) * 0.5 + smoothstep(0.42, 0.95, fine.a) * 0.6 + smoothstep(0.42, 0.95, grain.a) * 0.4;
    float gas = (disk * (0.02 + clump * clump * 1.2) + stream * 1.3) * flat_ * (0.08 + 1.5 * thread * thread);
    if (gas < 0.0005) return;
    float inside = max(rho - edge, 0.0);
    vec3 warm = exp(-inside * vec3(0.075, 0.125, 0.20)) * vec3(1.0, 0.58, 0.30);
    light += gas * warm * (0.055 + 0.9 * clump * thread * smoothstep(0.0, 0.6, z / thick * sign(p.z) + 0.5) * 0.16) * (1.0 + 2.6 * stream);
    light += gas * vec3(1.0, 0.08, 0.14) * smoothstep(0.52, 0.72, fine.r) * exp(-inside * 0.10) * 0.16; // glowing hydrogen at its edge
    dust += gas * (0.10 + 0.75 * clump) * vec3(0.55, 0.85, 1.25);
  }`;

const VEIL = `${GLSL}
  vec3 veil(vec3 from, vec3 to) {
    vec3 way = from - to, sum = vec3(0.0);
    float far = length(way);
    way /= far;
    float reach = min(far, 40.0), before = 0.0;
    for (int i = 1; i <= 16; i++) {
      float at = reach * pow(float(i) / 16.0, 1.6);
      vec3 light, dust;
      matter(to + way * mix(before, at, 0.5), 1.0, 0.4, light, dust);
      sum += dust * (at - before);
      before = at;
    }
    return exp(-sum);
  }`;

/** The jets close to where they start, and the crowd of old stars that both black holes brought with them. */
function lights(share) {
  const bag = makeDots();
  const random = createRandom(6240);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  LEAN.forEach((lean, i) => {
    const x = i ? -APART : APART;
    // Along its own axis at first; far out both go the same way, up the axis they circle.
    const put = (a, b, high) => {
      const bent = lean * Math.exp(-Math.abs(high) / 60);
      return [x + a, b * Math.cos(bent) - high * Math.sin(bent), high * Math.cos(bent) + b * Math.sin(bent)];
    };
    bag.add([x, 0, 0], [1, 0.90, 0.78], 0.10, 60);
    bag.add([x, 0, 0], [1, 0.72, 0.46], 0.5, 0.9);
    for (const side of [1, -1]) {
      let knot = 1;
      for (let high = 0.06; high < 210;) {
        const size = 0.022 + 0.0085 * high ** 0.8;
        const far = high / 210;
        knot += (random() - 0.5) * 0.7 + (1 - knot) * 0.07;
        const light = Math.max(0.08, knot) * (1 - far) ** 2 * (side * (i ? -1 : 1) > 0 ? 1 : 0.7);
        const color = [0.52 + 0.2 * far, 0.70 - 0.32 * far, 1];
        bag.add(put(0, 0, side * high), color, size, 0.24 * light);
        bag.add(put(0, 0, side * high), color, size * 4, 0.012 * light);
        // Three bright threads wind around it, as in the jet of M87.
        for (let k = 0; k < 3; k++) {
          const angle = (2 * Math.PI * k) / 3 + 5.2 * Math.log(high + 0.4) * side + i;
          const wide = size * 2.1 * (1 + 0.15 * Math.sin(high * 0.9 + k));
          bag.add(put(wide * Math.cos(angle), wide * Math.sin(angle), side * high), [0.62, 0.66, 1], size * 0.36, 0.34 * light);
        }
        high += size * 0.38;
      }
    }
  });
  for (let n = Math.round(9000 * share); n > 0; n--) {
    const far = 6 + 190 * random() ** 1.4;
    const z = 2 * random() - 1, turn = 2 * Math.PI * random(), flat = Math.sqrt(1 - z * z);
    const great = Math.min(12, (1 - random()) ** -0.55);
    const blue = random() < 0.12;
    bag.add([far * flat * Math.cos(turn) + bell(), far * flat * Math.sin(turn) + bell(), far * z * 0.8], blue ? [0.6, 0.78, 1] : [1, 0.70 + 0.14 * random(), 0.44 + 0.2 * random()], 0.018, 0.9 * great);
  }
  return bag;
}

export async function create(ctx, place) {
  const share = { low: 0.4, medium: 0.7, high: 1 }[ctx.settings.get('quality')] ?? 0.7;
  const scene = await createIsland(ctx, place, {
    unitLy: 1,
    axes: TEMPEST_AXES,
    block: BLOCK,
    glsl: GLSL,
    veil: VEIL,
    balls: [{ size: 26, light: 0.012, color: [1, 0.70, 0.42] }],
    dots: lights(share).dots,
    exposure: 1,
  });
  const { update } = scene;
  // It is not a galaxy, so nothing melts it in: it comes out of the glare of the Tempest's heart by itself.
  scene.update = (state) => {
    const far = Math.min(1, Math.max(0, (state.radii - 14) / 60));
    update({ ...state, share: state.share * (1 - far * far * (3 - 2 * far)) });
  };
  return scene;
}

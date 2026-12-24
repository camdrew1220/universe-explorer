// The Cathedral: a grand version of the title's, large enough to fly through. Two rows of
// dust pillars, nearly matched and never mirrored, stand on either side of an open aisle
// 100 light-years long. Everything answers to one light at the far end, and halfway a second
// cluster, high above, sends its light down through a gap. Imagined.

import { createCloud, levelAxes } from '../nebulae/cloud.js';
import { createRandom, heatColor, scatterStars } from '../nebulae/cloud-stars.js';
import { CATHEDRAL_DEGREES } from './views.js';

/** Units are light-years. The light, and the cluster above the crossing. */
const KEY = [0, 1.5, -53];
const HIGH = [-21, 40, -8];

/** Pillars as [x, z, radius, height of the top, lean in x, phase]. */
const PILLARS = [
  // The aisle: tall at the door, and each pair a little lower toward the light
  [-13.0, 43, 3.1, 43, 2.2, 0.3], [13.6, 41, 3.3, 45, -2.0, 2.1], [-11.9, 27, 2.7, 40, 2.4, 4.4], [12.2, 25, 2.9, 37, -2.6, 1.2],
  [-11.5, 11.5, 2.5, 33, 2.2, 5.6], [11.6, 9.5, 2.6, 36, -2.0, 3.3], [-12.2, -10.5, 2.6, 34, 2.6, 0.9], [12.4, -12.5, 2.4, 30, -2.4, 2.8],
  [-10.9, -25, 2.2, 26, 1.8, 0.4], [10.9, -27, 2.3, 28, -1.6, 2.2], [-9.6, -39, 1.8, 19, 1.2, 1.7], [9.8, -40.5, 1.9, 21.5, -1.2, 4.0],
  // Side aisles, seen through the gaps
  [-25, 35, 3.0, 33, 1.5, 1.9], [26, 33, 3.2, 30, -1.5, 5.1], [-24.5, 17, 2.8, 28, 1.5, 3.7], [25, 16, 2.7, 31, -1.5, 0.2],
  [-26.5, -3, 2.9, 25, 1.2, 2.4], [26.5, -3.5, 2.9, 24, -1.2, 4.9], [-23, -19, 2.6, 23, 1.2, 0.7], [23.5, -20, 2.5, 26, -1.2, 5.5], [-19, -36, 2.4, 17, 1, 3.1], [20, -36, 2.2, 15.5, -1, 1.4],
  // Slender fingers beside the great ones, worn to points
  [-8.0, 19, 0.75, 6, 0.6, 2.6], [8.2, 1.5, 0.8, 8.5, -0.5, 1.6], [-7.6, -17.5, 0.75, 9, 0.5, 3.0], [8.4, 33, 0.7, 5, -0.5, 4.2], [7.4, -33.5, 0.8, 9.5, -0.4, 0.8], [-8.2, 3.5, 0.6, 3.6, 0.4, 5.0],
  // Spires before the light, which break it into shafts
  [-6.4, -46, 1.2, 14, 1.0, 1.1], [5.6, -47.5, 1.1, 7.5, -0.8, 3.9], [-2.6, -49, 0.6, 1.5, 0.3, 0.6],
];

/** Newborn stars in and beside the pillars: x, y, z, strength, and 1 if blue. */
const YOUNG = [[-9.4, 9, 26, 0.6, 0], [9.6, 3, 24, 0.6, 0], [-8.8, 2, 10, 0.8, 0], [8.5, 15, 9, 0.8, 1], [-10, 24, 41, 0.5, 0], [9.0, 7, -13, 0.7, 1], [-9.4, 13, -11, 0.6, 1], [8.2, 4, -27, 0.8, 0], [-23, 12, 17, 0.8, 0], [23, 8, 15, 1.0, 1]];

const FIELD = `
  vec4 field(vec3 at) {
    // Space bends in slow, tall swirls, so nothing is a cylinder.
    vec3 tall = at * vec3(1.0, 0.55, 1.0);
    vec3 p = at + stir(tall * 0.011) * vec3(5.0, 6.0, 5.0) + stir(tall * 0.033 + 0.3) * vec3(3.4, 4.0, 3.4);
    float d = 1e3;
    for (int i = 0; i < ${PILLARS.length}; i++) {
      vec4 a = PA[i];
      vec2 b = PB[i];
      float h = clamp((p.y + 12.0) / (a.w + 12.0), 0.0, 1.0);
      vec2 middle = a.xy + vec2(b.x, -1.2) * h * h + 0.45 * a.z * vec2(sin(p.y * 0.21 + b.y), cos(p.y * 0.17 + b.y * 1.7));
      vec2 q = p.xz - middle;
      if (dot(q, q) > a.z * a.z * 16.0 + 60.0) continue;
      // Wide feet, a narrow waist, and a heavier head that shelters what is below it
      float great = smoothstep(1.2, 2.0, a.z);
      float r = a.z * (mix(1.8, 0.74, smoothstep(0.0, 0.62, h)) + 0.28 * great * exp(-pow((h - 0.88) / 0.08, 2.0)));
      r *= 1.0 - (1.0 - great) * 0.75 * smoothstep(0.35, 1.0, h);
      float turn = atan(q.y, q.x);
      r *= 1.0 + 0.13 * sin(turn * 3.0 + b.y + p.y * 0.15) + 0.09 * sin(turn * 8.0 - p.y * 0.17 + b.y * 2.0) + 0.08 * sin(p.y * 0.4 + b.y * 3.0);
      float side = length(q) - r, cap = p.y - a.w;
      float one = length(max(vec2(side + 0.6 * a.z, cap + 0.6 * a.z), 0.0)) - 0.6 * a.z + min(max(side, cap) + 0.6 * a.z, 0.0);
      d = smin(d, one, 3.0);
    }
    // A floor of cloud that climbs toward the pillars and leaves a valley down the middle
    float ground = -13.0 + 0.032 * p.x * p.x / (1.0 + 0.02 * abs(p.x)) + 2.2 * sin(p.z * 0.16 + 1.0) * smoothstep(3.0, 14.0, abs(p.x)) + 7.0 * (cloudy(at * 0.016 + 0.4) - 0.5);
    d = smin(d, (p.y - min(ground, 0.0)) * 0.8, 4.5);

    vec4 rough = noise(at * vec3(0.052, 0.024, 0.052) + 0.2), fine = noise(at * vec3(0.125, 0.055, 0.125) + 0.6);
    float worn = (rough.r - 0.42) * 2.6 + (fine.r - 0.42) * 1.9 + (fine.b - 0.5) * 2.4 + (fine.a - 0.6) * 2.4;
    float dust = clamp((worn * 0.8 - d) * 0.58 + 0.08, 0.0, 1.0);
    dust = max(dust, 0.09 * smoothstep(3.4, 0.0, d) * smoothstep(0.45, 0.85, fine.a * 0.6 + rough.a * 0.5));
    // Underneath, the cloud hangs in tatters. At the rim it thins into the dark.
    float rim = length((at.xz - vec2(0.0, -4.0)) / vec2(33.0, 54.0));
    float hang = -17.0 + 6.0 * rim * rim + 24.0 * (cloudy(at * vec3(0.024, 0.010, 0.024) + 0.7) - 0.45) + 3.6 * (rough.r - 0.4);
    float kept = smoothstep(-1.2, 3.2, at.y - hang) * smoothstep(1.24, 0.94, rim + 0.3 * (rough.b - 0.5));
    dust *= kept;
    // Each newborn star has blown a hollow around itself, open toward the aisle.
    for (int i = 0; i < ${YOUNG.length}; i++) {
      vec3 q = at - YOUNG[i], open = normalize(vec3(-1.3 * sign(YOUNG[i].x), 0.5 + 0.9 * sin(float(i) * 2.4), 0.8));
      float along = clamp(dot(q, open), 0.0, 7.0);
      vec3 off = (q - open * along) * vec3(1.0, 0.6 + 0.2 * sin(float(i) * 4.1), 1.0);
      dust *= smoothstep(-0.3, 1.1, length(off) - (0.75 + 0.42 * along) + 3.6 * (rough.r - 0.45) + 2.0 * (fine.r - 0.45));
    }
    // Haze fills the aisle, for the light to show itself in
    float haze = exp(-max(at.y + 9.0, 0.0) / 24.0) * smoothstep(1.1, 0.5, rim) * smoothstep(-16.0, -8.0, at.y) * (0.15 + 1.1 * smoothstep(0.40, 0.72, cloudy(at * vec3(0.02, 0.035, 0.012) + 0.1)));
    float veil = smoothstep(4.5, 0.4, d) * (1.0 - dust) * kept * smoothstep(0.35, 0.75, fine.a * 0.6 + rough.b * 0.5);
    return vec4(dust, haze * smoothstep(-0.5, 2.5, d), veil, 0.0);
  }`;

const GLSL = `
  const vec4 PA[${PILLARS.length}] = vec4[](${PILLARS.map(([x, z, r, top]) => `vec4(${[x, z, r, top].map((v) => v.toFixed(2)).join(', ')})`).join(', ')});
  const vec2 PB[${PILLARS.length}] = vec2[](${PILLARS.map(([, , , , lean, phase]) => `vec2(${lean.toFixed(2)}, ${phase.toFixed(2)})`).join(', ')});
  const vec3 YOUNG[${YOUNG.length}] = vec3[](${YOUNG.map(([x, y, z]) => `vec3(${[x, y, z].map((v) => v.toFixed(2)).join(', ')})`).join(', ')});`;
const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float away = distance(p, vec3(${KEY.join(', ')}));
    // Light on its way down the aisle, seen in the haze: warm near its source, blue where it has spread
    vec3 shaft = lightHere.rgb * mix(vec3(0.34, 0.62, 1.0), vec3(1.0, 0.74, 0.48), smoothstep(48.0, 12.0, away));
    vec3 c = gas.r * (shaft * (0.0030 + 0.0050 * smoothstep(34.0, 6.0, away)) + vec3(0.0004, 0.0011, 0.0023) * (0.4 + n.b));
    // Thin gas on the dust glows by itself where hard starlight reaches it
    c += gas.g * (vec3(0.16, 0.42, 0.62) * 0.0022 + lightHere.a * mix(vec3(0.95, 0.30, 0.22), vec3(1.0, 0.62, 0.34), smoothstep(40.0, 10.0, away)) * 0.022);
    return c;
  }`;
const LOOK = `
  const float WEAR = 0.5, GRAIN = 0.7;
  const vec3 DUST_DARK = vec3(0.46, 0.17, 0.12), DUST_PALE = vec3(1.0, 0.64, 0.40);
  const float SCATTER = 0.42, FORWARD = 0.35, RELIEF = 2.2;
  const vec3 SKIN = vec3(1.0, 0.56, 0.30);
  const vec3 AMBIENT = vec3(0.004, 0.009, 0.016);`;

export async function create(ctx, place) {
  const young = YOUNG.map(([x, y, z, power, blue]) => ({ at: [x, y, z], color: blue ? [0.70, 0.84, 1] : [1, 0.56, 0.46], power }));
  const pick = createRandom(29);
  return createCloud(ctx, place, {
    unitLy: 1, axes: levelAxes(CATHEDRAL_DEGREES),
    block: { min: [-36, -26, -60], size: [72, 76, 116], field: FIELD, rim: 0.04, fray: { at: [0, 25, -13], size: [42, 50, 72], from: 0.72, to: 1.12, sway: 0.8 } },
    halo: { at: [0, 12, -2], size: [36, 38, 58], light: 0.8, tint: [0.78, 0.62, 0.58], dust: 1, glow: [0.004, 0.010, 0.020], wisps: 1, before: 0.5 },
    detail: 1.45, soot: 0,
    glsl: GLSL, glow: GLOW, look: LOOK, dust: 2.4, streaks: [1, 0.6, 1],
    lights: [
      { at: KEY, color: [1, 0.76, 0.48], power: 1150, soft: 8, reach: 52, ionizing: 150 },
      { at: HIGH, color: [0.80, 0.86, 1.0], power: 2400, soft: 12, reach: 70, ionizing: 30, share: 0.8, shafts: 1.6 },
      { at: [52, 34, 66], color: [1, 0.60, 0.44], power: 1500, soft: 14, reach: 90, ionizing: 16, share: 0.7 },
      { at: [-34, -80, 40], color: [0.42, 0.52, 1], power: 1300, soft: 20, reach: 120, share: 0.4 }, // so its underside has a shape
      ...young.map(({ at, color, power }) => ({ at, color, power: power * 7, soft: 1.0, within: 11, share: 0.2, ionizing: power * 1.2 })),
    ],
    stars: [
      ...young.map(({ at, color, power }) => ({ at, color: color.map((x) => 0.4 + 0.6 * x), light: 2.6 * power, size: 1.9, spikes: 0.6 })),
      { at: KEY, color: [1, 0.86, 0.66], light: 26, size: 6, spikes: 1 },
      ...scatterStars(pick, 60, { at: [0, 2, -56], spread: [5, 3.4, 3], brightest: 7, heat: [0.4, 1], power: 2.5, size: 1.2 }),
      ...scatterStars(pick, 40, { at: HIGH, spread: 5, brightest: 5, heat: [0.8, 1], power: 3, size: 1.2 }),
      ...Array.from({ length: 500 }, () => {
        const light = pick() ** 7;
        return { at: [(pick() - 0.5) * 80, pick() * 70 - 18, (pick() - 0.5) * 125], color: heatColor(pick()), light: 0.2 + 2.4 * light, size: 1 + 1.4 * light, spikes: light > 0.7 ? 0.5 : 0 };
      }),
    ],
    brighten: 1.15,
  });
}

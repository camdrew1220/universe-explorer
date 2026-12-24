// The Orion Nebula: a hollow that hot young stars have burned into the near face of a dark
// cloud, like a cave open toward us. Its light is Hubble's own measurement, laid over a
// curved wall. How far back each part of the wall lies is Modeled.

import { ORION_STARS } from './orion-stars.js';
import { createCloud, onSky, skyAxes } from './cloud.js';
import { createRandom, heatColor } from './cloud-stars.js';

const MAP_LY = 13.292; // width of the picture: 34 arcminutes at 1,344 light-years

const GLSL = `
  uniform sampler2D uMap;
  const float MAP = ${MAP_LY};
  // Light toward Earth from this line of sight, as Hubble saw it.
  vec3 pictured(vec2 p, float lod) {
    vec2 uv = p / MAP + 0.5;
    float past = max(length(max(abs(uv - 0.5) - 0.44, 0.0)), 0.0) * MAP; // beyond the picture
    vec3 e = textureLod(uMap, uv, max(lod, min(past * 6.0, 7.0))).rgb;
    // The middle is hundreds of times brighter than the edges. Hold it back, but keep the fine contrast.
    float broad = dot(textureLod(uMap, uv, 6.5).rgb, vec3(0.34));
    vec3 c = pow(e / (broad + 0.02), vec3(3.1)) * pow(broad, 1.75) * 0.85 / (1.0 + 1.1 * broad * broad);
    // Red hydrogen, blue-green oxygen and starlight sent on by dust, in calmer tones than the raw picture.
    c = vec3(dot(c, vec3(1.02, 0.10, 0.05)), dot(c, vec3(0.16, 0.78, 0.12)), dot(c, vec3(0.16, 0.30, 0.68)));
    return c * exp(-past * 0.55);
  }
  float thickness(float r) { return 0.09 + 0.075 * min(r, 6.0); }
  // The wall's distance toward Earth, behind the brightest stars.
  float wall(vec2 p) {
    float r = length(p - vec2(0.9, -0.5));
    float z = -0.75 + 0.052 * r * r / (1.0 + 0.045 * r);
    // The Orion Bar: a step toward us to the southeast, seen edge-on.
    float bar = dot(p - vec2(-0.42, -0.62), normalize(vec2(-0.68, -0.73)));
    z += 0.55 * smoothstep(-0.12, 0.16, bar) * exp(-0.3 * max(bar, 0.0)) * smoothstep(2.6, 0.8, r);
    // The Dark Bay hangs forward in the northeast, and M43 has a hollow of its own beyond it.
    z += 1.6 * bump(length((p - vec2(-1.7, 0.75)) * vec2(0.75, 1.5)), 1.1);
    z -= 1.0 * bump(length(p - vec2(-1.32, 2.95)), 0.9);
    return z;
  }
  float relief(vec2 p) {
    vec2 uv = p / MAP + 0.5;
    if (any(greaterThan(abs(uv - 0.5), vec2(0.48)))) return 0.0;
    float fine = dot(textureLod(uMap, uv, 2.5).rgb, vec3(0.4)), broad = dot(textureLod(uMap, uv, 6.0).rgb, vec3(0.4));
    return clamp(fine - broad, -0.25, 0.25);
  }`;

const FIELD = `
  vec4 field(vec3 p) {
    float r = length(p.xy - vec2(0.9, -0.5));
    vec3 s = TURN_A * p; // or the grid inside the noise would line up with the view from Earth
    vec3 q = p + stir(s * 0.085) * vec3(1.4, 1.4, 1.7) * smoothstep(1.0, 5.0, r) + stir(s * 0.31 + 0.2) * vec3(0.35, 0.35, 0.55) * smoothstep(0.3, 2.5, r);
    vec4 big = noise(s * 0.14), mid = noise(s * 0.37 + 0.4);
    float back = wall(q.xy) + 2.4 * relief(p.xy) + (big.r - 0.45) * 0.9 * smoothstep(1.0, 4.0, r) + (mid.r - 0.45) * 0.5 * smoothstep(0.3, 2.0, r);
    float d = p.z - back; // toward Earth from the wall
    // The dark cloud behind: ragged, and thinning out far from the middle.
    float deep = 2.6 + 2.6 * (big.b - 0.5) - 0.012 * r * r;
    float edge = smoothstep(10.6, 7.0, r + 4.5 * (big.b - 0.5) + 2.5 * (mid.b - 0.5));
    float dust = smoothstep(0.05, -0.28, d) * smoothstep(-deep - 0.9, -deep + 0.6, d + 1.6 * (mid.r - 0.45)) * edge;
    dust *= 0.35 + 0.65 * smoothstep(0.32, 0.6, mid.b * 0.6 + big.r * 0.5);
    // Shreds of it still hang in front, most of all in the Dark Bay.
    float bay = length((q - vec3(-1.75, 0.8, back + 0.9)) * vec3(0.62, 1.45, 0.9));
    dust = max(dust, 0.85 * smoothstep(1.0, 0.35, bay + 0.9 * (0.5 - mid.r)));
    // The bright skin of the wall, and thin gas that streams out of the hollow toward us.
    float w = thickness(r);
    float skin = bump(d - w, w);
    float mist = mix(1.0, strands(p * 0.34 + 0.2), 0.75) * smoothstep(0.0, 0.5, d) * exp(-max(d, 0.0) / (0.9 + 0.12 * r)) * smoothstep(7.5, 4.0, p.z) * smoothstep(0.35, 0.75, mid.a * 0.5 + big.b * 0.6);
    float rim = smoothstep(11.0, 6.0, r);
    return vec4(dust * 0.9, skin * rim, mist * rim, 0.0);
  }`;

const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    if (gas.r + gas.g < 0.002) return vec3(0.0);
    float r = length(p.xy - vec2(0.9, -0.5));
    vec2 at = p.xy / (1.0 - p.z / 16.0); // lines of sight meet where the ship arrives, on Earth's side
    // Up close, the picture has nothing finer to show. It gives the color, and threads in the gas the detail.
    vec3 seen = pictured(at, max(log2(max(t * uPixel * 1536.0 / MAP, 1.0)), 4.5 * max(closeHere, 0.8 * asideHere)));
    vec3 soft = gas.g > 0.002 ? pictured(at, 5.0) : vec3(0.0); // thin gas has no fine detail of the wall behind it
    vec3 c = seen * gas.r * 0.85 / (1.772 * thickness(r)) + soft * gas.g * mix(0.09, 0.022, closeHere);
    return max(mix(vec3(dot(c, vec3(0.35, 0.45, 0.2))), c, 1.0 + 1.1 * closeHere), 0.0);
  }`;

const LOOK = `
  const float WEAR = 0.7, GRAIN = 0.55;
  const vec3 DUST_DARK = vec3(0.30, 0.15, 0.12), DUST_PALE = vec3(0.80, 0.52, 0.40);
  const float SCATTER = 0.16, FORWARD = 0.35, RELIEF = 2.6;
  const vec3 SKIN = vec3(0.9, 0.34, 0.26);
  const vec3 AMBIENT = vec3(0.020, 0.018, 0.026);`;

const EMBERS = [[2.4, 1.6, -3.4], [-2.6, -1.2, -3.1], [-0.6, 3.4, -3.6], [4.4, -2.6, -3.2], [0.4, -4.2, -3.0]];

export function create(ctx, place) {
  const random = createRandom(42);
  const nu = onSky(place, 1, 83.8807, -5.2675); // the star that lights M43
  const stars = ORION_STARS.map(([x, y, light]) => {
    const share = Math.min(1, light / 12000);
    return {
      at: [x, y, -0.45 + 1.7 * random() ** 1.6 + 0.045 * (x * x + y * y) * random()], color: heatColor(Math.min(1, 0.04 + 0.5 * random() ** 1.5 + 0.8 * share ** 0.6)),
      light: 0.14 + 0.34 * random() ** 2 + 5 * share ** 0.75, size: 0.5 + 0.7 * random() ** 3 + 2.4 * share ** 0.6, spikes: share > 0.1 ? 0.3 + 0.4 * share : 0,
    };
  });
  // The four stars of the Trapezium, which light the whole nebula.
  for (const [x, y, light] of [[0.0, 0.0, 9], [-0.062, 0.028, 4.5], [0.028, 0.074, 3], [0.052, 0.012, 4]]) {
    stars.push({ at: [x, y, 0.02 * light - 0.05], color: heatColor(0.95), light, size: 1.5 + light * 0.18, spikes: 0.8 });
  }
  return createCloud(ctx, place, {
    unitLy: 1, axes: skyAxes(place),
    block: { min: [-11, -11, -6], size: [22, 22, 14], field: FIELD, rim: 0.05, fray: { at: [0.9, -0.5, -1], size: [11, 11, 8], from: 0.3, to: 0.96 } },
    halo: { at: [0.5, -0.3, -1], size: [9, 9, 6], tint: [0.8, 0.45, 0.45], dust: 1.2, light: 2, glow: [0.050, 0.020, 0.040] },
    core: { min: [-2.7, -2.4, -2.2], size: [4.8, 4.8, 3.6], field: FIELD, rim: 0.001 },
    glsl: GLSL, glow: GLOW, look: LOOK,
    maps: { uMap: new URL('../../../assets/nebulae/orion.webp', import.meta.url) },
    dust: 3.2,
    lights: [
      { at: [0, 0, 0], color: [1, 0.86, 0.78], power: 3.2, soft: 0.45, reach: 7, ionizing: 0.5 },
      { at: [...nu, 0.35], color: [0.9, 0.85, 1], power: 0.6, soft: 0.35, within: 2.2, share: 0.4 },
      { at: [-9, 12, -22], color: [1, 0.62, 0.5], power: 110, soft: 6, share: 0.5 }, // starlight on its far side
      // Stars being born in the dark cloud, which glow through its back
      ...EMBERS.map((at) => ({ at, color: [1, 0.42, 0.20], power: 1.3, soft: 0.5, within: 3.4, share: 0.25 })),
    ],
    stars, brighten: 0.95, inside: 0.27, vivid: 1.1, punch: 0.25, near: 2.6, web: 3.6, bentGas: true,
  });
}

// The Still Sea: a floor of cloud over 100 light-years across, combed into long rolling waves
// by a wind that stopped long ago, with a cold blue cluster standing low over its horizon.
// The waves follow the ripples Webb and Spitzer have seen on clouds in Orion. Imagined.

import { createCloud, levelAxes } from '../nebulae/cloud.js';
import { createRandom, scatterStars } from '../nebulae/cloud-stars.js';
import { SEA_DEGREES } from './views.js';

const MOON = [5, 13, -66]; // the cluster that lights the sea
const EMBER = [-31, 3.6, -17]; // a young star still inside the cloud
const LAMPS = [[-19, -15, 8, 1, 0], [24, -16, -18, 1.3, 0], [6, -14, 34, 0.7, 1], [-34, -13, -30, 0.7, 0], [2, -17, -38, 0.8, 0]]; // x, y, z, strength, 1 if warm

const FIELD = `
  const vec3 MOON_AT = vec3(${MOON.join(', ')});
  // Height of the sea, and how close this is to the top of a wave
  vec2 swell(vec2 p) {
    float bend = 13.0 * (noise(vec3(p * 0.0075, 0.2)).b - 0.5) + 4.0 * (noise(vec3(p * 0.028, 0.6)).b - 0.5);
    float z = p.y + bend + 0.10 * p.x;
    float set = 0.45 + 1.0 * smoothstep(0.30, 0.68, noise(vec3(p * vec2(0.008, 0.012), 0.8)).b); // calm stretches between high ones
    float a = z * 0.58, b = z * 1.04 + 1.3 + 0.05 * p.x;
    // Sharp crests and wide, smooth troughs
    float crest = pow(0.5 + 0.5 * sin(a), 4.0), second = pow(0.5 + 0.5 * sin(b), 2.2);
    return vec2((3.7 * crest + 0.9 * second) * set - 1.4, crest * set);
  }
  vec4 field(vec3 at) {
    vec3 p = at + stir(at * vec3(0.022, 0.05, 0.03)) * vec3(4.0, 1.2, 2.2);
    // The tops lean forward and curl, as waves do between a wind and a cloud
    float lean = 1.5 * smoothstep(-0.8, 2.6, p.y) * smoothstep(-0.8, 2.6, p.y);
    vec2 s = swell(p.xz + vec2(0.0, -lean * 1.2));
    vec4 rough = noise(at * vec3(0.045, 0.09, 0.085) + 0.2), fine = noise(at * vec3(0.10, 0.22, 0.21) + 0.6);
    float far = length(at.xz / vec2(56.0, 60.0));
    float d = (p.y - s.x) * 0.75;
    // Islands: a few worn towers that the wind went around
    float isle = column(p, vec3(23.0, 15.5, -36.0), vec3(26.0, -3.0, -38.0), 0.9, 5.0);
    isle = smin(isle, column(p, vec3(28.5, 9.0, -33.0), vec3(30.0, -3.0, -34.0), 0.6, 3.6), 3.0);
    isle = min(isle, column(p, vec3(-22.0, 9.5, -45.0), vec3(-25.0, -3.0, -46.0), 0.8, 4.6));
    isle = min(isle, column(p, vec3(-31.5, 6.0, -15.5), vec3(-33.5, -3.0, -15.0), 1.6, 5.0));
    d = smin(d, isle, 4.5);
    float worn = (rough.r - 0.42) * 1.3 + (fine.r - 0.42) * 1.1 + (fine.a - 0.6) * 0.9;
    float dust = clamp((worn - d) * 0.75 + 0.05, 0.0, 1.0);
    // Below, it frays into bays and torn tails of every length, no two alike, and fades out more softly in some places than in others
    vec3 h = at + stir(at * vec3(0.019, 0.007, 0.019) + 0.2) * vec3(11.0, 3.0, 11.0);
    float bays = noise(h * vec3(0.0115, 0.003, 0.0135) + 0.4).r, lobes = noise(h * vec3(0.036, 0.011, 0.031) + 0.77).r;
    float tails = smoothstep(0.45, 0.85, noise(h * vec3(0.071, 0.013, 0.083) + 0.15).a) * smoothstep(0.62, 0.35, lobes);
    float hang = -5.5 + 17.0 * (bays - 0.45) + 9.0 * (lobes - 0.45) - 3.5 * tails + 3.5 * (rough.r - 0.42) + 3.0 * (fine.a - 0.6) + 6.0 * far * far;
    hang = max(hang, -9.0 + 0.25 * (hang + 9.0)); // it never comes to the end of its block
    dust *= smoothstep(-2.0, mix(3.0, 8.0, smoothstep(0.35, 0.6, bays)), at.y - hang) * smoothstep(1.05, 0.72, far + 0.35 * (noise(at * 0.017 + 0.1).b - 0.5));
    // Spray torn off the crests, and mist lying in the troughs
    float spray = s.y * smoothstep(3.6, 0.0, abs(d - 0.8)) * smoothstep(0.50, 0.85, fine.a * 0.7 + rough.a * 0.4);
    float mist = exp(-max(at.y + 0.5, 0.0) / 2.6) * smoothstep(-0.6, 1.0, d) * smoothstep(1.0, 0.55, far) * (0.35 + 1.2 * smoothstep(0.4, 0.7, noise(at * vec3(0.02, 0.07, 0.035)).b));
    // Above, thin sheets of dust combed by a magnetic field, as around the Pleiades, fan out from the cluster
    vec3 from = at - MOON_AT;
    vec2 fan = vec2(atan(from.x, abs(from.z) + 14.0), atan(from.y, length(from.xz) + 10.0));
    float drift = noise(at * 0.013 + 0.6).b - 0.5;
    float comb = noise(vec3(fan.y * 5.2 + fan.x * 0.7 + drift * 1.1, fan.x * 0.55, 0.3)).b * 0.55 + noise(vec3(fan.y * 13.0 + fan.x * 1.6 + drift * 2.2, fan.x * 1.1, 0.7)).b * 0.45;
    float patches = smoothstep(0.36, 0.66, noise(at * vec3(0.011, 0.02, 0.011) + 0.27).b * 0.7 + noise(at * 0.031 + 0.5).b * 0.3);
    float air = smoothstep(0.40, 0.72, comb) * patches * smoothstep(4.0, 12.0, at.y) * smoothstep(38.0, 20.0, at.y) * smoothstep(1.0, 0.55, far);
    return vec4(dust, spray, mist, air);
  }`;
const GLOW = `
  vec3 glow(vec3 p, vec3 gas, vec4 n, float t) {
    float low = smoothstep(26.0, 0.0, distance(p, vec3(${EMBER.join(', ')})));
    vec3 light = lightHere.rgb;
    float toward = dot(normalize(p - uEye), normalize(vec3(${MOON.join(', ')}) - uEye));
    float halo = 0.25 + 0.8 * pow(max(toward, 0.0), 10.0) + 1.2 * pow(max(toward, 0.0), 90.0);
    vec3 c = gas.r * (light * 0.042 * halo + vec3(0.02, 0.09, 0.13) * 0.04);
    c += gas.g * (light * 0.012 * halo + vec3(0.010, 0.040, 0.085) * 0.03 + low * vec3(0.5, 0.16, 0.08) * 0.05);
    return c + gas.b * light * vec3(0.50, 0.74, 1.0) * 0.015 * (0.5 + 0.5 * halo);
  }`;
const LOOK = `
  const float WEAR = 0.6, GRAIN = 0.7;
  const vec3 DUST_DARK = vec3(0.20, 0.25, 0.40), DUST_PALE = vec3(0.66, 0.78, 0.95);
  const float SCATTER = 0.16, FORWARD = 0.62, RELIEF = 2.4;
  const vec3 SKIN = vec3(0.42, 0.86, 1.0);
  const vec3 AMBIENT = vec3(0.006, 0.012, 0.028);`;

export async function create(ctx, place) {
  const random = createRandom(1868);
  return createCloud(ctx, place, {
    unitLy: 1, axes: levelAxes(SEA_DEGREES),
    block: { min: [-58, -13, -62], size: [116, 52, 124], field: FIELD, rim: 0.05, fray: { at: [2, 6, -12], size: [60, 44, 70], from: 0.55, to: 1, sway: 1.1 } },
    halo: { at: [0, 6, -2], size: [58, 26, 62], light: 0.7, tint: [0.42, 0.68, 1], dust: 0.8, glow: [0.002, 0.007, 0.016], streaks: [0.5, 1, 1] },
    detail: 1.6, steps: 1.9, streaks: [0.55, 1, 1],
    glsl: '', glow: GLOW, look: LOOK, dust: 1.7,
    lights: [
      { at: MOON, color: [0.66, 0.84, 1], power: 2600, soft: 40, reach: 140, ionizing: 230 },
      { at: [-20, 60, 25], color: [0.18, 0.32, 0.72], power: 520, soft: 10, share: 0.5 },
      { at: [40, -80, 30], color: [0.55, 0.68, 1], power: 2200, soft: 20, reach: 140, share: 0.4 }, // so its underside has a shape
      // Young stars that hang under it, so from below it is a ceiling of lit folds
      ...LAMPS.map(([x, y, z, power, warm]) => ({ at: [x, y, z], color: warm ? [1, 0.62, 0.42] : [0.42, 0.70, 1], power: 95 * power, soft: 3, within: 36, share: 0.35, ionizing: warm ? 0 : 5 * power })),
      { at: EMBER, color: [1, 0.46, 0.24], power: 46, soft: 1.8, within: 26, ionizing: 0, share: 0.6 },
    ],
    stars: [
      { at: MOON, color: [0.80, 0.90, 1], light: 22, size: 5, spikes: 1 },
      ...scatterStars(random, 46, { at: MOON, spread: [5, 3, 4], brightest: 6, heat: [0.75, 1], power: 2.6, size: 1.2 }),
      ...LAMPS.map(([x, y, z, power, warm]) => ({ at: [x, y, z], color: warm ? [1, 0.70, 0.5] : [0.7, 0.86, 1], light: 2.5 * power, size: 1.6, spikes: 0.5 })),
      { at: EMBER, color: [1, 0.60, 0.36], light: 4, size: 2, spikes: 0.6 },
      ...scatterStars(random, 320, { at: [0, 40, -60], spread: [80, 20, 60], brightest: 1.6, heat: [0.2, 1], power: 9 }),
    ],
    brighten: 1.35, vivid: 1.2, punch: 0.35,
  });
}

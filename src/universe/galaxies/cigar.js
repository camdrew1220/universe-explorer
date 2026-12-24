// The Cigar Galaxy: a small disk seen nearly from the side, whose heart makes stars so fast that
// their winds blast gas out of both faces.
//
// Hubble's picture gives the gas (hydrogen's red light) and the dust, as seen from Earth. The gas
// hangs on the walls of two cones, as measurements of its speed show, and the dust lies in the disk
// and is carried off with the gas. From Earth's side the clouds are the real ones; from anywhere else
// their outlines are filled in, because no telescope has seen them from there.

import { createIsland, makeDots } from '../island.js';
import { CIGAR } from '../places/galaxies.js';
import { file } from './file.js';

// Everything in thousands of light-years.
const MATTER = `
  const float HALF = 14.0; // of the map
  const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  float side() { // 1 where Hubble's view is right
    return smoothstep(0.86, 0.975, dot(normalize(uEye), cross(uNorth, uEast)));
  }
  vec3 seen(vec2 q, float blur) { return textureLod(uSky, q / (2.0 * HALF) + 0.5, max(log2(blur / 0.0182), 0.0)).rgb; }
  // Around the disk and the two cones of wind there is nothing but the round glow.
  float empty(vec3 p) {
    float h = abs(p.z);
    return max(max(h - 13.0, min(h - 5.5, (length(p.xy) - (2.8 + 0.74 * h)) * 0.8)), 0.0);
  }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    float r = length(p.xy), h = abs(p.z);
    if (r > 21.0 || h > 13.0 || empty(p) > 0.0) return;
    vec2 q = vec2(p.x, -(0.174 * p.y + 0.985 * p.z)); // on the sky
    vec4 wide = lumps(TURN * p * 0.16, blur * 0.16);
    float thick = 0.70 + 0.045 * r, rim = smoothstep(20.5, 11.0, r);
    float bright = (exp(-r / 4.1) * 0.62 + exp(-r * r / 7.0) * 0.55) * exp(-h / thick) * smoothstep(5.5, 3.0, h) * rim;
    float wall = 0.75 + 0.46 * h, across = r + (wide.r - 0.5) * 1.5;
    float shell = (exp(-pow((across - wall * 0.86) / (0.30 + 0.20 * h), 2.0)) + 0.28 * smoothstep(wall * 1.05, wall * 0.5, across)) * smoothstep(12.5, 7.0, h);
    float sheet = exp(-pow(h / (0.34 + 0.05 * r), 1.6)) * smoothstep(15.0, 5.0, r) * smoothstep(0.1, 1.2, r);
    // The disk of stars, thick and a little blue: it had a burst of them everywhere 100 million years ago.
    vec3 stars = mix(vec3(1.0, 0.86, 0.68), vec3(0.74, 0.84, 1.0), smoothstep(1.0, 8.0, r)) * bright * 0.40;
    float plane = smoothstep(1.6, 0.4, h) * smoothstep(20.0, 14.0, r);
    if (shell < 0.01 && plane < 0.01) { light = stars; return; } // nothing fine here
    vec4 fine = vec4(0.5), wisp = vec4(0.5), a = vec4(0.5), b = vec4(0.5);
    if (shell > 0.01 || sheet > 0.01) {
      fine = lumps(p * TURN * 0.62 + wide.rgb * 0.25, blur * 0.62);
      wisp = lumps(TURN * p.zxy * 2.1 + fine.rgb * 0.2, blur * 2.1);
    }
    if (plane > 0.01) {
      a = lumps(TURN * p.yzx * 0.21 + wide.gbr * 0.5, blur * 0.21);
      b = lumps(p.zxy * TURN * 0.47 + a.rgb * 0.45, blur * 0.47);
    }
    float real = side();
    // Patches of younger stars, drawn out by its turning, and thin dust that dims the far side.
    float swirl = atan(p.y, p.x) * 2.0 - 1.2 * r;
    float arm = 0.5 + 0.5 * cos(swirl + (wide.g - 0.5) * 7.0);
    float patches = smoothstep(0.38, 0.64, a.b * 0.5 + b.b * 0.5);
    light += stars * mix(0.95, 0.30 + 0.75 * arm * (0.4 + wide.b) + 0.75 * patches, plane * smoothstep(0.5, 3.0, r));
    light += vec3(0.46, 0.66, 1.0) * bright * patches * patches * arm * exp(-h / 0.22) * smoothstep(1.5, 4.0, r) * 1.1;
    // The burst itself, a crowd of white-hot clusters.
    light += vec3(1.0, 0.90, 0.80) * exp(-r * r / 1.1 - h * h / 0.10) * smoothstep(0.40, 0.70, fine.b * 0.4 + wisp.b * 0.6) * 6.0;

    // The wind: two cones, brightest along their walls, combed outward into threads.
    float turn_ = atan(p.y, p.x);
    vec3 comb = vec3(cos(turn_) * 2.3, sin(turn_) * 2.3, 0.16 * h / (0.7 + 0.12 * h)) + (wide.rgb - 0.5) * 0.35 + (fine.rgb - 0.5) * 0.045;
    vec4 strand = shell > 0.01 ? lumps(TURN * comb * 0.62 + vec3(0.0, 0.0, step(0.0, p.z) * 0.37), max(blur * 0.8 / max(wall, 0.8), 0.02)) : vec4(0.0);
    float threads = smoothstep(0.47, 0.72, strand.b * 0.80 + wisp.b * 0.08 + fine.b * 0.12);
    float modeled = threads * threads * (0.35 + 1.4 * strand.a) * exp(-h / 2.9) * smoothstep(0.12, 0.7, h) * 1.7;
    vec3 map = seen(q + (fine.rg - 0.5) * 0.10, max(blur, 0.02));
    float gas = (exp(map.r * 5.71) - 1.0) * 0.0033; // the map keeps the logarithm
    float far_ = 3.4 * (0.30 + 0.20 * h) + 0.5; // about how much wall lies along the line of sight from Earth
    float photo = gas * 9.0 * (0.55 + 0.9 * threads) / far_ * smoothstep(0.02, 0.5, h);
    vec3 glow = mix(vec3(1.0, 0.16, 0.20), vec3(1.0, 0.42, 0.34), smoothstep(2.4, 0.3, h));
    light += glow * shell * mix(modeled, photo * 3.2 + modeled * 0.22, real);

    // Dust in the disk, and lifted out of it by the wind.
    float patchy = smoothstep(0.42, 0.66, fine.r * 0.35 + wisp.r * 0.30 + wisp.b * 0.35);
    float lifted = shell * exp(-h / 0.95) * smoothstep(0.15, 0.6, h) * threads;
    float hidden = max(map.g * 1.5 - 0.06, 0.0);
    float infront = smoothstep(0.6, -1.6, p.y); // on our side of the middle
    float cloudy = mix((sheet * patchy * 1.0 + lifted * 1.1), hidden * infront * exp(-h / 1.5) * smoothstep(9.0, 2.0, -p.y) * (0.25 + 1.4 * patchy) * 0.75 + sheet * patchy * 0.22, real);
    float lanes = smoothstep(0.44, 0.66, a.r * 0.5 + b.r * 0.5) * exp(-pow(h / 0.30, 1.6)) * (1.0 - 0.6 * arm) * smoothstep(17.0, 6.0, r) * smoothstep(1.5, 4.0, r);
    dust = (cloudy * 2.5 + lanes * 0.9) * vec3(0.50, 1.0, 1.65);
  }`;

/** Its super star clusters: hundreds, each with up to a million suns, packed around the middle. */
function clusters() {
  const bag = makeDots();
  let state = 8210;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  for (let i = 0; i < 1400; i++) {
    const inner = i < 420;
    const r = inner ? Math.abs(bell()) * 0.75 : 0.8 - 3.6 * Math.log(1 - 0.97 * random());
    const angle = 2 * Math.PI * random();
    const great = Math.min(9, (1 - random()) ** -0.75);
    bag.add([r * Math.cos(angle), r * Math.sin(angle), bell() * (inner ? 0.10 : 0.3)], inner ? [1, 0.88, 0.76] : [0.72, 0.84, 1], 0.014 * great ** 0.4, (inner ? 0.7 : 0.22) * great ** 0.5);
  }
  return bag.dots;
}

export const create = (ctx, place) => createIsland(ctx, place, {
  unitLy: 1000,
  axes: CIGAR.axes,
  block: { min: [-20.5, -20.5, -20.5], size: [41, 41, 41] },
  fade: 20.5,
  leap: 'float leap(vec3 p) { return empty(p); }',
  glsl: MATTER,
  maps: { uSky: file('cigar.webp') },
  balls: [{ size: 7.5, squash: [0.8, 0.8, 1.5], color: [0.86, 0.88, 1], light: 0.010 }],
  dots: clusters(),
  exposure: ({ radii }) => 1.15 + 0.35 * Math.min(1, radii / 3),
});

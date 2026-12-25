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
import { greatness, height, share } from './sprinkle.js';
import { createRandom } from '../imagined/random.js';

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
    // The wind fills two cones. Its gas hangs on their walls, and bubbles in it have blown rings.
    float wall = 0.75 + 0.46 * h, side_ = textureLod(uNoise, vec3(p.xy / max(r, 0.1) * 0.23, 0.11 * h + step(0.0, p.z) * 0.4), 1.0).r - 0.5;
    float off = (r + (wide.r - 0.5) * 0.7 * smoothstep(0.5, 4.0, h)) / (wall * (1.0 + 1.1 * side_));
    float shell = (exp(-pow((off - 0.86) / 0.15, 2.0)) + 0.30 * smoothstep(1.0, 0.5, off)) * smoothstep(12.8, 5.0, h - side_ * 9.0 + (wide.b - 0.5) * 8.0);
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
      // Everything in the disk goes round, the middle fastest, so its clouds are long and wound up.
      float wind = -2.3 * log(r + 0.8), s = sin(wind), c = cos(wind);
      vec2 w = vec2(c * p.x - s * p.y, s * p.x + c * p.y) / (r + 0.3);
      a = lumps(vec3(w * 0.75, r * 0.13 + p.z * 0.1) + (wide.rgb - 0.5) * 0.16, blur * 0.13);
      b = lumps(vec3(w * 1.9, r * 0.41 + p.z * 0.3) + (wide.gbr - 0.5) * 0.3, blur * 0.41);
    }
    float real = side();
    // Two loose arms that its turning has drawn out, clouds of younger stars in them, and lanes of thin dust.
    float turn_ = atan(p.y, p.x), arm = 0.5 + 0.5 * cos(turn_ * 2.0 - 5.2 * log(r + 0.8) + (wide.g - 0.5) * 3.0);
    float patches = smoothstep(0.40, 0.66, a.b * 0.5 + b.b * 0.5);
    light += stars * mix(0.95, 0.24 + 0.55 * arm + 1.0 * patches * (0.35 + arm), plane * smoothstep(0.5, 3.0, r));
    light += vec3(0.42, 0.64, 1.0) * bright * patches * patches * arm * exp(-h / 0.22) * smoothstep(1.5, 4.0, r) * 1.6;
    // The burst itself, a crowd of white-hot clusters.
    light += vec3(1.0, 0.90, 0.80) * exp(-r * r / 1.1 - h * h / 0.10) * smoothstep(0.40, 0.70, fine.b * 0.4 + wisp.b * 0.6) * 6.0;

    // Torn into threads that fan out from the middle. They sway more the higher they are, and gather in knots.
    vec4 strand = vec4(0.0), hair = vec4(0.0);
    if (shell > 0.01) {
      vec3 comb = vec3(p.xy / wall, 0.055 * h + step(0.0, p.z) * 0.37) + (wide.rgb - 0.5) * vec3(0.016, 0.016, 0.006) * h + (fine.rgb - 0.5) * vec3(0.09, 0.09, 0.03);
      strand = lumps(TURN * comb * 1.15, blur * 1.15 / wall);
      hair = lumps(comb * vec3(1.0, 1.0, 1.6) * TURN * 3.1 + 0.4, blur * 3.1 / wall);
    }
    float long_ = smoothstep(0.42, 0.95, strand.a), thin = smoothstep(0.42, 0.95, hair.a), clots = smoothstep(0.42, 0.68, fine.b * 0.6 + wide.b * 0.4);
    float threads = min((0.05 + 1.5 * long_ * long_) * (0.25 + 1.5 * thin * thin + 0.5 * smoothstep(0.5, 0.7, wisp.b)), 1.6);
    float bubble = length(vec2(r * 0.95, h - 1.0)) + (strand.r - 0.5) * 1.6;
    float ring = exp(-pow((bubble - 4.4) / 0.28, 2.0)) + 0.8 * exp(-pow((bubble - 8.2) / 0.45, 2.0));
    float modeled = (threads * (0.12 + 1.6 * clots * clots) * 1.1 + ring * clots * (0.1 + thin * thin) * 0.25 + 0.004) * 0.7 * exp(-h / 4.2) * smoothstep(0.12, 0.9, h);
    vec3 map = seen(q + (fine.rg - 0.5) * 0.10, max(blur, 0.02));
    float gas = (exp(map.r * 5.71) - 1.0) * 0.0033; // the map keeps the logarithm
    float far_ = 3.4 * (0.30 + 0.20 * h) + 0.5; // about how much wall lies along the line of sight from Earth
    float photo = gas * 9.0 * (0.55 + 0.9 * threads) / far_ * smoothstep(0.02, 0.5, h);
    vec3 glow = mix(vec3(1.0, 0.13, 0.19), vec3(1.0, 0.44, 0.32), smoothstep(3.2, 0.3, h) * 0.7 + 0.3 * thin * clots);
    light += glow * shell * mix(modeled, photo * 3.2 + modeled * 0.22, real);

    // Dust in the disk, and lifted out of it by the wind.
    float patchy = smoothstep(0.42, 0.66, fine.r * 0.35 + wisp.r * 0.30 + wisp.b * 0.35);
    float lifted = shell * exp(-h / 0.95) * smoothstep(0.15, 0.6, h) * threads;
    float hidden = max(map.g * 1.5 - 0.06, 0.0);
    float infront = smoothstep(0.6, -1.6, p.y); // on our side of the middle
    float cloudy = mix((sheet * patchy * 1.0 + lifted * 1.1), hidden * infront * exp(-h / 1.5) * smoothstep(9.0, 2.0, -p.y) * (0.25 + 1.4 * patchy) * 0.75 + sheet * patchy * 0.22, real);
    float lanes = smoothstep(0.42, 0.90, a.a * 0.55 + b.a * 0.45) * exp(-pow(h / 0.30, 1.6)) * (1.25 - 0.8 * arm) * smoothstep(17.0, 6.0, r) * smoothstep(1.5, 4.0, r);
    dust = (cloudy * 2.5 + lanes * 1.5) * vec3(0.50, 1.0, 1.65);
  }`;

/** Its super star clusters: hundreds, each with up to a million suns, packed around the middle. And the brightest stars of its disk. */
function clusters(share) {
  const bag = makeDots();
  const random = createRandom(8210);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  for (let i = 0; i < 420; i++) {
    const r = Math.abs(bell()) * 0.75;
    const angle = 2 * Math.PI * random();
    const great = greatness(random, 9, 0.75);
    bag.add([r * Math.cos(angle), r * Math.sin(angle), bell() * 0.10], [1, 0.88, 0.76], 0.014 * great ** 0.4, 0.7 * great ** 0.5, true);
  }
  for (let i = 0; i < 9000 * share; i++) {
    const r = 0.8 - 4.2 * Math.log(1 - 0.985 * random());
    const angle = 2 * Math.PI * random();
    const arm = 0.5 + 0.5 * Math.cos(angle * 2 - 5.2 * Math.log(r + 0.8));
    const young = random() < 0.65 * arm ** 2;
    if (!young && random() < 0.35) continue;
    const great = greatness(random);
    bag.add([r * Math.cos(angle), r * Math.sin(angle), height(random, young ? 0.10 : 0.35)], young ? [0.52 + 0.2 * random(), 0.74, 1] : [1, 0.80 + 0.1 * random(), 0.58 + 0.2 * random()],
      0.012 * great ** 0.35, (young ? 0.34 : 0.16) * great ** 0.7, true);
  }
  wind(bag, random, bell, share);
  return bag.dots;
}

/** The brightest threads of the wind, each a line of glowing knots that starts at the middle, sways, and splits on its way out. */
function wind(bag, random, bell, share) {
  const threads = Math.round(210 * share ** 0.5);
  for (let n = 0; n < threads; n++) {
    const side = n % 2 ? 1 : -1;
    const start = 2 * Math.PI * random();
    const lean = 0.45 + 0.75 * random() ** 0.6; // how near the wall of the cone
    const phase = [random() * 6.28, random() * 6.28];
    const reach = 3 + 9 * random() ** 1.6;
    const rich = 0.35 + random() ** 3 * 1.6;
    const splits = 0.3 + 0.4 * random(), apart = 0.25 * bell();
    let clot = 1;
    for (let h = 0.25 + 0.3 * random(); h < reach;) {
      const far = h / reach;
      const size = (0.018 + 0.011 * h) * (0.8 + 0.5 * random());
      clot = Math.max(0.1, clot + (random() - 0.5) * 0.7 + (1 - clot) * 0.08);
      for (const branch of far > splits ? [-1, 1] : [0]) {
        const angle = start + 0.10 * Math.sin(h * 0.9 + phase[0]) + 0.05 * Math.sin(h * 2.3 + phase[1]) + branch * apart * (far - splits);
        const r = (0.75 + 0.46 * h) * lean * (1 + 0.07 * Math.sin(h * 1.4 + phase[1]));
        const light = 0.10 * rich * clot * (1 - far) ** 0.7 * Math.min(1, h / 0.8) / (branch ? 1.5 : 1);
        const warm = Math.max(0, 1 - h / 3.5) * 0.8;
        bag.add([r * Math.cos(angle) + bell() * size * 0.5, r * Math.sin(angle) + bell() * size * 0.5, side * h], [1, 0.12 + 0.30 * warm + 0.12 * clot, 0.18 + 0.12 * warm], size, light);
      }
      h += size * 1.1;
    }
  }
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
  // From Earth's side Hubble's picture shows the real threads, so the Modeled ones step back.
  dim: `float dim(vec3 eye, vec3 at) {
    bool isWind = abs(at.z) > 0.25 && length(at.xy) < 1.1 + 0.6 * abs(at.z) && abs(at.z) > 0.45 * length(at.xy);
    return isWind ? 1.0 - 0.85 * smoothstep(0.86, 0.975, dot(normalize(eye), vec3(0.0, -0.985, 0.174))) : 1.0;
  }`,
  dots: clusters(share(ctx.settings)),
  exposure: ({ radii }) => 1.15 + 0.35 * Math.min(1, radii / 3),
});

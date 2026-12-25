// The Sombrero Galaxy: an enormous glow of old stars around a flat disk, with a broad ring of dust
// at its rim. We see it six degrees from edge-on, so the near half of the ring crosses in front of the glow.
//
// How bright it is at every height, how wide the ring is and how much it hides follow pictures from
// Hubble, Spitzer and Webb. The single clouds in the ring are filled in.

import { createIsland, makeDots } from '../island.js';
import { SOMBRERO } from '../places/galaxies.js';
import { greatness, height, share } from './sprinkle.js';
import { createRandom } from '../imagined/random.js';

// Everything in thousands of light-years.
const MATTER = `
  const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    float r = length(p.xy), h = abs(p.z);
    if (r > 40.0 || h > 3.2) return;
    float turn_ = atan(p.y, p.x);
    // Old stars in a smooth, thin disk, a little brighter in the ring itself.
    float rim = smoothstep(37.0, 29.0, r);
    vec3 warm = mix(vec3(1.0, 0.80, 0.58), vec3(0.88, 0.86, 0.88), smoothstep(8.0, 28.0, r));
    float plate = exp(-r / 7.5) * 0.30 + 0.020 * exp(-pow((r - 24.0) / 6.5, 2.0));
    light += warm * plate * exp(-h / 0.42) * rim;
    if (h > 1.3 || r < 1.0) return;
    // Everything in it goes round and round, so clouds are drawn out along the way.
    vec2 around = vec2(turn_, r);
    vec3 bent = vec3(p.xy, p.z * 1.6);
    vec4 wide = lumps(TURN * bent * 0.085, blur * 0.085);
    float swirl = turn_ * 2.0 - log(r) * 9.0 + wide.r * 5.0;
    vec4 fine = lumps(bent * TURN * 0.33 + wide.rgb * 0.35, blur * 0.33);
    vec4 wisp = lumps(TURN * bent.zxy * 1.15 + fine.rgb * 0.25, blur * 1.15);
    vec4 grain = lumps(bent * TURN * 3.7 + wisp.rgb * 0.2, blur * 3.7);
    float edge = r + (wide.g - 0.5) * 3.0 + (fine.r - 0.5) * 2.0;
    float ring = smoothstep(19.5, 24.5, edge) * smoothstep(34.5, 30.0, edge);
    float lanes = pow(0.5 + 0.5 * cos(edge * 2.1 + swirl * 0.7), 1.6);
    float inner = smoothstep(4.0, 9.0, edge) * smoothstep(22.0, 17.0, edge);
    float height = 0.17 + 0.10 * wide.b + 0.16 * ring * fine.g;
    float sheet = exp(-pow(abs(p.z + (wide.b - 0.5) * 0.24) / height, 1.8));
    float cloudy = smoothstep(0.34, 0.62, fine.b * 0.36 + wisp.b * 0.34 + grain.b * 0.18 + wisp.a * 0.12);
    dust = (ring * (0.50 + 0.8 * lanes) * (0.22 + 1.9 * cloudy) + inner * lanes * cloudy * 0.16) * sheet * 1.9 * vec3(0.62, 1.0, 1.42);
    // A few young stars in the ring, blue, and their pink clouds of gas.
    float born = smoothstep(0.56, 0.74, wisp.b * 0.5 + grain.b * 0.3 + fine.b * 0.2);
    light += (vec3(0.50, 0.68, 1.0) * 0.36 + vec3(1.0, 0.30, 0.40) * 0.18 * smoothstep(0.6, 0.8, grain.r)) * ring * lanes * born * exp(-h / 0.22);
  }`;

/** About 2,000 globular clusters, more than ten times as many as our galaxy has. */
function clusters(share) {
  const bag = makeDots();
  const random = createRandom(4594);
  for (let i = 0; i < 1900; i++) {
    const r = 17 / Math.sqrt((0.01 + 0.92 * random()) ** (-2 / 3) - 1);
    const z = 2 * random() - 1;
    const angle = 2 * Math.PI * random();
    const flat = Math.sqrt(1 - z * z);
    const red = random();
    bag.add([r * flat * Math.cos(angle), r * flat * Math.sin(angle), r * z * 0.85], red < 0.5 ? [1, 0.76, 0.5] : [0.94, 0.9, 0.86], 0.03, 0.10 + 0.75 * random() ** 3.5);
  }
  // The brightest stars of the disk itself.
  for (let i = 0; i < 9000 * share; i++) {
    const inRing = random() < 0.35;
    const r = inRing ? 19 + 15 * random() : -8 * Math.log(1 - 0.98 * random());
    const angle = 2 * Math.PI * random();
    const great = greatness(random);
    const young = inRing && random() < 0.4;
    bag.add([r * Math.cos(angle), r * Math.sin(angle), height(random, 0.3)], young ? [0.6, 0.78, 1] : [1, 0.74 + 0.12 * random(), 0.48 + 0.2 * random()], 0.03 * great ** 0.3, 0.085 * great ** 0.8, true);
  }
  return bag.dots;
}

export const create = (ctx, place) => createIsland(ctx, place, {
  unitLy: 1000,
  axes: SOMBRERO.axes,
  block: { min: [-72, -72, -72], size: [144, 144, 144] },
  fade: 71,
  leap: 'float leap(vec3 p) { return max(max(abs(p.z) - 3.5, length(p.xy) - 41.0), 0.0); }',
  layer: 0.42,
  glsl: MATTER,
  balls: [
    { size: 0.8, squash: [1, 1, 1.3], color: [1, 0.80, 0.56], light: 2.6 },
    { size: 3.4, squash: [1, 1, 1.25], color: [1, 0.76, 0.50], light: 0.80 },
    { size: 11, squash: [1, 1, 1.35], color: [1, 0.79, 0.56], light: 0.27 },
    { size: 27, squash: [1, 1, 1.15], color: [0.98, 0.86, 0.72], light: 0.040 },
  ],
  dots: clusters(share(ctx.settings)),
  exposure: ({ radii }) => 1.0 + 0.4 * Math.min(1, radii / 3),
});

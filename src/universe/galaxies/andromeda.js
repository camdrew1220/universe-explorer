// The Andromeda Galaxy: a large, orderly spiral, tilted so far that we see it almost from the side.
// Its rings and lanes of dust are at their measured distances from the center; how each cloud
// lies in them is filled in.

import { createIsland, makeDots } from '../island.js';
import { ANDROMEDA_AXES } from '../places/galaxies.js';

// Everything in thousands of light-years.
const SHAPE = `
  const float WIND = 1.0 / 0.149; // arms wound at 8.5 degrees
  /** How much of the disk's young stars and dust is at radius r: rings at 17, 33 and 50 thousand light-years. */
  float ringAt(float r) {
    return exp(-pow((r - 33.0) / 5.5, 2.0)) + 0.55 * exp(-pow((r - 50.0) / 7.0, 2.0)) + 0.42 * exp(-pow((r - 17.0) / 3.2, 2.0));
  }
  float armAt(vec2 p, float r) { return 0.5 + 0.5 * cos(2.0 * atan(p.y, p.x) - WIND * log(max(r, 0.5) / 33.0)); }`;

const MATTER = `
  ${SHAPE}
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    float h = abs(p.z - 0.9 * smoothstep(48.0, 78.0, length(p.xy)) * sin(atan(p.y, p.x) + 0.6) * 3.0); // the rim is bent
    float r = length(p.xy);
    light = vec3(0.0); dust = vec3(0.0);
    if (r > 84.0) return;
    const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
    vec4 wide = lumps(TURN * p * 0.071, blur * 0.071);
    vec2 q = p.xy + (wide.rg - 0.5) * 5.0; // so the rings are torn, not drawn with a compass
    float rq = length(q), arm = armAt(q, rq), ring = ringAt(rq);
    vec4 fine = lumps(p * TURN * 0.29 + wide.rgb * 0.3, blur * 0.29);
    float torn = smoothstep(0.34, 0.66, wide.b * 0.5 + fine.b * 0.5);
    float dusty = smoothstep(0.36, 0.60, wide.g * 0.45 + fine.r * 0.55);
    float rim = smoothstep(84.0, 60.0, r);
    vec3 warm = mix(vec3(1.0, 0.75, 0.48), vec3(0.92, 0.82, 0.74), smoothstep(8.0, 45.0, r));
    light += warm * exp(-r / 14.0) * exp(-h / 0.85) * 0.12 * rim;
    float young = ring * (0.25 + 1.0 * arm * arm) + 0.10 * arm * smoothstep(8.0, 20.0, r) * exp(-r / 40.0);
    light += vec3(0.42, 0.60, 1.0) * young * exp(-h / 0.45) * (0.06 + 2.3 * torn * torn * fine.a) * 0.095 * rim;
    light += vec3(1.0, 0.26, 0.38) * ring * arm * exp(-h / 0.3) * smoothstep(0.62, 0.80, fine.r) * 0.13;
    // Dust lies along the inner edge of the arms.
    float lane = pow(armAt(q * 1.035, rq * 1.035), 2.5);
    float soot = (ring * (0.30 + 1.2 * lane) + 0.30 * lane * smoothstep(3.0, 9.0, r) * exp(-r / 34.0)) * exp(-pow(h / 0.42, 1.5));
    dust = soot * (0.10 + 2.6 * dusty * (0.35 + fine.g * 0.9)) * 3.4 * vec3(0.66, 1.0, 1.42) * rim;
  }`;

/** Clusters of young stars, scattered by chance where the rings and arms are. */
function clusters() {
  const bag = makeDots();
  let state = 31031;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  for (let i = 0; i < 14000; i++) {
    const at = random();
    const r = at < 0.55 ? 33 + bell() * 3.6 : at < 0.8 ? 50 + bell() * 5 : 17 + bell() * 6;
    const angle = 2 * Math.PI * random();
    const arm = 0.5 + 0.5 * Math.cos(2 * angle - Math.log(Math.max(r, 2) / 33) / 0.149);
    if (r < 3 || random() > 0.15 + 0.85 * arm ** 2) continue;
    const great = Math.min(12, (1 - random()) ** -0.7);
    const pink = random() < 0.16;
    bag.add([r * Math.cos(angle), r * Math.sin(angle), bell() * 0.16], pink ? [1, 0.3, 0.42] : [0.55 + 0.2 * random(), 0.74, 1], (pink ? 0.045 : 0.022) * great ** 0.5, 0.16 * great ** 0.55);
  }
  // And its swarm of about 460 globular clusters, all around.
  for (let i = 0; i < 460; i++) {
    const r = 12 / Math.sqrt((0.02 + 0.95 * random()) ** (-2 / 3) - 1);
    const z = 2 * random() - 1;
    const angle = 2 * Math.PI * random();
    const flat = Math.sqrt(1 - z * z);
    bag.add([r * flat * Math.cos(angle), r * flat * Math.sin(angle), r * z], [1, 0.8, 0.56], 0.03, 0.3 + 0.9 * random() ** 3);
  }
  return bag.dots;
}

export const create = (ctx, place) => createIsland(ctx, place, {
  unitLy: 1000,
  axes: ANDROMEDA_AXES,
  block: { min: [-86, -86, -22], size: [172, 172, 44] },
  layer: 0.7,
  glsl: MATTER,
  balls: [
    { size: 1.0, squash: [1, 1.1, 1.3], light: 1.1 },
    { size: 5.2, squash: [0.92, 1.05, 1.35], color: [1, 0.76, 0.5], light: 0.12 },
    { size: 20, color: [0.95, 0.8, 0.66], light: 0.0016 },
  ],
  dots: clusters(),
  exposure: ({ radii }) => 1.15 + 0.5 * Math.min(1, radii / 3),
});

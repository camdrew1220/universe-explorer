// The Small Magellanic Cloud: a torn little galaxy that the large one and our own are pulling apart.
//
// Its 9,000 brightest stars here are real, and so are the maps of its stars (Gaia) and clouds (WISE).
// Pulsing stars show that it is far deeper than it looks from Earth, with its northeastern end
// some 25,000 light-years nearer. So from the side it is a long, ragged streamer.

import { createIsland } from '../island.js';
import { SMALL_CLOUD } from '../places/galaxies.js';
import { file } from './file.js';
import { loadKnots } from './knots.js';

// Everything in thousands of light-years: x to the northeast on the sky, z toward Earth.
const MATTER = `
  const float HALF = 10.5; // of the map
  const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  vec3 sky(vec2 q, float blur) { vec3 c = textureLod(uSky, q / (2.0 * HALF) + 0.5, max(log2(blur / 0.0137), 0.0)).rgb; return c * c; }
  void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust) {
    light = vec3(0.0); dust = vec3(0.0);
    if (length(p.xy) > 10.4) return;
    // Its middle runs aslant through the depth, and winds.
    float off = p.z - 0.75 * p.x - (textureLod(uNoise, vec3(p.xy * 0.045, 0.3), 1.0).r - 0.5) * 9.0;
    if (abs(off) > 9.5) return;
    vec4 wide = lumps(TURN * p * 0.085, blur * 0.085);
    float old = sky(p.xy, max(blur, 0.5)).b;
    light += vec3(1.0, 0.86, 0.70) * pow(old, 1.8) * exp(-off * off / 22.0) * smoothstep(9.5, 6.0, abs(off)) * (0.35 + 1.3 * wide.r) * 0.017;
    // Young stars and clouds of gas, each somewhere along the line of sight.
    float near = exp(-off * off / 7.0);
    if (near < 0.02) return;
    vec4 mid = lumps(p * TURN * 0.27, blur * 0.27);
    vec4 fine = lumps(TURN * p.zxy * 0.9 + mid.rgb * 0.3, blur * 0.9);
    vec2 q = p.xy + (mid.rg - 0.5) * 0.9 + (fine.rg - 0.5) * 0.35;
    // Each cloud of gas is somewhere of its own along the line of sight, and no deeper than it is wide.
    float at_ = off + (textureLod(uNoise, vec3(p.xy * 0.13, 0.7), 1.0).r - 0.5) * 3.0 + (fine.b - 0.5) * 2.2 + (mid.r - 0.5) * 2.5, thin = exp(-at_ * at_ / 0.13);
    vec3 seen = sky(q, max(blur, 0.05)), around = sky(q, 0.35);
    float torn = smoothstep(0.42, 0.66, mid.b * 0.55 + fine.b * 0.45);
    light += vec3(0.42, 0.62, 1.0) * (seen.g * 0.5 + around.g * 0.8) * near * torn * torn * (0.4 + fine.a) * 0.24;
    light += (vec3(1.0, 0.13, 0.27) + vec3(0.0, 0.25, 0.35) * seen.r) * seen.r * (0.2 + around.g * 3.0) * thin * (0.15 + 1.6 * torn * torn) * fine.a * 3.4;
    dust = vec3(0.62, 1.0, 1.46) * around.r * thin * torn * fine.g * 2.8;
  }`;

export async function create(ctx, place) {
  const { dots } = await loadKnots(file('small-magellanic-cloud.bin'), 24, { light: 1.3 });
  return createIsland(ctx, place, {
    unitLy: 1000,
    axes: SMALL_CLOUD.axes,
    block: { min: [-10.4, -10.4, -19], size: [20.8, 20.8, 38] },
    glsl: MATTER,
    leap: 'float leap(vec3 p) { return max(abs(p.z - 0.75 * p.x) - 12.5, 0.0) * 0.8; }', // it lies aslant in its block
    maps: { uSky: file('small-magellanic-cloud.webp') },
    dots,
    exposure: ({ radii }) => 1.3 + 0.5 * Math.min(1, radii / 3),
  });
}

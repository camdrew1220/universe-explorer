// The noise that every place is made of: one repeating block of 3D noise, made once on the
// graphics card (the same recipe as Explore's). Reading it costs a small part of working it out.

import { createNoise } from '../../../galaxy/noise.js';
import { SHARED } from '../materials.js';

/** `grain(p)` repeats every 1 in p: round lumps, fine round lumps, cloud, thin wisps, each 0 to 1. */
export const GRAIN = `
  uniform highp sampler3D uNoise;
  // Turned, so that repeats never line up.
  const mat3 TURN_A = mat3(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);
  const mat3 TURN_B = mat3(0.6, 0.0, 0.8, 0.64, 0.6, -0.48, -0.48, 0.8, 0.36);
  vec4 grain(vec3 p) { return texture(uNoise, p); }
  float weave(vec2 pixel) { return fract(52.9829189 * fract(dot(floor(pixel), vec2(0.06711056, 0.00583715)))); }`;

/** Makes the noise and hands it to everyone through `SHARED.uNoise`. */
export async function makeGrain(renderer) {
  const noise = createNoise(renderer);
  await noise.compile();
  while (!noise.ready) noise.step(16);
  SHARED.uNoise.value = noise.texture;
}

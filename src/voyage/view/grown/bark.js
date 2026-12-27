// The bark that all grown wood in Voyage shares. The pattern is the one of Explore's tree-ship,
// drawn once at the start.

import { createBark } from '../../../ship/tree/bark.js';

/** Uniforms for every material that shows wood. */
export const BARK = { uBark: { value: null }, uRelief: { value: null } };

export function bakeBark(renderer) {
  const { surface, relief } = createBark(renderer, 1024);
  BARK.uBark.value = surface;
  BARK.uRelief.value = relief;
}

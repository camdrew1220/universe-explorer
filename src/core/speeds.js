// Exact speeds. Speeds are kept in km/s as doubles; light speed is exact.

import { LIGHT_SPEED_KM_S } from './units.js';

export const FTL_WARNING = 'Impossible: faster than light.';

const preset = (id, label, kmPerSecond) =>
  Object.freeze({ id, label, kmPerSecond, fasterThanLight: kmPerSecond > LIGHT_SPEED_KM_S });

/** The main speed selector, slowest first. */
export const SPEEDS = Object.freeze([
  preset('orbital', 'Orbital speed', 8),
  preset('probe', 'Fastest spacecraft', 192),
  preset('c001', '1% light speed', LIGHT_SPEED_KM_S * 0.01),
  preset('c010', '10% light speed', LIGHT_SPEED_KM_S * 0.1),
  preset('c050', '50% light speed', LIGHT_SPEED_KM_S * 0.5),
  preset('c1', 'Light speed', LIGHT_SPEED_KM_S),
  preset('c10', '10x light speed', LIGHT_SPEED_KM_S * 10),
  preset('c100', '100x light speed', LIGHT_SPEED_KM_S * 100),
  preset('c1000', '1,000x light speed', LIGHT_SPEED_KM_S * 1000),
  preset('c1e6', '1 million x light speed', LIGHT_SPEED_KM_S * 1e6),
  preset('c1e8', '100 million x light speed', LIGHT_SPEED_KM_S * 1e8),
  preset('c1e10', '10 billion x light speed', LIGHT_SPEED_KM_S * 1e10),
]);

/** Slower speeds for flying close to planets and small moons. */
export const FINE_SPEEDS = Object.freeze([
  preset('fine-50m', 'Fine: 50 m/s', 0.05),
  preset('fine-500m', 'Fine: 500 m/s', 0.5),
  preset('fine-2km', 'Fine: 2 km/s', 2),
]);

const EFFORT_FLOOR_KM_S = 0.05;
const DECADES_TO_LIGHT = Math.log10(1 + LIGHT_SPEED_KM_S / EFFORT_FLOOR_KM_S);
const DECADES_BEYOND = 10; // from light speed to the top speed
const EFFORT_AT_LIGHT = 0.69;

/**
 * 0 at rest to 1 at the top speed. Speeds here span seventeen powers of ten, so this
 * follows the logarithm. Used for engine glow, sound, dust and camera movement.
 * Most of the range belongs to the speeds up to light speed. Above it the climb is
 * gentler, and quickest at first, so 1,000x still feels fast with 10 billion x above it.
 */
export function speedEffort(kmPerSecond) {
  if (kmPerSecond <= LIGHT_SPEED_KM_S) return (EFFORT_AT_LIGHT * Math.log10(1 + kmPerSecond / EFFORT_FLOOR_KM_S)) / DECADES_TO_LIGHT;
  const beyond = Math.min(1, Math.log10(kmPerSecond / LIGHT_SPEED_KM_S) / DECADES_BEYOND);
  return EFFORT_AT_LIGHT + (1 - EFFORT_AT_LIGHT) * beyond ** 0.7;
}

const byId = new Map([...FINE_SPEEDS, ...SPEEDS].map((speed) => [speed.id, speed]));

export function getSpeed(id) {
  const speed = byId.get(id);
  if (!speed) throw new Error(`Unknown speed: ${id}`);
  return speed;
}

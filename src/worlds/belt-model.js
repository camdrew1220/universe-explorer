// Example orbits for the belt overlay. The spread follows published surveys:
// the main belt with its Kirkwood gaps, Jupiter's Trojans, and the Kuiper belt
// with Pluto-like, classical and scattered groups. Pure math.

import { AU_KM } from '../core/units.js';

export function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Distances (au) where Jupiter's pull has cleared asteroids out.
export const KIRKWOOD_GAPS = Object.freeze([[2.502, 0.018], [2.825, 0.016], [2.958, 0.012], [3.279, 0.035]]);

const TAU = Math.PI * 2;
const between = (random, a, b) => a + (b - a) * random();
const spread = (random, sigma) => sigma * Math.sqrt(-2 * Math.log(1 - random())); // Rayleigh

/** Heliocentric ecliptic position in km from an orbit (au and radians). */
export function orbitPoint({ a, e, i, node, w, anomaly }) {
  let E = anomaly;
  for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - anomaly) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const u = Math.atan2(y, x) + w;
  const r = Math.hypot(x, y) * AU_KM;
  return {
    x: r * (Math.cos(node) * Math.cos(u) - Math.sin(node) * Math.sin(u) * Math.cos(i)),
    y: r * (Math.sin(node) * Math.cos(u) + Math.cos(node) * Math.sin(u) * Math.cos(i)),
    z: r * Math.sin(u) * Math.sin(i),
  };
}

function mainBeltOrbit(random) {
  for (;;) {
    const a = random() < 0.045 ? between(random, 3.9, 4.0) : between(random, 2.12, 3.35);
    if (a < 3.5 && KIRKWOOD_GAPS.some(([gap, half]) => Math.abs(a - gap) < half)) continue;
    const e = Math.min(0.35, spread(random, 0.1));
    return { a, e, i: Math.min(0.55, spread(random, 0.11)), node: TAU * random(), w: TAU * random(), anomaly: TAU * random() };
  }
}

function kuiperOrbit(random) {
  const kind = random();
  const free = { node: TAU * random(), w: TAU * random(), anomaly: TAU * random() };
  if (kind < 0.24) return { a: between(random, 39.2, 39.7), e: between(random, 0.08, 0.3), i: Math.min(0.6, spread(random, 0.18)), ...free };
  if (kind < 0.84) return { a: between(random, 42, 47.6), e: Math.min(0.18, spread(random, 0.055)), i: random() < 0.5 ? spread(random, 0.035) : Math.min(0.6, spread(random, 0.2)), ...free };
  const a = between(random, 48, 95);
  return { a, e: 1 - between(random, 33, 38) / a, i: Math.min(0.8, spread(random, 0.25)), ...free };
}

/** @returns {Float32Array} x, y, z in km from the Sun */
export function mainBelt(count, seed = 1) {
  const random = randomSource(seed);
  return fill(count, () => orbitPoint(mainBeltOrbit(random)));
}
export function kuiperBelt(count, seed = 2) {
  const random = randomSource(seed);
  return fill(count, () => orbitPoint(kuiperOrbit(random)));
}
/** Two swarms sharing Jupiter's orbit, 60 degrees ahead of it and behind it. */
export function trojans(count, jupiterPosition, seed = 3) {
  const random = randomSource(seed);
  const here = Math.atan2(jupiterPosition.y, jupiterPosition.x);
  return fill(count, () => {
    const side = random() < 0.58 ? 1 : -1; // the leading swarm is larger
    const longitude = here + side * (Math.PI / 3) + (random() + random() + random() - 1.5) * 0.36;
    const i = Math.min(0.6, spread(random, 0.18));
    const node = TAU * random();
    return orbitPoint({ a: 5.2 + (random() - 0.5) * 0.12, e: spread(random, 0.04), i, node, w: 0, anomaly: longitude - node });
  });
}
function fill(count, next) {
  const out = new Float32Array(count * 3);
  for (let n = 0; n < count; n++) {
    const p = next();
    out.set([p.x, p.y, p.z], n * 3);
  }
  return out;
}

// The roots of a ship. The graphics card bends them (see ROOT in wood.js); `rootAt` is the same
// curve for the few places where the light at a tip must be known.

import * as THREE from 'three';
import { createRandom } from '../../rules/math.js';
import { hullRadius, TAIL } from '../shapes.js';

const STEPS = 26;
const SIDES = 7;
const TWIGS = 2; // side roots on each
/** How many roots a ship has at each level, and how long they are. */
export const ROOTS = [3, 7, 10, 13];
export const ROOT_LENGTH = [2.3, 5.2, 6.7, 8.2];

/** @returns the same roots for the same seed, as growRootSet in shapes.js has them */
export function rootSet(seed = 9, count = ROOTS[3]) {
  const random = createRandom(seed);
  return Array.from({ length: count }, (_, i) => {
    const level = ROOTS.findIndex((n) => i < n);
    return {
      angle: i * 2.39996 + 0.4, reach: 0.72 + 0.4 * random(), phase: random() * 6.28, curl: (random() - 0.5) * 1.4, thick: 0.75 + 0.5 * random(),
      born: level === 0 ? -9 : level - 1 + 0.15 * ((i * 0.618) % 1),
    };
  });
}

export function rootGeometry(roots) {
  const position = [];
  const root = [];
  const more = [];
  const index = [];
  const add = (one, steps, sides, extra) => {
    const first = position.length / 3;
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= sides; j++) {
        position.push((j / sides) * Math.PI * 2, i / steps, 0);
        root.push(one.angle, one.reach, one.phase, one.curl);
        more.push(one.thick, ...extra);
        if (i && j) {
          const a = first + (i - 1) * (sides + 1) + j - 1;
          index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1);
        }
      }
    }
  };
  roots.forEach((one, k) => {
    add(one, STEPS, SIDES, [one.born, -1, 0]);
    for (let n = 0; n < TWIGS; n++) add(one, 9, 4, [Math.max(1, Math.floor(one.born)) + 0.05 + 0.1 * n, // grown by the next whole level, or it would stay full of light
      0.34 + 0.24 * n + 0.08 * Math.sin(k * 5), (n ? -1 : 1) * (1.1 + 0.5 * Math.sin(k * 3))]);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(position.length), 3));
  geometry.setAttribute('root', new THREE.Float32BufferAttribute(root, 4));
  geometry.setAttribute('more', new THREE.Float32BufferAttribute(more, 4));
  geometry.setIndex(index);
  return geometry;
}

/** @param pose the values of the root material's uniforms: spread, length, sway, clock, bendX, bendY */
export function rootAt({ angle, reach, phase, curl }, t, { spread, length, sway, clock, bendX, bendY }, target = new THREE.Vector3()) {
  const long = length * reach;
  const base = TAIL - 0.35;
  if (t < 0) {
    const z = base + t * 15;
    const r = hullRadius(z) * 0.94;
    return target.set(Math.cos(angle + (z - base) * 0.42) * r, Math.sin(angle + (z - base) * 0.42) * r, z);
  }
  const open = 0.13 + spread * (0.95 + 0.25 * Math.sin(phase * 3)) * (1 - 0.35 * t * spread);
  const wave = sway * t * (Math.sin(clock * 1.7 - t * 3.4 + phase) * 0.55 + Math.sin(clock * 0.9 - t * 2 + phase * 2.3) * 0.45);
  const wave2 = sway * t * Math.sin(clock * 1.3 - t * 3 + phase * 1.7) * 0.7;
  const r = 0.29 + long * Math.sin(open) * t ** (0.9 + spread * 0.2) + curl * t * t * 0.4;
  const a = angle + t * curl * 0.5;
  const gnarl = 0.028 * long * t;
  return target.set(
    Math.cos(a) * r + wave + bendX * t * t * long + gnarl * Math.sin(t * 10 + phase * 3),
    Math.sin(a) * r + wave2 + bendY * t * t * long + gnarl * Math.cos(t * 8 + phase * 5),
    base + long * Math.cos(open) * t * (1 - 0.1 * spread * t),
  );
}

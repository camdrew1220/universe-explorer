// The crest of The Last to Leave: two branches that fork above its brow like antlers, with a lamp at
// every tip. No other ship has one. Young or withered, it is known by this.

import * as THREE from 'three';
import { mix } from '../../rules/math.js';
import { hullRadius } from '../shapes.js';
import { createBuilder } from './build.js';
import { createFlowers } from './flowers.js';
import { grownMaterial } from './wood.js';

const Z = -1.9; // just behind the window
const v = (x, y, z) => new THREE.Vector3(x, y, z);

function grow() {
  const builder = createBuilder();
  const tips = [];
  const branch = (from, way, length, thick, bend) => {
    const points = [from];
    const heading = way.clone().normalize();
    const STEPS = 12;
    for (let i = 1; i <= STEPS; i++) {
      heading.addScaledVector(bend, 1 / STEPS).normalize();
      points.push(points[i - 1].clone().addScaledVector(heading, length / STEPS));
    }
    builder.tube(points, (t) => thick * mix(1, 0.34, t), { sides: 7, moss: 0.2, fill: () => 0.5, seed: length * 9 });
    return { points, heading };
  };
  for (const side of [-1, 1]) {
    const foot = v(side * 0.42, hullRadius(Z) * 0.86, Z);
    const stem = branch(foot, v(side * 0.55, 1, 0.1), 2.3, 0.15, v(side * 0.5, 0.1, 0.5));
    const forks = [
      branch(stem.points[5], v(side * 0.1, 1, -0.75), 1.5, 0.095, v(-side * 0.2, 0.7, 0.3)),
      branch(stem.points[8], v(side * 1, 0.55, -0.1), 1.35, 0.085, v(0, 0.9, 0.1)),
      branch(stem.points[12], v(side * 0.15, 0.9, 0.5), 1.5, 0.08, v(-side * 0.3, 0.8, -0.2)),
    ];
    for (const { points, heading } of forks) tips.push({ point: points.at(-1), axis: heading.clone(), size: 0.62, born: -9, index: 0, phase: tips.length * 1.3 });
  }
  return { geometry: builder.geometry(), tips };
}
let grown = null;

/** @param look the wood of the ship that wears it @param rgb the color of its lamps */
export function createCrest(look, rgb, fine = null) {
  grown ??= grow();
  const group = new THREE.Group();
  const wood = new THREE.Mesh(grown.geometry, grownMaterial('wood', { ...look, uBroken: { value: 0 } }, { value: 3 }));
  wood.frustumCulled = false;
  const lamps = createFlowers(grown.tips, { value: 3 }, rgb, { halo: fine ? 1.5 : 2.6, fine });
  lamps.uniforms.uLit.value = 1;
  group.add(wood, lamps.group);
  return {
    group, tips: grown.tips,
    /** Bows forward around its foot. @param angle in radians */
    bow(angle) {
      const y = hullRadius(Z) * 0.86;
      group.rotation.x = -angle;
      group.position.set(0, y - y * Math.cos(angle) - Z * Math.sin(angle), Z - Z * Math.cos(angle) + y * Math.sin(angle));
    },
    /** @param light of its lamps, 0 to about 2 */
    glow(light) {
      lamps.uniforms.uPower.value = light;
      lamps.uniforms.uOpen.value = 0.25 + 0.6 * Math.min(1, light);
      lamps.uniforms.uWither.value = 1 - Math.min(1, light * 1.5);
    },
  };
}

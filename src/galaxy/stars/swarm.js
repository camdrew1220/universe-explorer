// The stars of a cluster as points, and the glow of the ones too faint to show one by one.

import * as THREE from 'three';
import { starColor } from '../../sky/star-catalog.js';
import { ABSOLUTE_LY, createStarMaterial } from '../../sky/star-look.js';

const DEEPEN = 1.5; // in a crowd, stars this pale would all look white

const PIECE = 3000; // stars to lay out at once
const PIECE_COST = 3e6; // for engine/work.js, about a third of a millisecond

/**
 * Makes a swarm a piece at a time, for engine/work.js.
 * @param stars any iterable of `{ x, y, z, absolute, colorIndex }`: light-years from the middle, and absolute magnitude
 */
export function* layOut(stars, count, onDone) {
  const position = new Float32Array(count * 3);
  const absolute = new Float32Array(count);
  const color = new Float32Array(count * 3);
  let i = 0;
  for (const star of stars) {
    position.set([star.x, star.y, star.z], i * 3);
    absolute[i] = star.absolute;
    color.set(starColor(star.colorIndex).map((channel) => channel ** DEEPEN), i * 3);
    i += 1;
    if (i % PIECE === 0) yield PIECE_COST;
  }
  onDone(createSwarm({ position, absolute, color }));
}

/** Set `share` (0 to 1) each frame to fade it, `pixelRatio`, and through a telescope its `power`. */
function createSwarm({ position, absolute, color }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('absolute', new THREE.BufferAttribute(absolute, 1));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const material = createStarMaterial(`
    attribute float absolute;
    void main() {
      vec4 seen = modelViewMatrix * vec4(position, 1.0);
      showStar(seen.xyz, magnitudeAt(absolute, length(seen.xyz)), color);
    }`);
  material.vertexColors = true;
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  return {
    points,
    set({ share, pixelRatio, power = 1 }) {
      material.uniforms.gathered.value = 5 * Math.log10(power); // as if the ship were that much nearer
      material.uniforms.brightness.value = share;
      material.uniforms.pixelRatio.value = pixelRatio;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

export const absoluteMagnitude = (magnitude, ly) => magnitude - 5 * Math.log10(ly / ABSOLUTE_LY);

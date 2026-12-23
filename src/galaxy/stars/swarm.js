// The stars of a cluster as points, and the glow of the ones too faint to show one by one.

import * as THREE from 'three';
import { starColor } from '../../sky/star-catalog.js';
import { ABSOLUTE_LY, createStarMaterial } from '../../sky/star-look.js';

const DEEPEN = 1.5; // in a crowd, stars this pale would all look white

/**
 * @param stars `{ x, y, z, absolute, colorIndex }`: light-years from the middle, and absolute magnitude
 * Set `share` (0 to 1) each frame to fade it, and `pixelRatio`.
 */
export function createSwarm(stars) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(stars.flatMap(({ x, y, z }) => [x, y, z]), 3));
  geometry.setAttribute('absolute', new THREE.Float32BufferAttribute(stars.map(({ absolute }) => absolute), 1));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(stars.flatMap(({ colorIndex }) => starColor(colorIndex).map((channel) => channel ** DEEPEN)), 3));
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
    set({ share, pixelRatio }) {
      material.uniforms.brightness.value = share;
      material.uniforms.pixelRatio.value = pixelRatio;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

export const absoluteMagnitude = (magnitude, ly) => magnitude - 5 * Math.log10(ly / ABSOLUTE_LY);

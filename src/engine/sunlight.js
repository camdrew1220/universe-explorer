// Sunlight with a real inverse-square falloff.
//
// Exposure follows the camera like an eye adapting: a white surface at the
// camera's distance from the Sun always has radiance SUNLIT_WHITE. Things
// nearer the Sun are brighter than that and things farther out are dimmer, in
// the true ratio. Exposure is applied to the light itself, so the HDR image
// stays in half-float range everywhere from Mercury to Pluto.

import * as THREE from 'three';
import { distance, length } from '../core/vec3.js';

export const SUNLIT_WHITE = 1.6;

export function createSunlight(view, system) {
  const sun = system.get('sun');
  const light = new THREE.PointLight(0xffffff, 1, 0, 2);
  view.getLayer('space').scene.add(light);
  let cameraDistanceKm = 1;

  return {
    light,
    /** Call after view.setCamera and before anything reads irradiance. */
    update() {
      view.place(light, sun.position);
      cameraDistanceKm = Math.max(sun.radiusKm, length(view.relativeKm(sun.position)));
      light.intensity = Math.PI * SUNLIT_WHITE * cameraDistanceKm ** 2;
    },
    /** Exposed irradiance at a position, for custom shaders. Multiply by albedo / PI. */
    irradianceAt(position) {
      const d = Math.max(sun.radiusKm, distance(position, sun.position));
      return Math.PI * SUNLIT_WHITE * (cameraDistanceKm / d) ** 2;
    },
  };
}

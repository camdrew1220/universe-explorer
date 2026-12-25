// Starlight with a real inverse-square falloff: the Sun's, or another star's near that star.
//
// Exposure follows the camera like an eye adapting: a white surface at the
// camera's distance from the star always has radiance SUNLIT_WHITE. Things
// nearer the star are brighter than that and things farther out are dimmer, in
// the true ratio. Exposure is applied to the light itself, so the HDR image
// stays in half-float range everywhere from Mercury to Pluto.
//
// There is one light, and it belongs to the star that shines brightest here. It changes
// hands between the stars, where nothing but the ship is near enough to be lit, and the
// ship lights itself (flight/index.js).

import * as THREE from 'three';
import { distanceKm } from '../core/frames.js';
import { starlightAt } from '../core/starlight.js';
import { length } from '../core/vec3.js';

export const SUNLIT_WHITE = 1.6;
// Past this, about 100 light-years, the light stands nearer on the same line and is as much weaker: the
// graphics card cannot hold the squares of such distances, and whatever it lights would turn black.
const FARTHEST_KM = 1e15;

export function createSunlight(view, atlas) {
  const light = new THREE.PointLight(0xffffff, 1, 0, 2);
  view.getLayer('space').scene.add(light);
  let source = starlightAt(view.cameraPosition(), atlas.stars);
  let cameraKm = 1;

  return {
    light,
    /** The star that lights the camera's surroundings: `{ star, direction, km, light, strength, lead }`. */
    get source() { return source; },
    /**
     * Call after view.setCamera and before anything reads irradiance.
     * @param sunKm how far from the star the eye is adapted to, if not to where the camera is: through the telescope
     */
    update(sunKm = null) {
      source = starlightAt(view.cameraPosition(), atlas.stars);
      const { star } = source;
      view.place(light, star.position);
      const km = length(view.relativeKm(star.position));
      cameraKm = Math.max(star.radiusKm, sunKm ?? km);
      const nearer = Math.min(1, FARTHEST_KM / km);
      light.position.multiplyScalar(nearer);
      light.intensity = Math.PI * SUNLIT_WHITE * (cameraKm * nearer) ** 2;
    },
    /** Exposed irradiance at a position near the same star, for custom shaders. Multiply by albedo / PI. */
    irradianceAt(position) {
      const d = Math.max(source.star.radiusKm, distanceKm(position, source.star.position));
      return Math.PI * SUNLIT_WHITE * (cameraKm / d) ** 2;
    },
  };
}

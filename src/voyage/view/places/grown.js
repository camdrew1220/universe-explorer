// What the places are made of. Each is `solid()` with its own grain painted into it on the graphics
// card, so it still takes every light of the scene. In the code that `paint`, `rough` and `glow` add,
// `vWorldAt` is a spot in the world and `vOwnAt` the same spot in the shape's own measure.

import * as THREE from 'three';
import { SHARED, solid } from '../materials.js';
import { GRAIN } from './grain.js';

/**
 * @param head GLSL before main: uniforms and functions
 * @param shape GLSL that may bend `normal` (in view space) and prepare values
 * @param paint GLSL that may change `diffuseColor` and `roughnessFactor`
 * @param fiber the shape has the attribute `fiber` (forms.js), handed on as `vFiber`
 * @param light GLSL that may add to `outgoingLight` once all lights are in
 */
export function grown({ uniforms = {}, head = '', shape = '', paint = '', light = '', smooth = false, fiber = false, ...look }) {
  const material = solid({ flat: !smooth, ...look });
  const own = { uNoise: SHARED.uNoise, uTime: SHARED.uTime, ...uniforms };
  Object.assign(material.userData.uniforms, uniforms);
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    before(shader);
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorldAt, vOwnAt, vFiber;${fiber ? 'attribute vec3 fiber;' : ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vOwnAt = position;
        vFiber = ${fiber ? 'fiber' : 'position'};
        vec4 worldAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          worldAt = instanceMatrix * worldAt;
        #endif
        vWorldAt = (modelMatrix * worldAt).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorldAt, vOwnAt, vFiber; uniform float uTime;${GRAIN}${head}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${shape}`)
      .replace('#include <lights_physical_fragment>', `${paint}\n#include <lights_physical_fragment>`)
      .replace('#include <opaque_fragment>', `${light}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${fiber}${smooth}` + head + shape + paint + light;
  return material;
}

/** Tilts `normal` by the slope of a height written as GLSL in terms of `at`. */
export const relief = (height, at, step, strength) => `{
  vec3 bumpAt = ${at}; float bumpHere, bumpX, bumpY, bumpZ;
  { vec3 at = bumpAt; bumpHere = ${height}; }
  { vec3 at = bumpAt + vec3(${step}, 0.0, 0.0); bumpX = ${height}; }
  { vec3 at = bumpAt + vec3(0.0, ${step}, 0.0); bumpY = ${height}; }
  { vec3 at = bumpAt + vec3(0.0, 0.0, ${step}); bumpZ = ${height}; }
  vec3 slope = vec3(bumpX - bumpHere, bumpY - bumpHere, bumpZ - bumpHere) * ${strength};
  normal = normalize(normal - (viewMatrix * vec4(slope, 0.0)).xyz);
}`;

/** Weathered stone in layers. @param ember fire in its cracks, 0 to 1, in `userData.uniforms.uEmber` */
export function stoneMaterial({ tint = [0.3, 0.26, 0.34], rim = [0, 0, 0], pale = [0.6, 0.52, 0.66], ember = [0, 0, 0], scale = 0.09, smooth = false } = {}) {
  return grown({
    tint, rough: 0.9, rim, smooth,
    uniforms: { uPale: { value: new THREE.Color(...pale) }, uEmber: { value: new THREE.Color(...ember) } },
    head: 'uniform vec3 uPale, uEmber;',
    shape: `
      vec3 stoneAt = vWorldAt * ${scale.toFixed(4)};
      vec4 stoneBroad = grain(TURN_A * stoneAt * 0.35), stoneFine = grain(TURN_B * stoneAt * 1.7);
      float layer = stoneAt.y * 1.1 + stoneBroad.b * 0.7;
      float strata = grain(vec3(0.3, layer, 0.6)).b * 0.6 + grain(vec3(0.7, layer * 3.1, 0.1)).b * 0.4;
      ${relief('grain(TURN_B * at * 1.7).r * 0.6 + grain(TURN_A * at * 4.3).g * 0.3', 'stoneAt', '0.02', '1.5')}`,
    paint: `
      float worn = smoothstep(0.36, 0.66, strata * 0.6 + stoneFine.b * 0.4);
      diffuseColor.rgb = mix(diffuseColor.rgb, uPale * 0.55, worn) * (0.45 + 0.8 * stoneFine.r);
      roughnessFactor = 0.95 - 0.25 * worn;`,
    light: `
      float seam = pow(smoothstep(0.86, 1.0, stoneFine.a), 2.0) + 0.8 * pow(smoothstep(0.88, 1.0, grain(TURN_A * stoneAt * 4.1).a), 2.0);
      outgoingLight += uEmber * seam * (0.4 + 1.2 * stoneBroad.r) * (0.75 + 0.25 * sin(uTime * 0.9 + stoneAt.x * 3.0));`,
  });
}

/** Old wood with a deep grain that runs with it. For shapes with a `fiber`, such as every `smoothTube`. */
export function barkMaterial({ tint = [0.2, 0.13, 0.09], rim = [0.2, 0.09, 0.05], side = THREE.FrontSide } = {}) {
  return grown({
    tint, rough: 0.86, rim, smooth: true, fiber: true, side,
    shape: `
      vec3 woodAt = vFiber * vec3(0.62, 0.05, 0.62);
      ${relief('grain(at).b * 0.75 + grain(at * vec3(2.9, 2.0, 2.9) + 0.3).b * 0.4', 'woodAt', '0.02', '1.5')}
      vec4 wood = grain(woodAt), woodFine = grain(woodAt * vec3(2.9, 2.0, 2.9) + 0.3);`,
    paint: 'float furrow = smoothstep(0.3, 0.66, wood.b * 0.6 + woodFine.b * 0.4); diffuseColor.rgb *= 0.07 + 1.3 * furrow; roughnessFactor = 0.95 - 0.25 * furrow;',
  });
}

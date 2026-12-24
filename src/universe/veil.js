// The dust of the Milky Way in front of everything beyond it. From home the measured map of
// Schlegel, Finkbeiner and Davis says how much hides each part of the sky. Away from home that
// map is wrong, so the dust of the 3D model takes over, along with the model itself (sky/handover.js).

import * as THREE from 'three';
import { MODEL_AXES, toModel } from '../galaxy/milky-way/model.js';
import { MAP_WIDTH } from '../galaxy/milky-way/paint.js';
import { mapShare } from '../sky/handover.js';
import { DUST_MAP } from './catalog.js';

const FAR_KLY = 4000; // from here on the whole Milky Way is too small to hide anything

/** `veil(ray, mpc)`: the share of red, green and blue light that gets through from that far along a direction in the app's axes. */
export const VEIL = `
  uniform sampler2D uDustSky, uDustDisk;
  uniform vec3 uFromCenter; // the eye in the Milky Way model's axes, thousands of light-years
  uniform mat3 uToModel;
  uniform float uHomeDust; // share of the measured map
  uniform float uNoDust;
  float dustInDisk(vec3 ray, float far) {
    float slope = abs(ray.z) < 1e-4 ? 1e-4 : ray.z;
    float a = (-0.4 - uFromCenter.z) / slope, b = (0.4 - uFromCenter.z) / slope;
    float from = clamp(min(a, b), 0.0, far), to = clamp(max(a, b), 0.0, far);
    // Only the part above the disk itself.
    float along = -dot(uFromCenter.xy, ray.xy) / max(dot(ray.xy, ray.xy), 1e-6), flat_ = length(ray.xy);
    from = max(from, along - 56.0 / flat_); to = min(to, along + 56.0 / flat_);
    if (to <= from) return 0.0;
    float sum = 0.0;
    for (int i = 0; i < 6; i++) {
      vec3 p = uFromCenter + ray * mix(from, to, (float(i) + 0.5) / 6.0);
      float m = textureLod(uDustDisk, p.xy / ${MAP_WIDTH.toFixed(1)} + 0.5, 2.0).a;
      sum += m * m * exp(-pow(abs(p.z) / 0.13, 1.5));
    }
    return sum * (to - from) / 6.0 * 7.0;
  }
  vec3 veil(vec3 direction, float mpc) {
    if (uNoDust > 0.5) return vec3(1.0);
    vec3 ray = uToModel * direction;
    float depth = 0.0;
    if (uHomeDust > 0.0) {
      vec2 at = vec2(atan(ray.y, -ray.x) / 6.2831853, ray.z * 0.5 + 0.5);
      float root = textureLod(uDustSky, vec2(fract(at.x), at.y), 0.0).r;
      depth += uHomeDust * root * root * 4.0 * 2.5;
    }
    if (uHomeDust < 1.0) depth += (1.0 - uHomeDust) * dustInDisk(ray, min(mpc * 3261.56, 1e6));
    return exp(-min(depth, 30.0) * vec3(0.66, 1.0, 1.40));
  }`;

/** @param diskMap returns the Milky Way model's map of its disk, which is made anew when the quality changes */
export function createVeil({ view, atlas }, diskMap) {
  const blank = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat);
  blank.needsUpdate = true;
  let sky = null;
  const uniforms = {
    uDustSky: { value: blank }, uDustDisk: { value: blank }, uFromCenter: { value: new THREE.Vector3() },
    uToModel: { value: new THREE.Matrix3().set(...MODEL_AXES.flatMap(({ x, y, z }) => [x, y, z])) }, uHomeDust: { value: 1 }, uNoDust: { value: 0 },
  };
  return {
    /** Share these with every material that uses VEIL. */
    uniforms,
    /** @param dust from decodeSky */
    setSky(dust) {
      sky?.dispose();
      sky = new THREE.DataTexture(dust, DUST_MAP.width, DUST_MAP.height, THREE.RedFormat);
      Object.assign(sky, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, needsUpdate: true });
      uniforms.uDustSky.value = sky;
    },
    update() {
      const at = view.cameraPosition();
      uniforms.uFromCenter.value.set(...toModel(at)).divideScalar(1000);
      uniforms.uHomeDust.value = mapShare(atlas.lyFromHome(at));
      uniforms.uNoDust.value = uniforms.uFromCenter.value.length() > FAR_KLY ? 1 : 0;
      uniforms.uDustDisk.value = diskMap();
    },
  };
}

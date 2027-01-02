// Leaves: every one unfolds, flutters, folds and falls on the graphics card.

import * as THREE from 'three';
import { farMaterial, SHARED } from '../materials.js';
import { LIGHTS } from './wood.js';

const ROWS = [[0, 0.015, 0], [0.13, 0.13, 0.02], [0.34, 0.235, 0.05], [0.58, 0.225, 0.05], [0.8, 0.125, 0.0], [1, 0, -0.09]]; // along, half as wide, arched

/** One leaf, folded along its middle: six rows of three points, growing along +Y. */
export function leafShape() {
  const position = [];
  const index = [];
  ROWS.forEach(([along, half, arch], i) => {
    position.push(-half, along, arch + half * 0.42, 0, along, arch, half, along, arch + half * 0.42);
    if (i) {
      const a = (i - 1) * 3;
      for (const k of [0, 1]) index.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3);
    }
  });
  return { position, index };
}
const instanced = (array, size) => new THREE.InstancedBufferAttribute(new Float32Array(array), size);

const HEAD = `
  attribute vec4 spot, axis, face; attribute vec2 more;
  uniform float uLevel, uClock, uGust, uFold, uWither, uSail;
  varying vec3 vLeaf; varying float vFresh, vNearSap;`;
const SHAPE = `
  float phase = axis.w;
  float g = smoothstep(more.x, more.x + 0.3, uLevel);
  float falls = smoothstep(more.y * 0.8, more.y * 0.8 + 0.2, uWither);
  // Slow swaying together, quick fluttering alone.
  float sway = sin(uClock * 1.1 + spot.z * 0.55 + spot.x * 0.4);
  float flutter = sin(uClock * (3.6 + 1.5 * sin(phase * 7.0)) + phase * 5.0);
  vec3 a = normalize(axis.xyz + vec3(0.13 * sway + 0.08 * flutter, 0.08 * flutter, 0.0) + vec3(0.0, -0.12, 0.55) * uGust
    + vec3(0.0, -0.35, 1.0) * max(uFold, 0.0) - vec3(0.0, 0.0, 0.7) * max(-uFold, 0.0)
    + vec3(normalize(spot.xy + vec2(0.0, 0.001)) * 1.1, -0.35) * uSail);
  vec3 across = normalize(cross(a, face.xyz + vec3(0.16 * flutter, 0.0, 0.0)));
  vec3 up = cross(across, a);
  // Unfolding from the middle: narrow at first, then broad.
  float broad = smoothstep(0.35, 1.0, g) * (1.0 - 0.55 * max(uFold, 0.0));
  float size = spot.w * g * (1.0 - falls) * (1.0 + 1.1 * uSail);
  vec3 grownAt = spot.xyz + vec3(sway * 0.04, 0.02 * flutter, 0.0)
    + (across * position.x * (0.25 + 0.75 * broad) * 1.12 + a * position.y + up * position.z * (2.0 - broad)) * size;
  vLeaf = vec3(position.x * 4.2, position.y, face.w);
  vFresh = 4.0 * g * (1.0 - g);
  vec3 objectNormal = normalize(up - across * sign(position.x) * 0.36 + face.xyz * 0.55);
  // The light of the ship comes from its hull: leaves close to it and turned to it catch the most.
  vec3 toSap = vec3(0.0, 0.0, spot.z) - grownAt;
  vNearSap = (0.34 + 1.05 * exp(-max(0.0, length(toSap) - 1.2) * 0.62)) * (0.62 + 0.5 * abs(dot(objectNormal, normalize(toSap))));`;

/** @param level `{ value }`, how far the leaves have grown, 0 to 3 */
export function createLeaves(list, level) {
  const { position, index } = leafShape();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.setAttribute('spot', instanced(list.flatMap((l) => [l.point.x, l.point.y, l.point.z, l.size]), 4));
  geometry.setAttribute('axis', instanced(list.flatMap((l) => [l.axis.x, l.axis.y, l.axis.z, l.phase]), 4));
  geometry.setAttribute('face', instanced(list.flatMap((l) => [l.face.x, l.face.y, l.face.z, l.tint]), 4));
  geometry.setAttribute('more', instanced(list.flatMap((l) => [l.born, l.order]), 2));
  geometry.instanceCount = list.length;
  const uniforms = {
    uTime: SHARED.uTime, uLevel: level,
    uClock: { value: 0 }, // for swaying
    uGust: { value: 0 }, // 0 still air, 1 full speed
    uFold: { value: 0 }, // 1 folded shut, below 0 spread to catch the air
    uSail: { value: 0 }, // 1 wide open in the light of a star
    uWither: { value: 0 }, // they fall one after another
    uGlow: { value: new THREE.Color(0, 0, 0) }, // light of their own
    uVein: { value: new THREE.Color(0, 0, 0) },
    uYoung: { value: new THREE.Color(0.19, 0.32, 0.07) },
    uOld: { value: new THREE.Color(0.04, 0.135, 0.042) },
  };
  const material = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0, side: THREE.DoubleSide });
  material.customProgramCacheKey = () => 'voyage-leaves';
  material.userData.far = () => farMaterial(`${HEAD}
    void main() { ${SHAPE}
      vec4 at = modelViewMatrix * vec4(grownAt, 1.0);
      vFar = length(at.xyz);
      gl_Position = projectionMatrix * at;
    }`, uniforms);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <beginnormal_vertex>', SHAPE)
      .replace('#include <begin_vertex>', 'vec3 transformed = grownAt;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uGlow, uVein, uYoung, uOld; uniform float uTime, uWither;
        varying vec3 vLeaf; varying float vFresh, vNearSap; float gVein;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        gVein = smoothstep(0.12, 0.02, abs(vLeaf.x));
        gVein = max(gVein, 0.55 * smoothstep(0.13, 0.0, abs(fract(vLeaf.y * 6.0 - abs(vLeaf.x) * 1.3) - 0.5)) * smoothstep(0.0, 0.12, abs(vLeaf.x)));
        vec3 green = mix(uOld, uYoung, smoothstep(0.1, 0.9, vLeaf.z) * 0.75 + 0.25 * vLeaf.y);
        green = mix(green, vec3(0.42, 0.17, 0.05), max(0.75 * smoothstep(0.95, 0.97, vLeaf.z) * step(vLeaf.z, 0.999), 0.8 * smoothstep(0.0, 0.5, uWither)));
        diffuseColor.rgb = green * (0.82 + 0.5 * gVein);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * uGlow * (0.7 + 0.6 * vLeaf.y) * vNearSap * mix(vec3(1.0), vec3(1.5, 0.98, 0.6), smoothstep(0.5, 1.2, vNearSap)) + uVein * gVein * (1.1 - 0.7 * vLeaf.y) + vec3(0.55, 1.0, 0.25) * vFresh * 0.7;`)
      .replace('#include <lights_fragment_begin>', LIGHTS);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// Long fine threads that hang from a grown ship and drift behind it, with beads of light running down
// each: hair, or the moss of a very old tree. Only the ships of Chapter 2 have them.

import * as THREE from 'three';
import { SHARED } from '../materials.js';

const STEPS = 30;

/**
 * @param list `{ point, way, long, phase, thick? }`: where each begins and which way it first goes, in the axes of the ship
 * @param rgb their color @param core the color of the beads @param wide half the width of one @param hang how far they fall instead of drifting back, 0 to 1
 */
export function createTresses(list, rgb, { core = [1, 0.9, 0.7], wide = 0.022, hang = 0.3, beads = 2.4 } = {}) {
  const geometry = new THREE.InstancedBufferGeometry();
  const corner = [];
  const index = [];
  for (let i = 0; i <= STEPS; i++) {
    corner.push(-1, i / STEPS, 0, 1, i / STEPS, 0);
    if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corner, 3));
  geometry.setIndex(index);
  geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({ point, long }) => [point.x, point.y, point.z, long])), 4));
  geometry.setAttribute('way', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({ way, phase }) => [way.x, way.y, way.z, phase])), 4));
  geometry.instanceCount = list.length;
  const uniforms = {
    uTime: SHARED.uTime, uColor: { value: new THREE.Color(...rgb) }, uCore: { value: new THREE.Color(...core) }, uWide: { value: wide }, uHang: { value: hang }, uBeads: { value: beads },
    uRush: { value: 0 }, // 0 at rest, 1 in full flight: they stream straight behind
    uRushed: { value: 0 }, // its sum over time, for the waves that run along them
    uPower: { value: 1 }, uGrown: { value: 1 },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec4 spot, way; uniform float uTime, uWide, uHang, uRush, uRushed, uGrown;
      varying float vAcross, vLong, vPhase, vThin;
      vec3 line(float t) {
        float lng = spot.w * uGrown, p = way.w, slow = uTime * 0.55 + 1.6 * uRushed;
        vec3 drift = mix(vec3(0.0, -uHang * 1.15, 1.0 - uHang), vec3(0.0, -0.05, 1.25), uRush);
        float bow = (1.0 - exp(-3.2 * t)) / 3.2; // it leaves the way it grew, and gives in to the drift
        vec3 at = spot.xyz + lng * (way.xyz * bow * (1.0 - 0.45 * uRush) + drift * (t - bow));
        float free = t * t * lng * (0.13 - 0.05 * uRush);
        at.x += free * (sin(t * 3.6 - slow + p) + 0.45 * sin(t * 8.0 - slow * 1.7 + p * 2.3));
        at.y += free * (cos(t * 3.1 - slow * 0.85 + p * 1.7) + 0.4 * sin(t * 7.0 - slow * 1.4 + p * 3.1));
        at.z += free * 0.5 * sin(t * 4.2 - slow * 0.7 + p * 2.9);
        return at;
      }
      void main() {
        float t = position.y;
        vec4 at = modelViewMatrix * vec4(line(t), 1.0);
        vec3 along = mat3(modelViewMatrix) * (line(t + 0.01) - line(t - 0.01));
        vec2 across = length(along.xy) > 1e-6 ? normalize(vec2(-along.y, along.x)) : vec2(1.0, 0.0);
        float wide = uWide * length(modelViewMatrix[0].xyz) * (1.0 - 0.72 * t), least = -at.z * 0.0011;
        vThin = clamp(wide / least, 0.2, 1.0);
        at.xy += across * position.x * max(wide, least) * 2.4; // room for the glow of the beads
        vAcross = position.x * 2.4; vLong = t; vPhase = way.w;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uCore; uniform float uTime, uPower, uBeads, uRushed;
      varying float vAcross, vLong, vPhase, vThin;
      void main() {
        float d = min(abs(vAcross), 2.4);
        float thread = smoothstep(1.0, 0.15, d);
        float run = fract(vLong * uBeads - uTime * 0.16 - 0.3 * uRushed + vPhase * 1.618) - 0.5;
        float bead = exp(-run * run * 900.0) + 0.35 * exp(-max(0.0, run) * 14.0) * step(0.0, run);
        float end = exp(-(1.0 - vLong) * 26.0);
        float fade = smoothstep(0.0, 0.06, vLong) * (1.0 - 0.75 * vLong);
        vec3 c = uColor * thread * (0.34 * fade + 0.5 * bead * fade) + (uCore * 0.6 + uColor * 0.4) * exp(-d * d * 2.2) * (1.1 * exp(-run * run * 900.0) * fade + 1.3 * end);
        gl_FragColor = vec4(c * uPower * vThin, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  let last = 0;
  return {
    mesh, uniforms,
    /** Once a frame. @param now 0 at rest, 1 in full flight */
    rush(now) {
      const time = SHARED.uTime.value;
      uniforms.uRush.value = now;
      uniforms.uRushed.value += now * Math.min(0.2, Math.max(0, time - last));
      last = time;
    },
  };
}

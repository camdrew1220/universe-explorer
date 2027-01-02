// A thread of light along any points: as wide as it is, and never thinner than a line on the screen.

import * as THREE from 'three';
import { SHARED } from '../../view/materials.js';

/** @param most points @param wide in meters @param least pixels @returns `{ mesh, uniforms, set(points, many?) }` */
export function createLine({ most, rgb, wide = 4, least = 1.5, runs = 0 }) {
  const geometry = new THREE.BufferGeometry();
  const make = (size) => new THREE.BufferAttribute(new Float32Array(most * 2 * size), size).setUsage(THREE.DynamicDrawUsage);
  const [position, before, side] = [make(3), make(3), make(2)];
  geometry.setAttribute('position', position);
  geometry.setAttribute('before', before);
  geometry.setAttribute('side', side);
  const index = [];
  for (let i = 1; i < most; i++) { const a = i * 2; index.push(a - 2, a - 1, a, a - 1, a + 1, a); }
  geometry.setIndex(index);
  const uniforms = { uColor: { value: new THREE.Color(...rgb) }, uPower: { value: 1 }, uWide: { value: wide }, uLeast: { value: least }, uPixels: SHARED.uPixels, uTime: SHARED.uTime, uRuns: { value: runs }, uTorn: { value: 0 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 before; attribute vec2 side; uniform float uWide, uLeast, uPixels; varying vec2 vAt; varying float vThin;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0), was = modelViewMatrix * vec4(before, 1.0);
        vec3 way = at.xyz - was.xyz, across = cross(normalize(way + vec3(1e-5, 0.0, 0.0)), normalize(at.xyz));
        across /= max(0.05, length(across));
        float pixel = max(0.1, -at.z) / uPixels, wanted = max(uWide, uLeast * pixel);
        vThin = min(1.0, 0.25 + uWide / wanted);
        vAt = side;
        gl_Position = projectionMatrix * vec4(at.xyz + across * side.x * wanted, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vAt; varying float vThin; uniform vec3 uColor; uniform float uPower, uTime, uRuns, uTorn;
      void main() {
        float d = abs(vAt.x);
        float k = exp(-d * d * 9.0) + 0.35 * exp(-d * d * 60.0);
        k *= 1.0 + uRuns * pow(0.5 + 0.5 * sin(vAt.y * 0.03 - uTime * 3.0), 8.0);
        k *= 1.0 - uTorn * smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(vAt.y * 0.11 + 2.0 * sin(vAt.y * 0.037)));
        gl_FragColor = vec4(uColor * k * uPower * vThin * (1.0 - smoothstep(0.85, 1.0, d)), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return {
    mesh, uniforms,
    set(points, many = points.length) {
      const n = Math.min(most, many);
      let long = 0;
      for (let i = 0; i < n; i++) {
        const p = points[i];
        // The first looks ahead instead of back.
        const q = i ? points[i - 1] : { x: 2 * p.x - (points[1]?.x ?? p.x + 1), y: 2 * p.y - (points[1]?.y ?? p.y), z: 2 * p.z - (points[1]?.z ?? p.z) };
        if (i) long += Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
        for (const k of [0, 1]) { position.setXYZ(i * 2 + k, p.x, p.y, p.z); before.setXYZ(i * 2 + k, q.x, q.y, q.z); side.setXY(i * 2 + k, k * 2 - 1, long); }
      }
      position.needsUpdate = before.needsUpdate = side.needsUpdate = true;
      geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
    },
  };
}

// What lies under those who gather at the center: a pool of light for each, in its own color, that ripples
// when it hums, and threads of light that run from pool to pool, and all of them to the place that is free.

import * as THREE from 'three';
import { SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';

const EACH = 40; // pieces of the thread between two pools

/** @param rgb its color @param wide of the ring in it @param petals how many it has */
export function createPool(rgb, wide, petals = 7) {
  const uniforms = { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uColor: { value: new THREE.Color(...rgb) }, uPower: { value: 0 }, uHum: { value: 0 }, uPetals: { value: petals } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying vec2 vAt; varying vec3 vN, vV; void main() { vAt = position.xy; vec4 at = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -at.xyz; gl_Position = projectionMatrix * at; }',
    fragmentShader: `${GRAIN}
      varying vec2 vAt; varying vec3 vN, vV; uniform vec3 uColor; uniform float uPower, uHum, uTime, uPetals;
      void main() {
        float r = length(vAt); if (r > 1.0) discard;
        float mist = grain(TURN_A * vec3(vAt * 0.6, uTime * 0.02)).r, fine = grain(TURN_B * vec3(vAt * 1.9, 0.4 - uTime * 0.03)).r;
        float s = r / (1.0 + 0.085 * cos(uPetals * atan(vAt.y, vAt.x) + 0.6)) + 0.03 * (mist - 0.5); // open like a flower, not a plain ring
        float px = fwidth(s) + 1e-4;
        float ring = exp(-pow(abs((s - 0.36) / max(0.008, px)), 2.0)) * min(1.0, 0.008 / px + 0.35) + 0.22 * exp(-pow(abs((s - 0.36) / 0.045), 2.0));
        // Ripples that run outward, two at a time, stronger while it hums.
        float run = fract(s * 3.2 - uTime * 0.22), waves = exp(-pow(abs((run - 0.5) / 0.09), 2.0)) * smoothstep(0.34, 0.42, s) * smoothstep(1.0, 0.45, s);
        float pool = smoothstep(0.42, 0.0, s) * (0.05 + 0.2 * fine * mist) + 0.16 * smoothstep(1.0, 0.2, r) * fine * mist;
        float veins = pow(0.5 + 0.5 * cos(uPetals * 3.0 * atan(vAt.y, vAt.x)), 8.0) * smoothstep(0.36, 0.1, s) * smoothstep(0.02, 0.12, s);
        float k = 1.1 * ring + 0.16 * veins + (0.1 + 0.55 * uHum) * waves * (0.3 + 1.2 * mist) + pool * (1.0 + uHum);
        gl_FragColor = vec4(uColor * k * uPower * smoothstep(1.0, 0.85, r) * smoothstep(0.015, 0.14, abs(dot(normalize(vN), normalize(vV)))), 1.0); // from its edge it would be one hard line
      }`,
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.setScalar(wide / 0.36);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, uniforms };
}

/** @param sides two lists of `{ at, rgb }` from the outermost to the free place, which is the last of both */
export function createThread(sides) {
  const uniforms = { uTime: SHARED.uTime, uHead: { value: 0 }, uPower: { value: 0 }, uAspect: { value: 1.7 } };
  const [place, next, side, along, tint, index] = [[], [], [], [], [], []];
  for (const list of sides) {
    const curve = new THREE.CatmullRomCurve3(list.map(({ at }) => at), false, 'catmullrom', 0.4);
    const count = EACH * (list.length - 1);
    const [one, two] = [new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      curve.getPoint(t, one);
      curve.getPoint(Math.min(1, t + 0.004), two);
      if (i === count) { curve.getPoint(t - 0.004, two); two.multiplyScalar(-1).addScaledVector(one, 2); }
      const k = t * (list.length - 1);
      const a = Math.min(list.length - 2, Math.floor(k));
      const rgb = list[a].rgb.map((c, j) => c + (list[a + 1].rgb[j] - c) * (k - a));
      for (const s of [-1, 1]) { place.push(...one); next.push(...two); side.push(s); along.push(t); tint.push(...rgb); }
      const n = side.length;
      if (i) index.push(n - 4, n - 3, n - 2, n - 3, n - 1, n - 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', place, 3], ['next', next, 3], ['side', side, 1], ['along', along, 1], ['tint', tint, 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 next, tint; attribute float side, along; varying float vSide, vAlong; varying vec3 vTint;
      void main() {
        vec4 a = modelViewMatrix * vec4(position, 1.0), b = modelViewMatrix * vec4(next, 1.0);
        vec3 across = normalize(cross(b.xyz - a.xyz, a.xyz));
        a.xyz += across * side * max(3.0, 0.006 * length(a.xyz));
        vSide = side; vAlong = along; vTint = tint;
        gl_Position = projectionMatrix * a;
      }`,
    fragmentShader: `
      varying float vSide, vAlong; varying vec3 vTint; uniform float uHead, uPower, uTime;
      void main() {
        float s = clamp(abs(vSide), 0.0, 1.0);
        float drawn = smoothstep(uHead + 0.004, uHead - 0.02, vAlong), head = exp(-pow(abs((vAlong - uHead) / 0.02), 2.0)) * step(vAlong, uHead + 0.03) * smoothstep(1.0, 0.98, uHead);
        float beads = pow(0.5 + 0.5 * sin(vAlong * 95.0 - uTime * 3.2), 12.0); // light that runs to the free place
        float k = (exp(-s * s * 26.0) * (0.55 + 1.5 * beads) + 0.16 * (1.0 - s) * (1.0 - s)) * drawn + 3.0 * head * exp(-s * s * 7.0);
        gl_FragColor = vec4((vTint + 0.25 * head) * k * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, uniforms };
}

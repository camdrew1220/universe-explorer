// The deep dark that I sail into. No star stands in it, but it is never only black: slow clouds of old dust, a shade
// lighter than the night, in blue and violet. Immense dead things are seen because they stand before it.

import * as THREE from 'three';
import { SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';

export function createDepths() {
  const uniforms = { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uCold: { value: new THREE.Color(0.010, 0.017, 0.034) }, uWarm: { value: new THREE.Color(0.021, 0.011, 0.029) }, uPower: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(19000, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); }',
    fragmentShader: `${GRAIN}
      varying vec3 vAt; uniform vec3 uCold, uWarm; uniform float uPower, uTime;
      void main() {
        vec3 d = normalize(vAt);
        vec3 bend = grain(TURN_A * d * 0.31 + 0.1).rgb - 0.5;
        vec3 q = d + bend * 0.28;
        float broad = grain(TURN_B * q * 0.42 + 0.37).r, body = grain(TURN_A * q * 0.95 + 0.6).b, fine = grain(TURN_B * q * 2.3).b;
        float cloud = smoothstep(0.3, 0.72, broad * 0.55 + body * 0.35 + fine * 0.15);
        float lane = smoothstep(0.36, 0.62, grain(TURN_A * q * 1.3 + 0.2).r);
        vec3 c = mix(uCold, uWarm, smoothstep(0.35, 0.65, grain(TURN_A * q * 0.5 + 0.8).r)) * (0.22 + 1.25 * cloud * (0.35 + 0.65 * lane));
        c += uCold * 0.9 * pow(max(0.0, 1.0 - abs(d.y + 0.12 * bend.x * 4.0)), 5.0); // a breath more of it along the way
        gl_FragColor = vec4(c * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -8;
  return { mesh, uniforms };
}

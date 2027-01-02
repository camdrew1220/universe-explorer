// What ties The Two Together: a strand of light between them, spun of the color of each. It hangs loose
// while they are close, stretches as they part, tears in the middle, and ties itself again.

import * as THREE from 'three';
import { SHARED } from '../../view/materials.js';

const STEPS = 64;
const THREADS = 5;

export function createStrand(one, two) {
  const geometry = new THREE.InstancedBufferGeometry();
  const corner = [];
  const index = [];
  for (let i = 0; i <= STEPS; i++) {
    corner.push(-1, i / STEPS, 0, 1, i / STEPS, 0);
    if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corner, 3));
  geometry.setIndex(index);
  geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: THREADS }, (_, i) => i)), 1));
  geometry.instanceCount = THREADS;
  const uniforms = {
    uTime: SHARED.uTime, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uOne: { value: new THREE.Color(...one) }, uTwo: { value: new THREE.Color(...two) },
    uSlack: { value: 0 }, // how many meters it hangs down
    uTorn: { value: 0 }, // 0 whole, 1 both halves have drawn back
    uPower: { value: 1 }, uWide: { value: 0.32 },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute float own; uniform vec3 uFrom, uTo; uniform float uTime, uSlack, uTorn, uWide; varying float vAcross, vAlong, vOwn;
      vec3 line(float t) {
        vec3 along = uTo - uFrom; float far = max(1.0, length(along));
        vec3 side = normalize(cross(along, vec3(0.0, 1.0, 0.0))), up = cross(side, along / far);
        float hang = 4.0 * t * (1.0 - t), a = own * 1.2566 + t * far * 0.09 + uTime * 0.6;
        float wide = (0.8 + 0.5 * sin(own * 2.0)) * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.88, t) * (1.0 + 2.5 * uTorn);
        vec3 p = mix(uFrom, uTo, t) - vec3(0.0, uSlack * hang, 0.0) + (side * cos(a) + up * sin(a)) * wide;
        // A torn end curls back toward the ship it still holds on to.
        float half_ = abs(t - 0.5) * 2.0, loose = uTorn * (1.0 - half_);
        p += vec3(sin(t * 20.0 + uTime * 2.0 + own), -1.4 + cos(t * 17.0 + uTime * 1.6 + own), sin(t * 14.0 + own * 3.0)) * loose * 5.0;
        return p + side * sin(uTime * 0.9 + t * 7.0) * hang * (0.4 + 0.03 * uSlack);
      }
      void main() {
        float t = position.y;
        vec4 at = modelViewMatrix * vec4(line(t), 1.0);
        vec3 along = mat3(modelViewMatrix) * (line(t + 0.005) - line(t - 0.005));
        vec2 across = length(along.xy) > 1e-6 ? normalize(vec2(-along.y, along.x)) : vec2(1.0, 0.0);
        float wide = max(uWide, -at.z * 0.0012);
        at.xy += across * position.x * wide * 2.2;
        vAcross = position.x * 2.2; vAlong = t; vOwn = own;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform vec3 uOne, uTwo; uniform float uTime, uTorn, uPower; varying float vAcross, vAlong, vOwn;
      void main() {
        float d = min(2.2, abs(vAcross)), gap = 0.42 * uTorn;
        float left = smoothstep(gap, gap + 0.08, abs(vAlong - 0.5) + 0.001) ;
        if (uTorn < 0.001) left = 1.0;
        vec3 c = mix(uOne, uTwo, smoothstep(0.3, 0.7, vAlong + 0.12 * sin(vOwn * 2.4)));
        // Light goes to and fro in it, as in talk.
        float go = fract(vAlong * 1.5 - uTime * 0.35 * (mod(vOwn, 2.0) < 0.5 ? 1.0 : -1.0) + vOwn * 0.37) - 0.5;
        float bead = exp(-go * go * 1100.0);
        float k = exp(-d * d * 3.0) * (0.55 + 1.6 * bead) + 0.12 * exp(-d * 1.2);
        float hot = uTorn * exp(-pow(abs((abs(vAlong - 0.5) - gap - 0.05) / 0.03), 2.0)) * (1.0 - uTorn) * 5.0; // where it tears
        gl_FragColor = vec4((c * k + vec3(1.0) * (0.5 * bead * exp(-d * d * 4.0) + hot * exp(-d * d))) * left * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  return {
    mesh, uniforms,
    /** @param torn 0 to 1 @param slack meters */
    pose(from, to, { torn = 0, slack = 6, power = 1 }) {
      mesh.visible = power > 0.005 && torn < 0.999;
      uniforms.uFrom.value.copy(from);
      uniforms.uTo.value.copy(to);
      uniforms.uSlack.value = slack;
      uniforms.uTorn.value = torn;
      uniforms.uPower.value = power;
    },
  };
}

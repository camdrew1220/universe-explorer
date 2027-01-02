// The sky as it was long ago: full of stars on every side, with a river of light across it. In a scene
// that lasts for ages they go out, one after another, until the sky is the one I know.

import * as THREE from 'three';
import { createRandom } from '../../rules/math.js';
import { SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';

const FAR = 16000;
const COUNT = 5200;
const TINTS = [[1, 0.86, 0.66], [0.72, 0.84, 1], [1, 0.94, 0.86], [1, 0.66, 0.42], [0.84, 0.76, 1], [0.66, 1, 0.92]];
const ACROSS = new THREE.Vector3(0.36, 0.86, 0.36).normalize(); // the river lies around this

export function createAges() {
  const group = new THREE.Group();
  const uniforms = { uGone: { value: 0 }, uPower: { value: 1 }, uTime: SHARED.uTime, uNoise: SHARED.uNoise, uPixels: SHARED.uPixels, uAcross: { value: ACROSS } };
  const river = new THREE.Mesh(new THREE.SphereGeometry(FAR, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${GRAIN}
      varying vec3 vAt; uniform vec3 uAcross; uniform float uGone, uPower;
      void main() {
        vec3 d = normalize(vAt);
        vec3 bend = grain(TURN_A * d * 0.23).rgb - 0.5;
        float off = dot(d, uAcross) + 0.26 * bend.x;
        float body = grain(TURN_B * d * 0.42 + bend * 0.25).r * 0.55 + grain(TURN_A * d * 1.1 + 0.3).r * 0.3 + grain(TURN_B * d * 2.9).r * 0.15;
        float fine = grain(TURN_A * d * 6.3 + bend * 0.6).r * 0.6 + grain(TURN_B * d * 13.0 + bend).r * 0.4; // so that it stays sharp
        body += 0.34 * (fine - 0.5);
        float wide = exp(-off * off * 9.0), core = exp(-off * off * 46.0);
        float lane = smoothstep(0.5, 0.64, grain(TURN_A * d * 0.9 + bend * 0.5).r * 0.6 + grain(TURN_B * d * 2.3 + 0.7).r * 0.4 + 0.2 * (fine - 0.5)) * core;
        float glow = (wide * smoothstep(0.3, 0.75, body) + 1.3 * core * smoothstep(0.2, 0.7, body)) * (1.0 - 0.85 * lane);
        vec3 c = mix(vec3(0.03, 0.05, 0.105), vec3(0.15, 0.105, 0.085), core) + vec3(0.1, 0.022, 0.06) * smoothstep(0.52, 0.72, grain(TURN_B * d * 0.7 + 0.5).r) * wide;
        // It goes from its edges inward, unevenly.
        float left = smoothstep(uGone * 1.3 - 0.3, uGone * 1.3, 0.55 * wide + 0.75 * body - 0.05);
        gl_FragColor = vec4(c * glow * left * (1.0 - 0.6 * uGone) * uPower, 1.0);
      }`,
  }));
  river.frustumCulled = false;
  river.renderOrder = -8.6;

  const random = createRandom(83);
  const [at, tint, own] = [[], [], []];
  const d = new THREE.Vector3();
  while (own.length < COUNT * 2) {
    d.set(random() * 2 - 1, random() * 2 - 1, random() * 2 - 1);
    if (d.length() > 1 || d.length() < 0.1) continue;
    d.normalize();
    if (random() > 0.4 + 0.6 * Math.exp(-((d.dot(ACROSS) / 0.3) ** 2))) continue; // most of them in the river
    const color = TINTS[Math.floor(random() ** 1.6 * TINTS.length)];
    const k = 0.4 + 3 * random() ** 7;
    at.push(d.x * FAR, d.y * FAR, d.z * FAR);
    tint.push(color[0] * k, color[1] * k, color[2] * k);
    own.push(1.8 + 4.6 * random() ** 9, random()); // how large, and when it goes out
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  geometry.setAttribute('own', new THREE.Float32BufferAttribute(own, 2));
  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 tint; attribute vec2 own; uniform float uGone, uPower, uTime, uPixels; varying vec3 vTint;
      void main() {
        float t = uGone * 1.12 - own.y;
        float left = (1.0 - smoothstep(0.0, 0.05, t)) * (1.0 + 1.8 * exp(-pow(abs((t + 0.012) / 0.014), 2.0)) * step(0.001, uGone)); // each flares once before it goes
        vTint = tint * left * uPower * (0.88 + 0.12 * sin(uTime * (1.0 + 2.0 * own.y) + own.y * 90.0));
        gl_Position = left > 0.01 ? projectionMatrix * modelViewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = own.x * max(1.0, uPixels / 750.0);
      }`,
    fragmentShader: 'varying vec3 vTint; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vTint * (exp(-d * d * 5.0) + 0.1 * (1.0 - d)), 1.0); }',
  }));
  stars.frustumCulled = false;
  stars.renderOrder = -8.5;
  group.add(river, stars);
  group.visible = false;
  const axis = new THREE.Vector3(0.2, 0.7, 0.68).normalize();
  return {
    group,
    /** @param eye the camera, in the place the group is in @param gone 0 to 1, how many have gone out @param turned radians the sky has turned */
    set({ eye, gone, power, turned }) {
      group.visible = power > 0.002 && gone < 1;
      group.position.copy(eye);
      group.quaternion.setFromAxisAngle(axis, turned);
      uniforms.uGone.value = gone;
      uniforms.uPower.value = power;
    },
  };
}

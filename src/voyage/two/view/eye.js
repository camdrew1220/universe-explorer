// The great flower on the brow of The One Who Wanted to Know. It looks at everything: petals in three
// rings, a crown of fine threads around the middle like lashes, and a dark round pupil with stars in it.

import * as THREE from 'three';
import { createFlowers } from '../../view/grown/flowers.js';
import { SHARED } from '../../view/materials.js';

const SIZE = 3.3; // of its petals, in the units of the ship
const LASHES = 96;
const STEPS = 9;

function createLashes(rgb, throat, uniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  const corner = [];
  const index = [];
  for (let i = 0; i <= STEPS; i++) {
    corner.push(-1, i / STEPS, 0, 1, i / STEPS, 0);
    if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corner, 3));
  geometry.setIndex(index);
  geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: LASHES }, (_, i) => [(i / LASHES) * Math.PI * 2, i % 2, (i * 0.618) % 1]).flat()), 3));
  geometry.instanceCount = LASHES;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...uniforms, uColor: { value: new THREE.Color(...rgb) }, uThroat: { value: new THREE.Color(...throat) } },
    vertexShader: `
      attribute vec3 own; uniform float uTime, uOpen; varying vec2 vAt; varying float vRing;
      void main() {
        float t = position.y, a = own.x + 0.05 * sin(uTime * 0.8 + own.z * 40.0) * t, long_ = mix(1.75, 1.15, own.y) * (0.9 + 0.2 * own.z);
        // Closed they stand together around the middle; open they spread flat and curl up at their ends.
        float lean = mix(0.25, 1.35, uOpen) * mix(1.0, 0.75, own.y);
        float r = 0.46 + long_ * sin(lean) * t, h = 0.42 + long_ * cos(lean) * t + 0.55 * uOpen * t + 0.04 * sin(t * 16.0 + own.z * 6.0) * t;
        vec3 out_ = vec3(cos(a), sin(a), 0.0), across = vec3(-sin(a), cos(a), 0.0);
        vec3 at = out_ * r - vec3(0.0, 0.0, h) + across * position.x * (0.022 * (1.0 - 0.6 * t) + 0.03 * smoothstep(0.86, 0.95, t) * smoothstep(1.02, 0.95, t));
        vAt = vec2(position.x, t); vRing = own.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vAt; varying float vRing; uniform vec3 uColor, uThroat; uniform float uPower, uTime;
      void main() {
        float t = vAt.y;
        float band = smoothstep(0.16, 0.2, t) * smoothstep(0.42, 0.36, t) + smoothstep(0.6, 0.64, t) * smoothstep(0.74, 0.7, t);
        vec3 c = mix(uThroat * 0.55, uColor * 0.8, band) + uThroat * 0.25 * t;
        c += mix(uColor, vec3(1.0, 0.86, 0.6), 0.6) * 1.9 * smoothstep(0.86, 0.95, t);
        c *= 0.7 + 0.5 * (1.0 - vAt.x * vAt.x);
        gl_FragColor = vec4(c * (0.1 + 0.9 * uPower), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** The dark in the middle: a drop of black glass with a slow whirl of stars far inside. */
function createPupil(rgb, throat, uniforms) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.52, 48, 32), new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uColor: { value: new THREE.Color(...rgb) }, uThroat: { value: new THREE.Color(...throat) } },
    vertexShader: 'varying vec3 vAt, vN, vV; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `
      varying vec3 vAt, vN, vV; uniform vec3 uColor, uThroat; uniform float uPower, uTime;
      void main() {
        vec3 n = normalize(vN), v = normalize(vV);
        float facing = max(0.0, dot(n, v));
        vec2 p = vAt.xy / 0.52; float r = length(p);
        float a = atan(p.y, p.x) + 2.6 * log(r + 0.12) - uTime * 0.07; // two arms, wound up
        float arms = pow(0.5 + 0.5 * cos(a * 2.0), 3.0) * exp(-r * 2.6);
        vec2 cell = floor(p * 8.0), in_ = fract(p * 8.0) - 0.5;
        float luck = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float stars = exp(-dot(in_ - 0.6 * (vec2(luck, fract(luck * 17.0)) - 0.5), in_ - 0.6 * (vec2(luck, fract(luck * 17.0)) - 0.5)) * 90.0) * step(0.45, luck) * (0.6 + 0.4 * sin(uTime * 1.5 + luck * 30.0)) * smoothstep(1.0, 0.7, r);
        vec3 c = mix(uThroat, uColor, exp(-r * 5.0)) * (arms * 0.9 + 1.3 * exp(-r * r * 60.0)) + uColor * stars * 1.6;
        c += mix(uThroat, uColor, 0.6) * pow(abs(1.0 - facing), 3.5) * 1.1;
        c += vec3(1.0) * pow(max(0.0, dot(reflect(-v, n), normalize(vec3(-0.4, 0.75, 0.55)))), 60.0) * 1.5; // it is wet
        gl_FragColor = vec4(c * (0.12 + 0.88 * uPower), 1.0);
      }`,
  }));
  mesh.position.z = -0.1;
  mesh.scale.z = 0.75;
  return mesh;
}

export function createEye(rgb, throat) {
  const axis = new THREE.Vector3(0, 0.16, -1).normalize();
  const spot = (size, back) => ({ point: axis.clone().multiplyScalar(-back), axis, size, born: -9, index: 0, phase: 0.2 });
  const uniforms = { uTime: SHARED.uTime, uOpen: { value: 1 }, uPower: { value: 1 } };
  const group = new THREE.Group();
  group.position.set(0, 0.15, -4.7);
  // Long narrow ones behind, broad ones before them.
  const rings = [
    createFlowers([spot(SIZE * 1.16, 0.32)], { value: 3 }, rgb, { halo: 0.5, detail: { outer: 17, inner: 0, stamens: 0, rows: 18 }, fine: { throat, form: [0.5, 1, 1.05, 0.12], reach: 0.95 } }),
    createFlowers([spot(SIZE, 0)], { value: 3 }, rgb, { halo: 0, detail: { outer: 10, inner: 0, stamens: 0, rows: 20 }, fine: { throat, form: [1.05, 0.4, 1, -0.25], reach: 0.85 } }),
  ];
  for (const ring of rings) { ring.uniforms.uLit.value = 1; group.add(ring.group); }
  const middle = new THREE.Group();
  middle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), axis);
  middle.position.copy(axis).multiplyScalar(0.34);
  middle.add(createLashes(rgb, throat, uniforms), createPupil(rgb, throat, uniforms));
  group.add(middle);
  return {
    group,
    /** @param open 0 to 1 @param light of the whole ship */
    set(open, light) {
      uniforms.uOpen.value = open;
      uniforms.uPower.value = Math.min(1.3, 0.25 + 1.1 * open * Math.min(1.2, light));
      rings.forEach((ring, i) => {
        ring.uniforms.uOpen.value = (i ? 0.06 : 0) + 0.9 * open;
        ring.uniforms.uPower.value = 0.14 + 1.15 * open * Math.min(1.2, light + 0.25);
      });
      group.position.z = -4.7 + 0.9 * (1 - open); // half closed, it draws back to the wood
      middle.scale.setScalar(0.72 + 0.28 * open);
    },
  };
}

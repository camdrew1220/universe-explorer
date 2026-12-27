// The beams of light that I ride (../beams.js has their rules): wide, bent and swinging. Each is a soft tube
// whose shape is made on the graphics card, and in it sparks stream toward the next star, so that anybody can see
// where it goes, where it bends, and which way it carries.

import * as THREE from 'three';
import { TUNING as T } from '../../tuning.js';
import { mix, smooth, toward } from '../../rules/math.js';
import { lightOf, NOISE, SHARED } from '../../view/materials.js';
import { BEAMS, calmedOf, powerOf, wayOf } from '../beams.js';
import { THINGS } from '../map.js';
import { colorOf } from './colors.js';

const WARM = [1, 0.58, 0.22];
const SPARKS = 420;

const SHAPE = `
  uniform vec3 uStart, uWay, uAcross; uniform float uBow, uLong, uWide, uTime;
  vec3 middle(float far) { return uStart + uWay * far + uAcross * uBow * sin(3.14159 * clamp(far / uLong, 0.0, 1.0)); }
  float wideAt(float far) { return uWide * (0.72 + 0.28 * clamp(far / uLong, 0.0, 1.0)) * mix(0.3, 1.0, smoothstep(0.0, 0.14, far / uLong)); }`;

function tube() {
  const along = 72;
  const around = 28;
  const at = [];
  const index = [];
  for (let i = 0; i <= along; i++) for (let k = 0; k <= around; k++) {
    at.push(i / along, k / around, 0);
    if (i < along && k < around) { const a = i * (around + 1) + k; index.push(a, a + 1, a + around + 1, a + 1, a + around + 2, a + around + 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(index);
  return geometry;
}
function sparks() {
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1, 1);
  geometry.setAttribute('position', quad.getAttribute('position'));
  geometry.setIndex(quad.index);
  const seeds = Float32Array.from({ length: SPARKS * 4 }, (_, i) => (i * [0.6180339, 0.7548776, 0.5698402, 0.8191725][i % 4]) % 1);
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = SPARKS;
  return geometry;
}

function createBeam(geometry, streaks, beam) {
  const own = lightOf(colorOf(THINGS.find(({ id }) => id === beam.lit)));
  const rgb = beam.lit.startsWith('shore') ? own.map((c, i) => mix(WARM[i], c, 0.65)) : own;
  const uniforms = {
    uStart: { value: new THREE.Vector3(beam.start.x, beam.start.y, beam.start.z) }, uWay: { value: new THREE.Vector3() }, uAcross: { value: new THREE.Vector3() },
    uBow: { value: beam.bow }, uLong: { value: beam.long }, uWide: { value: beam.wide }, uFront: { value: 0 }, uPower: { value: 0 }, uIn: { value: 0 },
    uRgb: { value: new THREE.Color(...rgb) }, uTime: SHARED.uTime, uNoise: SHARED.uNoise,
  };
  const look = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms };
  const haze = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    ...look, side: THREE.DoubleSide,
    vertexShader: `${SHAPE} uniform float uFront; varying vec3 vN, vV; varying float vFar, vShare; varying vec2 vTurn;
      void main() {
        float far = position.x * uFront;
        vec3 at = middle(far), on = normalize(middle(far + 2.0) - middle(max(0.0, far - 2.0)));
        vec3 side = normalize(cross(on, abs(on.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), up = cross(side, on);
        float a = position.y * 6.283185;
        vTurn = vec2(cos(a), sin(a));
        vec3 out1 = side * vTurn.x + up * vTurn.y;
        vec4 p = viewMatrix * vec4(at + out1 * wideAt(far), 1.0);
        vN = mat3(viewMatrix) * out1; vV = -p.xyz; vFar = far; vShare = position.x;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `${NOISE} uniform float uPower, uTime, uLong, uIn; uniform vec3 uRgb; varying vec3 vN, vV; varying float vFar, vShare; varying vec2 vTurn;
      void main() {
        float near = length(vV);
        float face = abs(dot(normalize(vN), vV / near)); // thick in the middle, and nothing at the rim
        // Threads of light run along it.
        float fine = noise(vec3(vTurn * 7.0, vFar * 0.006 - uTime * 0.9)), wide = noise(vec3(vTurn * 2.2 + 5.0, vFar * 0.003 - uTime * 0.4));
        float threads = smoothstep(0.35, 0.85, fine * 0.6 + wide * 0.4);
        float k = (0.035 + 0.17 * threads) * face * face * smoothstep(12.0, 130.0, near);
        k += 0.3 * threads * threads * face * uIn * smoothstep(25.0, 90.0, near) * (1.0 - smoothstep(200.0, 700.0, near)); // from inside I fly through a hall of them
        k *= (1.0 - smoothstep(0.93, 1.0, vShare)) * (1.0 + 0.8 * exp(-vFar / 90.0)) * (1.0 - 0.45 * uIn * (1.0 - smoothstep(60.0, 420.0, near)));
        gl_FragColor = vec4(uRgb * k * uPower, 1.0);
      }`,
  }));
  const stream = new THREE.Mesh(streaks, new THREE.ShaderMaterial({
    ...look, side: THREE.DoubleSide,
    vertexShader: `${SHAPE} attribute vec4 seed; uniform float uFront; varying vec2 vAt; varying float vK;
      void main() {
        float speed = 190.0 + 110.0 * seed.w, tail = 26.0 + 26.0 * seed.w;
        float far = mod(seed.x * uLong + uTime * speed, uLong + 60.0);
        float a = seed.y * 6.283185 + far * 0.0016, r = sqrt(seed.z) * 0.94;
        vec3 on = normalize(middle(far + 2.0) - middle(max(0.0, far - 2.0)));
        vec3 side = normalize(cross(on, abs(on.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), up = cross(side, on);
        vec3 out1 = (side * cos(a) + up * sin(a)) * r;
        vec3 head = (viewMatrix * vec4(middle(far) + out1 * wideAt(far), 1.0)).xyz;
        vec3 back = (viewMatrix * vec4(middle(max(0.0, far - tail)) + out1 * wideAt(max(0.0, far - tail)), 1.0)).xyz;
        vec3 at = mix(back, head, position.y + 0.5);
        vec3 across = normalize(cross(head - back, at) + vec3(1e-5));
        float wanted = 0.2 + 0.26 * seed.w, wide = clamp(wanted, -at.z * 0.0014, max(-at.z * 0.0042, 0.0001)); // never finer than a pixel, nor a plank beside me
        at += across * position.x * 2.0 * wide;
        vAt = vec2(position.x * 2.0, position.y + 0.5);
        vK = (0.7 + 0.9 * seed.w) * clamp(wanted / wide, 0.22, 1.0) * smoothstep(18.0, 110.0, -at.z) * (1.0 - smoothstep(0.75, 1.0, r)) * step(far, uFront) * (1.0 - smoothstep(uLong - 20.0, uLong + 50.0, far));
        gl_Position = projectionMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `uniform float uPower; uniform vec3 uRgb; varying vec2 vAt; varying float vK;
      void main() { float end = 1.0 - smoothstep(0.86, 1.0, vAt.y), k = max(0.0, 1.0 - vAt.x * vAt.x); gl_FragColor = vec4((uRgb + 0.08) * 1.7 * k * k * vAt.y * vAt.y * (0.3 + 0.7 * end) * vK * uPower, 1.0); }`,
  }));
  const group = new THREE.Group();
  for (const mesh of [haze, stream]) { mesh.frustumCulled = false; mesh.renderOrder = 5; group.add(mesh); }
  let inside = 0;
  return {
    group,
    update(state, dt, shown) {
      const power = shown ? powerOf(state, beam) : 0;
      group.visible = power > 0.004;
      if (!group.visible) return;
      const { since } = state.things[beam.lit];
      const { way, across } = wayOf(beam, since, calmedOf(state, beam));
      uniforms.uWay.value.set(way.x, way.y, way.z);
      uniforms.uAcross.value.set(across.x, across.y, across.z);
      uniforms.uFront.value = Math.min((since - T.ride.opens) * T.ride.light, beam.long + T.ride.past * 0.6);
      inside += (state.ride.touches - inside) * toward(dt, 3);
      uniforms.uIn.value = inside;
      // It reaches out as a flash, and then burns on.
      uniforms.uPower.value = power * (1 + 0.6 * (1 - smooth(T.ride.opens + 0.6, T.ride.opens + 3, since))) * (0.94 + 0.06 * Math.sin(since * 5));
    },
  };
}

export function createBeams() {
  const group = new THREE.Group();
  const geometry = tube();
  const streaks = sparks();
  const beams = Object.entries(BEAMS).flatMap(([place, list]) => list.map((beam) => ({ place, ...createBeam(geometry, streaks, beam) })));
  for (const beam of beams) group.add(beam.group);
  return {
    group,
    update({ state, dt, visible }) {
      for (const beam of beams) beam.update(state, dt, visible && (beam.place === 'shore' ? !state.things['shore-shelter'].awake || state.things['shore-shelter'].since < 5 : !state.done.center));
    },
  };
}

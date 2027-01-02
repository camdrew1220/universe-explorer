// What two living stars weave as they circle: curtains of light that wind out from each of them, in its
// color, all around the place where one flies, and between the two a cage of bent threads along which
// their light runs to and fro.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { createRandom } from '../../rules/math.js';
import { lightOf, SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { twinAt, TWINS } from '../map.js';

const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const FROM = 640; // meters from the middle where the curtains begin: nothing hangs where I fly with the two
const TO = 1900;
const LONG = 420;
const HIGH = 10;

/** One long strip, `position.x` along it and `position.y` up, both 0 to 1. */
function strip(long, high) {
  const geometry = new THREE.PlaneGeometry(1, 1, long, high);
  geometry.translate(0.5, 0.5, 0);
  return geometry;
}

export function createAurora() {
  const group = new THREE.Group();
  const shared = { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uPixels: SHARED.uPixels, uPower: { value: 1 }, uTurned: { value: 0 }, uMiddle: { value: three(TWINS.center) } };
  const sheet = strip(LONG, HIGH);
  const colors = ['blue', 'green'].map((who) => new THREE.Color(...lightOf(BLOSSOMS[who])));
  const tops = [new THREE.Color(0.62, 0.22, 1.05), new THREE.Color(0.95, 0.24, 0.52)]; // high up the air glows in other colors
  // Two for each star, the second one half a winding farther out, fainter and higher.
  for (const [which, late] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const mesh = new THREE.Mesh(sheet, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { ...shared, uRgb: { value: colors[which] }, uTop: { value: tops[which] }, uArm: { value: which * Math.PI + late * 1.45 }, uLate: { value: late } },
      vertexShader: `${GRAIN}
        uniform float uTime, uTurned, uArm, uLate; uniform vec3 uMiddle; varying vec2 vAt; varying float vR, vNear, vFold; varying vec3 vP;
        vec3 at(float t, float up, out float r) {
          r = mix(${FROM.toFixed(1)}, ${TO.toFixed(1)}, t) + 90.0 * uLate;
          float a = uTurned + uArm - 4.6 * log(r / 300.0);
          // It hangs in folds that wander along it.
          vec2 way = vec2(cos(a), sin(a));
          float wide = textureLod(uNoise, vec3(way * r * 0.00035, uTime * 0.0016 + uLate * 0.4), 0.0).r - 0.45;
          float fine = textureLod(uNoise, vec3(way.yx * r * 0.0013, 0.5 - uTime * 0.004), 0.0).r - 0.45;
          float off = 330.0 * wide + 105.0 * fine * (0.6 + 0.8 * up);
          float low = -150.0 + 240.0 * (textureLod(uNoise, vec3(way * r * 0.0003, 0.2 + uTime * 0.001), 0.0).g - 0.5) - 90.0 * uLate;
          float tall = (560.0 + 0.24 * r) * (0.75 + 0.8 * wide + 0.35 * uLate);
          return uMiddle + vec3(way.x * (r + off), low + tall * up, way.y * (r + off));
        }
        void main() {
          float r, s; vec3 p = at(position.x, position.y, r), q = at(position.x + 0.0008, position.y, s);
          vec4 seen = viewMatrix * vec4(p, 1.0);
          vAt = position.xy; vR = r; vP = seen.xyz;
          // Where a fold is seen along its side, more of it shines at once.
          vFold = abs(dot(normalize(cross(normalize(q - p), vec3(0.0, 1.0, 0.0))), normalize(p - cameraPosition)));
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: `${GRAIN}
        uniform float uTime, uPower, uLate; uniform vec3 uRgb, uTop, uMiddle; varying vec2 vAt; varying float vR, vFold; varying vec3 vP;
        void main() {
          float run = vAt.x * 9.0;
          // Tall thin rays that come and go, over slow waves of brightness.
          float ray = grain(vec3(run * 1.9, vAt.y * 0.05, uTime * 0.012)).b * 0.55 + grain(vec3(run * 6.3, 0.4 + vAt.y * 0.09, uTime * 0.021)).r * 0.45;
          float slow = grain(vec3(run * 0.21, 0.7, uTime * 0.006 + uLate * 0.3)).r;
          ray = smoothstep(0.26, 0.74, ray);
          float foot = smoothstep(0.0, 0.055, vAt.y - 0.05 * ray), up = max(0.0, vAt.y - 0.03);
          float fall = exp(-up * mix(4.6, 1.7, ray));
          float k = foot * fall * (0.12 + 1.15 * ray * ray) * smoothstep(0.22, 0.62, slow) + 0.45 * exp(-pow(abs((vAt.y - 0.055) / 0.028), 2.0)) * smoothstep(0.35, 0.7, slow) * (0.3 + 0.7 * ray);
          k *= smoothstep(1.0, 0.72, vAt.y) * smoothstep(0.0, 0.16, vAt.x) * smoothstep(1.0, 0.45, vAt.x);
          float off = smoothstep(700.0, 2300.0, distance(cameraPosition, uMiddle)); // from far off a whole fold is only a few pixels wide
          // Right on edge it melts away, or it would end in a hard line: from far off over the whole breadth of the fold.
          k *= (0.5 + 0.9 * (1.0 - vFold)) * mix(1.25 * smoothstep(0.0, 0.55, vFold), 2.6 * vFold * vFold * vFold, off);
          k *= smoothstep(40.0, 520.0, length(vP));
          vec3 c = mix(uRgb * 1.1 + 0.05, uTop, smoothstep(0.12, 0.62, vAt.y + 0.18 * (1.0 - ray)));
          gl_FragColor = vec4(c * k * uPower * mix(0.85, 0.5, uLate), 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    group.add(mesh);
  }

  // The cage between them.
  const THREADS = 84;
  const line = new THREE.InstancedBufferGeometry();
  const flat = strip(40, 1);
  line.index = flat.index;
  line.setAttribute('position', flat.attributes.position);
  const random = createRandom(23);
  line.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: THREADS * 4 }, () => random()), 4));
  line.instanceCount = THREADS;
  const uFrom = { value: new THREE.Vector3() };
  const uTo = { value: new THREE.Vector3() };
  const cage = new THREE.Mesh(line, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uFrom, uTo, uOne: { value: colors[0] }, uTwo: { value: colors[1] } },
    vertexShader: `
      attribute vec4 seed; uniform vec3 uFrom, uTo; uniform float uTime, uPixels; varying vec3 vP; varying vec2 vAt; varying float vSeed, vThin;
      vec3 at(float t) {
        vec3 way = uTo - uFrom, on = normalize(way), up = vec3(0.0, 1.0, 0.0), side = cross(on, up);
        float arc = sin(3.14159 * t);
        float a = seed.x * 6.28318 + 0.7 * (t - 0.5) + 0.12 * sin(uTime * 0.3 + seed.y * 20.0);
        float far = (26.0 + 330.0 * seed.z * seed.z) * pow(max(0.0, arc), 0.75) * (1.0 + 0.05 * sin(uTime * 0.7 + seed.w * 30.0 + t * 7.0));
        return uFrom + way * t + (side * cos(a) + up * sin(a)) * (far + 55.0 * (1.0 - arc));
      }
      void main() {
        float t = mix(0.03, 0.97, position.x);
        vec4 a = viewMatrix * vec4(at(t), 1.0), b = viewMatrix * vec4(at(t + 0.004), 1.0);
        vec3 across = normalize(cross(b.xyz - a.xyz, a.xyz) + vec3(1e-6));
        float wanted = 0.35 + 1.3 * seed.w * seed.w, wide = max(wanted, -a.z / uPixels * 0.9);
        a.xyz += across * (position.y * 2.0 - 1.0) * wide;
        vAt = vec2(t, position.y * 2.0 - 1.0); vSeed = seed.y; vP = a.xyz; vThin = min(1.0, wanted / wide);
        gl_Position = projectionMatrix * a;
      }`,
    fragmentShader: `
      uniform vec3 uOne, uTwo; uniform float uTime, uPower; varying vec3 vP; varying vec2 vAt; varying float vSeed, vThin;
      void main() {
        float side = max(0.0, 1.0 - vAt.y * vAt.y);
        // Light runs along each thread, from one to the other, or back.
        float run = fract(vAt.x * 1.4 * (vSeed > 0.5 ? -1.0 : 1.0) - uTime * (0.07 + 0.06 * vSeed) + vSeed * 7.0);
        float k = 0.16 + 1.7 * pow(run, 9.0) * smoothstep(1.0, 0.985, run);
        k *= side * side * vThin * smoothstep(14.0, 110.0, length(vP)) * (0.35 + 0.65 * smoothstep(0.5, 0.05, min(vAt.x, 1.0 - vAt.x)));
        gl_FragColor = vec4((mix(uOne, uTwo, smoothstep(0.3, 0.7, vAt.x)) + 0.08) * k * 1.9 * uPower, 1.0);
      }`,
  }));
  cage.frustumCulled = false;
  cage.renderOrder = 4;
  group.add(cage);
  return {
    group,
    /** @param power 0 to 1 @param turned how far the two have circled */
    update(power, turned) {
      group.visible = power > 0.004;
      shared.uPower.value = power;
      shared.uTurned.value = turned;
      uFrom.value.copy(twinAt(0, turned));
      uTo.value.copy(twinAt(1, turned));
    },
  };
}

// The sky of Chapter 2. It turns around one pole, faster the slower my own time runs, and then every
// star draws an arc of light. Nine bright stars stand around the pole, the crown. They go out for good.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { createRandom, smooth } from '../../rules/math.js';
import { SHARED } from '../../view/materials.js';
import { CROWN } from '../map.js';
import { LENS, LENS_UNIFORMS } from './lens.js';

const FAR = 17500;
const COUNT = 1900;
const STEPS = 14;
export const CROWNED = 9;

/** How bright star `i` of the crown still is, when `gone` (0 to 1) of all of them have gone out. It flares once before. */
export const crownAt = (i, gone) => {
  const t = gone * CROWNED - i;
  return (1 - smooth(0.05, 0.62, t)) * (1 + 1.6 * Math.exp(-(((t - 0.02) / 0.16) ** 2)));
};

export function createHeavens() {
  const group = new THREE.Group();
  const random = createRandom(4);
  const pole = new THREE.Vector3(CROWN.x, CROWN.y, CROWN.z).normalize();
  const one = new THREE.Vector3(0, 1, 0).cross(pole).normalize();
  const two = pole.clone().cross(one);
  const uniforms = { uTurn: { value: 0 }, uArc: { value: 0 }, uFade: { value: 1 }, uAhead: { value: 0 }, uGone: { value: 0 }, uPole: { value: pole }, uOne: { value: one }, uTwo: { value: two }, uScreen: { value: new THREE.Vector2(1600, 900) }, ...LENS_UNIFORMS };

  const geometry = new THREE.InstancedBufferGeometry();
  const corner = [];
  const index = [];
  for (let i = 0; i <= STEPS; i++) {
    corner.push(i / STEPS, -1, 0, i / STEPS, 1, 0);
    if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corner, 3));
  geometry.setIndex(index);
  const spots = [];
  const tints = [];
  const colors = [[1, 0.9, 0.75], [0.72, 0.83, 1], BLOSSOMS.ring, BLOSSOMS.storm, BLOSSOMS.husk, BLOSSOMS.moon, BLOSSOMS.sheltered];
  while (spots.length < COUNT * 4) {
    const z = random() * 2 - 1;
    const away = Math.acos(z);
    if (random() < (away - 1.25) / 0.85) continue; // ever fewer toward the dark
    const tint = colors[Math.floor(random() ** 2.4 * colors.length)];
    const k = 0.22 + 1.7 * random() ** 6;
    spots.push(away, random() * Math.PI * 2, 1.5 + 2.4 * random() ** 5, random());
    tints.push(tint[0] * k, tint[1] * k, tint[2] * k);
  }
  geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4));
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tints), 3));
  geometry.instanceCount = COUNT;
  // Each star twice: beside the black hole it is seen once more, small, on the other side of it.
  const [stars, twice] = [1, -1].map((other) => new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `${LENS}
      attribute vec4 spot; attribute vec3 tint;
      uniform float uTurn, uArc, uGone, uAhead; uniform vec3 uPole, uOne, uTwo; uniform vec2 uScreen;
      varying vec3 vTint; varying vec2 vAt; varying float vLong;
      vec4 at(float a, out float t, out float stretch) {
        vec3 d = lensSeen(uPole * cos(spot.x) + (uOne * cos(a) + uTwo * sin(a)) * sin(spot.x), ${other.toFixed(1)}, t, stretch);
        return projectionMatrix * modelViewMatrix * vec4(d * ${FAR.toFixed(1)}, 1.0);
      }
      void main() {
        float a = spot.y + uTurn - uArc * (1.0 - position.x);
        float t, stretch, u;
        vec4 q = at(a + 0.002, t, u), p = at(a, t, stretch);
        vec2 way = (q.xy / q.w - p.xy / p.w) * uScreen;
        float step_ = length(way);
        way = step_ > 1e-6 ? way / step_ : vec2(1.0, 0.0);
        float wide = spot.z * uScreen.y / 1100.0;
        vLong = 0.5 * step_ / 0.002 * uArc / 2.0; // half its length, in the pixels that wide is in
        float end = position.x * 2.0 - 1.0;
        vAt = vec2(end * (vLong + wide), position.y * wide) / wide;
        vLong /= wide;
        vec2 out_ = way * (position.x < 0.001 ? -wide : position.x > 0.999 ? wide : 0.0) + vec2(-way.y, way.x) * position.y * wide;
        p.xy += out_ * 2.0 / uScreen * p.w;
        gl_Position = p.w > 0.0 ? vec4(p.xy, p.w * 0.999999, p.w) : vec4(2.0, 2.0, 2.0, 1.0); // as far off as can be: all that is solid hides it
        float lost = spot.w < 0.3 ? 1.0 - uGone : 1.0; // with the crown some of the others go too
        vec3 d = uPole * cos(spot.x) + (uOne * cos(a) + uTwo * sin(a)) * sin(spot.x);
        lost *= mix(1.0, smoothstep(-0.8, 0.45, d.z), uAhead); // at the center the dark lies ahead
        vTint = tint * lost / pow(1.0 + 0.16 * vLong, 0.62) * ${other > 0 ? 'min(2.2, 0.55 + 0.45 * stretch)' : 'min(1.6, 2.2 * stretch * stretch) * step(0.004, stretch)'};
      }`,
    fragmentShader: `
      varying vec3 vTint; varying vec2 vAt; varying float vLong; uniform float uFade;
      void main() {
        float d = length(vec2(max(0.0, abs(vAt.x) - vLong), vAt.y));
        if (d > 1.0) discard;
        gl_FragColor = vec4(vTint * (exp(-d * d * 5.0) + 0.12 * (1.0 - d)) * uFade * 1.5, 1.0);
      }`,
  })));
  for (const one of [stars, twice]) { one.frustumCulled = false; one.renderOrder = -9; }

  // The crown: nine stars, no two alike, in a ring around the pole.
  const bright = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(2, 2);
  bright.index = card.index;
  bright.setAttribute('position', card.attributes.position);
  const place = new Float32Array(CROWNED * 4);
  const light = new THREE.InstancedBufferAttribute(new Float32Array(CROWNED * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const tones = [[1, 0.86, 0.62], [0.7, 0.85, 1], [1, 0.7, 0.5], [0.85, 0.75, 1], [1, 0.95, 0.85], [0.6, 0.95, 0.85], [1, 0.8, 0.45], [0.75, 0.88, 1], [1, 0.72, 0.8]];
  for (let i = 0; i < CROWNED; i++) {
    const a = (i / CROWNED) * Math.PI * 2 + 0.22 * Math.sin(i * 4.1);
    const away = 0.17 + 0.05 * Math.sin(i * 2.7);
    const d = pole.clone().multiplyScalar(Math.cos(away)).addScaledVector(one, Math.cos(a) * Math.sin(away)).addScaledVector(two, Math.sin(a) * Math.sin(away));
    place.set([d.x, d.y, d.z, 0.8 + 0.4 * ((i * 0.618) % 1)], i * 4);
  }
  bright.setAttribute('place', new THREE.InstancedBufferAttribute(place, 4));
  bright.setAttribute('light', light);
  bright.instanceCount = CROWNED;
  const crown = new THREE.Mesh(bright, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: SHARED.uTime, ...LENS_UNIFORMS },
    vertexShader: `${LENS} attribute vec4 place, light; varying vec2 vAt; varying vec4 vLight;
      void main() { vAt = position.xy; vLight = light; float t, stretch; gl_Position = projectionMatrix * (modelViewMatrix * vec4(lensSeen(place.xyz, 1.0, t, stretch) * ${FAR.toFixed(1)}, 1.0) + vec4(position.xy * place.w * ${(FAR * 0.085).toFixed(1)}, 0.0, 0.0)); gl_Position.z = gl_Position.w * 0.999999; }`,
    fragmentShader: `varying vec2 vAt; varying vec4 vLight; uniform float uTime;
      void main() {
        float d = length(vAt); if (d > 1.0 || vLight.a < 0.002) discard;
        float rays = exp(-abs(vAt.x) * 70.0) * exp(-abs(vAt.y) * 5.0) + exp(-abs(vAt.y) * 70.0) * exp(-abs(vAt.x) * 5.0);
        float k = exp(-d * d * 420.0) * 9.0 + exp(-d * 15.0) * 0.9 + 0.7 * rays;
        gl_FragColor = vec4(mix(vLight.rgb, vec3(1.0), 0.5 * exp(-d * d * 300.0)) * k * (1.0 - d) * vLight.a, 1.0);
      }`,
  }));
  crown.frustumCulled = false;
  crown.renderOrder = -8;
  group.add(stars, twice, crown);

  return {
    group,
    /** @param turned radians the sky has turned @param rate how fast it does, a second @param gone 0 to 1: how much of the crown is out @param dark as in view/sky.js */
    update({ camera, size, turned, rate, gone, dim, dark = 1 }) {
      group.position.copy(camera.position);
      uniforms.uTurn.value = turned % (Math.PI * 2);
      uniforms.uArc.value = Math.min(1.9, rate * 1.5); // an eye remembers about so long
      uniforms.uFade.value = dim;
      uniforms.uAhead.value = (1 - dark) / 2;
      uniforms.uGone.value = smooth(0, 1, gone);
      uniforms.uScreen.value.set(size.width * size.pixelRatio, size.height * size.pixelRatio);
      for (let i = 0; i < CROWNED; i++) {
        const [r, g, b] = tones[i];
        light.setXYZW(i, r, g, b, crownAt(i, gone) * (0.9 + 0.1 * Math.sin(SHARED.uTime.value * 1.7 + i * 2)) * Math.min(1, dim * 1.4));
      }
      light.needsUpdate = true;
    },
  };
}

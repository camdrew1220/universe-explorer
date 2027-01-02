// The Center: a harp of light. Long threads hang through the whole sky, a sheaf of them behind each of the
// eight places and behind my own, and when a note sounds its threads swing and shine. They rise out of the
// golden heart of the galaxy, which lies below like a sea: countless old stars, and dark dust that curls into
// their light. Its far shore is not far behind the threads. There the galaxy ends, and nothing shines at all.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { createRandom, toward } from '../../rules/math.js';
import { lightOf, SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { CENTER, standsAt, THINGS } from '../map.js';
import { ORDER, shineOf } from '../song.js';
import { colorOf } from './colors.js';

const EACH = 15; // threads in a sheaf
const BEHIND = 820; // meters from the places back to them
const WIDER = 2.2; // so that each sheaf stands behind its place, seen from where one listens
const HIGH = 1500;
const STARS = 11000;
const SEA = Object.freeze({ deep: -620, middle: 240, wide: 4300, long: 1450 }); // how far below, how far toward where I come from, and half its size

export function createHarp() {
  const group = new THREE.Group();
  group.position.set(CENTER.center.x, CENTER.center.y, CENTER.center.z);
  const random = createRandom(77);
  const bell = () => (random() + random() + random() + random() - 2) * 0.87; // most in the middle
  const sheaves = [...ORDER.map((id) => { const thing = THINGS.find((one) => one.id === id); return { id, x: thing.position.x - CENTER.center.x, rgb: lightOf(colorOf(thing)) }; }), { id: 'mine', x: standsAt(null).x - CENTER.center.x, rgb: lightOf(BLOSSOMS.mine) }];
  const shared = { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uPixels: SHARED.uPixels, uShown: { value: 1 } };
  const uShine = { value: sheaves.map(() => 0) };

  // The threads. The first of each sheaf is no thread but the wide veil of light around it.
  const flat = new THREE.PlaneGeometry(1, 1, 90, 1).translate(0.5, 0.5, 0);
  const line = new THREE.InstancedBufferGeometry();
  line.index = flat.index;
  line.setAttribute('position', flat.attributes.position);
  const own = [];
  const seed = [];
  sheaves.forEach(({ x }, k) => { for (let i = 0; i <= EACH; i++) { own.push(x * WIDER + (i ? 62 * bell() : 0), k, i ? -BEHIND - 130 * random() : -BEHIND - 60, i ? 0 : 1); seed.push(random(), random(), random()); } });
  line.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 4));
  line.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seed), 3));
  line.instanceCount = seed.length / 3;
  const threads = new THREE.Mesh(line, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uShine, uRgb: { value: sheaves.map(({ rgb }) => new THREE.Color(...rgb)) } },
    vertexShader: `
      attribute vec4 own; attribute vec3 seed; uniform float uTime, uPixels, uShine[${sheaves.length}]; uniform vec3 uRgb[${sheaves.length}];
      varying vec3 vRgb, vSeed; varying vec2 vAt; varying float vThin, vShine, vVeil, vSwing, vNear;
      vec3 at(float u) { // they bow out from the middle, like the lines around a magnet
        float bow = 1.0 - 0.30 * u * u;
        float sway = 7.0 * sin(uTime * 0.21 + seed.x * 6.0 + u * 2.6) + 16.0 * (seed.y - 0.5) * u;
        return vec3(own.x * bow + sway, u * ${HIGH.toFixed(1)}, own.z + 240.0 * u * u);
      }
      void main() {
        int k = int(own.y + 0.5); vShine = uShine[k]; vRgb = uRgb[k]; vSeed = seed; vVeil = own.w;
        float u = position.x * 2.0 - 1.0, side = position.y * 2.0 - 1.0;
        vec4 a = modelViewMatrix * vec4(at(u), 1.0), b = modelViewMatrix * vec4(at(u + 0.01), 1.0);
        vec3 across = normalize(cross(b.xyz - a.xyz, a.xyz) + vec3(1e-6));
        // A thread that sounds is a spindle of light between its still points.
        vSwing = abs(sin(3.14159 * u * (2.0 + floor(seed.z * 3.0)) + seed.x)) * vShine;
        float wanted = own.w > 0.5 ? 150.0 : 0.7 + 1.6 * seed.y * seed.y, wide = max(wanted, -a.z / uPixels * 0.95) + (1.0 - own.w) * 7.5 * vSwing * (0.4 + seed.y);
        vThin = own.w > 0.5 ? 1.0 : min(1.0, wanted / max(wanted, -a.z / uPixels * 0.95));
        vNear = own.w > 0.5 ? smoothstep(150.0, 700.0, -a.z) : smoothstep(30.0, 300.0, -a.z); // whoever flies through them meets no wide bands
        a.xyz += across * side * wide; vAt = vec2(u, side);
        gl_Position = projectionMatrix * a;
      }`,
    fragmentShader: `${GRAIN}
      uniform float uTime, uShown; varying vec3 vRgb, vSeed; varying vec2 vAt; varying float vThin, vShine, vVeil, vSwing, vNear;
      void main() {
        float x = clamp(vAt.y, -1.0, 1.0), ends = pow(max(0.0, 1.0 - vAt.x * vAt.x), 1.4), k;
        if (vVeil > 0.5) {
          float folds = grain(vec3(x * 0.42 + vSeed.x * 5.0, vAt.x * 0.10, uTime * 0.005)).b * 0.6 + grain(vec3(x * 1.3 + vSeed.y * 5.0, vAt.x * 0.16, uTime * 0.008)).r * 0.4;
          k = pow(max(0.0, 1.0 - x * x), 2.0) * smoothstep(0.25, 0.75, folds) * (0.03 + 0.34 * vShine);
        } else {
          float line_ = pow(max(0.0, 1.0 - x * x), 2.0), swung = 0.35 * line_ + 0.5 * pow(abs(x), 6.0) * smoothstep(1.0, 0.9, abs(x));
          float bead = fract(vAt.x * 0.7 * (vSeed.x > 0.5 ? 1.0 : -1.0) - uTime * (0.018 + 0.02 * vSeed.y) + vSeed.z * 9.0);
          bead = exp(-pow(abs((bead - 0.5) / 0.011), 2.0)) + 0.35 * smoothstep(0.32, 0.5, bead) * step(bead, 0.5);
          k = mix(line_, swung, smoothstep(0.02, 0.35, vSwing)) * vThin * (0.07 + 0.26 * vSeed.y * vSeed.y + 0.55 * bead + 2.4 * vShine);
        }
        gl_FragColor = vec4(mix(vRgb, vec3(1.0), 0.18 + 0.25 * vShine * (1.0 - vVeil)) * k * ends * vNear * uShown * 1.5, 1.0);
      }`,
  }));
  threads.frustumCulled = false;
  threads.renderOrder = 1;

  // The heart of the galaxy: a glow with lanes of dust in it, and stars.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(SEA.wide * 2, SEA.long * 2, 24, 12).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: shared,
    vertexShader: 'varying vec2 vAt; varying float vFar; void main() { vAt = position.xz / 1000.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = length(p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `${GRAIN} varying vec2 vAt; varying float vFar; uniform float uShown, uTime;
      vec4 soft(vec3 p) { vec3 q = p * 64.0 - 0.5, i = floor(q), f = q - i; return grain((i + f * f * f * (f * (f * 6.0 - 15.0) + 10.0) + 0.5) / 64.0); } // without the corners that large lumps have otherwise
      void main() {
        vec2 p = vAt; float edge = smoothstep(1.0, 0.3, length(p / vec2(${(SEA.wide / 1000).toFixed(2)}, ${(SEA.long / 1000).toFixed(2)})));
        edge *= smoothstep(30.0, 420.0, vFar); // nobody meets a surface: close by there are only stars
        vec4 broad = soft(vec3(p * vec2(0.16, 0.24), 0.3 + uTime * 0.0006));
        vec2 q = p + (broad.rg - 0.47) * 0.55; float r = length(q * vec2(1.0, 1.9));
        vec4 mid = soft(vec3(q * vec2(0.42, 0.62) + broad.rg * 0.35, 0.6)), fine = soft(TURN_A * vec3(q * vec2(1.3, 1.7) + mid.rg * 0.25, 0.1)), thin = grain(TURN_B * vec3(q * vec2(3.3, 3.9) + fine.rg * 0.2, 0.7));
        float light = 0.62 * exp(-r * 2.6) + 0.5 * exp(-r * 0.75);
        // Two lanes of dust curl into the light, torn along their way.
        float lane = 0.5 + 0.5 * sin(2.0 * atan(q.y * 1.9, q.x) + 4.2 * log(r + 0.18) + 3.0 * (mid.g - 0.47));
        float dust = smoothstep(0.35, 1.05, lane * (0.35 + 0.8 * broad.b) + 0.45 * (mid.b - 0.4) + 0.5 * (fine.b - 0.4) + 0.3 * (thin.b - 0.4)) * smoothstep(0.1, 0.6, r) * 0.92;
        vec3 gold = mix(vec3(0.62, 0.20, 0.09), vec3(1.0, 0.62, 0.28), smoothstep(0.1, 1.0, light)) * light;
        vec3 c = gold * (0.12 + 0.9 * mid.b * mid.b + 0.9 * fine.b * fine.b + 0.75 * thin.b * thin.b) * (1.0 - dust) + vec3(0.16, 0.045, 0.022) * dust * light * 0.8;
        c += vec3(0.9, 0.42, 0.16) * light * 0.16 * smoothstep(0.2, 0.5, dust) * smoothstep(0.9, 0.5, dust);
        gl_FragColor = vec4(c * 1.35 * edge * uShown, 0.75 * dust * light * edge * uShown);
      }`,
  }));
  glow.position.set(0, SEA.deep, SEA.middle);
  glow.renderOrder = -7;
  glow.frustumCulled = false;
  const geometry = new THREE.BufferGeometry();
  const spots = new Float32Array(STARS * 3);
  const kinds = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i++) {
    const thin = i % 3 === 0;
    const pull = 0.35 + 1.1 * random() ** 1.4;
    let [x, z] = [Infinity, 0];
    while ((x / SEA.wide) ** 2 + (z / SEA.long) ** 2 > 0.9) [x, z] = [bell() * (thin ? 3600 : 1700) * pull, bell() * (thin ? 1300 : 760) * pull];
    spots.set([x, SEA.deep + bell() * (thin ? 60 : 190) * pull, SEA.middle + z], i * 3);
    kinds.set([random(), random(), random()], i * 3);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  geometry.setAttribute('kind', new THREE.BufferAttribute(kinds, 3));
  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: `attribute vec3 kind; uniform float uPixels, uShown, uTime; varying vec3 vRgb; varying float vStar;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p;
        float strong = pow(kind.x, 9.0), size = (2.2 + 13.0 * strong) * uPixels / -p.z, drawn = max(size, 1.5);
        gl_PointSize = drawn * 1.6; vStar = strong;
        float k = min(1.0, size * size / (drawn * drawn)) * (0.75 + 1.7 * strong) * (0.88 + 0.12 * sin(uTime * (0.6 + kind.z) + kind.z * 60.0));
        vRgb = mix(mix(vec3(1.0, 0.46, 0.20), vec3(1.0, 0.80, 0.52), smoothstep(0.0, 0.6, kind.y)), vec3(0.72, 0.84, 1.0), smoothstep(0.93, 0.96, kind.y)) * k * uShown;
      }`,
    fragmentShader: `varying vec3 vRgb; varying float vStar;
      void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q); if (r2 > 1.0) discard; float k = pow(abs(1.0 - r2), 2.0 + 3.0 * vStar); gl_FragColor = vec4(vRgb * k * (1.3 + 2.0 * vStar), 1.0); }`,
  }));
  stars.renderOrder = -6;
  stars.frustumCulled = false;
  group.add(glow, stars, threads);
  return {
    group,
    /** @param shown 0 to 1 @param mine how brightly my own place shines @param all the least that every sheaf shines, as when they are all together */
    update({ state, dt, shown, mine, all = 0 }) {
      group.visible = shown > 0.004;
      if (!group.visible) return;
      shared.uShown.value = shown;
      sheaves.forEach(({ id }, k) => {
        const wanted = Math.max(all, id === 'mine' ? mine : state.done.stay && !state.done.center ? shineOf(state, id) : 0);
        uShine.value[k] += (wanted - uShine.value[k]) * toward(dt, wanted > uShine.value[k] ? 14 : 1.6); // a string is struck at once and rings on
      });
    },
  };
}

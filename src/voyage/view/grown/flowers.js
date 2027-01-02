// Blossoms: two rings of petals around a heart of stamens, and a breath of light in the air around
// each. They open, close, light up and go out on the graphics card.

import * as THREE from 'three';
import { farMaterial, SHARED } from '../materials.js';

/** Petals, in two rings, and stamens. `position` is across (-1 to 1), along (0 to 1) and which: 0 outer, 1 inner, 2 stamen. */
function shape({ outer = 7, inner = 5, stamens = 9, rows = 8 } = {}) {
  const position = [];
  const petal = [];
  const index = [];
  const across = [-1, -0.5, 0, 0.5, 1];
  for (const [ring, count] of [[0, outer], [1, inner]]) {
    for (let k = 0; k < count; k++) {
      const first = position.length / 3;
      const angle = ((k + ring * 0.5) / count) * Math.PI * 2;
      for (let i = 0; i <= rows; i++) {
        for (const s of across) { position.push(s, i / rows, ring); petal.push(angle); }
        if (!i) continue;
        const a = first + (i - 1) * across.length;
        for (let s = 0; s < across.length - 1; s++) index.push(a + s, a + s + 1, a + s + across.length, a + s + 1, a + s + across.length + 1, a + s + across.length);
      }
    }
  }
  for (let k = 0; k < stamens; k++) {
    const first = position.length / 3;
    for (let i = 0; i <= 3; i++) for (const s of [-1, 1]) { position.push(s, i / 3, 2); petal.push((k / stamens) * Math.PI * 2 + 0.2); }
    for (let i = 0; i < 3; i++) index.push(first + i * 2, first + i * 2 + 1, first + i * 2 + 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2);
  }
  return { position, petal, index };
}
const instanced = (array, size) => new THREE.InstancedBufferAttribute(new Float32Array(array), size);

const HEAD = `
  attribute vec4 spot, axis; attribute vec2 more; // place and size; way and phase; the level at which it grows, its number
  uniform float uLevel, uLit, uOpen, uPower, uTime, uFrost, uWither, uFlare;
  varying float vOn;
  float grownBy() { return smoothstep(more.x, more.x + 0.35, uLevel); }
  float isOn() { return smoothstep(0.0, 1.0, uLit - more.y); }`;
const BASIS = `
  vec3 up = normalize(axis.xyz);
  vec3 x = normalize(cross(up, abs(up.z) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0)));
  vec3 y = cross(up, x);`;

/**
 * @param list places from growPlan, or `{ point, axis, size, born, index, phase }`
 * @param fine for Chapter 2's ships: petals of two colors with a shape of their own, `{ throat, form: [width, how pointed, length, curl], reach? }`, `reach` being how far out the first color goes
 * @param level `{ value }`, how far they have grown. `uniforms.uLit` counts how many of them still shine.
 */
export function createFlowers(list, level, rgb, { halo = 1, order = null, detail = {}, fine = null } = {}) {
  const { position, petal, index } = shape(detail);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('petal', new THREE.Float32BufferAttribute(petal, 1));
  geometry.setIndex(index);
  geometry.setAttribute('spot', instanced(list.flatMap((l) => [l.point.x, l.point.y, l.point.z, l.size]), 4));
  geometry.setAttribute('axis', instanced(list.flatMap((l) => [l.axis.x, l.axis.y, l.axis.z, l.phase]), 4));
  geometry.setAttribute('more', instanced(list.flatMap((l, i) => [l.born, order ? order(i) : l.index]), 2));
  geometry.instanceCount = list.length;
  const uniforms = {
    uTime: SHARED.uTime, uLevel: level,
    uLit: { value: 0 }, uOpen: { value: 1 }, uPower: { value: 1 }, uFrost: { value: 0 }, uWither: { value: 0 },
    uFlare: { value: 0 }, // giving: they lean open and burn brighter, one beat after another
    uColor: { value: new THREE.Color(...rgb) },
    // Deeper than the color itself, because the finished picture pales what is bright and turns gold to lime.
    uDeep: { value: new THREE.Color(...rgb.map((c, i) => (c * c * (i === 1 && rgb[0] > c && c > rgb[2] ? 0.78 : 1)) / Math.max(...rgb))) },
    uAmbient: { value: new THREE.Color(0.085, 0.07, 0.07) }, // the light of the place on a dead flower
  };
  if (fine) Object.assign(uniforms, { uThroat: { value: new THREE.Color(...fine.throat) }, uForm: { value: new THREE.Vector4(...fine.form) }, uReach: { value: fine.reach ?? 0.42 } });
  const flower = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms, defines: fine ? { FINE: 1 } : {},
    vertexShader: `${HEAD}
      attribute float petal;
      #ifdef FINE
        uniform vec4 uForm;
      #endif
      varying vec3 vN, vV, vPetal; varying float vFresh, vClosed, vBig;
      void main() {
        ${BASIS}
        float g = grownBy(), on = isOn();
        vOn = on; vPetal = position; vFresh = 4.0 * g * (1.0 - g);
        float breath = 0.5 + 0.5 * sin(uTime * 1.3 + axis.w);
        float open = clamp(uOpen * mix(0.1, 1.0, smoothstep(0.45, 1.0, g)) * (0.86 + 0.1 * breath) + 0.12 * uFlare, 0.0, 1.05);
        vClosed = 1.0 - open;
        float wilt = uWither * (1.0 - on);
        float angle = petal + axis.w + 0.35 * position.z;
        vec3 out1 = x * cos(angle) + y * sin(angle);
        vec3 side = -x * sin(angle) + y * cos(angle);
        vec3 p, n;
        float t = position.y;
        if (position.z > 1.5) { // stamens, fine threads with a light at the end
          float lean = 0.18 + 0.42 * open;
          p = (up * cos(lean) + out1 * sin(lean)) * (0.05 + 0.42 * t) + side * position.x * (0.012 + 0.03 * smoothstep(0.75, 1.0, t));
          n = up;
        } else {
          // A petal rises, then folds outward and curls back at its tip.
          float ring = position.z;
          float rise = mix(1.42, mix(0.42, 0.78, ring), open);
          float bend = rise - (0.35 + 0.75 * open) * t * t + 0.5 * vClosed * t * t * t;
          float half_ = mix(0.36, 0.33, ring) * pow(max(0.0, sin(3.14159 * pow(abs(min(1.0, t * 0.95 + 0.03)), 1.25))), 0.62) * (1.0 - 0.35 * vClosed) * (1.0 - 0.4 * wilt);
          #ifdef FINE
            half_ *= uForm.x * mix(1.0, 1.25 * (1.0 - 0.9 * t * t) * smoothstep(-0.1, 0.35, t), uForm.y) * sqrt(max(0.0, 1.0 - pow(max(0.0, t - 0.82) / 0.18, 2.0)));
            bend -= uForm.w * t * t * open;
          #endif
          float cup = position.x * position.x * (0.13 + 0.2 * vClosed);
          float ruffle = 0.025 * sin(position.x * 5.0 + angle * 3.0) * t;
          p = out1 * (0.045 + t * cos(bend)) + up * (t * sin(bend) - 0.25 * wilt * t * t) + side * position.x * half_ + (up * cos(bend) - out1 * sin(bend)) * (cup * half_ * 3.0 + ruffle);
          p *= mix(1.0, 0.74, ring);
          #ifdef FINE
            p *= uForm.z;
          #endif
          n = normalize(up * cos(bend) - out1 * sin(bend) - side * position.x * 0.8);
        }
        vec4 at = vec4(spot.xyz + p * spot.w * g * (1.0 + 0.08 * uFlare), 1.0);
        #ifdef USE_INSTANCING
          at = instanceMatrix * at; n = mat3(instanceMatrix) * n;
        #endif
        at = modelViewMatrix * at;
        vBig = smoothstep(15.0, 4.0, length(at.xyz) / (spot.w * length(modelViewMatrix[0].xyz)));
        vN = normalize(mat3(modelViewMatrix) * n); vV = normalize(-at.xyz);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform vec3 uColor, uDeep, uAmbient; uniform float uPower, uFrost, uFlare, uTime;
      varying vec3 vN, vV, vPetal; varying float vOn, vFresh, vClosed, vBig;
      #ifdef FINE
        uniform vec3 uThroat; uniform float uReach;
      #endif
      void main() {
        float t = vPetal.y, light = vOn * uPower;
        vec3 n = normalize(vN), v = normalize(vV);
        float facing = abs(dot(n, v));
        vec3 warm = mix(uColor, vec3(1.0, 0.74, 0.36), 0.5);
        vec3 c;
        if (vPetal.z > 1.5) c = mix(uColor * 0.3, warm * 1.9, smoothstep(0.7, 1.0, t)) * light;
        else {
          float line = 0.5 + 0.5 * cos(vPetal.x * 15.0 + 3.0 * t);
          float crease = smoothstep(0.0, 0.35, abs(vPetal.x));
          // Light wells up from the heart and shines through the petals, deeper in color toward the edge.
          float body = mix(0.42, 1.0, crease) * (0.8 + 0.2 * line) * (0.72 + 0.28 * facing) * mix(0.62, 1.0, vPetal.z * 0.4 + 0.6 * t);
          vec3 rich = uDeep;
          c = mix(rich, uColor, 0.25 * t * t) * body * (1.5 - 0.6 * t);
          c += warm * exp(-t * 6.5) * (0.85 + 0.6 * uFlare) + rich * pow(abs(1.0 - facing), 3.0) * 0.5;
          c += uColor * smoothstep(0.86, 1.0, max(abs(vPetal.x), t)) * 0.12; // a fine bright edge
          // Seen large it is no lamp but a petal with light in it: veins that fan out, folds in shade, a thin bright rim.
          if (vBig > 0.0) {
            float fan = vPetal.x * (2.2 + 4.0 * t) + 0.25 * sin(t * 9.0 + vPetal.x * 5.0);
            float veins = pow(0.5 + 0.5 * cos(fan * 6.2832), 10.0) * smoothstep(1.0, 0.75, t);
            float folds = 0.5 + 0.5 * cos(vPetal.x * 7.5 + 1.4 * sin(t * 4.0));
            float rim = smoothstep(0.78, 1.0, max(abs(vPetal.x), t));
            c = mix(c, c * (0.12 + 0.46 * folds * folds) * mix(1.5, 0.42, smoothstep(0.05, 0.9, t)) * (1.0 - 0.5 * veins) + rich * (0.22 * pow(abs(1.0 - facing), 2.0) + 0.3 * rim) + warm * 0.5 * exp(-t * 7.0), vBig);
          }
          #ifdef FINE
            // One color wells up from the throat and turns into the other; light comes through where the petal is thin.
            float x = clamp(abs(vPetal.x), 0.0, 1.0);
            float ribs = pow(0.5 + 0.5 * cos(vPetal.x * (7.0 + 9.0 * t) * 2.2), 6.0) * smoothstep(1.0, 0.6, t);
            float broad = vPetal.x * (1.2 + 2.0 * t) + 0.2 * sin(t * 7.0);
            float dusk = mix(1.0, 0.26 + 0.74 * pow(0.5 + 0.5 * cos(broad * 3.1), 2.0) * smoothstep(0.0, 0.9, t) + 0.35 * smoothstep(0.75, 1.0, max(x, t)), vBig); // seen large, most of a petal lies in shade
            float thinness = smoothstep(0.15, 1.0, max(x, t * t));
            float shade = 0.34 + 0.66 * pow(facing, 0.8);
            c = mix(uThroat * 1.15, uDeep * 0.85, smoothstep(0.08, uReach, t));
            c = mix(c, mix(uDeep, uColor, 0.45), 0.75 * thinness * smoothstep(0.35, 0.9, t));
            c *= dusk * shade * (1.0 - 0.38 * ribs) * (0.62 + 0.55 * thinness) * mix(0.8, 1.1, vPetal.z);
            float freckle = smoothstep(0.72, 0.95, sin(t * 46.0 + 9.0 * vPetal.x) * sin(vPetal.x * 17.0 + t * 8.0)) * smoothstep(0.12, 0.2, t) * smoothstep(0.55, 0.3, t);
            c = mix(c, uThroat * 0.35, 0.7 * freckle * smoothstep(0.1, 0.6, vBig + 0.35));
            c += warm * exp(-t * 9.0) * (0.75 + 0.6 * uFlare);
            c += mix(uColor, vec3(1.0), 0.25) * smoothstep(0.93, 1.0, max(x, t)) * 0.3 + uDeep * pow(abs(1.0 - facing), 4.0) * 0.55;
          #endif
          c *= light * (1.0 - 0.45 * vClosed * (1.0 - t));
          vec3 dead = mix(uColor * 0.35 + 0.12, vec3(0.7, 0.85, 1.0), uFrost);
          c += dead * uAmbient * (0.4 + 0.6 * abs(n.y)) * (0.6 + 0.4 * line) * (1.0 + 2.0 * uFrost * pow(abs(1.0 - facing), 2.0));
        }
        c += warm * vFresh * 0.8;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  flower.userData.far = () => farMaterial(flower.vertexShader.replace('gl_Position =', 'vFar = length(at.xyz); gl_Position ='), uniforms);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geometry, flower);
  mesh.frustumCulled = false;
  group.add(mesh);
  let air = null;
  if (halo) {
    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    for (const name of ['spot', 'axis', 'more']) quad.setAttribute(name, geometry.getAttribute(name));
    quad.instanceCount = list.length;
    air = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...uniforms, uHalo: { value: halo } },
      vertexShader: `${HEAD}
        varying vec2 vAt;
        void main() {
          vAt = position.xy; vOn = isOn() * grownBy();
          vec4 at = modelViewMatrix * vec4(spot.xyz + axis.xyz * spot.w * 0.3, 1.0);
          float size = length(modelViewMatrix[0].xyz) * spot.w * (2.1 + 0.9 * uFlare);
          at.xy += position.xy * size;
          at.z += size * 0.3;
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uPower, uHalo, uFlare; varying vec2 vAt; varying float vOn;
        void main() {
          float k = max(0.0, 1.0 - length(vAt));
          gl_FragColor = vec4(uColor * k * k * k * vOn * uPower * uHalo * (0.13 + 0.3 * uFlare), 1.0);
        }`,
    }));
    air.frustumCulled = false;
    air.renderOrder = 7;
    group.add(air);
  }
  return { group, uniforms, halo: air?.material.uniforms.uHalo };
}

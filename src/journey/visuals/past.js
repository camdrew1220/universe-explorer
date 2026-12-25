// The universe as seen from Earth: every galaxy looks as old as its light was when it set out, so on
// the way out they grow younger, smaller and stranger, until only the first stars are left, and
// then nothing. How old each one looks follows from its true distance from home (src/core/cosmology.js).
//
// A simple first version. Each galaxy here has a true place, but only about one in a hundred million
// is drawn, and those many times larger than they are: at their true size and at this speed, each
// would be a speck that passes in a hundredth of a second. The info card says so.

import * as THREE from 'three';
import { HORIZON_LY, redshiftAt } from '../../core/cosmology.js';
import { KM_PER_LIGHT_YEAR, displacementKm } from '../../core/frames.js';
import { getQuality } from '../../engine/quality.js';
import { luck } from '../../universe/catalog.js';
import { GALAXY_LOOK } from '../../universe/look.js';

const COUNTS = { 9000: 2600, 41000: 4200, 118000: 6500 }; // by the quality level's star count
const BLOCK_GLY = 12; // they repeat after this far
const RADIUS_GLY = 0.045; // of a large one today
const AGES = 512; // steps in the table of redshifts

/** Redshift, as log(1 + z) / 8, by distance from home up to the farthest anything can be seen. */
function tableOfAges() {
  const data = new Float32Array(AGES);
  for (let i = 0; i < AGES; i++) data[i] = Math.log1p(redshiftAt((HORIZON_LY * i) / (AGES - 1))) / 8;
  const half = Uint16Array.from(data, THREE.DataUtils.toHalfFloat);
  const texture = new THREE.DataTexture(half, AGES, 1, THREE.RedFormat, THREE.HalfFloatType, undefined, undefined, undefined, THREE.LinearFilter, THREE.LinearFilter);
  texture.needsUpdate = true;
  return texture;
}

export function createPast(ctx) {
  const { view, settings, atlas } = ctx;
  const home = atlas.get('sun').position;
  const uniforms = {
    uAges: { value: tableOfAges() }, uShip: { value: new THREE.Vector3() }, uToView: { value: new THREE.Matrix3() }, focal: { value: 1000 },
    uShown: { value: 0 }, uScreen: { value: new THREE.Vector2() }, uTime: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 place;
      attribute vec4 axis; // and luck
      uniform sampler2D uAges;
      uniform vec3 uShip; // from home, in billions of light-years
      uniform mat3 uToView;
      uniform float focal, uShown;
      uniform vec2 uScreen;
      varying vec2 vAt;
      varying vec3 vNormal;
      varying float vPx, vLight, vRedshift, vLuck, vRed;
      void main() {
        vec3 away = (fract(place - uShip / ${BLOCK_GLY.toFixed(1)} + 0.5) - 0.5) * ${BLOCK_GLY.toFixed(1)};
        float gly = max(length(away), 1e-4), fromHome = length(uShip + away);
        vec3 ray = uToView * (away / gly);
        vRedshift = exp(texture2D(uAges, vec2(fromHome / ${(HORIZON_LY / 1e9).toFixed(4)}, 0.5)).r * 8.0) - 1.0;
        vLuck = fract(axis.w * 7.31);
        // Ever fewer and smaller toward the beginning. Before the first stars there is nothing at all.
        float there = step(axis.w, mix(1.0, 0.45, smoothstep(6.0, 16.0, vRedshift))) * (1.0 - smoothstep(17.0, 30.0, vRedshift + 9.0 * vLuck));
        float radius = ${RADIUS_GLY.toFixed(3)} * mix(0.35, 1.0, vLuck * vLuck) * pow(1.0 + vRedshift, -0.75);
        vPx = radius / gly * focal;
        vRed = clamp(mix(0.15 + 0.85 * axis.w, 0.05, smoothstep(0.4, 2.5, vRedshift)), 0.0, 1.0);
        vLight = uShown * there * smoothstep(${(BLOCK_GLY / 2).toFixed(1)}, ${(BLOCK_GLY * 0.3).toFixed(1)}, gly) * smoothstep(0.5, 0.2, radius / gly);
        float drawn = max(vPx * 1.3, 2.4);
        vLight *= pow(min(1.0, vPx * 1.3 / 2.4), 1.2);
        vec3 toEye = -ray, side = normalize(cross(vec3(0.0, 1.0, 0.0), toEye)), up = cross(toEye, side);
        vec3 n = uToView * normalize(axis.xyz);
        vNormal = vec3(dot(n, side), dot(n, up), dot(n, toEye));
        vAt = position.xy * 1.3 * max(1.0, drawn / max(vPx * 1.3, 1e-3));
        vec4 middle = projectionMatrix * vec4(ray * 10.0, 1.0);
        gl_Position = middle.w <= 0.0 || vLight < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : middle + vec4(position.xy * drawn / uScreen * 2.0 * middle.w, 0.0, 0.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vAt;
      varying vec3 vNormal;
      varying float vPx, vLight, vRedshift, vLuck, vRed;
      ${GALAXY_LOOK}
      void main() {
        vec3 light = vec3(0.0);
        float young = smoothstep(1.2, 4.0, vRedshift), first = smoothstep(9.0, 15.0, vRedshift);
        if (young < 1.0) light += galaxyLook(vAt, normalize(vNormal), 0.12, vRed, vLuck, vPx) * 0.8 * (1.0 - young);
        if (young > 0.0) {
          // A handful of bright clumps that have not found an order yet.
          vec3 clumps = vec3(0.0);
          for (int i = 0; i < 5; i++) {
            vec2 h = fract(sin(vec2(float(i) * 12.9 + vLuck * 311.0, float(i) * 78.2 + vLuck * 97.0)) * 4375.5) - 0.5;
            vec2 d = vAt - h * 0.75;
            clumps += mix(vec3(0.45, 0.62, 1.0), vec3(1.0, 0.62, 0.62), step(3.0, float(i))) * exp(-dot(d, d) * (34.0 + 60.0 * abs(h.x))) * (0.6 + h.y);
          }
          clumps += vec3(0.5, 0.6, 1.0) * 0.16 * exp(-4.0 * dot(vAt, vAt)) * smoothstep(1.3, 0.7, length(vAt));
          light += clumps * young * (1.0 - first);
        }
        if (first > 0.0) {
          float r = length(vAt);
          light += vec3(0.75, 0.86, 1.0) * first * (1.6 * exp(-900.0 * r * r) + 0.10 / (1.0 + 160.0 * r * r) * smoothstep(1.2, 0.3, r)) * (0.8 + 0.2 * sin(uTime * (0.6 + vLuck) + vLuck * 60.0));
        }
        gl_FragColor = vec4(light * vLight, 1.0);
      }`,
  });
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const most = Math.max(...Object.values(COUNTS));
  quad.setAttribute('place', new THREE.InstancedBufferAttribute(Float32Array.from({ length: most * 3 }, (_, i) => luck(Math.floor(i / 3), 140 + (i % 3))), 3));
  quad.setAttribute('axis', new THREE.InstancedBufferAttribute(Float32Array.from({ length: most * 4 }, (_, i) => (i % 4 === 3 ? luck(i >> 2, 146) : luck(i >> 2, 143 + (i % 4)) * 2 - 1 + 1e-3)), 4));
  const object = new THREE.Mesh(quad, material);
  object.frustumCulled = false;
  object.visible = false;
  const applyQuality = () => { quad.instanceCount = COUNTS[getQuality(settings).starCount] ?? COUNTS[41000]; };
  applyQuality();

  return {
    object, applyQuality,
    update({ dt }, { lights }) {
      object.visible = lights.past > 0;
      if (!object.visible) return;
      const { width, height, pixelRatio } = view.size;
      const { x, y, z } = displacementKm(home, view.cameraPosition());
      uniforms.uShip.value.set(x, y, z).divideScalar(KM_PER_LIGHT_YEAR * 1e9);
      const q = view.camera.orientation;
      uniforms.uToView.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(-q.x, -q.y, -q.z, q.w)));
      uniforms.focal.value = view.focalPx();
      uniforms.uScreen.value.set(width * pixelRatio, height * pixelRatio);
      uniforms.uShown.value = lights.past;
      uniforms.uTime.value += dt;
    },
  };
}

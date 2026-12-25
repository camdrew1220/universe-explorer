// The universe as seen from Earth: every galaxy looks as old as its light was when it set out, so on
// the way out they grow younger, smaller and stranger, until only the first stars are left, and
// then nothing. How old each one looks follows from its true distance from home (src/core/cosmology.js).
//
// Each galaxy here has a true place, but only a few of the billions are drawn, and those many
// times larger than they are: at their true size and at this speed, each would be a speck that passes in
// a hundredth of a second. The info card says so. The ship flies ever faster, so there are three
// herds, each sparser and larger than the one before, to pass at about the same pace.

import * as THREE from 'three';
import { HORIZON_LY, redshiftAt } from '../../core/cosmology.js';
import { KM_PER_LIGHT_YEAR, displacementKm } from '../../core/frames.js';
import { getQuality } from '../../engine/quality.js';
import { luck } from '../../universe/catalog.js';
import { PORTRAIT } from './portrait.js';
import { YOUTH } from './youth.js';

const COUNTS = { 9000: 1300, 41000: 2000, 118000: 2700 }; // in each herd, by the quality level's star count
/** The side of the block after which each herd repeats, and where from home it begins and ends, in billions of light-years. */
const HERDS = [{ side: 0.7, from: [0, 0.02], to: [0.7, 1.5] }, { side: 3.6, from: [0.5, 1.3], to: [6, 10] }, { side: 13, from: [5, 9], to: [90, 99] }];
const LARGEST = 0.030; // radius of a large galaxy today, as a share of its block's side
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
    uShown: { value: 0 }, uScreen: { value: new THREE.Vector2() }, uTime: { value: 0 }, uNoise: { value: ctx.noise },
    uSides: { value: HERDS.map(({ side }) => side) }, uBands: { value: HERDS.map(({ from, to }) => new THREE.Vector4(...from, ...to)) },
  };
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms,
    precision: 'highp',
    vertexShader: `
      attribute vec4 place; // and which herd
      attribute vec4 axis;  // and luck
      uniform sampler2D uAges;
      uniform vec3 uShip; // from home, in billions of light-years
      uniform mat3 uToView;
      uniform float focal, uShown;
      uniform vec2 uScreen;
      uniform float uSides[3];
      uniform vec4 uBands[3];
      varying vec2 vAt;
      varying vec3 vNormal;
      varying float vPx, vLight, vRedshift, vLuck, vRed;
      flat varying int vKind;
      void main() {
        int herd = int(place.w + 0.5);
        float side_ = uSides[herd];
        vec4 band = uBands[herd];
        vec3 away = (fract(place.xyz - uShip / side_ + 0.5) - 0.5) * side_;
        float gly = max(length(away), 1e-5), fromHome = length(uShip + away);
        vec3 ray = uToView * (away / gly);
        vRedshift = exp(texture2D(uAges, vec2(fromHome / ${(HORIZON_LY / 1e9).toFixed(4)}, 0.5)).r * 8.0) - 1.0;
        float size = fract(axis.w * 7.31), type = fract(axis.w * 31.7);
        vLuck = fract(axis.w * 113.9);
        // Ever fewer and smaller toward the beginning. Before the first stars there is nothing at all.
        float there = step(axis.w, mix(1.0, 0.30, smoothstep(5.0, 13.0, vRedshift))) * (1.0 - smoothstep(14.0, 23.0, vRedshift + 7.0 * vLuck));
        float radius = side_ * ${LARGEST.toFixed(4)} * mix(0.10, 1.0, pow(size, 5.0)) * pow(1.0 + vRedshift, -0.62) * mix(1.0, 2.6, smoothstep(9.0, 13.0, vRedshift));
        vPx = radius / gly * focal;
        // Old round ones are found only in the settled universe.
        float old = smoothstep(2.0, 0.4, vRedshift);
        vKind = type < 0.18 * old ? 2 : type < 0.62 ? 0 : type < 0.88 ? 1 : 3;
        vRed = vKind == 2 ? 0.6 + 0.4 * vLuck : (0.08 + 0.5 * fract(axis.w * 53.3)) * (0.3 + 0.7 * old);
        vLight = uShown * there * smoothstep(side_ * 0.5, side_ * 0.3, gly) * smoothstep(0.36, 0.17, radius / gly);
        vLight *= smoothstep(band.x, band.y, fromHome) * smoothstep(band.w, band.z, fromHome) * (vKind == 3 ? 0.7 : 1.0);
        float drawn = max(vPx * 1.3, 2.6);
        vLight *= pow(min(1.0, vPx * 1.3 / 2.6), 1.25);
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
      flat varying int vKind;
      ${PORTRAIT}
      ${YOUTH}
      void main() {
        vec3 light = vec3(0.0);
        // Each changes over at a time of its own.
        float z = vRedshift * (0.75 + 0.5 * fract(vLuck * 17.0));
        float young = smoothstep(0.75, 1.5, z), first = smoothstep(8.5, 11.0, z), dot_ = vLuck > 0.74 ? smoothstep(3.2, 4.2, z) : 0.0;
        if (young < 1.0) light += portrait(vAt, normalize(vNormal), vKind, vRed, vLuck, vPx) * (1.0 - young);
        if (young > 0.0 && first < 1.0) {
          vec3 then = vec3(0.0);
          if (dot_ < 1.0) then += youngLook(vAt, normalize(vNormal), vLuck, vPx) * 1.15 * (1.0 - dot_);
          if (dot_ > 0.0) then += redDot(vAt) * dot_;
          light += then * young * (1.0 - first);
        }
        if (first > 0.0) light += firstStars(vAt, vLuck, vPx, uTime) * first;
        gl_FragColor = vec4(light * vLight, 1.0);
      }`,
  });
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  // Herd by herd in turn, so that any number of them has as many of each. Spread evenly, or some seconds would be empty.
  const most = Math.max(...Object.values(COUNTS)) * HERDS.length;
  const even = [0.8191725134, 0.6710436067, 0.5497004779];
  quad.setAttribute('place', new THREE.InstancedBufferAttribute(Float32Array.from({ length: most * 4 }, (_, i) => {
    const [n, k] = [i >> 2, i % 4];
    return k === 3 ? n % HERDS.length : (n * even[k] + 0.35 * luck(n, 140 + k)) % 1;
  }), 4));
  quad.setAttribute('axis', new THREE.InstancedBufferAttribute(Float32Array.from({ length: most * 4 }, (_, i) => (i % 4 === 3 ? luck(i >> 2, 146) : luck(i >> 2, 143 + (i % 4)) * 2 - 1 + 1e-3)), 4));
  const object = new THREE.Mesh(quad, material);
  object.frustumCulled = false;
  object.visible = false;
  const applyQuality = () => { quad.instanceCount = (COUNTS[getQuality(settings).starCount] ?? COUNTS[41000]) * HERDS.length; };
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

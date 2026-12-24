// The brightest single things in the galaxy, each at its own place in 3D: clusters of young
// blue stars, clouds of pink glowing gas, single giant stars, and the globular clusters that
// swarm around it all. They keep the picture crisp where the map of the disk is soft.
//
// The globular clusters are real, at their measured places. The rest are Modeled: they are
// scattered at random, and each shows only where the map says there are young stars or gas.

import * as THREE from 'three';
import { KM_PER_LIGHT_YEAR, directionFromRaDec, moveKm } from '../../core/frames.js';
import { getQuality } from '../../engine/quality.js';
import { GLOBULARS } from './globulars.js';
import { MODEL_AXES, SHAPE, toModel } from './model.js';
import { MAP_WIDTH } from './paint.js';

const COUNTS = { 9000: 14000, 41000: 42000, 118000: 90000 }; // by the quality level's star count; about a third find a place
const CLUSTER = 0;
const GAS = 1;
const GIANT = 2;
const GLOBULAR = 3;
const BULGE = 4; // red giants around the center
const OMEGA = 5; // Omega Centauri, until its stars show (../stars/omega-centauri.js)
const DISK_SCALE = 15; // thousands of light-years; young things reach farther out than old stars
/** Total light of a few great globular clusters, where 1 is a typical one. */
const GREAT = { NGC104: 5, NGC6715: 9, NGC2808: 5, NGC6388: 5, NGC6441: 6, NGC2419: 5, NGC5824: 4, NGC6402: 4, NGC6205: 2.5, NGC5272: 3, NGC7078: 4, NGC7089: 4 };

const VERTEX = `
  attribute vec4 kind; // what it is, its luck, its size in thousands of light-years, its brightness
  uniform sampler2D map;
  uniform vec3 eye; // model axes, thousands of light-years
  uniform mat3 toView;
  uniform float focal, exposure;
  varying vec3 vColor;
  varying float vRing, vLuck;
  vec4 mapAt(vec2 p, float blur) { vec4 m = textureLod(map, p / ${MAP_WIDTH.toFixed(1)} + 0.5, blur); return m * m; }
  void main() {
    vec3 away = position - eye;
    float distance = length(away);
    vec3 ray = away / distance;
    int what = int(kind.x + 0.5);
    vec4 here = mapAt(position.xy, 1.0);
    float chance = what == ${CLUSTER} ? here.g * 4.0 : what == ${GAS} ? here.b * 5.0 : what == ${GIANT} ? here.g * 1.5 + here.r * 0.10 : 9.0;
    float seen = smoothstep(kind.y, kind.y * 1.5 + 0.02, chance);
    float sigma = kind.z * focal / distance; // pixels
    float drawn = max(sigma, 0.62);
    // Too close to be one soft spot: let it go.
    seen *= smoothstep(0.034, 0.013, kind.z / distance);
    if (what == ${OMEGA}) seen *= smoothstep(2.0, 4.0, distance);
    if (seen <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 1.0; return; }
    // Dust on the way, from the part of the path that is inside its thin sheet.
    float slope = abs(ray.z) < 1e-4 ? 1e-4 : ray.z;
    float a = (-0.4 - eye.z) / slope, b = (0.4 - eye.z) / slope;
    float from = clamp(min(a, b), 0.0, distance), to = clamp(max(a, b), 0.0, distance);
    float depth = 0.0;
    for (int i = 0; i < 7; i++) {
      vec3 p = eye + ray * mix(from, to, (float(i) + 0.5) / 7.0);
      depth += mapAt(p.xy, 2.0).a * exp(-pow(abs(p.z) / 0.13, 1.5));
    }
    depth *= (to - from) / 7.0 * 7.0;
    vec3 tint = color * exp(-min(depth, 30.0) * vec3(0.66, 1.0, 1.48));
    vColor = tint * min(kind.w * exposure * (sigma * sigma) / (drawn * drawn), 5.0) * seen;
    vLuck = kind.y;
    vRing = what == ${GAS} ? 1.0 : what == ${GLOBULAR} || what == ${OMEGA} ? 2.0 : 0.0;
    gl_Position = projectionMatrix * vec4(toView * ray * 40.0, 1.0);
    gl_PointSize = drawn * 7.0;
    if (max(vColor.r, vColor.b) < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const FRAGMENT = `
  precision highp sampler3D;
  uniform sampler3D uNoise;
  varying vec3 vColor;
  varying float vRing, vLuck;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 7.0;
    float d = dot(p, p);
    if (d > 12.25) discard;
    float glow = exp(-d * 0.5);
    if (vRing > 1.5) glow = pow(1.0 + d * 1.6, -1.7) - 0.0131; // a crowded middle and a wide thin halo
    else if (vRing > 0.5) {
      // A torn cloud with a bright heart, not a soft ball.
      float turn = vLuck * 91.0;
      vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p * vec2(1.0, 1.0 + 1.3 * fract(vLuck * 13.0));
      d = dot(q, q);
      vec4 n = texture(uNoise, vec3(q * 0.095, vLuck * 17.0));
      glow = smoothstep(12.25, 6.0, dot(p, p)) * exp(-d * mix(0.22, 1.7, n.r)) * smoothstep(0.30, 0.68, n.b + 0.22 * exp(-d)) * 1.5;
    }
    gl_FragColor = vec4(vColor * max(glow, 0.0), 1.0);
  }`;

export function createSparks({ view, settings, noise }, map) {
  let state = 77345;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const position = [];
  const kind = [];
  const color = [];
  const count = COUNTS[getQuality(settings).starCount] ?? COUNTS[41000];
  /**
   * Glowing gas comes in families: one great cloud with a few small bright knots strewn along
   * the arm beside it, or a small one all alone. Evenly scattered ones look like beads on a string.
   */
  let nest = { left: 0 };
  function addGas() {
    const first = nest.left === 0;
    if (first) {
      const radius = -DISK_SCALE * Math.log(1 - random() * 0.97) * 0.62 + 6 * random();
      nest = { radius, angle: 2 * Math.PI * random(), left: 1 + Math.floor(16 * random() ** 2.6), luck: random(), wide: 0.06 + 0.42 * random() ** 1.5, hue: random() };
    }
    nest.left -= 1;
    const off = first ? 0 : nest.wide;
    const radius = nest.radius + bell() * off * 0.6;
    const angle = nest.angle + (bell() * off * 1.7) / nest.radius;
    const great = first ? Math.min(20, (1 - random()) ** -0.8) : 0.12 + 0.7 * random() ** 3;
    position.push(radius * Math.cos(angle), radius * Math.sin(angle), bell() * 0.04);
    kind.push(GAS, nest.luck * 0.86 + 0.14 * random(), 0.034 * great ** 0.55, (first ? 0.36 : 0.62) * great ** 0.25);
    const pale = first ? 0.05 : 0.22 * random(); // the knots are hotter
    color.push(1, 0.17 + 0.14 * nest.hue + pale, 0.30 + 0.20 * nest.hue + pale);
  }
  for (let i = 0; i < count; i++) {
    if (i % 10 === 4 || i % 10 === 5) {
      addGas();
      continue;
    }
    const radius = -DISK_SCALE * Math.log(1 - random() * 0.97) * 0.62 + 6 * random();
    const angle = 2 * Math.PI * random();
    const what = i % 10 < 4 ? CLUSTER : GIANT;
    const great = Math.min(14, (1 - random()) ** -0.65); // a few are far greater than the rest
    position.push(radius * Math.cos(angle), radius * Math.sin(angle), bell() * (what === GIANT ? 0.09 : 0.045));
    if (what === CLUSTER) {
      kind.push(what, random(), 0.013 * great ** 0.5, 0.20 * great ** 0.45);
      color.push(0.50 + 0.2 * random(), 0.70 + 0.1 * random(), 1);
    } else {
      kind.push(what, random(), 0.0015, 16 * great ** 0.9);
      color.push(...(random() < 0.6 ? [0.68, 0.82, 1] : [1, 0.72 + 0.1 * random(), 0.42 + 0.2 * random()]));
    }
  }
  for (let i = 0; i < count * 0.3; i++) {
    // Plummer's law, stretched along the bar like the glow it sits in.
    const radius = 2.5 / Math.sqrt((0.02 + 0.96 * random()) ** (-2 / 3) - 1);
    const height = 2 * random() - 1;
    const angle = 2 * Math.PI * random();
    const flat = Math.sqrt(1 - height * height);
    const along = (radius * flat * Math.cos(angle)) / 0.62;
    const beside = radius * flat * Math.sin(angle);
    const lie = (SHAPE.barDegrees * Math.PI) / 180;
    position.push(along * Math.cos(lie) - beside * Math.sin(lie), along * Math.sin(lie) + beside * Math.cos(lie), (radius * height) / 1.25);
    kind.push(BULGE, 0, 0.0015, 9 * Math.min(12, (1 - random()) ** -0.8));
    color.push(1, 0.66 + 0.16 * random(), 0.34 + 0.22 * random());
  }
  const home = { x: 0, y: 0, z: 0, frame: 'solar' };
  for (const [name, ra, dec, ly] of [...GLOBULARS, ['omega', 201.697, -47.4795, 17700]]) {
    position.push(...toModel(moveKm(home, directionFromRaDec(ra, dec), ly * KM_PER_LIGHT_YEAR)).map((value) => value / 1000));
    const light = name === 'omega' ? 14 : GREAT[name] ?? 0.35 + 1.3 * random() ** 2;
    kind.push(name === 'omega' ? OMEGA : GLOBULAR, 0, 0.022, 0.9 * light ** 0.7);
    color.push(1, 0.80, 0.56);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 4));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  const uniforms = {
    map: { value: map }, eye: { value: new THREE.Vector3() }, toView: { value: new THREE.Matrix3() }, focal: { value: 1000 }, exposure: { value: 1 },
    uNoise: { value: noise },
  };
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 0.7; // over the glow of the galaxy, behind the nearer stars
  points.visible = false;
  const axes = new THREE.Matrix3().set(...['x', 'y', 'z'].flatMap((row) => MODEL_AXES.map((axis) => axis[row])));

  return {
    points,
    /** @param exposure brightness, as the model of the disk uses it */
    update({ exposure }) {
      uniforms.eye.value.set(...toModel(view.cameraPosition())).divideScalar(1000);
      const q = view.camera.orientation;
      const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(-q.x, -q.y, -q.z, q.w));
      uniforms.toView.value.setFromMatrix4(turn).multiply(axes);
      uniforms.focal.value = view.focalPx();
      uniforms.exposure.value = exposure;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

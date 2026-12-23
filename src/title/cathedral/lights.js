// Sharp things among the soft dust: newborn stars, the cluster behind the aisle,
// a field of distant stars, and jets from the youngest ones. Each looks through
// the baked dust, so it reddens and disappears behind a pillar as you pass.

import * as THREE from 'three';
import { DIMMING } from './march.js';
import { JETS, KEY_LIGHT, YOUNG_STARS } from './shape.js';

const COUNTS = { low: 500, medium: 1300, high: 2200 };

/** Small fixed-seed random numbers, so the scene is the same every time. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Star colors from cool amber to hot blue. `heat` runs from 0 to 1. */
export function starColor(heat) {
  const amber = [1, 0.66, 0.4];
  const white = [1, 0.95, 0.88];
  const blue = [0.66, 0.8, 1];
  const [from, to, t] = heat < 0.5 ? [amber, white, heat * 2] : [white, blue, heat * 2 - 1];
  return from.map((x, i) => x + (to[i] - x) * t);
}

const STAR_VERTEX = `
  ${DIMMING}
  attribute vec3 tint;
  attribute vec3 kind; // brightness, size in pixels at 1080 lines, spikes
  uniform vec3 uEye;
  uniform float uHeight, uTime, uShown, uSwell, uRise;
  varying vec3 vColor;
  varying vec3 vShape; // sharpness, spikes, size
  void main() {
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
    float pixels = max(kind.y * uHeight / 1080.0, 1.6);
    gl_PointSize = pixels * mix(5.0, 14.0, kind.z);
    vec3 seen = dimming(uEye, position);
    float breath = 1.0 + 0.10 * sin(uTime * (0.35 + 0.3 * fract(position.x * 7.3)) + position.y * 5.0);
    float near = smoothstep(0.15, 1.2, distance(uEye, position));
    float small = min(1.0, (kind.y * uHeight / 1080.0) / 1.6); // under a pixel: dimmer, not smaller
    vColor = tint * kind.x * seen * breath * near * small * small * uShown * mix(1.0, uSwell, 0.5);
    vShape = vec3(gl_PointSize / pixels, kind.z, pixels);
    if (max(vColor.r, max(vColor.g, vColor.b)) < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;

const STAR_FRAGMENT = `
  varying vec3 vColor;
  varying vec3 vShape;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * vShape.x; // in star radii
    float d = length(p);
    float edge = smoothstep(0.5 * vShape.x, 0.3 * vShape.x, d);
    float light = exp(-d * d * 2.2);
    if (vShape.y > 0.0) {
      // Six fine spikes, as a telescope with a six-sided mirror shows them.
      float spikes = 0.0;
      for (int k = 0; k < 3; k++) {
        float a = 0.5236 + 1.0472 * float(k);
        vec2 along = vec2(cos(a), sin(a));
        float off = abs(dot(p, vec2(-along.y, along.x)));
        spikes += exp(-off * off * 14.0) * exp(-abs(dot(p, along)) * 0.85);
      }
      light += vShape.y * (0.16 * spikes + 0.09 / (1.0 + d * d * 1.4));
    }
    gl_FragColor = vec4(vColor * light * edge, 1.0);
  }`;

const JET_VERTEX = `
  ${DIMMING}
  attribute vec4 path;  // along (0 to 1), side (-1 to 1), length, width
  attribute vec4 way;   // direction, phase
  uniform vec3 uEye;
  varying vec3 vSeen;
  varying vec4 vAt; // along, side, phase, length over width
  void main() {
    vec3 middle = position + way.xyz * path.x * path.z;
    vec3 side = normalize(cross(way.xyz, uEye - middle));
    float half_ = path.w * (1.4 + 3.4 * path.x);
    gl_Position = projectionMatrix * viewMatrix * vec4(middle + side * path.y * half_, 1.0);
    vSeen = dimming(uEye, middle);
    vAt = vec4(path.xy, way.w, path.z / path.w);
  }`;

const JET_FRAGMENT = `
  uniform float uTime, uShown, uSwell;
  varying vec3 vSeen;
  varying vec4 vAt;
  float wave(float x) { return 0.5 + 0.5 * sin(x); }
  void main() {
    float s = vAt.x, off = abs(vAt.y);
    float flow = s * 19.0 - uTime * 0.22 + vAt.z;
    // A tight beam broken into knots, then a curved shock where it plows into the gas.
    float wander = vAt.y + 0.18 * sin(s * 9.0 + vAt.z * 3.0) * s;
    float beam = exp(-wander * wander * mix(34.0, 60.0, s));
    float knots = 0.25 + pow(wave(flow), 3.0) * 0.9 + 0.5 * pow(wave(flow * 1.73 + 2.0), 6.0);
    float c = beam * knots * smoothstep(0.93, 0.55, s) * smoothstep(0.0, 0.05, s);
    // The shocks are ragged caps of light, brightest at the nose.
    float front = s + 0.05 * off * off + 0.012 * sin(vAt.y * 9.0 + vAt.z);
    float shock = smoothstep(0.80, 0.955, front) * smoothstep(0.985, 0.95, front) * exp(-off * off * 7.0);
    shock += 0.4 * smoothstep(0.66, 0.77, front) * smoothstep(0.80, 0.76, front) * exp(-off * off * 11.0);
    float sheath = 0.07 * exp(-off * off * 6.0) * smoothstep(1.0, 0.5, s) * smoothstep(0.0, 0.1, s);
    vec3 color = mix(vec3(1.0, 0.88, 0.70), vec3(0.42, 0.80, 0.95), smoothstep(0.05, 0.7, s));
    vec3 light = color * (c * 0.9 + sheath) + vec3(0.95, 0.40, 0.36) * shock * 0.22;
    gl_FragColor = vec4(light * vSeen * uShown * mix(1.0, uSwell, 0.6), 1.0);
  }`;

export function createLights(bake, quality) {
  const random = createRandom(11);
  const position = [];
  const tint = [];
  const kind = [];
  const star = (at, color, light, size, spikes = 0) => {
    position.push(...at);
    tint.push(...color);
    kind.push(light, size, spikes);
  };
  for (const { at, color, power } of YOUNG_STARS) star(at, color.map((x) => 0.45 + 0.55 * x), 3.4 * power, 3.4, 0.85);
  // The cluster that lights everything
  for (let i = 0; i < 46; i++) {
    const r = 3.6 * random() ** 1.4;
    const a = random() * Math.PI * 2;
    const at = [KEY_LIGHT[0] + Math.cos(a) * r, KEY_LIGHT[1] + 0.9 + Math.sin(a) * r * 0.75, KEY_LIGHT[2] - 2 - random() * 4];
    const light = random() ** 3;
    star(at, starColor(0.45 + 0.55 * random()), 0.6 + 4.2 * light, 1.3 + 1.7 * light, light > 0.5 ? 0.6 : 0);
  }
  // Stars all through the scene and far behind it
  const count = COUNTS[quality] ?? COUNTS.medium;
  for (let i = 0; i < count; i++) {
    const depth = 6 + 150 * random() ** 1.5;
    const at = [(random() - 0.5) * 2.3 * depth, (random() - 0.36) * 1.5 * depth, 14 - depth];
    if (Math.abs(at[0]) < 1.6 && at[2] > -20) continue; // nothing flies past the lens down the middle
    const light = random() ** 7;
    star(at, starColor(random()), 0.14 + 2.2 * light, 0.95 + 1.5 * light, light > 0.72 ? 0.45 : 0);
  }
  const shared = {
    uDust: { value: bake.dust }, uEye: { value: new THREE.Vector3() }, uHeight: { value: 1080 },
    uTime: { value: 0 }, uShown: { value: 1 }, uSwell: { value: 1 }, uRise: { value: 99 },
  };
  const additive = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms: shared };
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  starGeometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  starGeometry.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3));
  const starMaterial = new THREE.ShaderMaterial({ ...additive, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT });
  const stars = new THREE.Points(starGeometry, starMaterial);

  const jet = { position: [], path: [], way: [], index: [] };
  for (const { star: from, direction, lengths, width } of JETS) {
    const unit = new THREE.Vector3(...direction).normalize();
    lengths.forEach((length, arm) => {
      const first = jet.path.length / 4;
      const sign = arm ? -1 : 1;
      for (let i = 0; i <= 12; i++) {
        for (const side of [-1, 1]) {
          jet.position.push(...YOUNG_STARS[from].at);
          jet.path.push(i / 12, side, length, width);
          jet.way.push(unit.x * sign, unit.y * sign, unit.z * sign, from * 2.3 + arm * 1.1);
        }
        if (i) {
          const a = first + (i - 1) * 2;
          jet.index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    });
  }
  const jetGeometry = new THREE.BufferGeometry();
  jetGeometry.setAttribute('position', new THREE.Float32BufferAttribute(jet.position, 3));
  jetGeometry.setAttribute('path', new THREE.Float32BufferAttribute(jet.path, 4));
  jetGeometry.setAttribute('way', new THREE.Float32BufferAttribute(jet.way, 4));
  jetGeometry.setIndex(jet.index);
  const jetMaterial = new THREE.ShaderMaterial({ ...additive, side: THREE.DoubleSide, vertexShader: JET_VERTEX, fragmentShader: JET_FRAGMENT });
  const jets = new THREE.Mesh(jetGeometry, jetMaterial);

  const group = new THREE.Group();
  for (const object of [stars, jets]) {
    object.frustumCulled = false;
    group.add(object);
  }
  return {
    group,
    update({ eye, time, height, shown = 1, swell = 1, rise = 99 }) {
      shared.uEye.value.copy(eye);
      shared.uTime.value = time;
      shared.uHeight.value = height;
      shared.uShown.value = shown;
      shared.uSwell.value = swell;
      shared.uRise.value = rise;
    },
    dispose() {
      for (const item of [starGeometry, starMaterial, jetGeometry, jetMaterial]) item.dispose();
    },
  };
}

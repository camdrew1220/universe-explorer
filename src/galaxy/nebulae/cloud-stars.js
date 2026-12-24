// Bright stars inside a cloud. Each looks at the camera through the baked dust, so it reddens
// and disappears behind a pillar as you pass.

import * as THREE from 'three';

const VERTEX = `
  uniform highp sampler3D uCloud;
  uniform vec3 uEye, uMin, uSize;
  uniform mat3 uToCamera;
  uniform float uHeight, uShown, uUnit, uDust;
  attribute vec3 tint;
  attribute vec3 kind; // brightness, size in pixels at 1080 lines, spikes
  varying vec3 vColor;
  varying vec3 vShape; // sharpness, spikes, size
  void main() {
    vec3 away = uToCamera * (position - uEye);
    gl_Position = projectionMatrix * vec4(away * uUnit, 1.0);
    // Nearer stars look a little larger, as in a photograph.
    float close = clamp(uSize.x * 0.45 / max(length(away), uSize.x * 0.02), 0.4, 4.0);
    float wanted = kind.y * sqrt(close) * uHeight / 1080.0;
    float pixels = max(wanted, 1.5);
    gl_PointSize = pixels * mix(5.0, 15.0, step(0.01, kind.z));
    float sum = 0.0;
    vec3 leg = (position - uEye) / 32.0;
    // Only the stretch inside the block matters.
    vec3 a = (uMin - uEye) / leg, b = (uMin + uSize - uEye) / leg;
    float start = clamp(max(max(min(a.x, b.x), min(a.y, b.y)), min(a.z, b.z)), 0.0, 32.0);
    float part = (32.0 - start) / 32.0;
    for (float i = 0.5; i < 32.0; i++) {
      float s = textureLod(uCloud, (uEye + leg * (start + i * part) - uMin) / uSize, 0.0).r;
      sum += s * s;
    }
    vec3 seen = exp(-sum * part * length(leg) * uDust * 0.75 * vec3(0.8, 1.0, 1.26));
    float small = min(1.0, wanted / 1.5); // under a pixel: dimmer, not smaller
    vColor = tint * kind.x * seen * close * small * small * uShown;
    vShape = vec3(gl_PointSize / pixels, kind.z, pixels);
    if (max(vColor.r, max(vColor.g, vColor.b)) < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;

const FRAGMENT = `
  varying vec3 vColor;
  varying vec3 vShape;
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * vShape.x; // in star radii
    float d = length(p);
    float edge = smoothstep(0.5 * vShape.x, 0.25 * vShape.x, d);
    float light = exp(-d * d * 2.2);
    if (vShape.y > 0.0) {
      // Six fine spikes, as a telescope with a six-sided mirror shows them.
      float spikes = 0.0;
      for (int k = 0; k < 3; k++) {
        float a = 0.5236 + 1.0472 * float(k);
        vec2 along = vec2(cos(a), sin(a));
        float off = abs(dot(p, vec2(-along.y, along.x)));
        spikes += exp(-off * off * 14.0) * exp(-abs(dot(p, along)) * 0.8);
      }
      light += vShape.y * (0.14 * spikes + 0.08 / (1.0 + d * d * 1.4));
    }
    gl_FragColor = vec4(vColor * light * edge, 1.0);
  }`;

/** Small fixed-seed random numbers, so a scene is the same every time. */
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
export function heatColor(heat) {
  const stops = [[1, 0.48, 0.20], [1, 0.90, 0.76], [0.50, 0.69, 1]];
  const at = heat < 0.5 ? 0 : 1;
  const t = heat * 2 - at;
  return stops[at].map((x, i) => x + (stops[at + 1][i] - x) * t);
}

/** `count` stars scattered around a point: many faint ones, a few bright, each with its own size and color. */
export function scatterStars(random, count, { at, spread, brightest = 3, heat = [0.3, 1], power = 5, size = 1 }) {
  const round = () => (random() + random() + random() - 1.5) / 0.75;
  return Array.from({ length: count }, () => {
    const light = random() ** power;
    const where = at.map((x, i) => x + round() * (spread[i] ?? spread));
    // Colors lean to both ends, and one in nine is an old, cool giant.
    const giant = random() < 0.11;
    const warmth = giant ? 0.12 * random() : heat[0] + (heat[1] - heat[0]) * (0.5 - 0.5 * Math.cos(Math.PI * random()));
    const strength = (giant ? 0.5 : 0.07) + 0.5 * random() ** 3 + brightest * light;
    return {
      at: where, color: heatColor(warmth), light: strength,
      size: size * (0.62 + 0.8 * random() ** 2 + 2.2 * light + (giant ? 0.5 : 0)), spikes: strength > 1.1 ? 0.25 + 0.45 * random() : 0,
    };
  });
}

export function createCloudStars(recipe, cloud, { uEye, uTurn }) {
  const { stars, unitLy, dust, block } = recipe;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(stars.flatMap(({ at }) => at), 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(stars.flatMap(({ color }) => color), 3));
  geometry.setAttribute('kind', new THREE.Float32BufferAttribute(stars.flatMap(({ light, size, spikes = 0 }) => [light, size, spikes]), 3));
  const uniforms = {
    uCloud: { value: cloud }, uEye, uToCamera: { value: new THREE.Matrix3() }, uHeight: { value: 1080 }, uShown: { value: 0 },
    uUnit: { value: unitLy }, uDust: { value: dust }, uMin: { value: new THREE.Vector3(...block.min) }, uSize: { value: new THREE.Vector3(...block.size) },
  };
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms,
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    update({ shown, height }) {
      uniforms.uToCamera.value.copy(uTurn.value).transpose();
      uniforms.uShown.value = shown;
      uniforms.uHeight.value = height;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

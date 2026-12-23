// Bakes the pillars once into 3D textures: how much dust there is, and how much
// light reaches every point. Drawing the film then only has to look them up, so
// the shafts of light and soft shadows cost almost nothing per frame. The work is
// spread over many frames, so the first scenes stay smooth.

import * as THREE from 'three';
import { compile } from '../../engine/compile.js';
import { BOX, HIGH_LIGHT, KEY_LIGHT, PILLARS, YOUNG_STARS } from './shape.js';

const vec3 = (v) => `vec3(${v.map((x) => x.toFixed(4)).join(', ')})`;

export const VOLUME = `
  const vec3 BOX_MIN = ${vec3(BOX.min)};
  const vec3 BOX_SIZE = ${vec3(BOX.size)};
  const vec3 KEY = ${vec3(KEY_LIGHT)};
  const vec3 HIGH = ${vec3(HIGH_LIGHT)};`;

export const NOISE = `
  uint mixBits(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z;
    return v.x ^ (v.x >> 15u);
  }
  vec3 mixBits3(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
    return vec3(v & 0xffffu) / 65535.0;
  }
  // Repeats every \`wrap\` cells.
  float corner(ivec3 i, int wrap) { return float(mixBits(uvec3((i % wrap + wrap) % wrap)) & 0xffffu) / 65535.0; }
  float value(vec3 p, int wrap) {
    ivec3 i = ivec3(floor(p));
    vec3 f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(
      mix(mix(corner(i, wrap), corner(i + ivec3(1, 0, 0), wrap), f.x), mix(corner(i + ivec3(0, 1, 0), wrap), corner(i + ivec3(1, 1, 0), wrap), f.x), f.y),
      mix(mix(corner(i + ivec3(0, 0, 1), wrap), corner(i + ivec3(1, 0, 1), wrap), f.x), mix(corner(i + ivec3(0, 1, 1), wrap), corner(i + ivec3(1), wrap), f.x), f.y), f.z);
  }
  /** Round lumps, like the tops of clouds: 1 in the middle of a lump, 0 between them. */
  float lumps(vec3 p, int wrap) {
    ivec3 i = ivec3(floor(p));
    vec3 f = fract(p);
    float nearest = 9.0;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      ivec3 o = ivec3(x, y, z);
      vec3 d = vec3(o) + mixBits3(uvec3(((i + o) % wrap + wrap) % wrap)) - f;
      nearest = min(nearest, dot(d, d));
    }
    return 1.0 - min(1.0, sqrt(nearest));
  }`;

export const DETAIL = `
  void main() {
    vec3 p = vec3(vUv, uLayer);
    float cloud = value(p * 6.0, 6) * 0.5 + value(p * 12.0 + 3.1, 12) * 0.3 + value(p * 24.0 + 7.7, 24) * 0.2;
    float coarse = lumps(p * 5.0, 5) * 0.55 + lumps(p * 10.0, 10) * 0.3 + lumps(p * 20.0, 20) * 0.15;
    float fine = lumps(p * 14.0, 14) * 0.6 + lumps(p * 28.0, 28) * 0.4;
    float wisps = 1.0 - abs(2.0 * (value(p * 8.0 + 1.7, 8) * 0.65 + value(p * 16.0 + 5.2, 16) * 0.35) - 1.0);
    outColor = vec4(coarse, fine, cloud, wisps);
  }`;

const DUST = `
  uniform vec4 uPillarA[${PILLARS.length}]; // x, z, radius, top
  uniform vec4 uPillarB[${PILLARS.length}]; // lean x, lean z, phase
  uniform vec4 uStarAt[${YOUNG_STARS.length}];
  uniform highp sampler3D uDetail;
  vec4 cloudAt(vec3 p) { return textureLod(uDetail, p, 0.0); }

  float blend(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
  }
  void main() {
    vec3 at = BOX_MIN + vec3(vUv, uLayer) * BOX_SIZE;
    // Bend space in slow, tall swirls so nothing is a cylinder.
    vec3 tall = at * vec3(1.0, 0.6, 1.0);
    vec3 big = vec3(cloudAt(tall * 0.019 + 0.13).b, cloudAt(tall * 0.017 + 0.57).b, cloudAt(tall * 0.021 + 0.83).b) - 0.5;
    vec3 mid = vec3(cloudAt(tall * 0.055 + 0.31).b, cloudAt(tall * 0.05 + 0.71).b, cloudAt(tall * 0.06 + 0.93).b) - 0.5;
    vec3 p = at + big * vec3(2.4, 3.0, 2.4) + mid * vec3(1.7, 2.0, 1.7);

    float d = 1e3;
    for (int i = 0; i < ${PILLARS.length}; i++) {
      vec4 a = uPillarA[i], b = uPillarB[i];
      float h = clamp((p.y + 6.0) / (a.w + 6.0), 0.0, 1.0);
      vec2 middle = a.xy + b.xy * h * 1.6 + 0.4 * a.z * vec2(sin(p.y * 0.42 + b.z), cos(p.y * 0.33 + b.z * 1.7));
      // Wide feet, a narrow waist, and a heavier head that shelters what is below it.
      // The thin ones have no head: they are worn to a point.
      float great = smoothstep(0.6, 1.1, a.z);
      float r = a.z * (mix(1.75, 0.72, smoothstep(0.0, 0.6, h)) + 0.24 * great * exp(-pow((h - 0.88) / 0.09, 2.0)));
      r *= 1.0 - (1.0 - great) * 0.75 * smoothstep(0.35, 1.0, h);
      r *= 1.0 + 0.09 * sin(p.y * 0.8 + b.z * 3.0) + 0.05 * sin(p.y * 1.9 + b.z * 5.0);
      vec2 q = p.xz - middle;
      float turn = atan(q.y, q.x);
      r *= 1.0 + 0.14 * sin(turn * 3.0 + b.z + p.y * 0.3) + 0.09 * sin(turn * 8.0 - p.y * 0.35 + b.z * 2.0); // folds
      float side = length(q) - r;
      float cap = p.y - a.w;
      float one = length(max(vec2(side + 0.6 * a.z, cap + 0.6 * a.z), 0.0)) - 0.6 * a.z + min(max(side, cap) + 0.6 * a.z, 0.0);
      d = blend(d, one, 1.5);
    }
    // A cloud floor that climbs toward the pillars and leaves a valley down the middle.
    float floorTop = -7.4 + 0.050 * p.x * p.x + 1.5 * sin(p.z * 0.33 + 1.0) * 0.5 + 2.6 * (cloudAt(at * 0.03 + 0.4).b - 0.5);
    floorTop -= 4.5 * smoothstep(-21.0, -33.0, p.z + 14.0 * (cloudAt(at * vec3(0.09, 0.01, 0.05) + 0.15).b - 0.5));
    d = blend(d, (p.y - min(floorTop, -0.5)) * 0.8, 2.4);

    vec4 rough = cloudAt(at * vec3(0.105, 0.05, 0.105) + 0.2);
    vec4 finer = cloudAt(at * vec3(0.25, 0.11, 0.25) + 0.6);
    // Lumps swell the surface; between them it is worn away in streaks.
    float worn = (rough.r - 0.42) * 1.35 + (finer.r - 0.42) * 1.5 + (finer.g - 0.4) * 0.9 + (finer.a - 0.6) * 0.9;
    float dust = clamp((worn * 0.75 - d) * 1.15 + 0.08, 0.0, 1.0);
    // A thin veil of loose gas drifts off the surface.
    float veil = 0.11 * smoothstep(1.7, 0.0, d) * smoothstep(0.42, 0.85, finer.a * 0.6 + rough.a * 0.5);
    dust = max(dust, veil);

    // Underneath, the cloud hangs in tatters and thins toward its rim, so it has no flat bottom.
    float rim = length((at.xz - vec2(0.0, -9.0)) / vec2(17.0, at.z < -9.0 ? 34.0 : 24.0));
    float hang = -9.6 + 5.0 * rim * rim + 7.0 * (cloudAt(at * vec3(0.045, 0.02, 0.045) + 0.7).b - 0.42) + 1.8 * (rough.r - 0.4);
    hang -= 4.0 * smoothstep(-22.0, -30.0, at.z);
    dust *= smoothstep(-0.6, 1.6, at.y - hang);

    // Each newborn star has blown a hollow around itself, open toward the aisle.
    for (int i = 0; i < ${YOUNG_STARS.length}; i++) {
      vec3 q = at - uStarAt[i].xyz;
      vec3 open = normalize(vec3(-sign(uStarAt[i].x) * 1.0, 0.1, 0.9));
      float along = clamp(dot(q, open), 0.0, 3.0);
      float hollow = length(q - open * along) - (0.42 + 0.34 * along) + 0.5 * (finer.r - 0.45);
      dust *= smoothstep(-0.05, 0.42, hollow);
    }

    // Fade at the sides of the block, so it never looks like a box.
    vec3 u = vec3(vUv, uLayer) - vec3(0.12, 0.05, 0.05) * sign(vec3(0.5) - vec3(vUv, uLayer)) * (rough.b - 0.25);
    vec3 edge = smoothstep(vec3(0.0), vec3(0.09, 0.08, 0.06), u) * smoothstep(vec3(0.0), vec3(0.09, 0.12, 0.10), 1.0 - u);
    dust *= edge.x * edge.y * edge.z;
    outColor = vec4(sqrt(dust), rough.b, clamp((d - 2.3) / 6.0, 0.0, 1.0), 1.0); // the third is room to skip ahead
  }`;

const TRACE = `
  uniform highp sampler3D uDust;
  uniform float uSteps;
  uniform vec4 uStarAt[${YOUNG_STARS.length}];
  uniform vec3 uStarColor[${YOUNG_STARS.length}];
  float dustAt(vec3 p) {
    vec3 u = (p - BOX_MIN) / BOX_SIZE;
    if (any(lessThan(u, vec3(0.0))) || any(greaterThan(u, vec3(1.0)))) return 0.0;
    float s = textureLod(uDust, u, 0.0).r;
    return s * s;
  }
  float depthTo(vec3 from, vec3 to, int steps) {
    vec3 leg = (to - from) / float(steps);
    float sum = 0.0;
    for (int i = 0; i < steps; i++) sum += dustAt(from + leg * (float(i) + 0.5));
    return sum * length(leg);
  }`;

/** Shafts: where light from the high cluster gets through, kept apart so the haze can show them. */
const BEAMS = `
  ${TRACE}
  uniform highp sampler3D uDetail;
  void main() {
    vec3 p = BOX_MIN + vec3(vUv, uLayer) * BOX_SIZE;
    float depth = depthTo(p, p + normalize(HIGH) * 30.0, 56);
    // Clouds farther up break the light into separate shafts.
    vec3 side = normalize(cross(HIGH, vec3(0.0, 0.0, 1.0))), over = normalize(cross(HIGH, side));
    vec2 across = vec2(dot(p, side), dot(p, over));
    float gaps = textureLod(uDetail, vec3(across * vec2(0.075, 0.06), 0.37), 0.0).b * 0.6 + textureLod(uDetail, vec3(across * 0.12, 0.81), 0.0).b * 0.4;
    outColor = vec4(exp(-depth * 1.6) * smoothstep(0.51, 0.575, gaps), 0.0, 0.0, 1.0);
  }`;

const LIGHT = `
  ${TRACE}
  uniform highp sampler3D uBeams;
  // Light that bounces around inside the dust reaches deeper than a straight ray,
  // and red goes deepest of all.
  vec3 through(float depth) {
    vec3 thick = depth * vec3(1.5, 2.3, 3.5);
    return exp(-thick) + 0.022 * exp(-0.2 * thick);
  }
  void main() {
    vec3 p = BOX_MIN + vec3(vUv, uLayer) * BOX_SIZE;
    float keyDepth = depthTo(p, KEY, int(uSteps));
    // A cool light from high above, for the tops and upper rims.
    float skyDepth = depthTo(p, p + vec3(0.0, 13.0, -5.0), int(uSteps * 0.4));
    // It fades quickly along the aisle: the nearest pillars stand almost in the dark.
    vec3 c = vec3(1.0, 0.74, 0.46) * through(keyDepth) * (24.0 / (6.0 + distance(p, KEY))) * exp(-distance(p, KEY) / 21.0);
    c += vec3(0.10, 0.40, 0.62) * through(skyDepth) * 0.42 * smoothstep(-6.0, 14.0, p.y);
    float beam = textureLod(uBeams, vec3(vUv, uLayer), 0.0).r;
    c += vec3(0.86, 0.92, 1.0) * through(depthTo(p, p + normalize(HIGH) * 1.6, 8)) * beam * 0.55;
    for (int i = 0; i < ${YOUNG_STARS.length}; i++) {
      float away = distance(p, uStarAt[i].xyz);
      if (away > 4.5) continue;
      c += uStarColor[i] * uStarAt[i].w * through(depthTo(p, uStarAt[i].xyz, 10) * 0.75)
        * smoothstep(4.5, 2.0, away) / (0.12 + away * away) * 0.75;
    }
    outColor = vec4(c, exp(-keyDepth * 1.5));
  }`;

const HEADER = `
  precision highp float;
  precision highp int;
  precision highp sampler3D;
  in vec2 vUv;
  out vec4 outColor;
  uniform float uLayer; // 0 to 1 through the texture
  ${VOLUME}`;

/** Voxels for each quality level: [x, y, z] of the dust; light is baked at half of that. */
const SIZES = { low: [136, 132, 200], medium: [204, 200, 300], high: [272, 268, 400] };
const LIGHT_STEPS = { low: 40, medium: 64, high: 80 };

export function createBake(renderer, quality) {
  const size = SIZES[quality] ?? SIZES.medium;
  const makeTexture = ([x, y, z], type, wrap) => {
    const target = new THREE.WebGL3DRenderTarget(x, y, z, { type, depthBuffer: false });
    const { texture } = target;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = texture.wrapT = texture.wrapR = wrap;
    return target;
  };
  const detail = makeTexture([64, 64, 64], THREE.UnsignedByteType, THREE.RepeatWrapping);
  // Smaller copies for things far away: less shimmer, and quicker to read.
  detail.texture.generateMipmaps = true;
  detail.texture.minFilter = THREE.LinearMipmapLinearFilter;
  detail.texture.mipmapsAutoUpdate = false; // only once, when the last slice is done
  const dust = makeTexture(size, THREE.UnsignedByteType, THREE.ClampToEdgeWrapping);
  const beams = makeTexture(size.map((n) => n / 2), THREE.UnsignedByteType, THREE.ClampToEdgeWrapping);
  const light = makeTexture(size.map((n) => n / 2), THREE.HalfFloatType, THREE.ClampToEdgeWrapping);

  const makeMaterial = (body, uniforms = {}) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { uLayer: { value: 0 }, ...uniforms },
    vertexShader: `
      in vec3 position;
      out vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `${HEADER}${body}`,
  });
  const stars = { value: YOUNG_STARS.map(({ at, power }) => new THREE.Vector4(...at, power)) };
  const jobs = [
    { target: detail, material: makeMaterial(NOISE + DETAIL) },
    {
      target: dust,
      material: makeMaterial(DUST, {
        uDetail: { value: detail.texture }, uStarAt: stars,
        uPillarA: { value: PILLARS.map(([x, z, r, top]) => new THREE.Vector4(x, z, r, top)) },
        uPillarB: { value: PILLARS.map(([, , , , leanX, leanZ, phase]) => new THREE.Vector4(leanX, leanZ, phase, 0)) },
      }),
    },
    { target: beams, material: makeMaterial(BEAMS, { uDust: { value: dust.texture }, uDetail: { value: detail.texture } }) },
    {
      target: light,
      material: makeMaterial(LIGHT, {
        uDust: { value: dust.texture }, uBeams: { value: beams.texture }, uSteps: { value: LIGHT_STEPS[quality] ?? LIGHT_STEPS.medium },
        uStarAt: stars,
        uStarColor: { value: YOUNG_STARS.map(({ color }) => new THREE.Vector3(...color)) },
      }),
    },
  ];
  const total = jobs.reduce((sum, { target }) => sum + target.depth, 0);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, jobs[0].material);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  let done = 0; // slices finished

  return {
    detail: detail.texture,
    dust: dust.texture,
    light: light.texture,
    beams: beams.texture,
    get ready() { return done >= total; },
    /** Compile the shaders without holding up the page. */
    async compile() {
      for (const { material } of jobs) {
        triangle.material = material;
        await compile(renderer, scene, camera, light);
      }
    },
    /** Bake up to `slices` more slices. */
    step(slices) {
      if (done >= total) return;
      const before = renderer.getRenderTarget();
      for (let n = 0; n < slices && done < total; n++) {
        let layer = done;
        let job = jobs[0];
        for (job of jobs) {
          if (layer < job.target.depth) break;
          layer -= job.target.depth;
        }
        triangle.material = job.material;
        job.material.uniforms.uLayer.value = (layer + 0.5) / job.target.depth;
        detail.texture.mipmapsAutoUpdate = job.target === detail && layer === detail.depth - 1;
        renderer.setRenderTarget(job.target, layer);
        renderer.render(scene, camera);
        done += 1;
      }
      renderer.setRenderTarget(before);
      if (done >= total) for (const { material } of jobs) material.dispose();
    },
    dispose() {
      for (const { target, material } of jobs) {
        target.dispose();
        material.dispose();
      }
      geometry.dispose();
    },
  };
}

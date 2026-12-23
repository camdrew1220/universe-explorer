// Works out a cloud once and keeps it as 3D textures: where the dust and gas are, and how
// much starlight reaches every point through them. A few slices at a time, so no frame waits.
//
// A recipe's `field` is GLSL for `vec4 field(vec3 p)`: dust, then up to three kinds of glowing
// gas, each 0 to 1, in the recipe's own units and axes (see cloud.js).

import * as THREE from 'three';
import { compile } from '../../engine/compile.js';

/** Voxels along the longest side of a block. Light is worked out at half of that. */
const LONGEST = { low: 128, medium: 192, high: 256 };
const LIGHT_STEPS = { low: 28, medium: 40, high: 56 };
const SLICES = 3; // between two pauses

const vec3 = (v) => `vec3(${v.map((x) => x.toFixed(5)).join(', ')})`;

export const TRIANGLE = `
  in vec3 position;
  out vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const HEADER = `
  precision highp float;
  precision highp int;
  precision highp sampler3D;
  in vec2 vUv;
  out vec4 outColor;`;

/** What every recipe may use. */
export const HELPERS = `
  uniform sampler3D uNoise; // round lumps, small lumps, cloud, wisps; repeats every unit
  vec4 noise(vec3 p) { return textureLod(uNoise, p, 0.0); }
  float cloudy(vec3 p) { return noise(p).b * 0.55 + noise(p * 2.13 + 0.37).b * 0.29 + noise(p * 4.41 + 0.71).b * 0.16; }
  vec3 stir(vec3 p) { return vec3(noise(p + 0.13).b, noise(p + 0.47).b, noise(p + 0.81).b) - 0.5; }
  float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
  float bump(float x, float width) { x /= width; return exp(-x * x); }
  /** A tapering column from a (radius ra) to b (radius rb): below zero inside. */
  float column(vec3 p, vec3 a, vec3 b, float ra, float rb) {
    vec3 ab = b - a;
    float h = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    return length(p - a - ab * h) - mix(ra, rb, h);
  }`;

const DEPTH = `
  uniform sampler3D uCloud, uNoise;
  float dustAt(vec3 p) {
    vec3 u = (p - uMin) / uSize;
    if (any(lessThan(u, vec3(0.0))) || any(greaterThan(u, vec3(1.0)))) return 0.0;
    float s = textureLod(uCloud, u, 0.0).r;
    return s * s;
  }
  float depthTo(vec3 from, vec3 to, int steps) {
    vec3 leg = (to - from) / float(steps);
    float sum = 0.0;
    for (int i = 0; i < steps; i++) sum += dustAt(from + leg * (float(i) + 0.5));
    return sum * length(leg) * DUST;
  }`;

function lightShader(lights, steps) {
  return `
  void main() {
    vec3 p = uMin + vec3(vUv, uLayer) * uSize;
    vec4 sum = vec4(0.0);
    ${lights.map(({ at, color, power, soft = 0.3, reach = 1e6, ionizing = 0, share = 1, within = 1e6, shafts = 0 }) => `{
      vec3 to = ${vec3(at)};
      float away = distance(p, to);
      if (away < ${within.toFixed(3)}) {
        float depth = depthTo(p, to, ${Math.max(8, Math.round(steps * share))});
        // Light that bounces around in the dust goes deeper than a straight ray, red deepest of all.
        vec3 thick = depth * vec3(0.8, 1.1, 1.5);
        vec3 through = exp(-thick) + 0.03 * exp(-0.18 * thick);
        float fall = exp(-away / ${reach.toFixed(3)}) / (${(soft * soft).toFixed(5)} + away * away) * smoothstep(${within.toFixed(3)}, ${(within * 0.6).toFixed(3)}, away);
        ${shafts ? `vec3 way = normalize(p - to) * ${shafts.toFixed(3)};
        float gaps = textureLod(uNoise, way + 0.37, 0.0).b * 0.6 + textureLod(uNoise, way * 1.9 + 0.81, 0.0).b * 0.4;
        fall *= 0.12 + 1.5 * smoothstep(0.47, 0.58, gaps);` : ''}
        sum.rgb += ${vec3(color.map((c) => c * power))} * through * fall;
        sum.a += ${ionizing.toFixed(4)} * exp(-depth * 1.2) * fall;
      }
    }`).join('\n')}
    outColor = min(sum, vec4(60.0));
  }`;
}

/**
 * @param recipe see cloud.js, @param block `{ min, size, field }`, @param uniforms the recipe's own
 * @returns {{ cloud, light, voxel, bake(), dispose() }} `bake` settles when both textures are done
 */
export function createBake(ctx, recipe, block, uniforms) {
  const { renderer } = ctx.view;
  const quality = ctx.settings.get('quality');
  const longest = Math.round((LONGEST[quality] ?? LONGEST.medium) * (recipe.detail ?? 1));
  const largest = Math.max(...block.size);
  const size = block.size.map((side) => Math.max(16, Math.round((side / largest) * longest / 4) * 4));
  const make = ([x, y, z], type) => {
    const target = new THREE.WebGL3DRenderTarget(x, y, z, { type, depthBuffer: false });
    target.texture.magFilter = target.texture.minFilter = THREE.LinearFilter;
    return target;
  };
  const cloud = make(size, THREE.UnsignedByteType);
  // Smaller copies show where a whole neighborhood is empty.
  cloud.texture.generateMipmaps = true;
  cloud.texture.minFilter = THREE.LinearMipmapLinearFilter;
  cloud.texture.mipmapsAutoUpdate = false;
  const light = make(size.map((n) => n / 2), THREE.HalfFloatType);

  const place = `
    uniform float uLayer;
    const vec3 uMin = ${vec3(block.min)}, uSize = ${vec3(block.size)};
    const float DUST = ${recipe.dust.toFixed(4)};`;
  const makeMaterial = (body, extra = {}) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: TRIANGLE,
    uniforms: { uLayer: { value: 0 }, uNoise: { value: ctx.noise }, ...uniforms, ...extra },
    fragmentShader: `${HEADER}${place}${body}`,
  });
  const jobs = [
    {
      target: cloud,
      material: makeMaterial(`${HELPERS}${recipe.glsl ?? ''}${block.field}
        void main() {
          vec3 u = vec3(vUv, uLayer);
          vec3 edge = smoothstep(vec3(0.0), vec3(${(block.rim ?? 0.04).toFixed(3)}), min(u, 1.0 - u)); // never a box
          outColor = sqrt(clamp(field(uMin + u * uSize), 0.0, 1.0) * edge.x * edge.y * edge.z);
        }`),
    },
    {
      target: light,
      material: makeMaterial(`${DEPTH}${lightShader(recipe.lights, LIGHT_STEPS[quality] ?? LIGHT_STEPS.medium)}`, { uCloud: { value: cloud.texture } }),
    },
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, jobs[0].material);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  let gone = false;

  return {
    cloud: cloud.texture,
    light: light.texture,
    voxel: largest / longest,
    async bake() {
      for (const { target, material } of jobs) {
        triangle.material = material;
        await compile(renderer, scene, camera, target);
        for (let layer = 0; layer < target.depth && !gone; layer++) {
          const before = renderer.getRenderTarget();
          triangle.material = material;
          material.uniforms.uLayer.value = (layer + 0.5) / target.depth;
          target.texture.mipmapsAutoUpdate = layer === target.depth - 1;
          renderer.setRenderTarget(target, layer);
          renderer.render(scene, camera);
          renderer.setRenderTarget(before);
          if (layer % SLICES === SLICES - 1) await new Promise((resolve) => { setTimeout(resolve, 8); });
        }
      }
      for (const { material } of jobs) material.dispose();
    },
    dispose() {
      gone = true;
      for (const item of [cloud, light, geometry]) item.dispose();
    },
  };
}

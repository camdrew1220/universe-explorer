// Works out a cloud once and keeps it as 3D textures: where the dust and gas are, and how
// much starlight reaches every point through them. A few slices in each frame (engine/work.js).
// A third, small texture says how far it is from each place to the nearest dust or gas, so that
// rays can leap over empty space.
//
// A recipe's `field` is GLSL for `vec4 field(vec3 p)`: dust, then up to three kinds of glowing
// gas, each 0 to 1, in the recipe's own units and axes (see cloud.js).

import * as THREE from 'three';
import { compile } from '../../engine/compile.js';

/** Voxels along the longest side of a block. Light is worked out at half of that. */
const LONGEST = { low: 128, medium: 192, high: 256 };
const LIGHT_STEPS = { low: 28, medium: 40, high: 56 };
const FIELD_COST = 40; // about how often a recipe's field reads the noise, for each voxel
const CELL = 4; // voxels along the side of one cell of the map of empty space
const FAR = 12; // cells; it looks no farther than this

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
  // Three arbitrary turns. Noise repeats along its axes, so layers of it that lie the same way add up into rays and grids.
  const mat3 TURN_A = mat3(0.32551, 0.76786, 0.55175, -0.47404, -0.37237, 0.79789, 0.81812, -0.52127, 0.24279);
  const mat3 TURN_B = mat3(-0.28940, 0.76594, -0.57410, -0.55765, 0.35256, 0.75148, 0.77799, 0.53762, 0.32510);
  const mat3 TURN_C = mat3(-0.83104, 0.49350, 0.25657, 0.31506, 0.79781, -0.51404, -0.45837, -0.34636, -0.81849);
  vec4 noise(vec3 p) { return textureLod(uNoise, p, 0.0); }
  float cloudy(vec3 p) { return noise(p).b * 0.55 + noise(p * 2.13 + 0.37).b * 0.29 + noise(p * 4.41 + 0.71).b * 0.16; }
  vec3 stir(vec3 p) { return vec3(noise(p + 0.13).b, noise(p + 0.47).b, noise(p + 0.81).b) - 0.5; }
  vec3 swirl(vec3 p) { return noise(p).rgb - 0.5; } // much the same, for a third of the price
  /** Gas drawn out into threads and thin sheets, with dark gaps between: 0.1 to about 3, and 1 on average. */
  float strands(vec3 p) {
    vec3 q = p + swirl(p * 0.45 + 0.2) * 0.55;
    vec3 a = smoothstep(vec3(0.46, 0.44, 0.42), vec3(0.94), vec3(noise(TURN_B * q * 0.7).a, noise(TURN_C * q * 1.7 + 0.4).a, noise(TURN_A * q * 4.1 + 0.7).a));
    return 0.10 + 3.4 * (a.x * a.x + 0.10) * (0.25 + 1.3 * a.y) * (0.45 + 0.9 * a.z);
  }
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

// 0 where a cell holds or touches anything, 1 elsewhere
const EMPTY = `
  uniform sampler3D uCloud;
  uniform ivec3 uCells;
  void main() {
    ivec3 cell = ivec3(ivec2(gl_FragCoord.xy), int(uLayer * float(uCells.z)));
    ivec3 last = textureSize(uCloud, 1) - 1, from = cell * ${CELL / 2} - 1;
    float most = 0.0;
    for (int z = 0; z < ${CELL / 2 + 2}; z++) for (int y = 0; y < ${CELL / 2 + 2}; y++) for (int x = 0; x < ${CELL / 2 + 2}; x++) {
      vec4 c = texelFetch(uCloud, clamp(from + ivec3(x, y, z), ivec3(0), last), 1);
      most = max(most, dot(c, c));
    }
    outColor = vec4(most > 0.00025 ? 0.0 : 1.0);
  }`;
// Then along each direction in turn: cells to the nearest one that holds something, as a share of 255
const ROOM = `
  uniform sampler3D uBefore;
  uniform ivec3 uCells, uAlong;
  void main() {
    ivec3 cell = ivec3(ivec2(gl_FragCoord.xy), int(uLayer * float(uCells.z)));
    float best = ${FAR}.0;
    for (int i = -${FAR}; i <= ${FAR}; i++) {
      ivec3 there = cell + uAlong * i;
      if (any(lessThan(there, ivec3(0))) || any(greaterThanEqual(there, uCells))) continue;
      best = min(best, max(texelFetch(uBefore, there, 0).r * 255.0, float(abs(i))));
    }
    outColor = vec4(best / 255.0);
  }`;

/**
 * Lets a cloud come apart toward its outside instead of ending there. `fray` is an egg-shaped
 * space: `at` its middle, `size` its reach each way, and `from` and `to` the shares of that between
 * which it goes from whole, through ever thinner wisps, to nothing. `sway` is how lopsided that is.
 * Gas lasts longer than dust, so a cloud's colors reach out past its dark walls.
 */
const frayed = (fray) => (fray ? `
  vec4 frayed(vec4 c, vec3 p) {
    vec3 s = (p - ${vec3(fray.at)}) / ${Math.cbrt(fray.size[0] * fray.size[1] * fray.size[2]).toFixed(5)};
    float far = length((p - ${vec3(fray.at)}) / ${vec3(fray.size)});
    far = (far * (1.0 + ${(fray.sway ?? 1.7).toFixed(3)} * (noise(s * 0.36 + 0.3).b - 0.5)) - ${(fray.from ?? 0.6).toFixed(3)}) / ${((fray.to ?? 1) - (fray.from ?? 0.6)).toFixed(3)};
    if (far <= 0.0) return c;
    float gas = 1.0 - smoothstep(0.45, 1.15, far);
    far = smoothstep(0.0, 1.0, far);
    vec3 q = s + stir(s * 0.42 + 0.2) * 0.7 + stir(s * 1.3 + 0.5) * 0.2;
    float torn = noise(q * 0.8 + 0.1).b * 0.46 + noise(q * 1.9 + 0.3).b * 0.30 + noise(q * 4.3 + 0.6).b * 0.24;
    float left = smoothstep(far * 0.52 + 0.16, far * 0.52 + 0.34, torn);
    return c * vec4(left * exp(-2.5 * far), vec3(mix(left, 1.0, gas) * gas));
  }` : 'vec4 frayed(vec4 c, vec3 p) { return c; }');

/**
 * @param recipe see cloud.js, @param block `{ min, size, field, rim, fray }`, @param uniforms the recipe's own
 * @returns {{ cloud, light, room, cells, voxel, bake(), dispose() }} `bake` settles when all three textures are done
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
  const cells = size.map((n) => n / CELL);
  const rooms = [0, 1].map(() => {
    const target = make(cells, THREE.UnsignedByteType);
    target.texture.format = THREE.RedFormat;
    target.texture.magFilter = target.texture.minFilter = THREE.NearestFilter;
    return target;
  });

  const place = `
    uniform float uLayer;
    const vec3 uMin = ${vec3(block.min)}, uSize = ${vec3(block.size)};
    const float DUST = ${recipe.dust.toFixed(4)};`;
  const makeMaterial = (body, extra = {}) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: TRIANGLE,
    uniforms: { uLayer: { value: 0 }, uNoise: { value: ctx.noise }, ...uniforms, ...extra },
    fragmentShader: `${HEADER}${place}${body}`,
  });
  const uCells = { value: new THREE.Vector3(...cells) };
  const steps = LIGHT_STEPS[quality] ?? LIGHT_STEPS.medium;
  const lightCost = recipe.lights.reduce((sum, { share = 1, within }) => sum + steps * share * (within ? 0.2 : 1), 0);
  // Each fills one target, slice by slice: `cost` is about how often a pixel of it reads a texture.
  const jobs = [
    {
      target: cloud, cost: FIELD_COST,
      material: makeMaterial(`${HELPERS}${recipe.glsl ?? ''}${block.field}
        ${frayed(block.fray ?? recipe.block.fray)}
        void main() {
          vec3 u = vec3(vUv, uLayer), p = uMin + u * uSize, side = min(u, 1.0 - u);
          // Never a box: the edge wavers, and only the last hair of it is straight.
          vec3 edge = smoothstep(vec3(0.0), vec3(${(block.rim ?? 0.04).toFixed(3)}), side * (1.0 + 1.6 * (noise(u * 1.7 + 0.3).b - 0.5)));
          outColor = sqrt(frayed(clamp(field(p), 0.0, 1.0), p) * edge.x * edge.y * edge.z);
        }`),
    },
    { target: light, cost: lightCost, material: makeMaterial(`${DEPTH}${lightShader(recipe.lights, steps)}`, { uCloud: { value: cloud.texture } }) },
    { target: rooms[1], cost: 64, material: makeMaterial(EMPTY, { uCloud: { value: cloud.texture }, uCells }) },
    ...[[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((along, i) => ({
      target: rooms[i % 2], cost: 2 * FAR,
      material: makeMaterial(ROOM, { uBefore: { value: rooms[(i + 1) % 2].texture }, uCells, uAlong: { value: new THREE.Vector3(...along) } }),
    })),
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, jobs[0].material);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  let gone = false;

  function* slices() {
    for (const { target, material, cost } of jobs) {
      for (let layer = 0; layer < target.depth; layer++) {
        if (gone) return;
        const before = renderer.getRenderTarget();
        triangle.material = material;
        material.uniforms.uLayer.value = (layer + 0.5) / target.depth;
        target.texture.mipmapsAutoUpdate = layer === target.depth - 1;
        renderer.setRenderTarget(target, layer);
        renderer.render(scene, camera);
        renderer.setRenderTarget(before);
        yield target.width * target.height * cost;
      }
    }
  }

  return {
    cloud: cloud.texture,
    light: light.texture,
    /** For each cell of `cells`, how many cells around it are empty, as a share of 255. */
    room: rooms[0].texture,
    cells,
    voxel: largest / longest,
    async bake() {
      for (const { target, material } of jobs) {
        triangle.material = material;
        await compile(renderer, scene, camera, target);
      }
      await ctx.work.add('cloud', slices());
      for (const { material } of jobs) material.dispose();
      rooms[1].dispose();
    },
    dispose() {
      gone = true;
      for (const item of [cloud, light, ...rooms, geometry]) item.dispose();
    },
  };
}

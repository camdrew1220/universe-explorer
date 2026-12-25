// Draws one galaxy in full: light and dust added up along every line of sight, as src/galaxy/milky-way/
// does for our own. A galaxy describes itself in a recipe, and this does the rest: the walk along each
// ray, sharpness (engine/refine.js), single clusters and clouds of gas, and the melting into and out of the field.
//
// A recipe says:
//   unitLy    light-years in one of its units. 1000 suits a disk
//   axes      [X, Y, Z]: unit vectors in the app's axes. Z is the axis of the disk (`diskAxes` in tilt.js)
//   block     { min, size }: a box around everything there is to see, in units
//   seen      { min, size }, optional: a larger box, if `sheets` or `balls` reach out of the block
//   layer     half the thickness of the thin sheet with the finest detail, around z = 0; 0 if it has none
//   glsl      must define `void matter(vec3 p, float t, float blur, out vec3 light, out vec3 dust)`: how much red,
//             green and blue light a unit of length gives at p, and how much dust takes away. t is the distance
//             from the eye, and detail finer than `blur` would only flicker. It may use:
//               lumps(p, blur)     repeating noise from 0 to 1: large lumps, fine lumps, cloud, wisps. One block is 1 across
//               fromEarth(p)       where p is seen from Earth: units east and north of the center
//               the maps, and uniforms of its own
//   leap      GLSL, optional: `float leap(vec3 p)`, how far there is nothing at all around p. For shapes with much empty space
//   balls     [{ size, squash: [x, y, z], color, light, at }], at most four: round glows of old stars with an exact sum,
//             around the middle or `at`. `light` is how bright the middle looks, whatever the size (times 4/3)
//   sheets    GLSL, optional: `vec3 sheets(vec3 eye, vec3 ray, out float far)`: light from thin surfaces, such as shells of
//             stars, worked out exactly where the ray meets them, so they are sharp from anywhere. `far` is about how far
//             away it comes from. It lies behind all of the dust
//   fade      how far from the center those glows have faded to nothing, so that they never end at the block. It must fit inside
//   maps      { uName: URL } pictures, or a texture
//   uniforms  { uName: { value } }
//   dots      { positions, colors, sizes, lights } single bright things, in units; see `makeDots`
//   veil      GLSL, optional: `vec3 veil(vec3 from, vec3 to)`, how much of a dot's light gets through the dust between
//             the eye and it. Runs once for each dot, and may use `lumps` and the recipe's uniforms, which it must declare
//   dim       GLSL, optional: `float dim(vec3 eye, vec3 at)`, how much of a dot to show from there, whatever the dust
//   exposure  a number, or a function of { radii, above, eye } for an eye that adapts close by
//   levels    { low, medium, high }: { rays, steps }, if it needs others than LEVELS
//   tick(uniforms, frame) optional, called every frame before drawing

import * as THREE from 'three';
import { blockRect } from '../engine/block-rect.js';
import { KM_PER_LIGHT_YEAR, directionFromRaDec, displacementKm } from '../core/frames.js';
import { loadPicture } from '../engine/pictures.js';
import { SHOW, createRefiner, showUniforms, showVertex } from '../engine/refine.js';
import { cross, dot, normalize } from '../core/vec3.js';

const LEVELS = {
  low: { rays: 0.12e6, steps: 70 },
  medium: { rays: 0.35e6, steps: 110 },
  high: { rays: 0.8e6, steps: 160 },
};
const MOST_BALLS = 4;
const HOME = Object.freeze({ x: 0, y: 0, z: 0, frame: 'solar' });

// The noise repeats. From so far away that a block of it is only a few pixels wide its repeats would show as a
// weave, so there it gives way to its average.
const LUMPS = `vec4 lumps(vec3 p, float blur) {
    float lod = max(log2(blur * 64.0), 0.0);
    if (lod >= 3.5) return textureLod(uNoise, p, 6.0);
    vec4 near = textureLod(uNoise, p, lod);
    return lod > 2.0 ? mix(near, textureLod(uNoise, p, 6.0), smoothstep(2.0, 3.5, lod)) : near;
  }`;

const TRIANGLE = `
  in vec3 position;
  out vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const vec3 = (values) => `vec3(${values.map((value) => Number(value).toFixed(5)).join(', ')})`;

const march = (recipe, steps) => {
  const balls = (recipe.balls ?? []).slice(0, MOST_BALLS);
  const { min, size } = recipe.block;
  return `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 outDepth;
  uniform sampler3D uNoise;
  uniform vec3 uEye, uEast, uNorth;
  uniform mat3 uTurn;
  uniform vec2 uSpread;
  uniform vec4 uRect;
  uniform float uJitter, uExposure, uPixel;
  ${Object.keys(recipe.maps ?? {}).map((name) => `uniform sampler2D ${name};`).join('\n  ')}
  const float LAYER = ${(recipe.layer ?? 0).toFixed(4)};

  ${LUMPS}
  vec2 fromEarth(vec3 p) { return vec2(dot(p, uEast), dot(p, uNorth)); }
  ${recipe.glsl}
  ${recipe.sheets ?? ''}
  ${recipe.leap ?? 'float leap(vec3 p) { return 0.0; }'}

  // Round glows of old stars, whose light along a ray has an exact sum (Plummer's law).
  struct Ball { float middle, near2, speed, size2; };
  Ball ball(vec3 o, vec3 d, float size) {
    float speed2 = dot(d, d), middle = -dot(o, d) / speed2;
    vec3 nearest = o + d * middle;
    return Ball(middle, dot(nearest, nearest) + size * size, sqrt(speed2), size * size);
  }
  float upTo(Ball b, float t) {
    float u = (t - b.middle) * b.speed, w = b.near2 + u * u;
    return b.size2 * b.size2 * u * (2.0 * w + b.near2) / (3.0 * b.near2 * b.near2 * w * sqrt(w)) / b.speed;
  }

  void main() {
    vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
    vec3 c = vec3(0.0), clear = vec3(1.0);
    float sumT = 0.0, sumW = 1e-6;
    vec3 safe = mix(ray, vec3(1e-6), lessThan(abs(ray), vec3(1e-6)));
    vec3 a = (${vec3(min)} - uEye) / safe, b = (${vec3(min.map((x, i) => x + size[i]))} - uEye) / safe;
    vec3 low = min(a, b), high = max(a, b);
    float start = max(max(low.x, low.y), max(low.z, 0.0)), end = min(high.x, min(high.y, high.z));
    ${balls.map(({ size: wide, squash = [1, 1, 1], at = [0, 0, 0] }, i) => `Ball b${i} = ball((uEye - ${vec3(at)}) * ${vec3(squash)}, ray * ${vec3(squash)}, ${wide.toFixed(4)});
    float s${i} = upTo(b${i}, 0.0);`).join('\n    ')}
    ${balls.length ? `float kept = ${recipe.fade ? `smoothstep(1.0, 0.35, length(uEye - ray * min(dot(uEye, ray), 0.0)) / ${recipe.fade.toFixed(2)})` : '1.0'};` : ''}
    float slope = max(abs(ray.z), 0.02);
    float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uJitter, vec2(0.06711056, 0.00583715))));
    if (end > start) {
      float t = start, whole = end - start;
      float coarse = max(whole / float(${steps}) * 0.7, 1e-4);
      for (int i = 0; i < ${steps} && t < end; i++) {
        vec3 p = uEye + ray * t;
        // Small steps beside the eye, and across the sheet; long ones where there is nothing.
        float stride = min(coarse * 2.4, coarse * 0.12 + t * 0.05);
        if (LAYER > 0.0) {
          float off = abs(p.z) - LAYER * 2.5;
          float across = LAYER * 0.42 / slope;
          // Toward the sheet, land on its edge; away from it, nothing fine is left ahead.
          if (off > 0.0) stride = p.z * ray.z < 0.0 ? min(max(stride, across), off / slope + across * 0.5) : stride * 2.0;
          else stride = min(stride, across);
        }
        stride = max(stride, leap(p) * 0.92);
        if (i == 0) stride *= 0.3 + 0.7 * shake;
        stride = min(stride, end - t);
        float at = t + stride * (0.15 + 0.7 * fract(shake + float(i) * 0.618034));
        vec3 light, dust;
        matter(uEye + ray * at, at, max(stride * 0.16, at * uPixel), light, dust);
        t += stride;
        vec3 left = exp(-dust * stride);
        vec3 add = light * stride;
        ${balls.map(({ color = [1, 0.76, 0.5], light = 1 }, i) => `float e${i} = upTo(b${i}, t); add += ${vec3(color.map((x) => x * light))} * (e${i} - s${i}) * kept; s${i} = e${i};`).join('\n        ')}
        add *= clear * mix(vec3(1.0), left, 0.5);
        c += add;
        float w = dot(add, vec3(1.0)) + 0.02 * dot(clear, 1.0 - left);
        sumT += w * at;
        sumW += w;
        clear *= left;
        if (clear.r < 0.004) break;
      }
    }
    ${balls.map(({ color = [1, 0.76, 0.5], light = 1 }, i) => `c += clear * ${vec3(color.map((x) => x * light))} * (upTo(b${i}, 1e7) - s${i}) * kept;`).join('\n    ')}
    ${recipe.sheets ? `float far;
    // Seen through a telescope the eye is so far away that a number has no digits left for a thin sheet. So start just before it.
    float skip = max(0.0, -dot(uEye, ray) - ${Math.hypot(...(recipe.seen ?? recipe.block).size).toFixed(1)});
    vec3 thin = clear * sheets(uEye + ray * skip, ray, far);
    far += skip;
    c += thin;
    sumT += dot(thin, vec3(1.0)) * far;
    sumW += dot(thin, vec3(1.0));` : ''}
    c *= uExposure;
    c = c / (1.0 + max(c.r, max(c.g, c.b)) * 0.45); // the brightest parts keep their color
    outColor = vec4(c, dot(clear, vec3(0.3, 0.4, 0.3)));
    outDepth = vec4(sumW > 1e-5 ? sumT / sumW : max(start, 0.0), 0.0, 0.0, 1.0);
  }`;
};

const OVER = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform float uShown;
  ${SHOW}
  void main() {
    vec4 c = picture(vUv);
    outColor = vec4(c.rgb * uShown, mix(1.0, clamp(c.a, 0.0, 1.0), uShown));
  }`;

const dotShader = (recipe) => `
  attribute float size, light;
  uniform sampler2D image; // the picture they lie in, to dim them by its dust
  uniform vec2 uUsed;
  uniform vec4 uRect;
  uniform vec3 uEye;
  uniform mat3 uToView;
  uniform float focal, uShown, uExposure;
  varying vec3 vColor;
  ${recipe.veil ? `precision highp sampler3D;
  uniform sampler3D uNoise;
  ${LUMPS}
  ${recipe.veil}` : ''}
  ${recipe.dim ?? ''}
  void main() {
    vec3 away = position - uEye;
    float distance = length(away), wide = abs(size) / distance, sigma = (size < 0.0 ? min(wide, 0.0025) : wide) * focal, drawn = max(sigma, 0.62);
    float seen = smoothstep(0.05, 0.015, wide); // too near to be one soft spot
    vColor = color * uShown * uExposure * seen * ${recipe.dim ? 'dim(uEye, position) * ' : ''}min(light * sigma * sigma / (drawn * drawn), 5.0);
    vec4 on = projectionMatrix * vec4(uToView * away / distance * 10.0, 1.0);
    vec2 uv = (on.xy / on.w - uRect.xy) / (uRect.zw - uRect.xy);
    ${recipe.veil ? 'if (max(vColor.r, max(vColor.g, vColor.b)) > 0.002) vColor *= veil(uEye, position);' : `if (on.w > 0.0 && min(uv.x, uv.y) > 0.0 && max(uv.x, uv.y) < 1.0) { // on average, half of the dust is in front
      float clear = clamp(textureLod(image, clamp(uv * uUsed, vec2(0.5), uUsed - 0.5) / vec2(textureSize(image, 0)), 0.0).a, 0.02, 1.0);
      vColor *= pow(vec3(clear), vec3(0.35, 0.52, 0.72));
    }`}
    gl_Position = max(vColor.r, max(vColor.g, vColor.b)) < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : on;
    gl_PointSize = drawn * 7.0;
  }`;

/** @returns a scene for src/galaxy/scenes.js, drawn in the `universe` layer. `scene.update` may be wrapped to add more */
export async function createIsland(ctx, place, recipe) {
  const { view, settings, work } = ctx;
  const { renderer } = view;
  const { rays, steps } = { ...LEVELS, ...recipe.levels }[settings.get('quality')] ?? LEVELS.medium;
  const unitKm = recipe.unitLy * KM_PER_LIGHT_YEAR;
  const [X, Y, Z] = recipe.axes;
  const toRecipe = new THREE.Matrix3().set(X.x, X.y, X.z, Y.x, Y.y, Y.z, Z.x, Z.y, Z.z);
  const inRecipe = (v) => new THREE.Vector3(dot(v, X), dot(v, Y), dot(v, Z));

  const maps = {};
  const own = [];
  await Promise.all(Object.entries(recipe.maps ?? {}).map(async ([name, map]) => {
    const texture = map.isTexture ? map : await loadPicture({ renderer, work }, map, { flip: true, anisotropy: 4 });
    if (!map.isTexture) own.push(texture);
    maps[name] = { value: texture };
  }));
  // East and north on the sky, as seen from home.
  const toward = normalize(displacementKm(HOME, place.position));
  const east = normalize(cross(directionFromRaDec(0, 90), toward));

  const walk = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: TRIANGLE, fragmentShader: march(recipe, steps),
    uniforms: {
      uNoise: { value: ctx.noise }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() }, uSpread: { value: new THREE.Vector2() }, uRect: { value: new THREE.Vector4() },
      uEast: { value: inRecipe(east) }, uNorth: { value: inRecipe(cross(toward, east)) }, uJitter: { value: 0 }, uExposure: { value: 1 }, uPixel: { value: 0.001 }, ...maps, ...recipe.uniforms,
    },
  });
  const over = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: showVertex, fragmentShader: OVER, side: THREE.DoubleSide,
    uniforms: { ...showUniforms(), uShown: { value: 0 } }, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
  });
  const quad = new THREE.BufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const overlay = new THREE.Mesh(quad, over);
  overlay.frustumCulled = false;
  overlay.renderOrder = 100; // over the field
  // Placed for us, but it covers a part of the screen, whatever its place. So it ignores that.
  const object = new THREE.Group().add(overlay);

  let dots = null;
  if (recipe.dots) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(recipe.dots.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(recipe.dots.colors, 3));
    geometry.setAttribute('size', new THREE.Float32BufferAttribute(recipe.dots.sizes, 1));
    geometry.setAttribute('light', new THREE.Float32BufferAttribute(recipe.dots.lights, 1));
    dots = new THREE.Points(geometry, new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, vertexColors: true, vertexShader: dotShader(recipe),
      uniforms: {
        ...recipe.uniforms, uNoise: walk.uniforms.uNoise, uEye: walk.uniforms.uEye, uExposure: walk.uniforms.uExposure, image: over.uniforms.image, uUsed: over.uniforms.uUsed, uRect: over.uniforms.uRect, uToView: { value: new THREE.Matrix3() }, focal: { value: 1000 }, uShown: over.uniforms.uShown,
      },
      fragmentShader: `varying vec3 vColor;
        void main() { vec2 p = (gl_PointCoord - 0.5) * 7.0; float d = dot(p, p); if (d > 12.25) discard; gl_FragColor = vec4(vColor * exp(-0.5 * d), 1.0); }`,
    }));
    dots.frustumCulled = false;
    dots.renderOrder = 101;
    object.add(dots);
  }

  const refiner = createRefiner(renderer);
  const rect = new THREE.Vector4();
  const turn4 = new THREE.Matrix4();
  let drawing = false;

  return {
    object,
    recipe,
    layer: 'universe',
    ready: refiner.prepare(work, walk),
    accuracy: null,
    heavy: () => drawing,
    /** Uniforms of the walk, for a recipe that changes with time. Change them only while `refiner` may settle anew. */
    uniforms: walk.uniforms,
    update({ frame, radii, share }) {
      const { uEye, uTurn, uSpread, uExposure, uPixel } = walk.uniforms;
      const { x, y, z } = view.relativeKm(place.position);
      uEye.value.set(-x, -y, -z).divideScalar(unitKm).applyMatrix3(toRecipe);
      const { orientation, fov } = view.camera;
      uTurn.value.setFromMatrix4(turn4.makeRotationFromQuaternion(new THREE.Quaternion(orientation.x, orientation.y, orientation.z, orientation.w))).premultiply(toRecipe);
      const { width, height, pixelRatio } = view.size;
      const high = Math.tan((fov * Math.PI) / 360);
      uSpread.value.set((high * width) / height, high);
      const screen = [Math.floor(width * pixelRatio), Math.floor(height * pixelRatio)];
      uPixel.value = (2 * high) / screen[1];
      over.uniforms.uShown.value = share;
      const eye = uEye.value.toArray();
      uExposure.value = typeof recipe.exposure === 'function' ? recipe.exposure({ radii, above: Math.abs(eye[2]), eye }) : recipe.exposure ?? 1;
      recipe.tick?.(walk.uniforms, frame);
      const part = share > 0 ? blockRect({ eye, turn: uTurn.value.elements, spread: uSpread.value.toArray(), ...(recipe.seen ?? recipe.block) }) : null;
      drawing = Boolean(part);
      overlay.visible = drawing;
      if (drawing) {
        refiner.draw({
          material: walk, screen, rect: rect.set(...part), budget: rays, eye: uEye.value, turn: uTurn.value, spread: uSpread.value,
          near: Math.max((recipe.layer || recipe.block.size[0] * 0.02) * 0.5, distanceToBlock(eye) * 0.5), show: over.uniforms,
        });
      } else refiner.skip();
      if (dots) {
        dots.visible = share > 0;
        const { uniforms } = dots.material;
        uniforms.focal.value = view.focalPx();
        uniforms.uToView.value.copy(uTurn.value).transpose();
      }
    },
    dispose() {
      for (const item of [refiner, walk, over, quad, ...own]) item.dispose();
      dots?.geometry.dispose();
      dots?.material.dispose();
    },
  };

  function distanceToBlock(eye) {
    const { min, size } = recipe.block;
    return Math.hypot(...eye.map((x, i) => Math.max(min[i] - x, 0, x - min[i] - size[i])));
  }
}

/** Collects single bright things for `dots`. `size` is the radius of the soft spot in units, `light` its brightness in the middle. A `sharp` one stays a small point from close by. */
export function makeDots() {
  const dots = { positions: [], colors: [], sizes: [], lights: [] };
  return {
    dots,
    add([x, y, z], [r, g, b], size, light, sharp = false) {
      dots.positions.push(x, y, z);
      dots.colors.push(r, g, b);
      dots.sizes.push(sharp ? -size : size); // the sign tells the shader
      dots.lights.push(light);
    },
  };
}

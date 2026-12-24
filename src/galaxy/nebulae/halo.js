// The wide, faint cloud around a nebula or region, so that it thins out into space instead of
// ending. It is far too soft to need the fine steps of the cloud itself (cloud.js): a small
// picture is drawn of it, only when the camera has moved, and smoothed when it is laid over the screen.
//
// A recipe's `halo`, all in the recipe's own units and axes. Only `reach` and below have defaults:
//   at, size   the middle, and how far the cloud itself reaches each way: the halo begins there
//   reach      where it ends, as a multiple of that (2.6)
//   light      how much of the cloud's own starlight it passes on (1). Light is read where it leaves
//              the cloud (bake.js), so shadows and shafts carry on into the halo
//   tint       the color of its dust in that light
//   glow       [r, g, b] light of its own, strongest next to the cloud (none)
//   dust       how much it hides, looking straight through it (0.5)
//   streaks    [x, y, z]: below 1, it is drawn out that way
//   wisps      0 to 1: how much of it gathers into fine threads (0). The small picture cannot hold them, so
//              they are added when it is laid over the screen, at the distance its light comes from on average

import * as THREE from 'three';
import { compile } from '../../engine/compile.js';
import { HELPERS, TRIANGLE } from './bake.js';

/** Pixels of the small picture, at most, and steps along each line of sight. */
const LEVELS = { low: { pixels: 0.05e6, steps: 32 }, medium: { pixels: 0.1e6, steps: 44 }, high: { pixels: 0.2e6, steps: 64 } };

const vec3 = (v) => `vec3(${v.map((x) => x.toFixed(5)).join(', ')})`;

const fragment = ({ halo, block, lights }, steps) => {
  const { at, size, reach = 2.6, light = 1, tint = [0.8, 0.6, 0.5], glow = [0, 0, 0], dust = 0.5, streaks = [1, 1, 1] } = halo;
  const across = Math.cbrt(size[0] * size[1] * size[2]);
  return `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  layout(location = 0) out vec4 outFront; // what lies before the cloud: light, and how much shows through
  layout(location = 1) out vec4 outBack;  // and what lies behind it
  layout(location = 2) out vec4 outFar;   // how far away each of them is, on average
  uniform sampler3D uLight;
  uniform vec3 uEye;
  uniform mat3 uTurn;
  uniform vec2 uSpread;
  uniform vec4 uRect;
  uniform float uPixel; // angle of one pixel
  ${HELPERS}
  const vec3 AT = ${vec3(at)}, SIZE = ${vec3(size)}, KEY = ${vec3(lights[0].at)};
  const vec3 MIN = ${vec3(block.min)}, BOX = ${vec3(block.size)};
  const float REACH = ${reach.toFixed(3)}, ACROSS = ${across.toFixed(5)}, SOFT = ${((lights[0].soft ?? 0.3) ** 2).toFixed(5)};
  void main() {
    vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
    vec3 o = (uEye - AT) / SIZE, d = ray / SIZE;
    float dd = dot(d, d), middle = -dot(o, d) / dd, room = REACH * REACH - dot(o + d * middle, o + d * middle);
    outFront = outBack = vec4(0.0, 0.0, 0.0, 1.0);
    outFar = vec4(max(middle, 0.0));
    if (room <= 0.0) return;
    float half_ = sqrt(room / dd), start = max(middle - half_, 0.0), end = middle + half_;
    if (end <= start) return;
    float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float stride = (end - start) / ${steps}.0;
    vec2 far = vec2(0.0), sum = vec2(1e-6);
    far = vec2(max(middle, 0.0)) * sum;
    vec4 side[2] = vec4[2](vec4(0.0, 0.0, 0.0, 1.0), vec4(0.0, 0.0, 0.0, 1.0));
    for (int i = 0; i < ${steps}; i++) {
      float t = start + (float(i) + shake) * stride;
      vec3 p = uEye + ray * t, e = o + d * t;
      vec3 s = (p - AT) / ACROSS * ${vec3(streaks)};
      // Lopsided, with long arms and bays, so no outline of its own ever shows
      vec3 wide = stir(s * 0.17 + 0.23);
      float r = length(e) * (1.0 + 1.5 * wide.x);
      float share = smoothstep(0.62, 1.15, r) * exp(-1.7 * max(r - 0.9, 0.0)) * smoothstep(REACH, REACH * 0.55, length(e));
      if (share < 0.004) continue;
      float blur = max(log2(max(t * uPixel, stride * 0.14) / ACROSS * 64.0), 0.0); // nothing finer than a step or a pixel
      vec3 q = s + wide * 0.8 + (textureLod(uNoise, s * 0.52 + 0.4, blur).rgb - 0.5) * 0.35;
      vec4 a = textureLod(uNoise, q * 0.47 + 0.1, blur), b = textureLod(uNoise, q.zxy * 1.23 + 0.6, blur + 1.0);
      // Farther out only the wisps are left.
      float cut = mix(0.38, 0.58, smoothstep(0.8, 2.2, r));
      float thick = share * smoothstep(cut, cut + 0.22, a.b * 0.56 + b.b * 0.28 + (a.a - 0.5) * 0.22);
      if (thick < 0.002) continue;
      // Starlight, as it leaves the cloud on the way here
      vec3 from = AT + SIZE * e * min(1.0, 0.86 / length(e));
      vec3 key = from - KEY, here = p - KEY;
      vec3 light = textureLod(uLight, (from - MIN) / BOX, 0.0).rgb * (SOFT + dot(key, key)) / (SOFT + dot(here, here));
      light /= 1.0 + 0.7 * max(light.r, max(light.g, light.b)); // beside a bright star it glows, but never burns out
      vec3 lit = light * ${vec3(tint.map((c) => c * light))} * (0.6 + 0.8 * b.r) + ${vec3(glow)} * exp(-1.1 * max(r - 0.8, 0.0));
      float step_ = thick * stride / ACROSS;
      float left = exp(-step_ * ${(dust * 2.4).toFixed(4)});
      int which = t < middle ? 0 : 1;
      side[which].rgb += side[which].a * lit * step_;
      far[which] += t * thick * side[which].a;
      sum[which] += thick * side[which].a;
      side[which].a *= left;
    }
    outFront = side[0];
    outBack = side[1];
    outFar = vec4(far / sum, 0.0, 1.0);
  }`;
};

/** GLSL for laying it over: `halo(uv, front, back)`, smoothed with a cubic curve so its large pixels never show. */
export const layHalo = ({ size, streaks = [1, 1, 1], wisps = 0 }) => `
  uniform sampler2D uFront, uBack;
  uniform vec2 uHaloSize; // of the small picture, in pixels
  ${wisps ? `precision highp sampler3D;
  uniform sampler2D uFar;
  uniform vec3 uEye;
  uniform mat3 uTurn;
  uniform vec2 uSpread;
  uniform float uPixel; // angle of a pixel of the screen
  ${HELPERS}
  /** How much more or less there is than the small picture says: 1 on average. Threads on threads, each size bent by the one before. */
  float wisps(vec3 ray, float t) {
    vec3 q = (uEye + ray * t) / ${Math.cbrt(size[0] * size[1] * size[2]).toFixed(5)} * ${vec3(streaks)};
    float blur = log2(max(t * uPixel / ${Math.cbrt(size[0] * size[1] * size[2]).toFixed(5)} * 64.0, 1e-6));
    vec4 a = textureLod(uNoise, TURN_B * q * 1.7 + 0.2, max(blur + 0.8, 0.0));
    vec3 bent = TURN_C * q + (a.rgb - 0.5) * 0.10;
    vec4 b = textureLod(uNoise, bent * 4.3 + 0.4, max(blur + 2.1, 0.0));
    vec4 c = textureLod(uNoise, TURN_A * (bent + (b.rgb - 0.5) * 0.03) * 11.0 + 0.7, max(blur + 3.5, 0.0));
    vec3 thread = smoothstep(vec3(0.40, 0.42, 0.42), vec3(0.94), vec3(a.a, b.a, c.a));
    float w = (0.22 + 1.9 * thread.x * (0.6 + 0.8 * a.b)) * (0.35 + 1.55 * thread.y * thread.y + 0.5 * b.b) * (0.62 + 0.85 * thread.z);
    return mix(1.0, w, ${wisps.toFixed(3)});
  }` : ''}
  vec4 smoothly(sampler2D map, vec2 a, vec2 b, vec2 g) {
    return mix(mix(textureLod(map, b, 0.0), textureLod(map, vec2(a.x, b.y), 0.0), g.x), mix(textureLod(map, vec2(b.x, a.y), 0.0), textureLod(map, a, 0.0), g.x), g.y);
  }
  void halo(vec2 uv, out vec4 front, out vec4 back) {
    vec2 at = uv * uHaloSize - 0.5, f = fract(at), i = floor(at) + 0.5;
    vec2 f2 = f * f, f3 = f2 * f;
    vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0, w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
    vec2 g = w0 + w1, whole = vec2(textureSize(uFront, 0)), last = uHaloSize - 0.5;
    vec2 a = clamp(i - 1.0 + w1 / g, vec2(0.5), last) / whole, b = clamp(i + 1.0 + w3 / (w2 + w3), vec2(0.5), last) / whole;
    front = smoothly(uFront, a, b, g);
    back = smoothly(uBack, a, b, g);
    ${wisps ? `if (max(max(front.r, front.g), max(back.r, back.g)) < 1e-4) return;
    vec2 away = textureLod(uFar, clamp(at + 0.5, vec2(0.5), last) / whole, 0.0).rg;
    vec3 ray = normalize(uTurn * vec3(mix(uWhole.xy, uWhole.zw, uv) * uSpread, -1.0));
    float w0_ = wisps(ray, away.x), w1_ = wisps(ray, away.y);
    front = vec4(front.rgb * w0_, pow(front.a, w0_));
    back = vec4(back.rgb * w1_, pow(back.a, w1_));` : ''}
  }`;

/** @returns {{ min, size, uniforms, prepare(), draw(camera, rect, screen), dispose() }} `min` and `size` are the box it fills */
export function createHalo({ view, settings, noise }, recipe, light) {
  const { renderer } = view;
  const { pixels, steps } = LEVELS[settings.get('quality')] ?? LEVELS.medium;
  const { at, size, reach = 2.6 } = recipe.halo;
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, count: 3 });
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: TRIANGLE, fragmentShader: fragment(recipe, steps),
    uniforms: {
      uLight: { value: light }, uNoise: { value: noise }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() },
      uSpread: { value: new THREE.Vector2() }, uRect: { value: new THREE.Vector4() }, uPixel: { value: 0.001 },
    },
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, material);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  const uniforms = { uFront: { value: target.textures[0] }, uBack: { value: target.textures[1] }, uFar: { value: target.textures[2] }, uHaloSize: { value: new THREE.Vector2(1, 1) } };
  let last = null;

  return {
    min: at.map((x, i) => x - size[i] * reach),
    size: size.map((x) => 2 * x * reach),
    uniforms,
    prepare: () => compile(renderer, scene, camera, target),
    /** Draws it for a camera, unless that camera's picture is still there. @param rect the part of the screen, -1 to 1 */
    draw({ eye, turn, spread }, rect, [screenWidth, screenHeight]) {
      const pose = [...eye.toArray(), ...turn.elements, ...spread.toArray(), ...rect.toArray(), screenWidth, screenHeight];
      if (last?.every((x, i) => x === pose[i])) return;
      last = pose;
      const wide = ((rect.z - rect.x) / 2) * screenWidth;
      const high = ((rect.w - rect.y) / 2) * screenHeight;
      const share = Math.min(1, Math.sqrt(pixels / (wide * high)));
      const [width, height] = [wide, high].map((x) => Math.max(2, Math.ceil(x * share)));
      if (target.width < width || target.height < height) target.setSize(Math.max(target.width, width), Math.max(target.height, height));
      const u = material.uniforms;
      u.uEye.value.copy(eye);
      u.uTurn.value.copy(turn);
      u.uSpread.value.copy(spread);
      u.uRect.value.copy(rect);
      u.uPixel.value = ((rect.w - rect.y) * spread.y) / height;
      uniforms.uHaloSize.value.set(width, height);
      const before = renderer.getRenderTarget();
      target.viewport.set(0, 0, width, height);
      target.scissor.set(0, 0, width, height);
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
    },
    dispose() { for (const item of [target, material, geometry]) item.dispose(); },
  };
}

// Draws the pillars: walks along each line of sight through the baked dust and
// light, wearing the surfaces down with fine detail on the way. It is drawn at
// part of the screen's sharpness, because dust is soft, and then laid over the sky.

import * as THREE from 'three';
import { compile } from '../../engine/compile.js';
import { VOLUME } from './bake.js';
import { BOX, KEY_LIGHT } from './shape.js';

/** `most` caps the pixels, so a big window does not cost more than the graphics card has time for. */
const QUALITY = {
  low: { scale: 0.36, most: 0.4e6, steps: 80, stride: 2.1 },
  medium: { scale: 0.52, most: 0.62e6, steps: 120, stride: 1.6 },
  high: { scale: 0.62, most: 0.95e6, steps: 170, stride: 1.2 },
};

const SHAFT_STRENGTH = 0.16;

const VERTEX = `
  in vec3 position;
  out vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** How far dust dims something, for stars and jets. Needs uDust. */
export const DIMMING = `
  ${VOLUME}
  uniform highp sampler3D uDust;
  vec3 dimming(vec3 from, vec3 to) {
    float sum = 0.0;
    vec3 leg = (to - from) / 40.0;
    for (int i = 0; i < 40; i++) {
      vec3 u = (from + leg * (float(i) + 0.5) - BOX_MIN) / BOX_SIZE;
      if (any(lessThan(u, vec3(0.0))) || any(greaterThan(u, vec3(1.0)))) continue;
      float s = textureLod(uDust, u, 0.0).r;
      sum += s * s;
    }
    return exp(-sum * length(leg) * vec3(1.7, 2.2, 2.9));
  }`;

const FRAGMENT = `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  out vec4 outColor;
  ${VOLUME}
  uniform sampler3D uDust, uLight, uBeams, uDetail;
  uniform vec3 uEye;
  uniform mat3 uTurn;    // camera to cathedral
  uniform vec2 uSpread;  // tangent of half the field of view, across and up
  uniform float uTime, uRise, uShown, uSwell, uFar, uJitter, uStride, uPixel;

  const float STEPS = float(MARCH_STEPS);

  float phase(float c, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }

  void main() {
    vec3 ray = normalize(uTurn * vec3((vUv * 2.0 - 1.0) * uSpread, -1.0));
    vec3 a = (BOX_MIN - uEye) / ray, b = (BOX_MIN + BOX_SIZE - uEye) / ray;
    vec3 lo = min(a, b), hi = max(a, b);
    float start = max(max(lo.x, max(lo.y, lo.z)), 0.02);
    float end = min(hi.x, min(hi.y, hi.z));
    vec3 toKey = normalize(KEY - uEye);
    float toward = dot(ray, toKey);

    vec3 c = vec3(0.0);
    vec3 clear = vec3(1.0);
    if (end > start) {
      float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + 0.61803399 * uJitter);
      float glowAhead = 0.16 * phase(toward, 0.6) + 0.45;
      float t = start + 0.35 * fract(shake * 13.7 + 0.7548777 * uJitter); // or the steps would show as contour lines
      float stride;
      float room = 0.0; // to the nearest dust, as last seen
      for (float i = 0.0; i < STEPS; i++) {
        // Leap through open space and tread carefully in the dust.
        // Longer steps where little of what lies ahead can still be seen.
        stride = clamp(room, (0.045 + t * 0.0085) * uStride * (2.6 - 1.6 * clear.g), 1.5);
        if (t >= end) break;
        float base = t;
        t = min(t + stride, end);
        stride = t - base;
        float here = base + stride * shake;
        vec3 p = uEye + ray * here;
        if (p.y + 0.14 * (p.z + 20.0) - 4.5 > uRise + 4.0) { room = 1.5; continue; } // the pillars are not this tall yet
        vec3 u = (p - BOX_MIN) / BOX_SIZE;
        vec4 baked = textureLod(uDust, u, 0.0);
        float dust = baked.r * baked.r;
        room = dust < 0.004 ? max(baked.b * 6.0 - stride * 0.5, (0.09 + t * 0.017) * uStride) : 0.0;
        vec4 light = textureLod(uLight, u, 0.0);

        // The pillars grow out of the dark from the ground up.
        float grown = smoothstep(uRise + 4.0, uRise - 4.0, p.y + 0.14 * (p.z + 20.0) + 9.0 * (baked.g - 0.5));
        float blur = log2(max(here * uPixel * 64.0, 1e-3)) - 0.3; // which copy of the detail suits this distance
        float fineness = smoothstep(46.0, 16.0, here);
        vec3 drift = vec3(0.0, -uTime * 0.006, uTime * 0.004);
        float relief = 0.0;
        if (dust > 0.004 && dust < 0.995) {
          vec4 rough = textureLod(uDetail, p * vec3(0.55, 0.40, 0.55) + drift, blur - 0.9);
          float wear = (1.0 - rough.r) * 0.55 + (1.0 - rough.g) * 0.25;
          if (fineness > 0.0 && clear.g > 0.25) wear += (0.45 - textureLod(uDetail, p * vec3(1.9, 1.3, 1.9) - drift, blur + 0.9).r) * 1.0 * fineness;
          // Small folds catch the light on the side that faces it.
          if (clear.g > 0.2) relief = rough.r - textureLod(uDetail, (p + normalize(KEY - p) * 0.22) * vec3(0.55, 0.40, 0.55) + drift, blur - 0.9).r;
          // Worn away most where it is thin, so edges fray into threads.
          dust = clamp((dust - wear * 0.62 * (1.0 - dust)) / (1.0 - 0.62 * wear * 0.6), 0.0, 1.0);
        }
        dust *= grown;
        float haze = 0.0019 * (0.35 + 1.3 * baked.g) * smoothstep(22.0, 1.0, p.y) * grown;
        vec3 edge = smoothstep(vec3(0.0), vec3(0.2, 0.25, 0.05), u) * smoothstep(vec3(0.0), vec3(0.2, 0.3, 0.3), 1.0 - u);
        haze *= edge.x * edge.y * edge.z;

        float block = dust * 5.2;
        vec3 thick = (block * vec3(0.82, 1.0, 1.22) + haze * 1.6) * stride;
        vec3 left = exp(-thick);

        vec3 warm = mix(vec3(0.46, 0.15, 0.11), vec3(0.94, 0.52, 0.27), smoothstep(0.32, 0.66, baked.g));
        vec3 glow = light.rgb * uSwell;
        vec3 lit = warm * glow * block * (0.23 + 0.10 * phase(toward, 0.35)) * clamp(1.0 + 2.4 * relief, 0.3, 2.0);
        // Where hard starlight meets the dust, a thin skin of gas shines by itself.
        float skin = smoothstep(0.02, 0.12, dust) * smoothstep(0.55, 0.16, dust);
        lit += skin * light.a * uSwell * mix(vec3(1.0, 0.36, 0.24), vec3(1.0, 0.72, 0.42), smoothstep(0.35, 0.95, light.a)) * 5.0 * exp(-distance(p, KEY) / 16.0);
        lit += skin * vec3(0.08, 0.46, 0.62) * light.b * 1.1 * uSwell;
        // Shafts: thin haze shining wherever the light gets through.
        float near = exp(-distance(p, KEY) / 10.0);
        lit += haze * glow * light.a * glowAhead * mix(vec3(0.13, 0.36, 0.72), mix(vec3(0.86, 0.36, 0.34), vec3(1.0, 0.54, 0.20), smoothstep(0.2, 0.6, near)), smoothstep(0.06, 0.32, near)) * (0.8 + 3.2 * near);
        float beam = textureLod(uBeams, u, 0.0).r;
        lit += haze * beam * vec3(0.62, 0.78, 1.0) * 9.0 * uSwell * smoothstep(3.0, 15.0, here);
        lit += haze * mix(vec3(0.02, 0.09, 0.20), vec3(0.03, 0.14, 0.20), baked.g) * 1.0;

        c += clear * lit * (1.0 - left) / max(thick / stride, 1e-4);
        clear *= left;
        if (clear.r < 0.016) break;
      }
    }
    // The light itself, far down the aisle, seen through whatever stands in front of it.
    float away = acos(clamp(toward, -1.0, 1.0));
    vec3 source = vec3(1.0, 0.70, 0.36) * (1.5 * exp(-away * 70.0) + 0.07 * exp(-away * 10.0)) + vec3(0.42, 0.30, 0.46) * 0.045 * exp(-away * 3.2);
    c += clear * source * uSwell * smoothstep(-2.0, 9.0, uRise) * uFar;
    // Far gas behind everything, in the blue-green of glowing oxygen.
    vec3 far = ray * 1.3 + 0.2;
    float veil = textureLod(uDetail, far * 0.23, 0.0).b * 0.6 + textureLod(uDetail, far * 0.61 + 0.3, 0.0).b * 0.3 + textureLod(uDetail, far * 1.7, 0.0).b * 0.1;
    float lane = textureLod(uDetail, far * 0.31 + 0.6, 0.0).r;
    veil = smoothstep(0.34, 0.80, veil) * smoothstep(0.75, 0.3, lane);
    c += clear * veil * mix(vec3(0.006, 0.050, 0.095), vec3(0.030, 0.085, 0.120), smoothstep(0.35, 0.95, toward)) * 1.3 * uFar;
    float open = dot(clear, vec3(0.3, 0.4, 0.3));
    outColor = vec4(c * uShown, mix(1.0, open, uShown));
  }`;

// Each frame looks at slightly different depths. Blending it with the frames before
// smooths out the grain. The aisle's walls are at a known place, so a point can be
// found again in the last picture even while the camera moves.
const SETTLE = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform sampler2D image, history;
  uniform vec3 uEye, uLastEye;
  uniform mat3 uTurn, uLastTurn;
  uniform vec2 uSpread;
  uniform float uKeep;
  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy), last = textureSize(image, 0) - 1;
    vec4 now = texelFetch(image, at, 0), low = now, high = now, mean = now;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      if (x == 0 && y == 0) continue;
      vec4 c = texelFetch(image, clamp(at + ivec2(x, y), ivec2(0), last), 0);
      low = min(low, c);
      high = max(high, c);
      mean += c;
    }
    mean /= 9.0;
    vec3 ray = uTurn * vec3((vUv * 2.0 - 1.0) * uSpread, -1.0);
    float reach = min(min(6.6 / max(abs(ray.x), 1e-3), 5.0 / max(-ray.y, 1e-3)), 34.0);
    vec3 back = (uEye + ray * reach - uLastEye) * uLastTurn;
    vec2 uv = 0.5 - back.xy / back.z / uSpread * 0.5;
    float keep = uKeep * step(0.0, min(uv.x, uv.y)) * step(max(uv.x, uv.y), 1.0) * step(back.z, 0.0);
    vec4 room = (high - low) * 0.35;
    vec4 before = clamp(textureLod(history, uv, 0.0), low - room, high + room);
    outColor = mix(mix(now, mean, keep > 0.0 ? 0.32 : 0.85), before, keep);
  }`;

// Shafts: smears the open sky around the light outward from it, so every gap
// between pillars sends a beam toward the camera and every spire a shadow.
const SHAFTS = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform sampler2D image;
  uniform vec2 uLight; // where the light is, 0 to 1 across the picture
  uniform float uAspect, uJitter;
  void main() {
    float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + 0.61803399 * uJitter);
    vec2 step_ = (uLight - vUv) / 48.0;
    float sum = 0.0;
    for (float i = 0.0; i < 48.0; i++) {
      vec2 at = vUv + step_ * (i + shake);
      vec2 d = (at - uLight) * vec2(uAspect, 1.0);
      float open = texture(image, at).a;
      sum += open * open * open * exp(-dot(d, d) * 22.0) * (0.35 + 0.65 * i / 48.0);
    }
    sum /= 48.0;
    outColor = vec4(vec3(sum * sum * 5.0), 1.0);
  }`;

const LAY_OVER = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform sampler2D image, shafts;
  uniform vec2 uLight;
  uniform float uAspect, uShafts, uTime;
  void main() {
    // A smooth curve through the smaller picture's pixels.
    vec2 size = vec2(textureSize(image, 0));
    vec2 at = vUv * size - 0.5, f = fract(at);
    at -= f;
    vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w3 = f * f * f / 6.0;
    vec2 w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f);
    vec2 g0 = w0 + w1, g1 = 1.0 - g0;
    vec2 a = (at - 0.5 + w1 / g0) / size, b = (at + 1.5 + w3 / g1) / size;
    outColor = g0.y * (g0.x * texture(image, a) + g1.x * texture(image, vec2(b.x, a.y)))
      + g1.y * (g0.x * texture(image, vec2(a.x, b.y)) + g1.x * texture(image, b));
    // That curve is a little soft, so give some of the crispness back.
    vec2 px = 1.0 / size;
    vec4 around = 0.25 * (texture(image, vUv + vec2(px.x, 0.0) * 1.5) + texture(image, vUv - vec2(px.x, 0.0) * 1.5) + texture(image, vUv + vec2(0.0, px.y) * 1.5) + texture(image, vUv - vec2(0.0, px.y) * 1.5));
    outColor = clamp(outColor + (outColor - around) * 0.75, min(outColor, around) * 0.7, max(outColor, around) * 1.35);
    float away = length((vUv - uLight) * vec2(uAspect, 1.0));
    float beam = texture(shafts, vUv).r;
    // Clumps close to the light split it into separate beams, which turn very slowly.
    float turn = atan(vUv.y - uLight.y, (vUv.x - uLight.x) * uAspect);
    float split = sin(turn * 9.0 + uTime * 0.021) + sin(turn * 17.0 - uTime * 0.033 + 1.3) * 0.8 + sin(turn * 31.0 + uTime * 0.027 + 4.0) * 0.55 + sin(turn * 53.0 - uTime * 0.04) * 0.3;
    beam *= mix(1.0, 0.55 + 0.75 * smoothstep(-1.2, 2.2, split), smoothstep(0.05, 0.3, away));
    outColor.rgb += beam * mix(mix(vec3(1.0, 0.62, 0.26), vec3(0.62, 0.30, 0.34), smoothstep(0.03, 0.24, away)), vec3(0.12, 0.30, 0.62), smoothstep(0.14, 0.6, away)) * uShafts;
  }`;

export function createMarch(renderer, bake, quality) {
  const { scale, most, steps, stride } = QUALITY[quality] ?? QUALITY.medium;
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const raw = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: VERTEX };
  const march = new THREE.RawShaderMaterial({
    ...raw,
    defines: { MARCH_STEPS: steps },
    uniforms: {
      uDust: { value: bake.dust }, uLight: { value: bake.light }, uBeams: { value: bake.beams }, uDetail: { value: bake.detail },
      uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() }, uSpread: { value: new THREE.Vector2() },
      uTime: { value: 0 }, uRise: { value: 99 }, uShown: { value: 1 }, uSwell: { value: 1 }, uFar: { value: 1 }, uJitter: { value: 0 }, uStride: { value: stride }, uPixel: { value: 0.001 },
    },
    fragmentShader: FRAGMENT,
  });
  const pictures = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
  let fresh = true; // no earlier frame to blend with
  let turnNumber = 0;
  const settle = new THREE.RawShaderMaterial({
    ...raw, fragmentShader: SETTLE,
    uniforms: {
      image: { value: target.texture }, history: { value: null }, uKeep: { value: 0 }, uSpread: march.uniforms.uSpread,
      uEye: march.uniforms.uEye, uTurn: march.uniforms.uTurn, uLastEye: { value: new THREE.Vector3() }, uLastTurn: { value: new THREE.Matrix3() },
    },
  });
  const rays = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const light2d = { value: new THREE.Vector2(0.5, 0.5) };
  const aspect = { value: 1 };
  const shafts = new THREE.RawShaderMaterial({
    ...raw, uniforms: { image: { value: target.texture }, uLight: light2d, uAspect: aspect, uJitter: march.uniforms.uJitter }, fragmentShader: SHAFTS,
  });
  const over = new THREE.RawShaderMaterial({
    ...raw, fragmentShader: LAY_OVER,
    uniforms: { image: { value: target.texture }, shafts: { value: rays.texture }, uLight: light2d, uAspect: aspect, uShafts: { value: 1 }, uTime: march.uniforms.uTime },
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, march);
  triangle.frustumCulled = false;
  const marchScene = new THREE.Scene().add(triangle);
  const overlay = new THREE.Mesh(geometry, over);
  overlay.frustumCulled = false;
  const camera = new THREE.Camera();
  const toKey = new THREE.Vector3();
  const back = new THREE.Matrix3();

  return {
    /** Lays the finished picture over whatever is already drawn. */
    overlay,
    async compile() {
      for (const material of [march, settle, shafts]) {
        triangle.material = material;
        await compile(renderer, marchScene, camera, target);
      }
    },
    /** @param place { eye, turn (Matrix3), spread, time, rise, shown, swell, far } */
    draw({ eye, turn, spread, time, rise = 99, shown = 1, swell = 1, far = 1, still = false }, width, height) {
      const share = Math.min(scale, Math.sqrt(most / (width * height)));
      const w = Math.max(1, Math.round(width * share));
      const h = Math.max(1, Math.round(height * share));
      if (target.width !== w || target.height !== h) {
        target.setSize(w, h);
        for (const picture of pictures) picture.setSize(w, h);
        fresh = true;
        rays.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
      }
      const u = march.uniforms;
      if (settle.uniforms.uLastEye.value.distanceTo(eye) > 4) fresh = true; // too far from the last picture to reuse it
      u.uEye.value.copy(eye);
      u.uTurn.value.copy(turn);
      u.uSpread.value.copy(spread);
      u.uPixel.value = (2 * spread.y) / h;
      u.uTime.value = time;
      u.uRise.value = rise;
      u.uShown.value = shown;
      u.uSwell.value = swell;
      u.uFar.value = far;
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      triangle.material = march;
      renderer.render(marchScene, camera);
      triangle.material = settle;
      const [earlier, now] = turnNumber % 2 ? pictures : [pictures[1], pictures[0]];
      settle.uniforms.history.value = earlier.texture;
      settle.uniforms.uKeep.value = fresh ? 0 : still ? 0.93 : 0.88;
      renderer.setRenderTarget(now);
      renderer.render(marchScene, camera);
      settle.uniforms.uLastEye.value.copy(u.uEye.value);
      settle.uniforms.uLastTurn.value.copy(u.uTurn.value);
      fresh = false;
      turnNumber += 1;
      u.uJitter.value = turnNumber % 64;
      shafts.uniforms.image.value = now.texture;
      over.uniforms.image.value = now.texture;
      // Where the light falls on the picture
      toKey.set(...KEY_LIGHT).sub(u.uEye.value).applyMatrix3(back.copy(u.uTurn.value).transpose());
      light2d.value.set(0.5 - toKey.x / toKey.z / spread.x / 2, 0.5 - toKey.y / toKey.z / spread.y / 2);
      aspect.value = width / height;
      over.uniforms.uShafts.value = toKey.z < 0 ? SHAFT_STRENGTH * shown * swell * far * THREE.MathUtils.smoothstep(rise, -2, 9) : 0;
      triangle.material = shafts;
      renderer.setRenderTarget(rays);
      renderer.render(marchScene, camera);
      renderer.setRenderTarget(before);
    },
    dispose() {
      target.dispose();
      rays.dispose();
      march.dispose();
      settle.dispose();
      for (const picture of pictures) picture.dispose();
      shafts.dispose();
      over.dispose();
      geometry.dispose();
    },
  };
}

export const BOX_CENTER = Object.freeze(BOX.min.map((x, i) => x + BOX.size[i] / 2));

// The wall from close by, from inside and from behind: one great cloud of light that the ship flies
// through. Because it is a single thing with depth, what the ship looks back at after the turn is the
// very cloud it came out of, and home shines through a gap in it until the gap closes.
//
// crossing.js says how deep in it the ship is. The cloud glows by itself, hottest in the middle, and
// its skin has cooled to red. src/engine/refine.js draws it.

import * as THREE from 'three';
import { createRefiner, SHOW, showUniforms, showVertex } from '../../engine/refine.js';
import { HELPERS } from '../../galaxy/nebulae/bake.js';
import { dot, rotate, vec } from '../../core/vec3.js';
import { smooth } from '../steer.js';
import { EDGE_AXES } from '../../universe/places/edge.js';
import { THICK, depthAt, gapAt } from './crossing.js';
import { EMBERS } from './embers.js';

const LEVELS = { low: { rays: 9e4, steps: 34 }, medium: { rays: 2.2e5, steps: 44 }, high: { rays: 6e5, steps: 56 } };
const CLEAR_DEPTH = -30; // beyond the cloud by this much, whoever looks away from it sees none of it
const CLOUD_ENDS = 80; // degrees from the way home
const SEE_THROUGH = 0.004; // a cloud thinner than this everywhere is not drawn

const WALK = `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 outDepth;
  uniform vec4 uRect;
  uniform float uJitter;
  uniform vec3 uEye;  // x right, y up, z back toward home, in the wall's own units
  uniform mat3 uTurn; // from the camera's axes to those
  uniform vec2 uSpread;
  uniform float uGap, uLeast, uBehind; // the width of the gap; the angle a ray covers; is the ship beyond the wall?
  uniform vec4 uHomeLight; // the color of home on the cloud around it, and how much
  ${HELPERS}
  ${EMBERS}
  /** Noise read with rounded corners. From close by, straight steps between its grid points show as soft boxes. */
  vec4 rounded(vec3 p, float lod) {
    vec3 q = p * 64.0 - 0.5, i = floor(q), f = q - i, s = f * f * (3.0 - 2.0 * f);
    return textureLod(uNoise, (i + mix(s, f, clamp(lod, 0.0, 1.0)) + 0.5) / 64.0, lod);
  }
  float lodAt; // how coarse the noise may be here, for a block of one unit
  /** x: how thick the cloud is here, w: the haze between its lumps, y: how hot, z: how much it faces the light. */
  vec4 cloud(vec3 p) {
    vec3 a = TURN_A * p, b = TURN_B * p, c = TURN_C * p;
    vec4 big = rounded(a * 0.0135 + 0.21, lodAt - 6.2);
    vec3 bend = (big.rgb - 0.5) * 0.22;
    vec4 mid = rounded(b * 0.043 + bend, lodAt - 4.5);
    float lumps_ = (big.r - 0.5) * 0.9 + (mid.r - 0.5) * 0.8;
    float z = p.z + (big.b - 0.5) * 30.0; // the faces are no planes
    float inside = smoothstep(-30.0, 16.0, z) * smoothstep(${(THICK + 24).toFixed(1)}, ${(THICK - 10).toFixed(1)}, z);
    float r = length(p.xy + (big.ba - 0.5) * 12.0) + (mid.b - 0.5) * 14.0;
    if (uGap != 0.0) inside *= smoothstep(uGap * 0.35 - 3.0, uGap * 1.25 + 5.1, r);
    inside += smoothstep(0.0, -8.0, uGap) * uBehind * 0.45 * exp(-dot(p.xy, p.xy) / 260.0) * smoothstep(-24.0, -4.0, z);
    if (inside < 0.004) return vec4(0.0);
    float d = inside * 1.0 + lumps_ * mix(2.6, 2.1, uBehind) - mix(0.78, 0.50, uBehind);
    float haze = inside * (0.6 + 1.6 * (mid.b - 0.5));
    if (d < -0.6) return vec4(0.0, 0.0, 0.0, haze); // the finer noise cannot fill this
    vec4 fine = rounded(c * 0.15 + (mid.gba - 0.5) * 0.4, lodAt - 2.75);
    vec4 finest = textureLod(uNoise, a.yzx * 0.52 + (fine.gba - 0.5) * 0.3, lodAt - 0.95);
    d += (fine.r - 0.5) * 0.55 + (fine.b - 0.5) * 0.35 + (finest.b - 0.5) * 0.28;
    float turned = rounded(b * 0.043 + bend + TURN_B * vec3(0.05, 0.15, 0.09), lodAt - 4.5).r - mid.r + 0.4 * (fine.r - 0.5);
    float deep = min(z + 14.0, ${(THICK + 14).toFixed(1)} - z);
    float heat = 0.10 + (1.0 - uBehind) * (0.10 + 0.20 * smoothstep(14.0, -8.0, z)) + mix(0.40, 0.60, uBehind) * smoothstep(0.0, 34.0, deep) + (big.b - 0.5) * 0.7 + (mid.b - 0.5) * mix(0.75, 0.45, uBehind) + (fine.a - 0.5) * mix(0.42, 0.13, uBehind) + (finest.a - 0.5) * mix(0.16, 0.07, uBehind);
    return vec4(clamp(d * 1.7, 0.0, 1.0), clamp(heat, 0.0, 1.0), clamp(0.5 - mix(3.6, 2.2, uBehind) * turned, 0.0, 1.0), haze);
  }

  void main() {
    vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
    outColor = vec4(0.0, 0.0, 0.0, 1.0);
    outDepth = vec4(300.0);
    // Between the two faces, as far as they bulge.
    float low = -28.0, high = ${(THICK + 28).toFixed(1)}, from = 0.0, to = 190.0;
    if (abs(ray.z) > 1e-4) {
      float a = (low - uEye.z) / ray.z, b = (high - uEye.z) / ray.z;
      from = max(from, min(a, b)); to = min(to, max(a, b));
    } else if (uEye.z < low || uEye.z > high) return;
    if (to <= from) return;
    float shuffle = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uJitter, vec2(0.06711056, 0.00583715))));
    vec3 light = vec3(0.0);
    float through = 1.0, met = 0.0, weight = 0.0, t = from;
    // Steps grow with the distance, because what is far is seen more coarsely.
    float grow = 0.034;
    bool inIt = false; // short steps in the cloud, long ones between
    for (int i = 0; i < STEPS; i++) {
      float step_ = max(mix(0.34, 0.8, uBehind), t * grow) * (0.9 + 0.016 * float(i)) * (inIt ? 0.55 : 1.15);
      float at = t + step_ * shuffle;
      t += step_;
      if (at > to || through < 0.012) break;
      vec3 p = uEye + ray * at;
      lodAt = log2(max(at * uLeast, step_ * 0.35) * 64.0);
      vec4 c = cloud(p);
      inIt = c.x > 0.02;
      if (c.x + c.w <= 0.0) continue;
      // It parts before the ship, and far away it is lost in the dark.
      float aside = length(p.xy);
      float thick = (c.x * c.x * mix(0.30, 0.42, uBehind) + c.w * mix(0.045, 0.012, uBehind)) * smoothstep(0.3, 5.0, at) * exp(-max(at - 55.0, 0.0) / 45.0);
      thick *= mix(1.0, smoothstep(115.0, 50.0, aside), uBehind);
      float stops = 1.0 - exp(-thick * step_);
      vec3 glow = embers(c.y * mix(1.0, 0.74, uBehind) * (0.62 + 0.5 * c.z)) * mix(mix(vec3(0.27, 0.12, 0.07), vec3(1.1), c.z * c.z), mix(vec3(0.46, 0.28, 0.22), vec3(1.22), c.z), uBehind) * mix(1.0, 1.5, uBehind);
      glow *= mix(vec3(1.0), vec3(0.62, 0.36, 0.22), (1.0 - uBehind) * (1.0 - exp(-at / 16.0))); // inside, what is farther is deeper in color, or all of it runs together
      glow += uHomeLight.rgb * uHomeLight.a * exp(-aside / (3.0 + 0.06 * max(p.z + 20.0, 0.0))) * (0.12 + 0.6 * smoothstep(0.0, 0.4, c.x)) * 0.8;
      glow *= mix(1.0, 0.05 + 0.95 * exp(-aside * aside / 750.0), uBehind); // from beyond it fades into the dark around it
      light += glow * stops * through;
      met += at * stops * through; weight += stops * through;
      through *= 1.0 - stops;
    }
    // Behind the wall lies only what is older. It is nearly dark, but for home.
    if (ray.z > 0.0) through *= mix(1.0, 0.1, smoothstep(0.0, 0.35, ray.z) * uBehind);
    outColor = vec4(light, through);
    outDepth = vec4(weight > 0.001 ? met / weight : 300.0);
  }`;

const LAY_OVER = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform float uShown, uGlow;
  ${SHOW}
  void main() {
    vec4 c = picture(vUv);
    outColor = vec4(c.rgb * uShown * uGlow, mix(1.0, c.a, uShown));
  }`;

/** A little of the cloud between the camera and the ship, or it would look cut out and pasted on. */
const BEFORE_SHIP = `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  out vec4 outColor;
  uniform sampler3D uNoise;
  uniform float uVeil, uDepth;
  uniform vec2 uSpread;
  ${EMBERS}
  /** The noise is coarse here, so round off its corners. */
  float soft(vec3 p) {
    vec3 q = p * 64.0 - 0.5, i = floor(q), f = q - i;
    return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0, 0.0).b - 0.5;
  }
  void main() {
    vec2 at = (vUv - 0.5) * uSpread;
    float a = soft(vec3(at * 0.34, uDepth * 0.020 + 0.2)), b = soft(vec3(at.yx * 0.9 + 0.4, uDepth * 0.045));
    float thick = clamp(0.07 + 0.7 * a + 0.3 * b, 0.0, 0.34) * uVeil;
    outColor = vec4(embers(mix(0.50, 0.66, smoothstep(5.0, 20.0, uDepth)) + 0.5 * b) * 0.8 * thick, 1.0 - thick);
  }`;

/** What others need who draw over it: how much of what lies behind shows through, and how much that counts. */
export const mistOver = { ...showUniforms(), uMistShown: { value: 0 } };
export const MIST_OVER = `
  uniform sampler2D image;
  uniform vec2 uUsed;
  uniform vec4 uRect;
  uniform float uMistShown;
  /** at: the place on screen, 0 to 1. */
  float throughMist(vec2 at) {
    if (uMistShown <= 0.0) return 1.0;
    return mix(1.0, textureLod(image, clamp(at * uUsed, vec2(0.5), uUsed - 0.5) / vec2(textureSize(image, 0)), 0.0).a, uMistShown);
  }`;

export function createMist(ctx) {
  const { view, settings, work } = ctx;
  const { renderer } = view;
  const refiner = createRefiner(renderer, { most: 40 });
  const axes = new THREE.Matrix3().set(
    EDGE_AXES.right.x, EDGE_AXES.right.y, EDGE_AXES.right.z, EDGE_AXES.up.x, EDGE_AXES.up.y, EDGE_AXES.up.z, EDGE_AXES.back.x, EDGE_AXES.back.y, EDGE_AXES.back.z);
  const turn = new THREE.Matrix4();
  const uniforms = {
    uNoise: { value: ctx.noise }, uRect: { value: new THREE.Vector4() }, uJitter: { value: 0 }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() },
    uSpread: { value: new THREE.Vector2() }, uGap: { value: 0 }, uLeast: { value: 0.002 }, uBehind: { value: 0 }, uHomeLight: { value: new THREE.Vector4() },
  };
  const walk = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, defines: { STEPS: 44 }, uniforms, fragmentShader: WALK,
    vertexShader: 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  });
  const quad = new THREE.BufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const show = { ...showUniforms(), uShown: { value: 0 }, uGlow: { value: 1 } };
  const object = new THREE.Mesh(quad, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, vertexShader: showVertex, fragmentShader: LAY_OVER, uniforms: show,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  object.frustumCulled = false;
  object.renderOrder = 200; // over today's galaxies, under those around the resting place
  object.visible = false;
  const veil = { uNoise: { value: ctx.noise }, uVeil: { value: 0 }, uDepth: { value: 0 }, uSpread: { value: new THREE.Vector2(1, 1) } };
  const beforeShip = new THREE.Mesh(quad, new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: true, fragmentShader: BEFORE_SHIP, uniforms: veil,
    vertexShader: 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy; gl_Position = vec4(position.xy * 2.0 - 1.0, 0.0, 1.0); }',
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  beforeShip.frustumCulled = false;
  beforeShip.visible = false;
  let rays = 0;
  const applyQuality = () => {
    const level = LEVELS[settings.get('quality')] ?? LEVELS.medium;
    rays = level.rays;
    if (walk.defines.STEPS !== level.steps) { walk.defines.STEPS = level.steps; walk.needsUpdate = true; }
  };
  applyQuality();
  const rect = new THREE.Vector4();
  const before = { gap: -1, glow: '' };
  function isInView() {
    const { width, height } = view.size;
    const corner = Math.atan(Math.tan((view.camera.fov * Math.PI) / 360) * Math.hypot(1, width / height));
    const fromHome = Math.acos(Math.min(1, Math.max(-1, dot(rotate(view.camera.orientation, vec(0, 0, -1)), EDGE_AXES.back))));
    return fromHome - corner < (CLOUD_ENDS * Math.PI) / 180;
  }

  return {
    object, beforeShip, applyQuality,
    prepare: () => refiner.prepare(work, walk),
    update({ lights, phase, time }, tint) {
      const depth = depthAt(phase, time);
      object.visible = lights.mist > SEE_THROUGH && (depth > CLEAR_DEPTH || isInView());
      mistOver.uMistShown.value = object.visible ? lights.mist : 0;
      veil.uVeil.value = (phase === 'out' ? 1 : 0.25) * lights.mist * smooth(-4, 14, depth) * (1 - smooth(THICK - 6, THICK + 8, depth));
      beforeShip.visible = veil.uVeil.value > SEE_THROUGH && ctx.flight.state.cameraMode !== 'cockpit'; // or it would drift through the cabin
      if (!object.visible) { refiner.skip(); return; }
      const { width, height, pixelRatio } = view.size;
      const tall = Math.tan((view.camera.fov * Math.PI) / 360);
      const screen = [Math.floor(width * pixelRatio), Math.floor(height * pixelRatio)];
      uniforms.uSpread.value.set((tall * width) / height, tall);
      uniforms.uLeast.value = (2 * tall) / Math.sqrt((rays * height) / width);
      const q = view.camera.orientation;
      uniforms.uTurn.value.setFromMatrix4(turn.makeRotationFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w))).premultiply(axes);
      uniforms.uEye.value.set(0, 0, depth);
      veil.uDepth.value = depth;
      veil.uSpread.value.copy(uniforms.uSpread.value).multiplyScalar(2);
      uniforms.uGap.value = gapAt(phase, time);
      uniforms.uBehind.value = THREE.MathUtils.smoothstep(-uniforms.uEye.value.z, 4, 24);
      // Home lights up the cloud around the gap, in steps too small to see, so that a still picture can be finished.
      const share = Math.round(lights.home * 60) / 60;
      uniforms.uHomeLight.value.set(tint.x, tint.y, tint.z, phase === 'out' && time < 70 ? 0 : share * (1 + 2.5 * lights.sunk)); // the last of it glows through the cloud
      const glow = uniforms.uHomeLight.value.toArray().map((x) => x.toFixed(2)).join();
      const changed = before.gap !== uniforms.uGap.value || before.glow !== glow;
      Object.assign(before, { gap: uniforms.uGap.value, glow });
      refiner.draw({
        material: walk, screen, rect: rect.set(-1, -1, 1, 1), budget: rays, eye: uniforms.uEye.value, turn: uniforms.uTurn.value, spread: uniforms.uSpread.value,
        near: 1, changed, show,
        parts: 1, // it is soft, so it can take its time to settle
      });
      show.uShown.value = lights.mist;
      show.uGlow.value = lights.bank;
      for (const name of ['image', 'uUsed', 'uRect']) mistOver[name].value = show[name].value;
    },
  };
}

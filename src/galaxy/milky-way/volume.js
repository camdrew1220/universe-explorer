// The Milky Way in 3D: its light and dust, added up along every line of sight. Modeled.
//
// A map of the disk seen from above is painted once. Each frame, rays walk through the thin
// slab that the map fills, at part of the screen's sharpness, and the result is laid behind
// the stars. Nothing is drawn, and nothing is made, until the ship sets off from home.

import * as THREE from 'three';
import { compile } from '../../engine/compile.js';
import { getQuality } from '../../engine/quality.js';
import { MODEL_AXES, SHAPE, SHAPE_GLSL, crowding, toModel } from './model.js';

const LEVELS = {
  1024: { map: 1024, scale: 0.4, steps: 28 },
  2048: { map: 2048, scale: 0.5, steps: 44 },
  4096: { map: 2048, scale: 0.7, steps: 64 },
};
const STRIPS = 8; // the map is painted over this many frames
const WIDTH = 120; // the map's width in thousands of light-years

const VERTEX = `
  in vec3 position;
  out vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const HEADER = `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  out vec4 outColor;`;

// Old stars, young stars, glowing gas and dust, for each place in the disk.
const PAINT = `${HEADER}
  uniform sampler3D uNoise;
  ${SHAPE_GLSL}
  vec4 cloud(vec2 p, float z) { return textureLod(uNoise, vec3(p, z), 0.0); }
  void main() {
    vec2 p = (vUv - 0.5) * ${WIDTH.toFixed(1)};
    vec2 bend = (vec2(cloud(p * 0.011, 0.2).b, cloud(p * 0.011, 0.7).b) - 0.5) * 6.0
      + (vec2(cloud(p * 0.04, 0.35).b, cloud(p * 0.04, 0.85).b) - 0.5) * 3.0
      + (vec2(cloud(p * 0.13, 0.15).b, cloud(p * 0.13, 0.65).b) - 0.5) * 1.6;
    vec2 q = p + bend * smoothstep(4.0, 16.0, length(p));
    float r = length(q);
    float disk = exp(-r / 11.0) * smoothstep(58.0, 40.0, length(p) + 5.0 * cloud(p * 0.02, 0.5).b);
    float arms = armAt(q, 2.2);
    float turn = -0.14; // dust lies along the inner edge of an arm
    float behind = armAt(mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * q, 5.0);
    // Filaments are drawn out along the arms, so look them up in wound-up space.
    float wind = armPhase(vec2(q));
    vec2 flow = vec2(r * 0.34, sin(wind) * 1.1);
    float strand = cloud(flow + q * 0.012, 0.23).b * 0.6 + cloud(flow * 2.3 + q * 0.03, 0.61).a * 0.4;
    vec4 fine = cloud(p * 0.055, 0.11), finer = cloud(p * 0.17, 0.44), finest = cloud(p * 0.43, 0.77);
    float ragged = fine.b * 0.35 + finer.b * 0.35 + finest.b * 0.30;
    const float LIE = ${((SHAPE.barDegrees * Math.PI) / 180).toFixed(4)};
    vec2 b = vec2(dot(p, vec2(cos(LIE), sin(LIE))), dot(p, vec2(-sin(LIE), cos(LIE))));
    float bar = exp(-pow(length(b / vec2(${(SHAPE.barLength / 1700).toFixed(2)}, 2.6)), 2.0));
    float edge = smoothstep(58.0, 36.0, r);
    float old = disk * (0.45 + 0.45 * arms + 0.35 * (strand - 0.4)) + bar * 0.6;
    float young = (arms * arms * 0.9 + 0.35 * arms) * exp(-r / 17.0) * (0.10 + 2.6 * pow(smoothstep(0.28, 0.80, ragged), 1.6)) * (0.35 + 1.2 * strand) * edge;
    float knots = smoothstep(0.25, 0.8, arms) * smoothstep(0.62, 0.80, finest.r * 0.65 + finer.g * 0.35) * smoothstep(50.0, 30.0, r) * smoothstep(5.0, 9.0, r) * 1.6;
    float lanes = smoothstep(0.44, 0.66, strand * 0.5 + finer.a * 0.28 + finest.a * 0.22);
    float dust = (behind * 1.7 * (0.35 + 0.65 * lanes) + 0.55 * arms * lanes + 0.22 * lanes * smoothstep(4.0, 9.0, r)) * smoothstep(48.0, 22.0, r) + 0.35 * bar * finer.a;
    outColor = vec4(old, young, knots, dust * 0.5);
  }`;

const march = (steps) => `${HEADER}
  uniform sampler2D uMap;
  uniform sampler3D uNoise;
  uniform vec3 uEye; // model axes, thousands of light-years
  uniform mat3 uTurn; // camera to model axes
  uniform vec2 uSpread;
  uniform float uBrightness, uExposure;
  const int STEPS = ${steps};
  const float HALF = 2.4; // half the thickness of the slab
  const float REACH = 58.0;
  void main() {
    vec3 ray = normalize(uTurn * vec3((vUv * 2.0 - 1.0) * uSpread, -1.0));
    vec3 c = vec3(0.0), clear = vec3(1.0);
    float rz = abs(ray.z) < 1e-5 ? 1e-5 : ray.z;
    float a = (-HALF - uEye.z) / rz, b = (HALF - uEye.z) / rz;
    float start = max(min(a, b), 0.0), end = max(a, b);
    // No farther than the round edge of the disk.
    float along = -dot(uEye.xy, ray.xy) / max(dot(ray.xy, ray.xy), 1e-9);
    float miss = length(uEye.xy + ray.xy * along);
    float half_ = miss < REACH ? sqrt((REACH - miss) * (REACH + miss)) / max(length(ray.xy), 1e-4) : -1.0;
    start = max(start, along - half_);
    end = half_ < 0.0 ? -1.0 : min(end, along + half_);
    // The bulge: a round glow of old stars, added up in one go where the ray passes nearest the center.
    const vec3 SQUASH = vec3(1.0, 1.0, 1.7);
    vec3 o = uEye * SQUASH, d = ray * SQUASH;
    float nearest = max(-dot(o, d) / dot(d, d), 0.0);
    vec3 bulge = exp(-pow(length(o + d * nearest) / 2.6, 1.25)) * vec3(1.0, 0.78, 0.52) * 0.85;
    bool added = false;
    if (end > start) {
      float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float before = 0.0, span = end - start;
      // Steps grow with distance, so what is near keeps its shape.
      float close = clamp(3.0 / span, 0.02, 1.0);
      for (int i = 0; i < STEPS; i++) {
        float next = (float(i) + 1.0) / float(STEPS);
        next *= mix(next, 1.0, close);
        float t = start + span * mix(before, next, shake);
        float stride = span * (next - before);
        before = next;
        if (!added && t > nearest) { c += clear * bulge; added = true; }
        vec3 p = uEye + ray * t;
        float r = length(p.xy);
        if (r > REACH) continue;
        vec4 m = textureLod(uMap, p.xy / ${WIDTH.toFixed(1)} + 0.5, clamp(log2(max(t, 0.1) / 90.0) + 0.6, 0.0, 6.0));
        float high = abs(p.z);
        vec3 light = m.r * exp(-high / 0.34) * mix(vec3(1.0, 0.74, 0.48), vec3(0.95, 0.80, 0.68), smoothstep(4.0, 22.0, r)) * 0.36;
        light += m.r * exp(-high / 1.1) * vec3(0.80, 0.90, 1.0) * 0.09; // the thick disk
        light += m.g * exp(-high / 0.16) * vec3(0.40, 0.62, 1.0) * 0.8;
        light += m.b * exp(-high / 0.13) * vec3(1.0, 0.28, 0.42) * 0.8;
        // Near the ship the map is too coarse, so dust breaks up into clouds of its own.
        vec4 puff = textureLod(uNoise, p * vec3(0.31, 0.31, 0.9), clamp(log2(max(t, 0.1) * 0.35), 0.0, 5.0));
        vec4 wisp = textureLod(uNoise, p * vec3(1.3, 1.3, 2.6) + 0.37, clamp(log2(max(t, 0.1) * 1.4), 0.0, 5.0));
        float torn = smoothstep(0.36, 0.72, puff.b * 0.55 + puff.a * 0.2 + wisp.a * 0.25);
        float dust = m.a * 2.0 * exp(-pow(high / 0.17, 2.0)) * 1.3 * mix(1.0, 2.1 * torn, smoothstep(14.0, 5.0, t));
        vec3 left = exp(-dust * stride * vec3(0.72, 1.0, 1.4)); // dust reddens what it hides
        c += clear * light * stride * mix(vec3(1.0), left, 0.5);
        clear *= left;
      }
    }
    if (!added) c += clear * bulge;
    // The eye adapts: dim from inside, bright from outside, and never quite white.
    c *= uExposure;
    c = c / (1.0 + max(c.r, max(c.g, c.b)) * 0.55);
    outColor = vec4(c * uBrightness, 1.0);
  }`;

const OVER = `${HEADER}
  uniform sampler2D image;
  void main() {
    vec2 t = 0.75 / vec2(textureSize(image, 0));
    outColor = 0.25 * (texture(image, vUv + t) + texture(image, vUv - t) + texture(image, vUv + vec2(t.x, -t.y)) + texture(image, vUv + vec2(-t.x, t.y)));
  }`;

export function createVolume({ view, settings }, noise) {
  const { renderer } = view;
  const { map: mapSize, scale, steps } = LEVELS[getQuality(settings).textureSize] ?? LEVELS[2048];
  const makeMaterial = (fragmentShader, uniforms, extra) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader, uniforms, ...extra,
  });
  const map = new THREE.WebGLRenderTarget(mapSize, mapSize, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  map.texture.mipmapsAutoUpdate = false;
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const paint = makeMaterial(PAINT, { uNoise: { value: noise.texture } });
  const walk = makeMaterial(march(steps), {
    uMap: { value: map.texture }, uNoise: { value: noise.texture }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() },
    uSpread: { value: new THREE.Vector2() }, uBrightness: { value: 0 }, uExposure: { value: 1 },
  });
  const over = makeMaterial(OVER, { image: { value: target.texture } }, { transparent: true, blending: THREE.AdditiveBlending });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, paint);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  const overlay = new THREE.Mesh(geometry, over);
  overlay.frustumCulled = false;
  overlay.renderOrder = 0.5; // over Gaia's map, behind the stars
  overlay.visible = false;
  // Columns are the model axes, so the transpose turns the app's axes into them.
  const toModelAxes = new THREE.Matrix3().set(...MODEL_AXES.flatMap(({ x, y, z }) => [x, y, z]));

  let painted = 0;
  function drawInto(output, material) {
    triangle.material = material;
    renderer.setRenderTarget(output);
    renderer.render(scene, camera);
  }

  return {
    overlay,
    get ready() { return painted >= STRIPS; },
    async compile() {
      triangle.material = paint;
      await compile(renderer, scene, camera, map);
      triangle.material = walk;
      await compile(renderer, scene, camera, target);
    },
    /** Paint one more strip of the map. Call once a frame until `ready`. */
    step() {
      if (painted >= STRIPS || !noise.ready) return;
      const before = renderer.getRenderTarget();
      const high = mapSize / STRIPS;
      map.scissorTest = true;
      map.scissor.set(0, painted * high, mapSize, high);
      painted += 1;
      map.texture.mipmapsAutoUpdate = painted === STRIPS;
      drawInto(map, paint);
      renderer.setRenderTarget(before);
    },
    /** @param share 0 to 1, how much of the galaxy's light is this model's */
    update({ share, brightness }) {
      overlay.visible = this.ready && share > 0;
      if (!overlay.visible) return;
      const { width, height, pixelRatio } = view.size;
      target.setSize(Math.ceil(width * pixelRatio * scale), Math.ceil(height * pixelRatio * scale));
      const [x, y, z] = toModel(view.cameraPosition());
      const { uEye, uTurn, uSpread, uBrightness, uExposure } = walk.uniforms;
      uEye.value.set(x, y, z).divideScalar(1000);
      const { orientation, fov } = view.camera;
      const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(orientation.x, orientation.y, orientation.z, orientation.w));
      uTurn.value.setFromMatrix4(turn).premultiply(toModelAxes);
      const high = Math.tan((fov * Math.PI) / 360);
      uSpread.value.set((high * width) / height, high);
      // Like an eye, darker where stars crowd around the ship. Outside, the whole can shine.
      const outside = THREE.MathUtils.smoothstep(Math.max(Math.abs(z) / 1000, Math.hypot(x, y) / 1000 - 45), 1, 14);
      uExposure.value = THREE.MathUtils.lerp(0.7 / Math.max(1, crowding(Math.hypot(x, y, z))), 0.5, Math.min(1, outside * 2.5));
      uBrightness.value = share * brightness * (1 + 0.5 * outside);
      const before = renderer.getRenderTarget();
      drawInto(target, walk);
      renderer.setRenderTarget(before);
    },
    dispose() {
      for (const item of [map, target, paint, walk, over, geometry]) item.dispose();
    },
  };
}

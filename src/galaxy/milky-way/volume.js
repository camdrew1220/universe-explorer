// The Milky Way in 3D: its light and dust, added up along every line of sight. Modeled.
//
// A map of the disk seen from above is painted once. Each frame, rays walk through the thin
// slab that the map fills. Several frames together make it sharp (engine/refine.js), and the
// result is laid behind the stars. Nothing is drawn, and nothing is made, until the ship sets off from home.

import * as THREE from 'three';
import { compile } from '../../engine/compile.js';
import { blockRect } from '../../engine/block-rect.js';
import { getQuality } from '../../engine/quality.js';
import { SHOW, createRefiner, showUniforms, showVertex } from '../../engine/refine.js';
import { MODEL_AXES, SHAPE, crowding, toModel } from './model.js';
import { MAP_WIDTH, PAINT } from './paint.js';

const LEVELS = {
  // `rays` is how many lines of sight are followed each frame, and half as many while the ship moves among nebulae.
  1024: { map: 1024, rays: 0.15e6, steps: 34 },
  2048: { map: 2048, rays: 0.4e6, steps: 48 },
  4096: { map: 4096, rays: 0.8e6, steps: 64 },
};
const BLOCK = { min: [-60, -60, -16], size: [120, 120, 32] }; // what can be seen of it, in thousands of light-years
const SPOT_PX = [6, 14]; // radius on screen between which it turns into one more galaxy of the field (src/universe/)
const RADIUS_KLY = 52;
const STRIPS = 8; // the map is painted over this many frames

const VERTEX = `
  in vec3 position;
  out vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const HEADER = `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  out vec4 outColor;`;

const march = (steps) => `${HEADER.replace('out vec4', 'layout(location = 0) out vec4')}
  layout(location = 1) out vec4 outDepth;
  uniform sampler2D uMap;
  uniform sampler3D uNoise;
  uniform vec3 uEye; // model axes, thousands of light-years
  uniform mat3 uTurn; // camera to model axes
  uniform vec2 uSpread;
  uniform vec4 uRect; // the part of the screen that is drawn, -1 to 1
  uniform float uJitter, uExposure, uPixel, uFloor, uInside;
  const int STEPS = ${steps};
  const float HALF = 2.4; // half the thickness of the slab
  const float REACH = 58.0;

  // The bulge and halo are balls of old stars whose light along a ray has an exact sum
  // (Plummer's law), from the ray's start to any point t.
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
  float allTo(float t, Ball a, Ball b) { return upTo(a, t) * 0.44 + upTo(b, t) * 1.5; }

  // Clouds a few hundred light-years across, with finer ones inside. "blur" is the size, in
  // thousands of light-years, below which detail would only flicker. "drift" says how far a cloud
  // here has wandered from its place on the map. It changes with height, because a map seen from
  // above would otherwise stand up in every cloud as a curtain of streaks.
  vec4 clouds(vec3 p, float t, float stride, out vec2 drift) {
    float blur = max(stride * 0.11, t * 0.0008); // or the steps would show as a weave
    const mat3 LEAN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
    vec4 wide = textureLod(uNoise, p * 0.36, max(log2(blur * 23.0), 0.0));
    vec4 fine = textureLod(uNoise, LEAN * p * 1.37 + wide.rgb * 0.12, max(log2(blur * 88.0), 0.0));
    float n = wide.b * 0.58 + fine.b * 0.42;
    drift = (wide.rb - 0.5) * 0.7 + (fine.rb - 0.5) * 0.46;
    if (t < 7.0) { // wisps in the nearest clouds
      vec4 wisp = textureLod(uNoise, p * LEAN * 5.3 + fine.rgb * 0.22, max(log2(max(stride * 0.08, t * 0.0010) * 340.0), 0.0));
      n += ((wisp.b - 0.5) * 0.36 + (wisp.a - 0.76) * 0.20) * smoothstep(7.0, 2.5, t);
      drift += (wisp.rb - 0.5) * 0.14 * smoothstep(7.0, 2.5, t);
      if (t < 2.6) { // and threads in those beside the ship
        vec4 thread = textureLod(uNoise, LEAN * p.zxy * 17.0 + wisp.rgb * 0.25, max(log2(max(stride * 0.06, t * 0.0010) * 1090.0), 0.0));
        n += ((thread.b - 0.5) * 0.26 + (thread.a - 0.76) * 0.16) * smoothstep(2.6, 0.9, t);
      }
    }
    return vec4(n, wide.r, fine.a, fine.r);
  }

  void main() {
    vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
    vec3 c = vec3(0.0), clear = vec3(1.0);
    float sumT = 0.0, sumW = 1e-6;
    float rz = abs(ray.z) < 1e-5 ? 1e-5 : ray.z;
    float a = (-HALF - uEye.z) / rz, b = (HALF - uEye.z) / rz;
    float start = max(min(a, b), 0.0), end = max(a, b);
    // No farther than the round edge of the disk.
    float flatness = max(dot(ray.xy, ray.xy), 1e-9);
    float along = -dot(uEye.xy, ray.xy) / flatness;
    float miss = length(uEye.xy + ray.xy * along);
    float half_ = miss < REACH ? sqrt((REACH - miss) * (REACH + miss)) / sqrt(flatness) : -1.0;
    start = max(start, along - half_);
    end = half_ < 0.0 ? -1.0 : min(end, along + half_);

    const float LIE = ${((SHAPE.barDegrees * Math.PI) / 180).toFixed(4)};
    const mat3 BAR = mat3(cos(LIE), -sin(LIE), 0.0, sin(LIE), cos(LIE), 0.0, 0.0, 0.0, 1.0);
    vec3 o = BAR * uEye, d = BAR * ray;
    const vec3 LONG = vec3(0.62, 1.0, 1.25);
    Ball bulge = ball(o * LONG, d * LONG, 2.5), core = ball(o * vec3(0.8, 1.0, 1.3), d * vec3(0.8, 1.0, 1.3), 0.55);
    Ball halo = ball(uEye, ray, 13.0);
    const vec3 OLD = vec3(1.0, 0.74, 0.45);
    float summed = allTo(0.0, bulge, core);
    c += vec3(0.95, 0.80, 0.66) * (upTo(halo, 1e7) - upTo(halo, 0.0)) * 0.0011;
    if (end > start) {
      float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588238 * uJitter, vec2(0.06711056, 0.00583715))));
      float span = end - start;
      // Steps grow with distance, so what is near keeps its shape. On rays that cross the
      // disk steeply they crowd around its middle instead, where all the dust is.
      float grow = max(log(1.0 + span / (start + 0.12)), 0.01), whole = exp(grow) - 1.0;
      float steep = smoothstep(0.10, 0.35, abs(ray.z));
      float middle = clamp((-uEye.z / rz - start) / span, 0.0, 1.0);
      float before = 0.0;
      int steps = int(mix(float(STEPS), float(STEPS) * 0.45, steep));
      for (int i = 0; i < steps; i++) {
        float x = (float(i) + 1.0) / float(steps);
        float u = x - middle;
        float side = u > 0.0 ? 1.0 - middle : middle;
        float crowd = side > 0.0 ? middle + u * mix(0.12, 1.0, pow(abs(u) / side, 1.6)) : x;
        float next = mix((exp(grow * x) - 1.0) / whole, crowd, steep);
        float t = start + span * mix(before, next, 0.5);
        t += (shake - 0.5) * span * (next - before);
        float stride = span * (next - before);
        float after = start + span * next;
        before = next;
        vec3 p = uEye + ray * t;
        float r = length(p.xy);
        float high = abs(p.z);
        float rough = max(log2(max(t, 0.01) * uPixel), 0.0);
        // The map has nothing finer than about 100 light-years. Closer than that shows, add to it.
        float close2 = smoothstep(34.0, 9.0, t);
        vec4 n = vec4(0.5);
        vec2 drift = vec2(0.0);
        if (high < 1.3) n = clouds(p, t, stride, drift);
        vec4 m = textureLod(uMap, (p.xy + drift * smoothstep(70.0, 40.0, t)) / ${MAP_WIDTH.toFixed(1)} + 0.5, rough);
        m *= m;
        float torn = smoothstep(mix(0.40, 0.43, close2), mix(0.62, 0.59, close2), n.r);
        vec3 light = m.r * (exp(-high / 0.40) * mix(vec3(1.0, 0.68, 0.38), vec3(1.0, 0.77, 0.58), smoothstep(6.0, 24.0, r)) * mix(0.21, 0.27, uInside)
          + exp(-high / 1.1) * vec3(1.0, 0.80, 0.62) * 0.05); // and the thick disk
        light += m.g * exp(-high / 0.15) * mix(vec3(0.29, 0.52, 1.0), vec3(0.42, 0.62, 1.0), smoothstep(0.15, 0.6, m.g)) * mix(0.9 + 4.0 * m.g, 1.6, uInside) * mix(1.0, 0.30 + 1.35 * torn * (0.55 + 0.6 * n.a), close2) * mix(1.0, 0.55 * smoothstep(0.2, 6.0, t), uInside);
        light += m.b * exp(-high / 0.11) * mix(vec3(1.0, 0.33, 0.54) * 6.0, vec3(1.0, 0.20, 0.30) * 1.35, uInside) * mix(1.0, 2.0 * torn * n.a, close2);
        light *= mix(1.0, smoothstep(-0.2, 1.4, t), uInside); // so near, stars show one by one
        // Dust lies in a thin sheet with chimneys and holes.
        float tall = 0.06 + 0.24 * smoothstep(0.36, 0.72, n.g);
        float dust = m.a * 2.0 * exp(-pow(high / tall, 1.5)) * mix(7.0, 4.2, uInside) * mix(1.0, 0.06 + 2.6 * torn * torn * (0.5 + n.b * 0.7), close2 * 0.85 + 0.15);
        vec3 left = exp(-dust * stride * mix(vec3(0.68, 1.0, 1.40), vec3(0.84, 1.0, 1.17), uInside)); // dust reddens what it hides
        float sum = allTo(after, bulge, core);
        vec3 add = clear * (light * stride + OLD * (sum - summed)) * mix(vec3(1.0), left, 0.5);
        c += add;
        float w = dot(add, vec3(1.0)) + 0.02 * dot(clear, 1.0 - left);
        sumT += w * t;
        sumW += w;
        c += clear * (1.0 - left) * m.g * vec3(0.10, 0.12, 0.17); // starlight caught by the dust
        summed = sum;
        clear *= left;
      }
    }
    c += clear * OLD * (allTo(1e7, bulge, core) - summed);
    // The eye adapts: dim from inside, bright from outside, and never quite white.
    c *= uExposure;
    float bright = max(dot(c, vec3(0.3, 0.5, 0.2)), 1e-6);
    c *= bright / (bright + uFloor);
    c = c / (1.0 + max(c.r, max(c.g, c.b)) * 0.45);
    outColor = vec4(c, 1.0);
    outDepth = vec4(sumW > 1e-5 ? sumT / sumW : 50.0);
  }`;

const OVER = `${HEADER}
  uniform float uBrightness;
  ${SHOW}
  void main() { outColor = vec4(picture(vUv).rgb * uBrightness, 1.0); }`;
const FACE_LOOKS = 5; // frames added up for a picture that is drawn once

export function createVolume({ view, settings }, noise) {
  const { renderer } = view;
  const { map: mapSize, rays, steps } = LEVELS[getQuality(settings).textureSize] ?? LEVELS[2048];
  const makeMaterial = (fragmentShader, uniforms, extra) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader, uniforms, ...extra,
  });
  const map = new THREE.WebGLRenderTarget(mapSize, mapSize, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  map.texture.mipmapsAutoUpdate = false;
  const refiner = createRefiner(renderer);
  let side = null; // for pictures of other directions, while the black hole asks for them
  const paint = makeMaterial(PAINT, {});
  const walk = makeMaterial(march(steps), {
    uMap: { value: map.texture }, uNoise: { value: noise.texture }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() },
    uSpread: { value: new THREE.Vector2() }, uRect: { value: new THREE.Vector4() }, uJitter: { value: 0 }, uExposure: { value: 1 }, uPixel: { value: 1 }, uFloor: { value: 0 }, uInside: { value: 1 },
  });
  const over = makeMaterial(OVER, { ...showUniforms(), uBrightness: { value: 0 } }, { vertexShader: showVertex, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, paint);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  const quad = new THREE.BufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const overlay = new THREE.Mesh(quad, over);
  overlay.frustumCulled = false;
  overlay.renderOrder = 0.5; // over Gaia's map, behind the stars
  overlay.visible = false;
  // Columns are the model axes, so the transpose turns the app's axes into them.
  const toModelAxes = new THREE.Matrix3().set(...MODEL_AXES.flatMap(({ x, y, z }) => [x, y, z]));

  let exposure = 0;
  let spot = 0;
  const rect = new THREE.Vector4();
  let painted = 0;
  function drawInto(output, material) {
    triangle.material = material;
    renderer.setRenderTarget(output);
    renderer.render(scene, camera);
  }

  return {
    overlay,
    /** The disk from above, as square roots: old stars, young stars, glowing gas, dust. */
    map: map.texture,
    target: map,
    /** Brightness for single things drawn in front of the glow. */
    get exposure() { return exposure; },
    /** How much of it is drawn as a galaxy of the field instead, because it is so small. */
    get spotShare() { return spot; },
    get ready() { return painted >= STRIPS; },
    async compile() {
      triangle.material = paint;
      await compile(renderer, scene, camera, map);
      await refiner.prepare(ctx.work, walk);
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
    /**
     * @param share 0 to 1, how much of the galaxy's light is this model's
     * @param crowded true if something else needs the graphics card as much
     * @param once draw a finished picture now, for another direction than the ship's
     */
    update({ share, brightness, crowded = false, once = false }) {
      const { width, height, pixelRatio } = view.size;
      const [x, y, z] = toModel(view.cameraPosition());
      const px = (RADIUS_KLY * 1000 * view.focalPx()) / Math.max(Math.hypot(x, y, z), 1);
      const whole = once ? 1 : THREE.MathUtils.smoothstep(px, ...SPOT_PX);
      spot = 1 - whole;
      overlay.visible = this.ready && share * whole > 0;
      if (!once) {
        side?.dispose();
        side = null;
      }
      if (!overlay.visible) {
        refiner.skip();
        return;
      }
      const outside = THREE.MathUtils.smoothstep(Math.max(Math.abs(z) / 1000, Math.hypot(x, y) / 1000 - 45), 1, 14);
      const { uEye, uTurn, uSpread, uExposure, uPixel, uFloor, uInside } = walk.uniforms;
      uEye.value.set(x, y, z).divideScalar(1000);
      const { orientation, fov } = view.camera;
      const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(orientation.x, orientation.y, orientation.z, orientation.w));
      uTurn.value.setFromMatrix4(turn).premultiply(toModelAxes);
      const high = Math.tan((fov * Math.PI) / 360);
      uSpread.value.set((high * width) / height, high);
      uPixel.value = ((2 * high) / (height * pixelRatio)) * (mapSize / MAP_WIDTH); // map pixels per drawn pixel, a thousand light-years away
      // Like an eye, darker where stars crowd around the ship. Outside, the whole can shine.
      const heart = 0.14 + 0.86 * THREE.MathUtils.smoothstep(Math.hypot(x, y, z * 1.5), 0, 9000); // the middle is far more crowded still
      const above = THREE.MathUtils.smoothstep(Math.abs(z) / 1000, 8, 40);
      uExposure.value = THREE.MathUtils.lerp((2.6 * heart) / Math.max(1, crowding(Math.hypot(x, y, z))), 1.05 + 0.9 * above, Math.min(1, outside * 2.5));
      uInside.value = 1 - outside;
      uFloor.value = 0.06 * (1 - outside); // from inside, the sky far from the band stays dark
      over.uniforms.uBrightness.value = share * whole * brightness * (1 + 0.6 * outside);
      exposure = over.uniforms.uBrightness.value * (0.35 + 0.65 * outside);
      const part = blockRect({ eye: uEye.value.toArray(), turn: uTurn.value.elements, spread: uSpread.value.toArray(), ...BLOCK });
      if (!part && !once) {
        overlay.visible = false;
        refiner.skip();
        return;
      }
      const job = {
        material: walk, screen: [Math.floor(width * pixelRatio), Math.floor(height * pixelRatio)], rect: rect.set(...(once ? [-1, -1, 1, 1] : part)),
        budget: rays * (crowded ? 0.5 : 1), atRest: rays, eye: uEye.value, turn: uTurn.value, spread: uSpread.value, near: 0.05, show: over.uniforms,
      };
      if (!once) {
        refiner.draw(job);
        return;
      }
      side ??= createRefiner(renderer);
      side.skip();
      for (let i = 0; i < FACE_LOOKS; i++) side.draw({ ...job, parts: 1 });
    },
    dispose() {
      for (const item of [map, refiner, paint, walk, over, geometry, quad]) item.dispose();
      side?.dispose();
    },
  };
}

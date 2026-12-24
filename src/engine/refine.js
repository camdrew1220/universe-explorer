// Makes slow pictures sharp: nebulae, the black hole's disk and the 3D Milky Way.
//
// Following a ray through a cloud takes hundreds of steps, far too many to do for every pixel
// in every frame. So each frame follows fewer rays, aimed at a different spot inside each
// large pixel every time, and adds what they find to a picture kept at the screen's full
// sharpness. While the ship moves, the kept picture is moved along with it, by how far away
// its light came from. While it stands still, every pixel collects rays of its own until it is
// as sharp as if all of them had been followed at once: the middle of the screen first, then the
// parts around it (refine-plan.js). Then the work stops until something moves.
//
// A material drawn this way writes its color (and in alpha how much shows through) to output
// 0, and the distance its light came from to the red of output 1. It has these uniforms, which
// are set here: `uRect`, the part of the screen it covers (-1 to 1), and `uJitter`, a frame
// count for shuffling its steps. Shuffle by moving the pattern sideways (`gl_FragCoord.xy + 5.588238 *
// uJitter`): a pattern that stays in place lines up with where the rays look, and shows as a weave.

import * as THREE from 'three';
import { compile } from './compile.js';
import { createSharpening, createStillness, shiftAt, smallSize, wholePixels } from './refine-plan.js';

const FREE_AFTER = 120; // frames out of sight before its memory is let go
const GROW = [0.25, 0.5, 0.75, 1]; // sizes the kept pictures come in, as shares of the screen

const VERTEX = `
  in vec3 position;
  out vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const SETTLE = `
  precision highp float;
  in vec2 vUv;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 outCount; // how much each pixel has collected
  uniform sampler2D image, depth, history, count;
  uniform vec3 uMoved; // since the last frame
  uniform mat3 uTurn, uLastTurn;
  uniform vec2 uSpread, uLastSpread;
  uniform vec4 uRect, uLastRect;
  uniform vec2 uSmall, uFull, uKept, uShift; // sizes in pixels: this frame's rays, the picture, the picture before
  uniform vec4 uPart; // the part of the picture that this frame's rays cover, in pixels: left, bottom, width, height
  uniform float uFresh, uStill, uMost;

  // The picture before, through a curve that keeps its crispness (Catmull and Rom's).
  vec4 before(vec2 uv) {
    vec2 size = vec2(textureSize(history, 0)), at = uv * uKept, middle = floor(at - 0.5) + 0.5, f = at - middle;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
    vec2 w12 = w1 + w2, a = middle - 1.0, b = middle + w2 / w12, c = middle + 2.0, last = uKept - 0.5;
    a = clamp(a, vec2(0.5), last) / size; b = clamp(b, vec2(0.5), last) / size; c = clamp(c, vec2(0.5), last) / size;
    vec4 sum = textureLod(history, vec2(b.x, a.y), 0.0) * w12.x * w0.y + textureLod(history, vec2(a.x, b.y), 0.0) * w0.x * w12.y
      + textureLod(history, b, 0.0) * w12.x * w12.y + textureLod(history, vec2(c.x, b.y), 0.0) * w3.x * w12.y + textureLod(history, vec2(b.x, c.y), 0.0) * w12.x * w3.y;
    return max(sum / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0);
  }

  void main() {
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    vec2 inPart = (gl_FragCoord.xy - uPart.xy) / uPart.zw;
    if (min(inPart.x, inPart.y) < 0.0 || max(inPart.x, inPart.y) > 1.0) {
      outColor = texelFetch(history, pixel, 0);
      outCount = texelFetch(count, pixel, 0);
      return;
    }
    // This frame's rays around this pixel, near ones counting far more.
    vec2 at = inPart * uSmall - uShift, own = floor(at), off = own + 0.5 - at, zoom = uPart.zw / uSmall;
    ivec2 last = ivec2(uSmall) - 1;
    vec4 sharp = vec4(0.0), soft = vec4(0.0), mean = vec4(0.0), square = vec4(0.0);
    float sharps = 0.0, softs = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec4 c = texelFetch(image, clamp(ivec2(own) + ivec2(x, y), ivec2(0), last), 0);
      vec2 d = off + vec2(x, y);
      float near = exp(-2.0 * dot(d * zoom, d * zoom)), wide = exp(-1.6 * dot(d, d));
      sharp += c * near; sharps += near;
      soft += c * wide; softs += wide;
      mean += c; square += c * c;
    }
    const float HINT = 0.03; // what a guess from rays farther off is worth
    vec4 now = (sharp + soft / softs * HINT) / (sharps + HINT);
    float weight = sharps + HINT;

    vec2 uv = vUv;
    float kept = 1.0 - uFresh, moved = 0.0;
    if (uStill < 0.5) {
      vec2 pick = clamp(at, vec2(0.5), uSmall - 0.5) / vec2(textureSize(depth, 0));
      vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
      vec3 back = (uMoved + ray * textureLod(depth, pick, 0.0).r) * uLastTurn;
      vec2 ndc = -back.xy / back.z / uLastSpread;
      uv = (ndc - uLastRect.xy) / (uLastRect.zw - uLastRect.xy);
      kept *= step(0.0, min(uv.x, uv.y)) * step(max(uv.x, uv.y), 1.0) * step(back.z, 0.0);
      moved = length((ndc - mix(uRect.xy, uRect.zw, vUv)) / (uRect.zw - uRect.xy) * uFull);
    }
    if (kept < 0.5) { outColor = now; outCount = vec4(weight); return; }
    vec4 old = uStill > 0.5 ? texelFetch(history, pixel, 0) : before(uv);
    float have = textureLod(count, clamp(uv * uKept, vec2(0.5), uKept - 0.5) / vec2(textureSize(count, 0)), 0.0).r;
    if (uStill < 0.5) {
      // Moved: nothing may linger that this frame's rays do not agree with.
      mean /= 9.0;
      vec4 room = sqrt(max(square / 9.0 - mean * mean, 0.0)) * mix(1.3, 5.0, exp(-moved * 6.0)) + 0.004 * mean + 1e-5;
      old = clamp(old, min(mean - room, now), max(mean + room, now));
      have = min(have, clamp(1.2 / max(moved, 0.01), 2.2, uMost));
    }
    have = min(have, uMost);
    outColor = mix(old, now, weight / (have + weight));
    outCount = vec4(have + weight);
  }`;

/** Lays the kept picture over the screen. `recipe` is GLSL that turns `vec4 c` into the color to draw. */
export const showVertex = `
  in vec3 position;
  out vec2 vUv;
  uniform vec4 uRect;
  void main() { vUv = position.xy; gl_Position = vec4(mix(uRect.xy, uRect.zw, position.xy), 0.0, 1.0); }`;
export const SHOW = `
  uniform sampler2D image;
  uniform vec2 uUsed; // the part of the texture that holds the picture, in pixels
  vec4 picture(vec2 uv) { return textureLod(image, clamp(uv * uUsed, vec2(0.5), uUsed - 0.5) / vec2(textureSize(image, 0)), 0.0); }`;
export const showUniforms = () => ({ image: { value: null }, uUsed: { value: new THREE.Vector2(1, 1) }, uRect: { value: new THREE.Vector4(-1, -1, 1, 1) } });

/**
 * `rays`: the share of the usual rays to follow. Fewer take longer to become sharp, and are just
 * as sharp then. `haste` and `patience` are the same again, but only while the camera moves, and
 * only while it stands still (refine-plan.js).
 */
export const tuning = { rays: 1, haste: 1, patience: 1 };

/** Every live one, for ?bench. */
const all = new Set();
/**
 * What was drawn last, for each picture on screen: `{ rays, pixels, still, sharp, finished }`.
 * `sharp` is when it looks finished, and `finished` when it is.
 */
export const refinerReport = () => [...all].filter(({ seen }) => seen).map(({ report }) => ({ ...report }));
/** Is a picture on screen being drawn while the camera moves? */
export const isRefiningMotion = () => [...all].some(({ seen, report }) => seen && !report.still);
/** Is a picture on screen still becoming sharp, with the camera at rest? */
export const isSharpening = () => [...all].some(({ seen, report }) => seen && report.still && !report.finished);

/**
 * @param most how much a pixel may collect while the camera stands still; fewer lets a picture that changes keep up
 * @param rest once finished, draw a part only in one frame of this many; 0 stops until the camera moves
 */
export function createRefiner(renderer, { most = 64, rest = 0 } = {}) {
  const half = { type: THREE.HalfFloatType, depthBuffer: false };
  const makeKept = () => {
    const target = new THREE.WebGLRenderTarget(1, 1, { ...half, count: 2 });
    target.textures[1].format = THREE.RedFormat;
    return target;
  };
  const rays = new THREE.WebGLRenderTarget(1, 1, { ...half, count: 2 });
  rays.textures[1].format = THREE.RedFormat;
  const pictures = [makeKept(), makeKept()];
  const settle = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: SETTLE,
    uniforms: {
      image: { value: rays.textures[0] }, depth: { value: rays.textures[1] }, history: { value: null }, count: { value: null },
      uMoved: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() }, uLastTurn: { value: new THREE.Matrix3() },
      uSpread: { value: new THREE.Vector2(1, 1) }, uLastSpread: { value: new THREE.Vector2(1, 1) },
      uRect: { value: new THREE.Vector4() }, uLastRect: { value: new THREE.Vector4() },
      uSmall: { value: new THREE.Vector2() }, uFull: { value: new THREE.Vector2() }, uKept: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uPart: { value: new THREE.Vector4() },
      uFresh: { value: 1 }, uStill: { value: 0 }, uMost: { value: most },
    },
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, settle);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  const stillness = createStillness();
  const sharpening = createSharpening();
  const lastEye = new THREE.Vector3();
  const self = { seen: false, report: { rays: 0, pixels: 0, still: false, sharp: false, finished: false } };
  all.add(self);

  let turns = 0; // frames drawn on the move
  let idle = 0; // frames since it was finished
  let fresh = true;
  let unseen = 0;
  let current = pictures[0];

  function pass(material, target, width, height) {
    triangle.material = material;
    target.viewport.set(0, 0, width, height);
    target.scissor.set(0, 0, width, height);
    renderer.setRenderTarget(target);
    renderer.clear(true, false, false); // so the graphics card need not fetch what is about to be covered
    renderer.render(scene, camera);
  }
  /** Room for a picture this big, without making a new one for every small change. */
  function fit(target, width, height, screenWidth, screenHeight) {
    const step = (size, screen) => Math.ceil(screen * GROW.find((share) => size <= Math.ceil(screen * share)));
    const tooSmall = target.width < width || target.height < height;
    const tooBig = target.width * target.height > 6 * step(width, screenWidth) * step(height, screenHeight);
    if (tooSmall || tooBig) target.setSize(step(width, screenWidth), step(height, screenHeight));
  }

  return {
    /**
     * Gets the shaders ready, and draws one pixel with each. A graphics card finishes preparing a
     * shader the first time it draws with it, which for a cloud can take longer than a frame.
     */
    async prepare(work, material) {
      triangle.material = material;
      await compile(renderer, scene, camera, rays);
      triangle.material = settle;
      await compile(renderer, scene, camera, pictures[0]);
      await work.add('shader', (function* () {
        if (!all.has(self)) return;
        const before = renderer.getRenderTarget();
        settle.uniforms.history.value = pictures[1].textures[0];
        settle.uniforms.count.value = pictures[1].textures[1];
        pass(material, rays, 1, 1);
        pass(settle, pictures[0], 1, 1);
        renderer.setRenderTarget(before);
        yield Infinity; // nothing else in this frame
      })());
    },
    /**
     * Draws one frame.
     * @param material see the top of this file
     * @param screen `[width, height]` of the whole screen in pixels
     * @param rect the part of it to draw, a Vector4 from -1 to 1. It is grown to whole pixels.
     * @param budget how many rays to follow at most
     * @param eye, turn, spread the camera: its place, its axes and the tangents of half its view, in the material's own units
     * @param near distance in those units of the nearest thing worth seeing
     * @param changed true if the picture changed for another reason than the camera, so that it has to settle again
     * @param atRest the budget while the camera stands still, if it is another one
     * @param parts how many parts may be drawn in one frame while the camera stands still
     * @param show uniforms from `showUniforms`, which are pointed at the result
     */
    draw({ material, screen: [screenWidth, screenHeight], rect, budget, eye, turn, spread, near, changed = false, atRest = budget, parts = 4, show }) {
      unseen = 0;
      self.seen = true;
      const [left, bottom, width, height] = wholePixels(rect.toArray(), screenWidth, screenHeight);
      rect.set((left / screenWidth) * 2 - 1, (bottom / screenHeight) * 2 - 1, ((left + width) / screenWidth) * 2 - 1, ((bottom + height) / screenHeight) * 2 - 1);
      const u = settle.uniforms;
      const sameRect = u.uLastRect.value.equals(rect) && u.uKept.value.x === width && u.uKept.value.y === height;
      const still = stillness.add({ eye: eye.toArray(), turn: turn.elements, spread: spread.toArray(), height: screenHeight }, near) && sameRect && !fresh && !changed;
      if (!still && stillness.frames > 0) stillness.reset();
      const { finished } = sharpening;
      idle = still && finished ? idle + 1 : 0;
      if (idle && !(rest && idle % rest === 0)) {
        self.report.rays = 0;
        return;
      }
      const usual = budget * tuning.rays;
      let jobs;
      if (still) {
        jobs = sharpening.next(idle ? usual : atRest * tuning.rays * tuning.patience, idle ? 1 : parts);
      } else {
        sharpening.start(width, height, atRest * tuning.rays);
        jobs = [{ rect: [0, 0, width, height], size: smallSize(width, height, usual * tuning.haste), turn: turns }];
        turns += 1;
      }
      Object.assign(self.report, { rays: jobs.reduce((sum, { size: [w, h] }) => sum + w * h, 0), pixels: width * height, still, sharp: still && sharpening.sharp, finished: still && sharpening.finished });

      u.uMoved.value.copy(eye).sub(lastEye);
      u.uTurn.value.copy(turn);
      u.uSpread.value.copy(spread);
      u.uRect.value.copy(rect);
      u.uFull.value.set(width, height);
      u.uFresh.value = fresh ? 1 : 0;
      u.uStill.value = still ? 1 : 0;
      const target = renderer.getRenderTarget();
      for (const { rect: [x, y, across, up], size: [w, h], turn: nth } of jobs) {
        if (rays.width < w || rays.height < h || rays.width * rays.height > 3 * w * h) rays.setSize(Math.ceil(w * 1.1), Math.ceil(h * 1.1));
        const earlier = current;
        const next = pictures[current === pictures[0] ? 1 : 0];
        fit(next, width, height, screenWidth, screenHeight);

        const [dx, dy] = shiftAt(nth);
        const x0 = rect.x + ((rect.z - rect.x) * (x + (dx * across) / w)) / width;
        const y0 = rect.y + ((rect.w - rect.y) * (y + (dy * up) / h)) / height;
        material.uniforms.uRect.value.set(x0, y0, x0 + ((rect.z - rect.x) * across) / width, y0 + ((rect.w - rect.y) * up) / height);
        material.uniforms.uJitter.value = nth % 64;

        u.history.value = earlier.textures[0];
        u.count.value = earlier.textures[1];
        u.uSmall.value.set(w, h);
        u.uShift.value.set(dx, dy);
        u.uPart.value.set(x, y, across, up);
        pass(material, rays, w, h);
        pass(settle, next, width, height);
        current = next;
      }
      renderer.setRenderTarget(target);

      // At rest, movement is measured from the frame that came to rest.
      if (!still) {
        lastEye.copy(eye);
        u.uLastTurn.value.copy(turn);
        u.uLastSpread.value.copy(spread);
      }
      u.uLastRect.value.copy(rect);
      u.uKept.value.set(width, height);
      fresh = false;
      show.image.value = current.textures[0];
      show.uUsed.value.set(width, height);
      show.uRect.value.copy(rect);
    },
    /** Call instead of `draw` while there is nothing to see. After a while the memory is let go. */
    skip() {
      self.seen = false;
      fresh = true;
      stillness.reset();
      sharpening.stop();
      unseen += 1;
      if (unseen === FREE_AFTER) for (const target of [rays, ...pictures]) target.setSize(1, 1);
    },
    dispose() {
      all.delete(self);
      for (const item of [rays, ...pictures, settle, geometry]) item.dispose();
    },
  };
}

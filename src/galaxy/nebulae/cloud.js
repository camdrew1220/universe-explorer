// Draws any nebula or cloudy region: walks along each line of sight through baked dust, gas
// and light (bake.js), at part of the screen's sharpness, and lays the result over the stars.
//
// A recipe describes one cloud, in units and axes of its own:
//   unitLy    light-years in one unit
//   axes      three directions in the app's axes; `skyAxes(place)` gives those of a photograph:
//             x to the right (west), y up (north), z toward Earth
//   block     { min, size, field, rim }: the box that holds it, and GLSL for what fills it (bake.js)
//   core      another such block inside the first, for a part that needs finer detail
//   glsl      GLSL shared by the fields and the drawing
//   maps      { name: url } pictures the GLSL can read as sampler2D
//   dust      how much full dust hides: 1 unit of it dims light by e to this power
//   lights    [{ at, color, power, soft, reach, ionizing, share, within, shafts }]; the first also shapes the relief.
//             `shafts` breaks the light into beams, as clouds farther up would: how many, roughly
//   detail    more or fewer voxels than usual (1)
//   glow      GLSL for `vec3 glow(vec3 p, vec3 gas, vec4 n, float t)`: light from the gas, `t` units away.
//             `lightHere` is the starlight at p, so gas can also show shafts of light, and `strideHere` the step's length
//   dye       optional GLSL for `vec3 dye(vec3 p, vec4 n, float t)`: colors the light from the dust
//   streaks   [x, y, z]: below 1, the fine detail of the dust is drawn out that way
//   look      GLSL constants, all optional; the defaults are in LOOK below
//   stars     [{ at, color, light, size, spikes }]
//   brighten  how bright it is, and `inside` times that when the ship is in the middle of it, as an eye adapts
//             (`atHeart` times that beside whatever is at the exact center, which is far brighter)

import * as THREE from 'three';
import { axesToward } from './sky-axes.js';
import { KM_PER_LIGHT_YEAR, displacementKm } from '../../core/frames.js';
import { add, cross, normalize, scale } from '../../core/vec3.js';
import { compile } from '../../engine/compile.js';
import { HELPERS, TRIANGLE, createBake } from './bake.js';
import { createCloudStars } from './cloud-stars.js';

/** `most` caps the pixels, so a big window does not cost more than the graphics card has time for. */
const LEVELS = {
  low: { scale: 0.42, most: 0.26e6, steps: 72, fine: 1.7 },
  medium: { scale: 0.62, most: 0.42e6, steps: 88, fine: 1.4 },
  high: { scale: 0.75, most: 0.9e6, steps: 160, fine: 0.85 },
};
const FADE = { from: 55, to: 24 }; // radii from the center
const FADE_SECONDS = 1.5;

const LOOK = `
  const float WEAR = 0.62;       // how much fine noise eats into the dust
  const float GRAIN = 0.8;       // how much it breaks up the gas
  const vec3 DUST_DARK = vec3(0.42, 0.20, 0.14), DUST_PALE = vec3(0.92, 0.62, 0.40);
  const float SCATTER = 0.24;    // starlight sent on by dust
  const float FORWARD = 0.35;    // how strongly it keeps its direction
  const float RELIEF = 2.4;      // light and shade on small folds
  const vec3 SKIN = vec3(1.0, 0.55, 0.30); // gas that shines where hard starlight meets the dust
  const vec3 AMBIENT = vec3(0.010, 0.014, 0.022);`;

/** The axes of a photograph taken from Earth: x is west (right), y is north, z points at Earth.
 * `turnDegrees` is the position angle that is up instead of north. */
export function skyAxes(place, turnDegrees = 0) {
  return axesToward(normalize(displacementKm(place.position, { x: 0, y: 0, z: 0, frame: 'solar' })), turnDegrees);
}

/** Axes that stand upright for a level ship: y is ecliptic north, and z points `degrees` around from the March equinox. */
export function levelAxes(degrees) {
  const a = degrees * Math.PI / 180;
  const z = { x: Math.cos(a), y: Math.sin(a), z: 0 };
  return [cross({ x: 0, y: 0, z: 1 }, z), { x: 0, y: 0, z: 1 }, z];
}

/** A place in a photograph as [x, y] in units: offsets in right ascension and declination, in degrees. */
export function onSky(place, unitLy, ra, dec) {
  const { ra: ra0, dec: dec0, ly } = place.at;
  const rad = Math.PI / 180;
  return [(-(ra - ra0) * Math.cos(dec0 * rad) * rad * ly) / unitLy, ((dec - dec0) * rad * ly) / unitLy];
}

const vec3 = (v) => `vec3(${v.map((x) => x.toFixed(5)).join(', ')})`;
const middle = ({ min, size }) => min.map((x, i) => x + size[i] / 2);

const fragment = (recipe, { steps, fine }, voxels) => `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  layout(location = 0) out vec4 outColor;
  layout(location = 1) out vec4 outDepth;
  uniform sampler3D uCloud, uLight;
  ${recipe.core ? 'uniform sampler3D uCoreCloud, uCoreLight;' : ''}
  uniform vec3 uEye;
  uniform mat3 uTurn;   // camera to recipe axes
  uniform vec2 uSpread; // tangent of half the field of view, across and up
  uniform vec4 uRect;   // the part of the screen that is drawn, -1 to 1
  uniform float uTime, uJitter, uPixel, uBright;
  ${HELPERS}
  ${recipe.look ?? LOOK}
  const vec3 STREAKS = ${vec3(recipe.streaks ?? [1, 1, 1])};
  ${recipe.glsl ?? ''}
  vec4 lightHere;     // starlight at the point being drawn, for 'glow'
  float strideHere;   // and the length of the step it stands for
  ${recipe.glow}
  ${recipe.dye ?? 'vec3 dye(vec3 p, vec4 n, float t) { return vec3(1.0); }'}
  const float STEPS = ${steps}.0;
  const float FINE = ${fine.toFixed(2)};
  const float DUST = ${recipe.dust.toFixed(4)};
  const vec3 KEY = ${vec3(recipe.lights[0].at)};
  const vec3 MIN = ${vec3(recipe.block.min)}, SIZE = ${vec3(recipe.block.size)};
  ${recipe.core ? `const vec3 CORE_MIN = ${vec3(recipe.core.min)}, CORE_SIZE = ${vec3(recipe.core.size)};` : ''}

  float phase(float c, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5); }

  void main() {
    vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
    vec3 a = (MIN - uEye) / ray, b = (MIN + SIZE - uEye) / ray;
    vec3 lo = min(a, b), hi = max(a, b);
    float start = max(max(lo.x, max(lo.y, lo.z)), 0.0);
    float end = min(hi.x, min(hi.y, hi.z));
    vec3 c = vec3(0.0), clear = vec3(1.0);
    float sumT = 0.0, sumW = 1e-6;
    if (end > start) {
      float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + 0.61803399 * uJitter);
      // Steps grow with distance, by as much as it takes to get through in time.
      const float VOXEL = ${voxels.outer.toFixed(6)};
      float grow = 0.011, first = VOXEL * ${recipe.core ? '0.3' : '0.5'};
      float pace = max(log((first + grow * end) / (first + grow * start)) / (grow * STEPS * 0.62), 0.45);
      float t = start, room = 0.0, careful = 0.0;
      for (float i = 0.0; i < STEPS; i++) {
        if (t >= end) break;
        float stride = min(max((first + grow * t) * pace * (2.0 - clear.g), room), end - t);
        // Dust has edges worth seeing, so it is crossed in small steps.
        if (careful > 0.0) { stride = min(stride, careful); careful = max(careful * (1.10 - 0.06 * clear.g), 1e-9); }
        float here = t + stride * shake;
        t += stride;
        vec3 p = uEye + ray * here;
        vec3 u = (p - MIN) / SIZE;
        vec4 baked;
        vec4 light;
        float voxel = VOXEL;
        ${recipe.core ? `
        vec3 v = (p - CORE_MIN) / CORE_SIZE;
        bool inner = all(greaterThan(v, vec3(0.0))) && all(lessThan(v, vec3(1.0)));
        if (inner) {
          voxel = ${voxels.core.toFixed(6)};
          baked = textureLod(uCoreCloud, v, 0.0);
          light = textureLod(uCoreLight, v, 0.0);
        } else` : ''} {
          baked = textureLod(uCloud, u, 0.0);
          light = textureLod(uLight, u, 0.0);
        }
        room = 0.0;
        baked *= baked;
        if (baked.r > 0.02) {
          float fine = voxel * (0.55 + here / (voxel * 420.0)) * FINE;
          if (careful == 0.0 && stride > fine * 1.5) { careful = fine; t -= stride; continue; } // back to where the dust began
        } else careful = 0.0;
        if (dot(baked, vec4(1.0)) < 0.0008) {
          ${recipe.core ? 'if (inner) { if (dot(textureLod(uCoreCloud, v, 3.0), vec4(1.0)) < 0.004) room = voxel * 5.0; } else' : ''}
          if (dot(textureLod(uCloud, u, 3.0), vec4(1.0)) < 0.004) room = voxel * ${recipe.core ? '3.0' : '5.0'};
          continue;
        }
        float blur = log2(max(here * uPixel * 64.0 / (voxel * 11.0), 1e-3)) - 0.4; // which copy of the noise suits this distance
        // Dust flows: its lumps are bent and drawn out by a wider pattern, which also sets its color.
        vec3 weave = STREAKS / (voxel * 11.0), knit = p * weave;
        vec4 broad = vec4(0.5);
        if (baked.r > 0.06 && clear.g > 0.12) {
          broad = textureLod(uNoise, p * weave * 0.21 + 0.17, 0.0);
          knit += (broad.rgb - 0.5) * 0.5;
        }
        vec4 rough = textureLod(uNoise, knit, blur);
        float fineness = smoothstep(90.0, 20.0, here / voxel);
        vec4 fine = fineness > 0.0 && clear.g > 0.25 ? textureLod(uNoise, knit * 3.55 + 0.31, blur + 1.8) : vec4(0.45, 0.45, 0.5, 0.65);
        vec4 n = mix(rough, fine, 0.35 * fineness);
        float dust = baked.r;
        float relief = 0.0;
        if (dust > 0.004) {
          // Worn away most where it is thin, so edges fray into threads.
          float wear = (1.0 - rough.r) * 0.55 + (1.0 - rough.g) * 0.25 + (0.45 - fine.r) * fineness;
          dust = clamp((dust - wear * WEAR * (1.0 - dust)) / (1.0 - 0.6 * wear * WEAR), 0.0, 1.0);
          if (dust > 0.02 && clear.g > 0.25) relief = rough.r - textureLod(uNoise, knit + normalize(KEY - p) * voxel * 1.4 * weave, blur).r;
        }
        vec3 gas = baked.gba * max(vec3(0.0), 1.0 + GRAIN * vec3(3.2 * (n.b - 0.5) + 0.9 * (n.a - 0.62)));
        vec3 thick = dust * DUST * stride * vec3(0.80, 1.0, 1.26);
        vec3 left = exp(-thick);
        lightHere = light;
        strideHere = stride;
        vec3 lit = glow(p, gas, n, here);
        float toward = dot(ray, normalize(KEY - uEye));
        vec3 pale = mix(DUST_DARK, DUST_PALE, smoothstep(0.30, 0.68, mix(n.b, broad.b, 0.65)));
        vec3 dyed = dust > 0.004 ? dye(p, n, here) : vec3(1.0);
        lit += dust * DUST * pale * dyed * (light.rgb * (SCATTER + 0.10 * phase(toward, FORWARD)) * clamp(1.0 + RELIEF * relief, 0.3, 2.2) + AMBIENT);
        float skin = smoothstep(0.02, 0.14, dust) * smoothstep(0.62, 0.16, dust);
        lit += skin * light.a * SKIN * dyed * clamp(1.0 + 0.6 * RELIEF * relief, 0.3, 2.0);
        vec3 add = clear * lit * stride * (1.0 + left) * 0.5;
        c += add;
        float w = dot(add, vec3(1.0)) + 0.02 * dot(clear, 1.0 - left);
        sumT += w * here;
        sumW += w;
        clear *= left;
        if (clear.r < 0.02) break;
      }
    }
    outColor = vec4(c * uBright, dot(clear, vec3(0.3, 0.4, 0.3)));
    outDepth = vec4(sumW > 1e-5 ? sumT / sumW : max(end, 0.0), 0.0, 0.0, 1.0);
  }`;

// Each frame looks at slightly different depths. Blending it with the frames before, found
// again by how far away the light came from, smooths out the grain even while the ship moves.
const SETTLE = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform sampler2D image, depth, history;
  uniform vec3 uEye, uLastEye;
  uniform mat3 uTurn, uLastTurn;
  uniform vec2 uSpread, uLastSpread, uLastSize;
  uniform vec4 uRect, uLastRect;
  uniform ivec2 uSize;
  uniform float uKeep;
  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy), last = uSize - 1;
    vec4 now = texelFetch(image, at, 0), low = now, high = now, mean = now;
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
      if (x == 0 && y == 0) continue;
      vec4 c = texelFetch(image, clamp(at + ivec2(x, y), ivec2(0), last), 0);
      low = min(low, c);
      high = max(high, c);
      mean += c;
    }
    mean /= 9.0;
    vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
    vec3 back = (uEye + ray * texelFetch(depth, at, 0).r - uLastEye) * uLastTurn;
    vec2 ndc = -back.xy / back.z / uLastSpread;
    vec2 uv = (ndc - uLastRect.xy) / (uLastRect.zw - uLastRect.xy);
    float keep = uKeep * step(0.0, min(uv.x, uv.y)) * step(max(uv.x, uv.y), 1.0) * step(back.z, 0.0);
    vec2 span = uLastSize / vec2(textureSize(history, 0)), half_ = 0.5 / vec2(textureSize(history, 0));
    vec4 room = (high - low) * 0.4;
    vec4 before = clamp(textureLod(history, clamp(uv * span, half_, span - half_), 0.0), low - room, high + room);
    outColor = mix(mix(now, mean, keep > 0.0 ? 0.25 : 0.8), before, keep);
  }`;

const LAY_VERTEX = `
  in vec3 position;
  out vec2 vUv;
  uniform vec4 uRect;
  void main() { vUv = position.xy; gl_Position = vec4(mix(uRect.xy, uRect.zw, position.xy), 0.0, 1.0); }`;
const LAY_OVER = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform sampler2D image;
  uniform vec2 uUsed; // the part of the texture that holds the picture, in pixels
  uniform float uShown;
  vec4 look(vec2 at) { return textureLod(image, clamp(at, vec2(0.5), uUsed - 0.5) / vec2(textureSize(image, 0)), 0.0); }
  void main() {
    // A smooth curve through the smaller picture's pixels.
    vec2 at = vUv * uUsed - 0.5, f = fract(at);
    at -= f;
    vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w3 = f * f * f / 6.0;
    vec2 w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f);
    vec2 g0 = w0 + w1, g1 = 1.0 - g0;
    vec2 a = at - 0.5 + w1 / g0, b = at + 1.5 + w3 / g1;
    vec4 c = g0.y * (g0.x * look(a) + g1.x * look(vec2(b.x, a.y))) + g1.y * (g0.x * look(vec2(a.x, b.y)) + g1.x * look(b));
    // That curve is a little soft, so give some of the crispness back.
    vec2 q = vUv * uUsed;
    vec4 around = 0.25 * (look(q + vec2(1.5, 0.0)) + look(q - vec2(1.5, 0.0)) + look(q + vec2(0.0, 1.5)) + look(q - vec2(0.0, 1.5)));
    c = clamp(c + (c - around) * 0.8, min(c, around) * 0.7, max(c, around) * 1.35);
    outColor = vec4(c.rgb * uShown, mix(1.0, clamp(c.a, 0.0, 1.0), uShown));
  }`;

const loader = new THREE.TextureLoader();
async function loadMap(url) {
  const texture = await loader.loadAsync(url.href ?? url);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  return texture;
}

/** @returns a scene for src/galaxy/scenes.js. `scene.update` may be wrapped to add more. */
export async function createCloud(ctx, place, recipe) {
  const { view, settings } = ctx;
  const { renderer } = view;
  const quality = settings.get('quality');
  const { scale: share, most, steps, fine } = LEVELS[quality] ?? LEVELS.medium;
  const unitKm = recipe.unitLy * KM_PER_LIGHT_YEAR;

  const maps = {};
  await Promise.all(Object.entries(recipe.maps ?? {}).map(async ([name, url]) => { maps[name] = { value: await loadMap(url) }; }));
  const bakes = [recipe.block, ...(recipe.core ? [recipe.core] : [])].map((block) => createBake(ctx, recipe, block, maps));
  const [outer, core] = bakes;

  const makeTarget = (count) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, count });
  const target = makeTarget(2);
  target.textures[1].minFilter = target.textures[1].magFilter = THREE.NearestFilter;
  const pictures = [makeTarget(1), makeTarget(1)];
  const raw = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: TRIANGLE };
  const uEye = { value: new THREE.Vector3() };
  const uTurn = { value: new THREE.Matrix3() };
  const uSpread = { value: new THREE.Vector2() };
  const uRect = { value: new THREE.Vector4() };
  const march = new THREE.RawShaderMaterial({
    ...raw, fragmentShader: fragment(recipe, { steps, fine }, { outer: outer.voxel, core: core?.voxel }),
    uniforms: {
      uCloud: { value: outer.cloud }, uLight: { value: outer.light }, uCoreCloud: { value: core?.cloud }, uCoreLight: { value: core?.light },
      uNoise: { value: ctx.noise }, uEye, uTurn, uSpread, uRect, uTime: { value: 0 }, uJitter: { value: 0 }, uPixel: { value: 0.001 },
      uBright: { value: recipe.brighten ?? 1 }, ...maps,
    },
  });
  const settle = new THREE.RawShaderMaterial({
    ...raw, fragmentShader: SETTLE,
    uniforms: {
      image: { value: target.textures[0] }, depth: { value: target.textures[1] }, history: { value: null }, uKeep: { value: 0 },
      uEye, uTurn, uSpread, uRect, uSize: { value: new THREE.Vector2() },
      uLastEye: { value: new THREE.Vector3() }, uLastTurn: { value: new THREE.Matrix3() }, uLastSpread: { value: new THREE.Vector2(1, 1) },
      uLastRect: { value: new THREE.Vector4(-1, -1, 1, 1) }, uLastSize: { value: new THREE.Vector2(1, 1) },
    },
  });
  const triangleGeometry = new THREE.BufferGeometry();
  triangleGeometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(triangleGeometry, march);
  triangle.frustumCulled = false;
  const marchScene = new THREE.Scene().add(triangle);
  const flat = new THREE.Camera();

  const quad = new THREE.BufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const over = new THREE.RawShaderMaterial({
    ...raw, vertexShader: LAY_VERTEX, fragmentShader: LAY_OVER, side: THREE.DoubleSide,
    uniforms: { image: { value: null }, uUsed: { value: new THREE.Vector2(1, 1) }, uShown: { value: 0 }, uRect },
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
  });
  const overlay = new THREE.Mesh(quad, over);
  overlay.frustumCulled = false;
  const object = new THREE.Group().add(overlay);
  const stars = recipe.stars?.length ? createCloudStars(recipe, outer.cloud, { uEye, uTurn }) : null;
  if (stars) object.add(stars.points);

  const [X, Y, Z] = recipe.axes;
  // Rows are the recipe's axes, so this turns the app's axes into them.
  const toRecipe = new THREE.Matrix3().set(X.x, X.y, X.z, Y.x, Y.y, Y.z, Z.x, Z.y, Z.z);
  const corner = new THREE.Vector3();
  const back = new THREE.Matrix3();
  const { min, size } = recipe.block;
  let fresh = true;
  let turns = 0;

  /** The part of the screen the block covers, or null if none. */
  function findRect(rect) {
    const inside = uEye.value.toArray().every((x, i) => x > min[i] - 0.02 * size[i] && x < min[i] + 1.02 * size[i]);
    rect.set(-1, -1, 1, 1);
    if (inside) return true;
    back.copy(uTurn.value).transpose();
    let [x0, y0, x1, y1, behind] = [9, 9, -9, -9, 0];
    for (let i = 0; i < 8; i++) {
      corner.set(...min.map((x, axis) => x + (i >> axis & 1) * size[axis])).sub(uEye.value).applyMatrix3(back);
      if (corner.z > -1e-3) { behind += 1; continue; }
      const x = corner.x / -corner.z / uSpread.value.x;
      const y = corner.y / -corner.z / uSpread.value.y;
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
    if (behind === 8) return false;
    if (behind) return true;
    [x0, y0, x1, y1] = [Math.max(x0, -1), Math.max(y0, -1), Math.min(x1, 1), Math.min(y1, 1)];
    if (x1 <= x0 || y1 <= y0) return false;
    if ((x1 - x0) * (y1 - y0) < 2.6) rect.set(x0, y0, x1, y1);
    return true;
  }

  function pass(material, output, w, h) {
    triangle.material = material;
    output.viewport.set(0, 0, w, h);
    renderer.setRenderTarget(output);
    renderer.render(marchScene, flat);
  }

  function draw(time) {
    const { width, height, pixelRatio } = view.size;
    const r = uRect.value;
    const wide = width * pixelRatio * (r.z - r.x) / 2;
    const high = height * pixelRatio * (r.w - r.y) / 2;
    // A small cloud far away can have every pixel; a screen full of it cannot.
    const sharp = Math.min(1, Math.sqrt(most / (wide * high)), Math.max(share, Math.sqrt((most * 0.45) / (wide * high))));
    const w = Math.max(2, Math.round(wide * sharp));
    const h = Math.max(2, Math.round(high * sharp));
    if (w > target.width || h > target.height || w * h * 6 < target.width * target.height) {
      for (const each of [target, ...pictures]) each.setSize(Math.ceil(w * 1.15), Math.ceil(h * 1.15));
      fresh = true;
    }
    march.uniforms.uPixel.value = (uSpread.value.y * (r.w - r.y)) / h;
    march.uniforms.uTime.value = time;
    march.uniforms.uJitter.value = turns % 64;
    const s = settle.uniforms;
    s.uSize.value.set(w, h);
    s.uKeep.value = fresh ? 0 : 0.9;
    const [earlier, now] = turns % 2 ? pictures : [pictures[1], pictures[0]];
    s.history.value = earlier.texture;
    const before = renderer.getRenderTarget();
    pass(march, target, w, h);
    pass(settle, now, w, h);
    renderer.setRenderTarget(before);
    s.uLastEye.value.copy(uEye.value);
    s.uLastTurn.value.copy(uTurn.value);
    s.uLastSpread.value.copy(uSpread.value);
    s.uLastRect.value.copy(r);
    s.uLastSize.value.set(w, h);
    over.uniforms.image.value = now.texture;
    over.uniforms.uUsed.value.set(w, h);
    fresh = false;
    turns += 1;
  }

  async function prepare() {
    triangle.material = march;
    await compile(renderer, marchScene, flat, target);
    triangle.material = settle;
    await compile(renderer, marchScene, flat, pictures[0]);
    for (const bake of bakes) await bake.bake();
  }

  return {
    object,
    recipe,
    layer: 'galaxy',
    ready: prepare(),
    accuracy: null,
    update({ frame, radii, shownSeconds }) {
      const { x, y, z } = view.relativeKm(place.position);
      uEye.value.set(-x, -y, -z).divideScalar(unitKm).applyMatrix3(toRecipe);
      const { orientation, fov } = view.camera;
      const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(orientation.x, orientation.y, orientation.z, orientation.w));
      uTurn.value.setFromMatrix4(turn).premultiply(toRecipe);
      const high = Math.tan((fov * Math.PI) / 360);
      uSpread.value.set((high * view.size.width) / view.size.height, high);
      const shown = THREE.MathUtils.smoothstep(shownSeconds, 0, FADE_SECONDS) * (1 - THREE.MathUtils.smoothstep(radii, FADE.to, FADE.from));
      over.uniforms.uShown.value = shown;
      march.uniforms.uBright.value = (recipe.brighten ?? 1) * THREE.MathUtils.lerp(recipe.inside ?? 1, 1, THREE.MathUtils.smoothstep(radii, 0.15, 1.6))
        * THREE.MathUtils.lerp(recipe.atHeart ?? 1, 1, THREE.MathUtils.smoothstep(Math.log10(radii + 1e-12), -6, -3));
      // What is farther is drawn first. There is no depth to sort these by.
      const order = 100 - Math.log10(1 + radii * place.radiusKm);
      overlay.renderOrder = order;
      overlay.visible = shown > 0 && findRect(uRect.value);
      if (overlay.visible) draw(frame.time);
      else fresh = true;
      if (stars) {
        stars.points.renderOrder = order + 0.001;
        stars.points.visible = shown > 0;
        stars.update({ shown, height: view.size.height * view.size.pixelRatio });
      }
    },
    dispose() {
      for (const bake of bakes) bake.dispose();
      for (const { value } of Object.values(maps)) value.dispose();
      for (const item of [target, ...pictures, march, settle, over, quad, triangleGeometry]) item.dispose();
      stars?.dispose();
    },
  };
}


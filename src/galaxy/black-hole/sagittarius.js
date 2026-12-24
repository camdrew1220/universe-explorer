// Sagittarius A*, the black hole at the center of the galaxy, at true size. It bends what is
// really on screen behind it: the picture so far is copied and looked up again along bent
// light. Around it glows a thin, hot, nearly transparent disk like the one the Event Horizon
// Telescope saw, turning at its true speed: about half an hour for the innermost gas.

import * as THREE from 'three';
import { KM_PER_LIGHT_YEAR } from '../../core/frames.js';
import { LIGHT_SPEED_KM_S } from '../../core/units.js';
import { compile } from '../../engine/compile.js';
import { createRefiner, showUniforms } from '../../engine/refine.js';
import { TRIANGLE } from '../nebulae/bake.js';
import { createRandom, heatColor } from '../nebulae/cloud-stars.js';
import { DISK_AXIS } from './axis.js';
import { bendingTable, shadowAngle } from './lens.js';

/** `rays` is how many paths of light are followed through the disk each frame; engine/refine.js makes them sharp. */
const LEVELS = { low: { rays: 0.12e6, steps: 60, face: 256 }, medium: { rays: 0.3e6, steps: 96, face: 384 }, high: { rays: 0.6e6, steps: 120, face: 512 } };
const TABLE = 256;
const LENS_FROM = 3e6; // radii: farther out the bending is under a pixel
const DISK_FROM = 6000;
const DISK_REACH = 15; // radii: OUTER, in the shader
const CLUSTER_LY = { from: 40, to: 12 };

const vec3 = ({ x, y, z }) => `vec3(${x.toFixed(6)}, ${y.toFixed(6)}, ${z.toFixed(6)})`;
/** Six views that cover the whole sky: right, up and forward for each. */
const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((f) => {
  const forward = new THREE.Vector3(...f);
  const right = new THREE.Vector3().crossVectors(forward, Math.abs(f[2]) ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)).normalize();
  return { forward, right, up: new THREE.Vector3().crossVectors(right, forward) };
});

const HEADER = `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  out vec4 outColor;
  uniform vec3 uEye;    // from the center, in radii of the horizon
  uniform mat3 uTurn;   // camera to the app's axes
  uniform vec2 uSpread; // tangent of half the field of view, across and up`;

// The glowing gas: light is followed step by step along its curved path through the disk.
const DISK = (steps) => `${HEADER.replace('out vec4', 'layout(location = 0) out vec4')}
  layout(location = 1) out vec4 outDepth;
  uniform sampler3D uNoise;
  uniform vec4 uRect; // the part of the screen that is drawn, -1 to 1
  uniform float uJitter;
  uniform float uTime; // in light-crossings of the horizon's radius
  const vec3 AXIS = ${vec3(DISK_AXIS)};
  const float OUTER = 15.0;
  float cloudy(vec3 p, float lod) { return textureLod(uNoise, p, lod).b * 0.6 + textureLod(uNoise, p * 2.7 + 0.3, lod).a * 0.4; }
  void main() {
    vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
    float far = length(uEye), along = -dot(uEye, ray);
    float miss2 = max(far * far - along * along, 0.0);
    outColor = vec4(0.0, 0.0, 0.0, 1.0);
    outDepth = vec4(far); // it moves on screen about as the hole does
    vec3 p = uEye, v = ray;
    if (far > OUTER) {
      float half2 = OUTER * OUTER - miss2;
      if (half2 <= 0.0 || along < 0.0) return;
      p += ray * max(along - sqrt(half2), 0.0); // straight to where the disk begins
    }
    vec3 side = normalize(cross(AXIS, vec3(0.31, 0.72, 0.62))), over = cross(AXIS, side);
    vec3 h = cross(p, v);
    float h2 = dot(h, h);
    vec3 c = vec3(0.0);
    float clear = 1.0;
    float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + 0.61803399 * uJitter);
    for (int i = 0; i < ${steps}; i++) {
      float r2 = dot(p, p), r = sqrt(r2);
      if (r < 1.02) { clear = 0.0; break; }
      if (r > OUTER * 1.02 && dot(p, v) > 0.0) break;
      float high = dot(p, AXIS);
      float stride = clamp(0.10 * (r - 0.7), 0.05, 0.9) * ${(96 / steps).toFixed(3)};
      if (i == 0) stride *= shake;
      vec3 pull = -1.5 * h2 * p / (r2 * r2 * r);
      vec3 q = p + v * stride * 0.5;
      v += pull * stride;
      p += v * stride;
      float rq = length(q);
      high = dot(q, AXIS);
      vec3 flat_ = q - AXIS * high;
      float R = length(flat_);
      float thick = 0.05 + 0.105 * R;
      float slab = exp(-high * high / (thick * thick));
      if (slab < 0.01 || R > OUTER || rq < 1.05) continue;
      // It thins outward, and inside three radii nothing can stay in orbit, so it falls in.
      float density = pow(3.0 / max(R, 1.6), 1.9) * smoothstep(1.35, 3.1, R) * smoothstep(OUTER, 6.0, R) * slab;
      // Knots and streaks, drawn out by faster turning farther in. Two copies take turns, so they never wind up.
      float turnRate = 1.0 / sqrt(2.0 * R * R * R);
      float a = atan(dot(flat_, over), dot(flat_, side));
      float swirl = 0.0, weights = 0.0;
      for (int k = 0; k < 2; k++) {
        float phase = uTime / 700.0 + float(k) * 0.5, part = fract(phase);
        float w = 1.0 - abs(2.0 * part - 1.0);
        float b = a - turnRate * (part - 0.5) * 700.0 - 5.5 / sqrt(R) + floor(phase) * 1.7 + float(k) * 2.0;
        vec3 at = vec3(cos(b), sin(b), 0.0) * (0.19 + 0.014 * R) + vec3(0.0, 0.0, R * 0.25 + high * 0.12);
        swirl += w * cloudy(at + float(k) * 0.37, 0.0);
        weights += w;
      }
      swirl /= weights;
      density *= 0.05 + 2.9 * pow(smoothstep(0.34, 0.76, swirl), 2.0);
      // Gas coming toward you looks brighter and bluer, and gravity dims what is deep down.
      vec3 going = cross(AXIS, flat_ / max(R, 1e-3));
      float speed = sqrt(0.5 / max(R - 1.0, 0.6));
      speed = min(speed, 0.62);
      float shift = sqrt(max(1.0 - 1.0 / rq, 0.0)) * sqrt(1.0 - speed * speed) / (1.0 + speed * dot(going, normalize(v)));
      float bright = density * pow(shift, 3.4);
      float heat = clamp(shift * 0.62 + 0.55 * pow(2.2 / R, 0.8) - 0.12, 0.0, 1.25);
      vec3 tone = mix(vec3(0.62, 0.10, 0.02), vec3(1.0, 0.40, 0.10), smoothstep(0.15, 0.55, heat));
      tone = mix(tone, vec3(1.0, 0.80, 0.54), smoothstep(0.55, 1.15, heat));
      c += clear * tone * bright * stride * 0.27;
      clear *= exp(-density * stride * 0.10);
    }
    outColor = vec4(c, clear);
  }`;

const LENS = `${HEADER}
  uniform sampler2D uPicture, image, uAround; // \`image\` is the disk
  uniform vec2 uUsed; // the part of it that holds the picture, in pixels
  uniform vec4 uDiskRect; // and where that lies on the screen, 0 to 1
  uniform highp sampler2D uTable;
  uniform float uEdge, uPixel, uShown, uDiskShown, uHasAround, uDark;
  const float COUNT = ${TABLE}.0;
  ${FACES.map(({ right, up, forward }, i) => `const mat3 FACE${i} = mat3(${[right, up, forward].flatMap((v) => v.toArray().map((x) => x.toFixed(1))).join(', ')});`).join('\n  ')}
  vec3 around(vec3 d) {
    vec3 a = abs(d);
    vec3 q;
    float i;
    ${[0, 1, 2].map((axis) => {
    const n = 'xyz'[axis];
    const test = axis === 2 ? '' : `if (a.${n} >= max(a.${'yxx'[axis]}, a.${'zzy'[axis]})) `;
    return `${axis ? 'else ' : ''}${test}{ if (d.${n} > 0.0) { q = d * FACE${axis * 2}; i = ${axis * 2}.0; } else { q = d * FACE${axis * 2 + 1}; i = ${axis * 2 + 1}.0; } }`;
  }).join('\n    ')}
    vec2 uv = clamp(q.xy / q.z * 0.5 + 0.5, 0.004, 0.996);
    return textureLod(uAround, (uv + vec2(mod(i, 3.0), floor(i / 3.0))) / vec2(3.0, 2.0), 0.0).rgb;
  }
  float bending(float angle) {
    float x = pow(clamp((angle - uEdge) / (3.14159265 - uEdge), 0.0, 1.0), 0.25) * (COUNT - 0.98) - 0.02;
    float i = clamp(floor(x), 0.0, COUNT - 2.0);
    return mix(texelFetch(uTable, ivec2(int(i), 0), 0).r, texelFetch(uTable, ivec2(int(i) + 1, 0), 0).r, clamp(x - i, 0.0, 1.0));
  }
  void main() {
    vec3 ray = normalize(uTurn * vec3((vUv * 2.0 - 1.0) * uSpread, -1.0));
    vec3 inward = -normalize(uEye);
    vec3 off = ray - inward * dot(ray, inward);
    float sine = length(off), angle = atan(sine, dot(ray, inward));
    vec3 c = vec3(0.0);
    float past = (angle - uEdge) / uPixel; // pixels outside the shadow
    if (past > -1.0) {
      float bend = bending(max(angle, uEdge));
      // The light came from this much farther around: turn the ray toward the hole.
      vec3 way = off / max(sine, 1e-9);
      float to = angle - bend;
      vec3 from = inward * cos(to) + way * sin(to);
      vec3 seen = from * uTurn; // back to the camera's axes
      vec2 uv = 0.5 - seen.xy / seen.z / uSpread * 0.5;
      vec2 in_ = min(uv, 1.0 - uv);
      // How tightly the picture is squeezed here: near the shadow the whole sky fits in a thin ring.
      float squeeze = abs(1.0 - (bending(angle + uPixel) - bend) / uPixel);
      // Until the map of the whole sky is ready, the edge of the picture stands in for what is past it.
      float edge = uHasAround > 0.5 ? smoothstep(0.0, 0.012, min(in_.x, in_.y)) : smoothstep(-0.3, 0.0, min(in_.x, in_.y));
      float here = seen.z < 0.0 ? edge * smoothstep(9.0, 3.0, squeeze) : 0.0;
      uv = clamp(uv, 0.002, 0.998);
      if (here > 0.0) {
        c = textureLod(uPicture, uv, 0.0).rgb;
        if (squeeze > 1.5) {
          vec2 leg = (way * uTurn).xy / uSpread * 0.5 * uPixel * squeeze * 0.25;
          c = (c + textureLod(uPicture, uv + leg, 0.0).rgb + textureLod(uPicture, uv - leg, 0.0).rgb) / 3.0;
        }
      }
      if (here < 1.0) c = mix(uHasAround > 0.5 ? around(from) : vec3(0.0), c, here);
      // Beside the glowing disk the eye adapts: the haze of the galaxy sinks away and its stars stay.
      float light = max(c.r, max(c.g, c.b));
      c *= mix(1.0, light * light * 1.8 / (light * light + 1.2), uDark);
      c *= smoothstep(-1.0, 1.0, past);
    }
    if (uDiskShown > 0.0) {
      vec4 disk = textureLod(image, clamp((vUv - uDiskRect.xy) / (uDiskRect.zw - uDiskRect.xy) * uUsed, vec2(0.5), uUsed - 0.5) / vec2(textureSize(image, 0)), 0.0);
      if (any(lessThan(vUv, uDiskRect.xy)) || any(greaterThan(vUv, uDiskRect.zw))) disk = vec4(0.0, 0.0, 0.0, 1.0);
      c = c * mix(1.0, max(disk.a, 0.0), uDiskShown) + disk.rgb * uDiskShown;
    }
    outColor = vec4(c, uShown);
  }`;

const CLUSTER_VERTEX = `
  attribute vec3 tint;
  attribute vec2 kind; // luminosity, size
  uniform vec3 uFrom; // the camera, light-years from the center
  uniform float uShown, uRatio;
  varying vec3 vColor;
  void main() {
    vec3 away = position - uFrom;
    float d = length(away);
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * away, 1.0);
    float light = kind.x / (d * d + 0.0004);
    float shine = pow(light, 0.42); // squeezed, like every star in the sky
    gl_PointSize = clamp(1.5 + 0.8 * shine, 1.5, 4.0) * 1.5 * uRatio;
    vColor = tint * min(shine * 0.62, 5.0) * uShown;
    if (vColor.r + vColor.b < 0.006) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const CLUSTER_FRAGMENT = `
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vColor * exp(-d * d * 5.0) * smoothstep(1.0, 0.7, d), 1.0);
  }`;

/** The crowded cluster of old and young stars around the hole. Their numbers thin out as measured; each place is made up. */
function createCluster(quality) {
  const random = createRandom(26670);
  const count = { low: 1500, medium: 4500, high: 9000 }[quality] ?? 4500;
  const position = [];
  const tint = [];
  const kind = [];
  for (let i = 0; i < count; i++) {
    const r = 0.012 * 1200 ** (random() ** 0.62); // crowding toward the center, out to 14 light-years
    const z = random() * 2 - 1;
    const a = random() * Math.PI * 2;
    const s = Math.sqrt(1 - z * z) * r;
    position.push(s * Math.cos(a), s * Math.sin(a), z * r * 0.75);
    const young = random() < (r < 1.6 ? 0.45 : 0.06);
    tint.push(...heatColor(young ? 0.85 + 0.15 * random() : 0.05 + 0.4 * random()));
    kind.push((young ? 1.6 : 0.5) * (0.02 + random() ** 7 * 3), 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  geometry.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 2));
  const material = new THREE.ShaderMaterial({
    vertexShader: CLUSTER_VERTEX, fragmentShader: CLUSTER_FRAGMENT,
    uniforms: { uFrom: { value: new THREE.Vector3() }, uShown: { value: 0 }, uRatio: { value: 1 } },
    transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 200;
  return points;
}

export function create(ctx, place) {
  const { view, settings } = ctx;
  const { renderer } = view;
  const quality = settings.get('quality');
  const { rays, steps, face } = LEVELS[quality] ?? LEVELS.medium;
  const lightSeconds = place.radiusKm / LIGHT_SPEED_KM_S;
  const makeTarget = (w = 1, h = 1) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  const picture = makeTarget();
  // The gas turns, slowly, so the picture never quite stops being drawn.
  const refiner = createRefiner(renderer, { most: 12, rest: 3 });
  const sky = makeTarget(face * 3, face * 2);
  const table = new THREE.DataTexture(new Float32Array(TABLE), TABLE, 1, THREE.RedFormat, THREE.FloatType);
  const shared = { uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() }, uSpread: { value: new THREE.Vector2() } };
  const raw = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: TRIANGLE };
  const disk = new THREE.RawShaderMaterial({ ...raw, fragmentShader: DISK(steps), uniforms: { ...shared, uNoise: { value: ctx.noise }, uTime: { value: 0 }, uRect: { value: new THREE.Vector4() }, uJitter: { value: 0 } } });
  const disked = showUniforms();
  const rect = new THREE.Vector4();
  const lens = new THREE.RawShaderMaterial({
    ...raw, fragmentShader: LENS, transparent: true, // blended only while it fades in
    uniforms: {
      ...shared, uPicture: { value: picture.texture }, ...disked, uDiskRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uAround: { value: sky.texture }, uTable: { value: table },
      uEdge: { value: 0 }, uPixel: { value: 0.001 }, uShown: { value: 0 }, uDiskShown: { value: 0 }, uHasAround: { value: 0 }, uDark: { value: 0 },
    },
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const overlay = new THREE.Mesh(geometry, lens);
  overlay.frustumCulled = false;
  overlay.renderOrder = 300; // after everything else beyond the solar system's scale
  // Copy what has been drawn so far. It may be smoothing edges, which only a blit can read.
  overlay.onBeforeRender = () => {
    const gl = renderer.getContext();
    const current = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
    const { width, height } = renderer.domElement;
    const copy = renderer.properties.get(picture).__webglFramebuffer;
    if (!copy || picture.width !== width || picture.height !== height) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, current);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copy);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, current);
  };
  const cluster = createCluster(quality);
  const object = new THREE.Group().add(cluster, overlay);

  let tableFor = 0;
  let facesDone = 0;
  let clock = 0;
  const faceCamera = new THREE.PerspectiveCamera(90, 1, 0.1, 100);

  /** One of six views of the whole sky from here, for light that comes around from behind the viewer. */
  function drawFace(i) {
    const { camera, size } = view;
    const before = { orientation: camera.orientation, fov: camera.fov, size: { ...size }, target: renderer.getRenderTarget() };
    const { right, up, forward } = FACES[i];
    faceCamera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, forward.clone().negate()));
    const { x, y, z, w } = faceCamera.quaternion;
    const home = ctx.atlas.lyFromHome(view.cameraPosition());
    camera.orientation = { x, y, z, w };
    camera.fov = 90;
    Object.assign(size, { width: face, height: face, pixelRatio: 1 });
    ctx.galaxy?.milkyWay.update(home, { once: true });
    sky.viewport.set((i % 3) * face, Math.floor(i / 3) * face, face, face);
    sky.scissor.copy(sky.viewport);
    sky.scissorTest = true;
    renderer.setRenderTarget(sky);
    renderer.setClearColor(0x000000, 1);
    renderer.clear(true, false, false);
    faceCamera.updateMatrixWorld();
    renderer.render(view.getLayer('sky').scene, faceCamera);
    camera.orientation = before.orientation;
    camera.fov = before.fov;
    Object.assign(size, before.size);
    renderer.setRenderTarget(before.target);
  }

  const toView = new THREE.Matrix3();
  const middle = new THREE.Vector3();
  /** The part of the screen that the disk can cover: a square around it, or all of it from close by. */
  function findDisk(eye, r) {
    rect.set(-1, -1, 1, 1);
    if (r < DISK_REACH * 2.5) return;
    middle.copy(eye).negate().applyMatrix3(toView.copy(shared.uTurn.value).transpose());
    const { x: sx, y: sy } = shared.uSpread.value;
    if (middle.z > -r * 0.2) { if (middle.z > 0) rect.set(-1, -1, -0.99, -0.99); return; }
    // Bent light makes it look a little larger than it is.
    const reach = (DISK_REACH * 1.25) / -middle.z / Math.min(1, -middle.z / r);
    const [x, y] = [middle.x / -middle.z, middle.y / -middle.z];
    const inside = (v) => Math.min(1, Math.max(-1, v));
    rect.set(inside((x - reach) / sx), inside((y - reach) / sy), inside((x + reach) / sx), inside((y + reach) / sy));
    if (rect.z <= rect.x || rect.w <= rect.y) rect.set(-1, -1, -0.99, -0.99); // out of view
  }

  async function prepare() {
    refiner.triangle.material = disk;
    await compile(renderer, refiner.scene, refiner.camera, refiner.raysTarget);
    refiner.triangle.material = refiner.settle;
    await compile(renderer, refiner.scene, refiner.camera, refiner.keptTarget);
    renderer.initRenderTarget(picture);
  }

  return {
    object,
    layer: 'galaxy',
    ready: prepare(),
    accuracy: null,
    heavy: () => overlay.visible && lens.uniforms.uDiskShown.value > 0,
    update({ frame, km, shownSeconds }) {
      clock += frame.dt;
      const relative = view.relativeKm(place.position);
      const eye = shared.uEye.value.set(-relative.x, -relative.y, -relative.z).divideScalar(place.radiusKm);
      const r = Math.max(eye.length(), 1.02);
      const { orientation, fov } = view.camera;
      shared.uTurn.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(orientation.x, orientation.y, orientation.z, orientation.w)));
      const high = Math.tan((fov * Math.PI) / 360);
      const { width, height, pixelRatio } = view.size;
      shared.uSpread.value.set((high * width) / height, high);
      const fade = THREE.MathUtils.smoothstep(shownSeconds, 0, 1.5);

      const ly = km / KM_PER_LIGHT_YEAR;
      cluster.material.uniforms.uFrom.value.set(-relative.x, -relative.y, -relative.z).divideScalar(KM_PER_LIGHT_YEAR);
      cluster.material.uniforms.uShown.value = fade * (1 - THREE.MathUtils.smoothstep(ly, CLUSTER_LY.to, CLUSTER_LY.from));
      cluster.material.uniforms.uRatio.value = pixelRatio;
      cluster.position.set(0, 0, 0);

      overlay.visible = r < LENS_FROM;
      if (!overlay.visible) {
        refiner.skip();
        return;
      }
      const u = lens.uniforms;
      u.uShown.value = fade;
      u.uEdge.value = shadowAngle(r);
      u.uPixel.value = (2 * high) / (height * pixelRatio);
      if (Math.abs(r / tableFor - 1) > 1e-3) {
        bendingTable(r, TABLE, table.image.data);
        table.needsUpdate = true;
        tableFor = r;
      }
      const w = renderer.domElement.width;
      const h = renderer.domElement.height;
      if (picture.width !== w || picture.height !== h) {
        picture.setSize(w, h);
        renderer.initRenderTarget(picture);
      }
      if (facesDone < 6 && r < 2e4 && ctx.galaxy) {
        drawFace(facesDone);
        facesDone += 1;
        u.uHasAround.value = facesDone === 6 ? 1 : 0;
      }
      u.uDiskShown.value = 1 - THREE.MathUtils.smoothstep(r, DISK_FROM * 0.4, DISK_FROM);
      u.uDark.value = 1 - THREE.MathUtils.smoothstep(Math.log10(r), 1.7, 3.6);
      if (u.uDiskShown.value > 0) {
        disk.uniforms.uTime.value = clock / lightSeconds;
        findDisk(eye, r);
        refiner.draw({
          material: disk, screen: [w, h], rect, budget: rays, eye, turn: shared.uTurn.value, spread: shared.uSpread.value,
          near: Math.max(r - DISK_REACH, 1), show: disked,
        });
        u.uDiskRect.value.set((rect.x + 1) / 2, (rect.y + 1) / 2, (rect.z + 1) / 2, (rect.w + 1) / 2);
      } else refiner.skip();
    },
    dispose() {
      for (const item of [picture, refiner, sky, table, disk, lens, geometry, cluster.geometry, cluster.material]) item.dispose();
    },
  };
}

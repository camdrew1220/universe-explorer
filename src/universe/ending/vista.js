// What there is to see at the edge of everything: the galaxies the ship comes to rest among, the
// threads that join all the others, and the oldest light there is, barely visible, behind them.
//
// The threads and the glow are too far away to shift as the ship drifts, so they are drawn once, slowly
// and finely, into the six sides of a cube around the resting place. After that they cost almost nothing.
// On the way there, and on the fall home, the nearer threads are drawn in place, so the ship flies through them.

import * as THREE from 'three';
import { displacementKm, toFrame, KM_PER_LIGHT_YEAR, KM_PER_MPC } from '../../core/frames.js';
import { dot } from '../../core/vec3.js';
import { EDGE_AXES } from '../places/edge.js';
import { neighbors } from './neighbors.js';
import { PORTRAIT } from './portrait.js';
import { WEB_BLOCK_MPC } from '../catalog.js';
import { COLUMNS, findThreads, largestThreads, threadsAround } from './threads.js';

/** Pixels along a side of the cube, how far the threads in it reach, and how many galaxies one must join to be drawn in flight. */
const LEVELS = { low: { face: 768, reach: 190, least: 12 }, medium: { face: 1024, reach: 260, least: 8 }, high: { face: 2048, reach: 330, least: 4 } };
const THREADS_AT_ONCE = 6000;
const LEAST_AROUND = 2; // the same for the ones in the cube: every thread there is
const BENDS = 10; // pieces in each thread
const NEAR_MPC = [60, 8]; // from the resting place: where the threads begin to show, and show in full
const WIDEST = 1.35; // radii that a galaxy's picture covers
// Seconds for the eye to find them, once the ship is here
const THREADS_SECONDS = [2, 24];
const OLDEST_SECONDS = [10, 48];
const LATE_SECONDS = 6; // if they were not painted yet when the ship came, they fade in this slowly

// The threads in flight: they give way to measured galaxies this near to home, and at speeds where they would only flicker
const MEASURED_MPC = [230, 480];
const TOO_FAST = [900, 3200]; // megaparsecs a second
const COME_SECONDS = 1.6;

const smooth = (from, to, x) => THREE.MathUtils.smoothstep((x - from) / (to - from), 0, 1);

/** Reads only what the threads need from the Modeled web (see ../catalog.js). */
async function fetchWeb() {
  const response = await fetch(new URL('../../../assets/universe/web.bin', import.meta.url));
  if (!response.ok) throw new Error(`web.bin: HTTP ${response.status}`);
  const buffer = await response.arrayBuffer();
  const count = buffer.byteLength / 8;
  const words = new Uint16Array(buffer, 0, count * 3);
  const column = (k) => Float32Array.from({ length: count }, (_, i) => (words[i * 3 + k] / 65536) * WEB_BLOCK_MPC);
  return { count, x: column(0), y: column(1), z: column(2), bright: new Uint8Array(buffer, count * 6, count) };
}

/** The six sides of a cube texture: where each looks, and which way is up. */
const SIDES = [
  [[1, 0, 0], [0, -1, 0]], [[-1, 0, 0], [0, -1, 0]], [[0, 1, 0], [0, 0, 1]], [[0, -1, 0], [0, 0, -1]], [[0, 0, 1], [0, -1, 0]], [[0, 0, -1], [0, -1, 0]],
];

// Each thread is a ribbon that always turns its flat side to the eye. It leaves straight toward the
// galaxy it joins, and arrives there running along with the larger stream.
const threadVertex = (inFlight) => `
  precision highp float;
  in vec2 position; // along, and to which side
  in vec4 start, end, on;
  uniform mat4 uSide;     // turns and projects a direction
  uniform float uFocal;   // pixels per radian
  uniform float uFarthest, uShown, uLeast;
  uniform vec3 uFrom;     // the eye, within the block
  out vec3 vColor;
  out vec4 vAt; // megaparsecs along, share across, luck, order
  out float vLod;
  out float vEnds; // how far from where the smallest begin, in widths
  void main() {
    float t = position.x, luck = on.w;
    vec3 a = start.xyz, b = end.xyz, way = b - a;
    ${inFlight ? `a -= uFrom; a -= ${WEB_BLOCK_MPC.toFixed(1)} * floor(a / ${WEB_BLOCK_MPC.toFixed(1)} + 0.5); b = a + way;` : ''}
    vec3 at = a * (2.0 * t * t * t - 3.0 * t * t + 1.0) + b * (3.0 * t * t - 2.0 * t * t * t) + way * (t * t * t - 2.0 * t * t + t) + on.xyz * (t * t * t - t * t);
    vec3 run = (a - b) * 6.0 * (t * t - t) + way * (3.0 * t * t - 4.0 * t + 1.0) + on.xyz * (3.0 * t * t - 2.0 * t);
    float len = length(way);
    // Gravity never pulls in a straight line.
    vec3 aside = normalize(cross(way, vec3(sin(luck * 50.0), cos(luck * 50.0), sin(luck * 91.0))));
    float wave = sin(3.14159 * t);
    at += aside * wave * wave * len * (luck < 0.5 ? 0.1 : -0.1) * (1.0 + sin(luck * 37.0) * 0.6) + cross(aside, way / len) * wave * wave * len * 0.10 * sin(t * 6.28318 + luck * 71.0);
    float far = length(at);
    // 1 for the thinnest, about 10 for the largest. Each grows into the one it joins, or fades where all of them meet.
    float order = mix(log(start.w), log(end.w > 0.0 ? end.w : start.w), t * t) / log(2.0);
    float meets = end.w > 0.0 ? 1.0 : 1.0 - smoothstep(0.35, 1.0, t);
    float wide = 0.55 + 0.30 * order;      // megaparsecs, to the edge of its glow
    float px = wide / far * uFocal, drawn = max(px, 2.2);
    vec3 side = normalize(cross(run, at));
    gl_Position = uSide * vec4(at / far * 10.0 + side * position.y * drawn / uFocal * 10.0, 1.0);
    float along = length(cross(normalize(run), at / far)); // seen from its end it would be a bright dot
    vec3 tint = mix(vec3(0.15, 0.32, 0.85), vec3(0.46, 0.30, 0.66), smoothstep(2.0, 6.5, order));
    tint = mix(tint, vec3(1.0, 0.58, 0.34), 0.85 * smoothstep(5.0, 9.0, order));
    tint = mix(tint, vec3(0.62, 0.26, 0.26), 0.6 * smoothstep(110.0, 330.0, far));
    vColor = tint * uShown * meets * (0.0030 + 0.0019 * order * order) * (px / drawn) * smoothstep(0.03, 0.45, along)
      * ${inFlight ? 'smoothstep(14.0, 95.0, far) * 1.15' : 'smoothstep(55.0, 160.0, far) * 0.9'} * smoothstep(uFarthest, uFarthest * 0.55, far) * (0.4 + 0.6 * exp(-far / 200.0));
    // Left out as a whole or not at all: with one end missing, the rest would be a streak across the view.
    float middle = length(a + way * 0.5);
    ${inFlight ? '' : 'vColor *= smoothstep(0.24, 0.11, len / middle);'}
    if (middle < ${inFlight ? '5.0' : '45.0'} || middle > uFarthest + 10.0 || uShown < 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vEnds = t * len / wide + smoothstep(1.4, 3.0, start.w / uLeast);
    vAt = vec4(t * len, position.y, luck, order);
    vLod = max(0.0, log2(far * 13.0 / uFocal)); // how blurred the fibers in it are
  }`;
const THREAD_FRAGMENT = `
  precision highp float;
  precision highp sampler3D;
  uniform sampler3D uNoise;
  in vec3 vColor;
  in vec4 vAt;
  in float vLod;
  in float vEnds;
  out vec4 outColor;
  void main() {
    // Made of finer threads, that wind around each other and come apart at the sides.
    float seed = vAt.z * 9.0, y = vAt.y;
    float sway = textureLod(uNoise, vec3(vAt.x * 0.030, seed, 0.3), vLod).r - 0.5;
    y += sway * 0.9;
    vec2 fine = textureLod(uNoise, vec3(vAt.x * 0.022, y * 0.42 + seed, 0.7), vLod).ab - 0.5;
    float fibers = exp(-abs(fine.x) * 15.0) * 1.5 + 0.38 + 1.3 * fine.y;
    // The smallest begin softly, not cut off.
    float over = max(1.0 - vEnds, 0.0);
    float d = y * y + over * over * 0.7;
    float light = (exp(-d * 34.0) * 0.55 + exp(-d * 7.0)) * max(fibers, 0.05) * smoothstep(1.0, 0.45, length(vec2(vAt.y, over)));
    outColor = vec4(vColor * light, 0.0);
  }`;

/** The ripples of the oldest light, about a degree wide on top of broader and fainter ones, in the last channel. */
const OLDEST_FRAGMENT = `
  precision highp float;
  precision highp sampler3D;
  out vec4 outColor;
  uniform sampler3D uNoise;
  uniform mat4 uFromSide;
  uniform float uSize;
  float grain(vec3 p) { return textureLod(uNoise, p, 0.0).r - 0.5; }
  const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.00, 0.48, 0.64, 0.60);
  void main() {
    vec3 ray = normalize((uFromSide * vec4(gl_FragCoord.xy / uSize * 2.0 - 1.0, -1.0, 0.0)).xyz), turned = TURN * ray;
    float ripple = grain(turned * 5.3 + 0.17) * 0.55 + grain(turned.zxy * 9.1 + 0.61) * 0.6 + grain(ray.yzx * 2.1 + 0.73) * 0.35 + grain(ray * 17.0 + 0.4) * 0.25;
    outColor = vec4(0.0, 0.0, 0.0, clamp(0.5 + ripple, 0.0, 1.0));
  }`;

const BACKDROP = {
  vertexShader: `
    varying vec2 vAt;
    void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
    uniform samplerCube uCube;
    uniform mat3 uFromView;
    uniform vec2 uLens; // tangents of half the view
    uniform float uThreadsShown, uOldestShown;
    varying vec2 vAt;
    void main() {
      vec4 c = textureCube(uCube, uFromView * vec3(vAt * uLens, -1.0));
      vec3 old = mix(vec3(0.72, 0.27, 0.25), vec3(1.0, 0.58, 0.34), c.a) * (0.45 + 1.1 * c.a);
      gl_FragColor = vec4(c.rgb * uThreadsShown + old * uOldestShown, 1.0);
    }`,
};

const blending = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending };
const raw = (vertexShader, fragmentShader, uniforms, options = {}) => new THREE.RawShaderMaterial({
  glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader, fragmentShader, uniforms, ...options,
});

/** Threads ready to draw. `from(first)` starts at another one. */
function createRibbons(threads, inFlight, uniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: (BENDS + 1) * 2 }, (_, i) => [Math.floor(i / 2) / BENDS, (i % 2) * 2 - 1]).flat(), 2));
  geometry.setIndex(Array.from({ length: BENDS }, (_, i) => [0, 1, 2, 1, 3, 2].map((n) => i * 2 + n)).flat());
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
  const columns = new THREE.InstancedInterleavedBuffer(threads, COLUMNS);
  const from = (first) => ['start', 'end', 'on'].forEach((name, i) => geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(columns, 4, i * 4 + first * COLUMNS)));
  from(0);
  geometry.instanceCount = threads.length / COLUMNS;
  const mesh = new THREE.Mesh(geometry, raw(threadVertex(inFlight), THREAD_FRAGMENT, uniforms, {
    side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  }));
  mesh.frustumCulled = false;
  return { mesh, from };
}

function createGroup(ctx, toView) {
  const list = neighbors();
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 1, 3, 2]);
  const columns = { place: 4, axis: 3, kind: 4 };
  const data = Object.fromEntries(Object.entries(columns).map(([name, size]) => [name, new Float32Array(list.length * size)]));
  const [x, y, z, n, side, up] = Array.from({ length: 6 }, () => new THREE.Vector3());
  list.forEach((one, i) => {
    // Its axis, so that from the resting place it is as open, and turned on the sky, as it should be.
    z.set(-one.x, -one.y, -one.z).normalize();
    side.crossVectors(new THREE.Vector3(0, 1, 0), z).normalize();
    up.crossVectors(z, side);
    x.copy(side).multiplyScalar(Math.cos(one.lean)).addScaledVector(up, Math.sin(one.lean));
    n.copy(z).multiplyScalar(one.open).addScaledVector(x, Math.sqrt(1 - one.open ** 2) * (one.luck < 0.5 ? 1 : -1));
    data.place.set([one.x, one.y, one.z, one.radius], i * 4);
    data.axis.set([n.x, n.y, n.z], i * 3);
    data.kind.set([one.kind, one.red, one.luck, one.glow], i * 4);
  });
  for (const [name, size] of Object.entries(columns)) quad.setAttribute(name, new THREE.InstancedBufferAttribute(data[name], size));
  quad.instanceCount = list.length;
  const uniforms = {
    uNoise: { value: ctx.noise }, uToView: { value: toView }, uEye: { value: y }, focal: { value: 1000 }, uShown: { value: 0 }, uScreen: { value: new THREE.Vector2() },
  };
  const mesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    ...blending, uniforms,
    vertexShader: `
      attribute vec4 place, kind;
      attribute vec3 axis;
      uniform mat3 uToView; // from the place's own axes
      uniform vec3 uEye;    // in them, in megaparsecs
      uniform float focal, uShown;
      uniform vec2 uScreen;
      varying vec2 vAt;
      varying vec3 vNormal;
      varying vec4 vKind;
      varying float vPx, vLight, vSpot;
      void main() {
        vec3 away = place.xyz - uEye;
        float mpc = max(length(away), 1e-6);
        vec3 ray = uToView * (away / mpc);
        vPx = place.w / mpc * focal;
        vKind = kind;
        vSpot = max(vPx * 0.16, 0.62);
        // Too small to draw is dimmer instead. About to be flown into, it melts away: there is nothing inside a picture.
        vLight = uShown * kind.w * pow(min(1.0, vPx * 0.16 / vSpot), 1.6) * smoothstep(1.6, 0.6, place.w / mpc);
        vec3 toEye = -ray, side = normalize(cross(vec3(0.0, 1.0, 0.0), toEye)), up = cross(toEye, side);
        vec3 n = uToView * axis;
        vNormal = vec3(dot(n, side), dot(n, up), dot(n, toEye));
        float reach = max(vPx * ${WIDEST.toFixed(2)}, vSpot * 4.0);
        vAt = position.xy * reach;
        vec4 middle = projectionMatrix * vec4(ray * 10.0, 1.0);
        gl_Position = middle.w <= 0.0 || vLight < 0.0008 ? vec4(2.0, 2.0, 2.0, 1.0) : middle + vec4(vAt / uScreen * 2.0 * middle.w, 0.0, 0.0);
      }`,
    fragmentShader: `
      varying vec2 vAt;
      varying vec3 vNormal;
      varying vec4 vKind;
      varying float vPx, vLight, vSpot;
      ${PORTRAIT}
      void main() {
        vec3 light = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.80, 0.56), smoothstep(0.05, 0.6, vKind.y)) * exp(-0.5 * dot(vAt, vAt) / (vSpot * vSpot)) * 0.6;
        float open = smoothstep(2.5, 6.0, vPx);
        if (open > 0.0) light = mix(light, portrait(vAt / vPx, normalize(vNormal), int(vKind.x + 0.5), vKind.y, vKind.z, vPx), open);
        gl_FragColor = vec4(light * vLight, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, uniforms };
}

export async function create(ctx, place) {
  const { view, settings, work } = ctx;
  const { renderer } = view;
  const { face, reach, least } = LEVELS[settings.get('quality')] ?? LEVELS.medium;
  while (!ctx.galaxy.milkyWay.ready) await new Promise((resolve) => { setTimeout(resolve, 50); }); // the noise is made just before it
  let gone = false;

  // The place's own axes, in the app's and in the camera's.
  const { right, up, back } = EDGE_AXES;
  const toApp = new THREE.Matrix3().set(right.x, up.x, back.x, right.y, up.y, back.y, right.z, up.z, back.z);
  const toView = new THREE.Matrix3();
  const fromView = new THREE.Matrix3();
  const turn = new THREE.Matrix4();

  const cube = new THREE.WebGLCubeRenderTarget(face, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const camera = new THREE.Camera();
  const uSide = { value: new THREE.Matrix4() };
  const uFromSide = { value: new THREE.Matrix4() };
  const lookTo = (i) => {
    const [ahead, top] = SIDES[i].map((v) => new THREE.Vector3(...v));
    const across = new THREE.Vector3().crossVectors(ahead, top);
    uFromSide.value.makeBasis(across, top, ahead.clone().negate());
    uSide.value.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0).multiply(uFromSide.value.clone().transpose());
  };

  function* paint(threads) {
    const oldest = new THREE.Mesh(triangle, raw('in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', OLDEST_FRAGMENT, { uNoise: { value: ctx.noise }, uFromSide, uSize: { value: face } }));
    const { mesh: lines, from: startAt } = createRibbons(threads, false, {
      uSide, uNoise: { value: ctx.noise }, uFocal: { value: face / 2 }, uFarthest: { value: reach }, uShown: { value: 1 }, uLeast: { value: LEAST_AROUND }, uFrom: { value: new THREE.Vector3() },
    });
    const scenes = [oldest, lines].map((mesh) => { mesh.frustumCulled = false; return new THREE.Scene().add(mesh); });
    const draw = (scene, i) => {
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(cube, i);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
    };
    const total = threads.length / COLUMNS;
    for (let i = 0; i < 6 && !gone; i++) {
      lookTo(i);
      draw(scenes[0], i);
      yield face * face * 4;
      for (let from = 0; from < total && !gone; from += THREADS_AT_ONCE) {
        startAt(from);
        lines.geometry.instanceCount = Math.min(THREADS_AT_ONCE, total - from);
        draw(scenes[1], i);
        yield 9e6;
      }
    }
    for (const { geometry, material } of [oldest, lines]) { if (geometry !== triangle) geometry.dispose(); material.dispose(); }
  }
  function* lay(pieces, done) {
    for (;;) {
      const { value, done: finished } = pieces.next();
      if (gone) return;
      if (finished) { done(value); return; }
      yield 9e6;
    }
  }
  const inFlight = {
    uSide: { value: new THREE.Matrix4() }, uNoise: { value: ctx.noise }, uFocal: { value: 1000 }, uFarthest: { value: WEB_BLOCK_MPC / 2 }, uShown: { value: 0 }, uLeast: { value: least }, uFrom: { value: new THREE.Vector3() },
  };
  let flying = null; // the threads drawn in place, once they are found
  let shownInFlight = 0;
  let met = 0; // how much of the threads was seen on the way in
  const object = new THREE.Group();
  let paintedFor = -1; // seconds, or below zero until the cube is painted
  const painted = (async () => {
    const web = await fetchWeb();
    const { x, y, z } = toFrame(place.position, 'universe');
    let threads = null;
    await work.add('threads', lay(findThreads(web), (found) => { threads = found; }));
    if (gone) return;
    flying = createRibbons(largestThreads(threads, least), true, inFlight);
    flying.mesh.visible = false;
    flying.mesh.renderOrder = -1;
    object.add(flying.mesh);
    await view.compile(view.getLayer('universe'));
    await work.add('threads', lay(threadsAround(threads, [x, y, z], [10, reach]), (found) => { threads = found; }));
    if (!gone) await work.add('threads', paint(threads));
    if (!gone) paintedFor = 0;
  })().catch((error) => console.error('The threads behind the ending are missing.', error));

  const backdrop = new THREE.Mesh(triangle, new THREE.ShaderMaterial({
    ...blending, ...BACKDROP,
    uniforms: { uCube: { value: cube.texture }, uFromView: { value: fromView }, uLens: { value: new THREE.Vector2() }, uThreadsShown: { value: 0 }, uOldestShown: { value: 0 } },
  }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1;
  const group = createGroup(ctx, toView);
  object.add(backdrop, group.mesh);

  /** The threads the ship flies through, on the way here and on the fall home. */
  function showInFlight({ dt }, near) {
    const { trip, speedKmS } = ctx.flight.state;
    const { lyFromHome } = ctx.atlas;
    const wanted = trip?.targetId === place.id || trip?.skippable ? 1 : 0;
    shownInFlight += Math.min(1, dt / COME_SECONDS) * (wanted - shownInFlight);
    if (trip?.targetId === place.id) met = Math.max(met, shownInFlight * near);
    else if (near === 0) met = 0;
    const share = shownInFlight * (1 - near) * smooth(...MEASURED_MPC, (lyFromHome(view.cameraPosition()) * KM_PER_LIGHT_YEAR) / KM_PER_MPC)
      * smooth(TOO_FAST[1], TOO_FAST[0], speedKmS / KM_PER_MPC);
    if (!flying) return;
    flying.mesh.visible = share > 0.004;
    if (!flying.mesh.visible) return;
    inFlight.uShown.value = share;
    inFlight.uFocal.value = view.focalPx();
    const { width, height } = view.size;
    const wide = Math.tan((view.camera.fov * Math.PI) / 360);
    inFlight.uSide.value.set(height / width / wide, 0, 0, 0, 0, 1 / wide, 0, 0, 0, 0, 0, 0, 0, 0, -1, 0).multiply(turn.clone().transpose());
    const at = toFrame(view.cameraPosition(), 'universe');
    inFlight.uFrom.value.set(...[at.x, at.y, at.z].map((value) => value % WEB_BLOCK_MPC));
  }

  return {
    object, layer: 'universe',
    /** Settles when the threads and the glow are painted. The galaxies show before that. */
    painted,
    update({ frame, km }) {
      if (paintedFor >= 0) paintedFor += frame.dt;
      const { ending } = ctx.universe;
      const mpc = km / KM_PER_MPC;
      const near = smooth(...NEAR_MPC, mpc) * smooth(0, LATE_SECONDS, paintedFor);
      const { width, height, pixelRatio } = view.size;
      const q = view.camera.orientation;
      turn.makeRotationFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w));
      fromView.setFromMatrix4(turn);
      toView.copy(fromView).transpose().multiply(toApp);
      const { uniforms } = backdrop.material;
      const tall = Math.tan((view.camera.fov * Math.PI) / 360);
      uniforms.uLens.value.set((tall * width) / height, tall);
      uniforms.uThreadsShown.value = near * Math.max(met, smooth(...THREADS_SECONDS, ending.seconds));
      uniforms.uOldestShown.value = near * smooth(...OLDEST_SECONDS, ending.seconds) * OLDEST;
      backdrop.visible = near > 0;
      showInFlight(frame, near);

      const away = displacementKm(place.position, view.cameraPosition());
      const eye = group.uniforms.uEye.value;
      eye.set(dot(away, right), dot(away, up), dot(away, back)).divideScalar(KM_PER_MPC);
      group.uniforms.focal.value = view.focalPx();
      group.uniforms.uScreen.value.set(width * pixelRatio, height * pixelRatio);
      group.uniforms.uShown.value = smooth(400, 120, mpc);
    },
    dispose() {
      gone = true;
      flying?.mesh.geometry.dispose();
      flying?.mesh.material.dispose();
      for (const item of [cube, triangle, backdrop.material, group.mesh.geometry, group.mesh.material]) item.dispose();
    },
  };
}
const OLDEST = 0.012; // how bright: barely

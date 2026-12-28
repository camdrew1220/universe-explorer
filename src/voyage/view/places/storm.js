// The Storm Giant. Its clouds are a real volume: towers of violet cloud that stand around an open
// way from shelter to shelter, lit from inside by lightning. The way itself stays clear, so that the
// next arch can always be seen.
//
// The volume is drawn on its own, with fewer pixels, before the rest of the picture, and laid over it
// by one quad that stands where the storm begins, or `NEAR` meters in front of the eye once I am in it.
// So all that is nearer than that, above all my ship, keeps its sharp edge. What is solid and farther away is drawn once more as plain distances (layer
// `SOLID_LAYER`), which tells each ray where to end. `view/order.js` decides what belongs there.

import * as THREE from 'three';
import { TUNING as T } from '../../tuning.js';
import { RUNS, STAR, STORM, stormSpot, THINGS } from '../../rules/map.js';
import { createRandom, smooth, toward } from '../../rules/math.js';
import { pointAt } from '../../rules/race.js';
import { SHARED } from '../materials.js';
import { GRAIN } from './grain.js';

export const SOLID_LAYER = 1;
const NEAR = 32;
const R = STORM.radius;
export const HIGH = 470; // no cloud reaches higher
const REACH = 420; // meters from the open way that the map can tell apart
const MAP = 640;
const FLASHES = 4;
const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const CENTER = three(STORM.center);
const TO_STAR = three(STAR.center).sub(CENTER).normalize();
/** Share of the picture's width that the clouds are drawn with, and the most steps along a ray. */
const LEVELS = { low: { share: 0.5, steps: 52 }, medium: { share: 0.45, steps: 60 }, high: { share: 0.45, steps: 72 } };

/**
 * Where the open ways are. The whole globe lies flat in one round map with the top in its middle (`topOf` reads it):
 * red is how far a spot is from the nearest way today, measured so that the cloud begins at 62 however wide the canyon is there;
 * green is how far along the race that spot is, in runs; blue is how far it is from the old way, which was straight,
 * for the scene from the past; alpha says that it is the canyon. Whole numbers would be too coarse: they show as terraces.
 */
function paintWay() {
  const at = (id) => three(THINGS.find((thing) => thing.id === id).position).sub(CENTER);
  const enter = three(stormSpot(-80, 40, 90)).sub(CENTER);
  const leave = three(stormSpot(78, 40, 90)).sub(CENTER);
  const today = new Float32Array(MAP * MAP).fill(REACH);
  const old = new Float32Array(MAP * MAP).fill(REACH);
  const along = new Float32Array(MAP * MAP);
  const canyon = new Float32Array(MAP * MAP);
  const p = new THREE.Vector3();
  const scale = (R + 80) * 4 / MAP; // meters that a pixel is wide near the top
  /** Lays one open spot into the map. @param run where it is in the race, or null */
  const open = (map, spot, { stretch = 1, more = 0, run = null } = {}) => {
    const d = spot.clone().normalize();
    const shrink = 1 / Math.sqrt(2 + 2 * Math.max(-0.999, d.y));
    const u = (d.x * shrink * 0.5 + 0.5) * MAP;
    const v = (d.z * shrink * 0.5 + 0.5) * MAP;
    const reach = Math.ceil((REACH / stretch / scale) * 1.5);
    for (let j = Math.max(0, Math.floor(v - reach)); j < Math.min(MAP, v + reach); j++) {
      for (let i = Math.max(0, Math.floor(u - reach)); i < Math.min(MAP, u + reach); i++) {
        const x = ((i + 0.5) / MAP) * 2 - 1;
        const z = ((j + 0.5) / MAP) * 2 - 1;
        const flat = Math.min(1, x * x + z * z);
        const wide = 2 * Math.sqrt(1 - flat);
        const far = p.set(x * wide, 1 - 2 * flat, z * wide).setLength(R + 80).distanceTo(spot) * stretch + more;
        const n = j * MAP + i;
        if (far >= map[n]) continue;
        map[n] = far;
        if (map === old) continue;
        canyon[n] = run === null ? 0 : 1;
        if (run !== null) along[n] = run;
      }
    }
  };
  const straight = (map, ...way) => way.slice(1).forEach((to, i) => { for (let k = 0; k < 24; k++) open(map, way[i].clone().lerp(to, k / 24).setLength(R + 80)); });
  straight(old, enter, at('storm-1'), at('storm-2'), at('storm-3'), at('storm-lost'), leave);
  RUNS.forEach(({ points, long }, k) => points.forEach(({ position, s, wide }) => open(today, three(position).sub(CENTER).setLength(R + 80), { stretch: 62 / wide, run: k + s / long })));
  straight(today, enter, at('storm-1'));
  straight(today, at('storm-3'), at('storm-lost'), leave);
  open(today, at('storm-hidden').setLength(R + 80), { more: 25 }); // the hidden flower has a pocket of its own beside the canyon
  const data = new Uint16Array(MAP * MAP * 4);
  const half = THREE.DataUtils.toHalfFloat;
  for (let n = 0; n < MAP * MAP; n++) {
    data[n * 4] = half(Math.min(1, today[n] / REACH));
    data[n * 4 + 1] = half(along[n]);
    data[n * 4 + 2] = half(Math.min(1, old[n] / REACH));
    data[n * 4 + 3] = half(canyon[n]);
  }
  const texture = new THREE.DataTexture(data, MAP, MAP, THREE.RGBAFormat, THREE.HalfFloatType);
  Object.assign(texture, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true });
  return texture;
}

/** The shape of the clouds. `cloudAt(p)`: how many meters deep in the cloud `p` is, measured from the middle of the world. */
const CLOUD = `
  uniform sampler2D uWay; uniform float uTime, uWide, uTall, uOld, uFront, uShut;
  const float R = ${R.toFixed(1)};
  float square(float x) { return x * x; }
  float topOf(vec3 d, vec2 lumps, out float tower, out float open, out float room) {
    vec4 way = texture(uWay, d.xz / sqrt(2.0 + 2.0 * max(-0.999, d.y)) * 0.5 + 0.5);
    float off = mix(way.r, way.b, uOld) * ${REACH.toFixed(1)}, canyon = way.a * (1.0 - uOld);
    off += canyon * ((lumps.x - 0.42) * 34.0 + (lumps.y - 0.45) * 26.0); // its walls bulge like any cloud
    open = smoothstep(uWide + mix(62.0, 52.0, canyon), uWide + mix(165.0, 98.0, canyon), off);
    float great = textureLod(uNoise, d * 0.62 + vec3(uTime * 0.00025, 0.3, 0.0), 0.0).b;
    tower = smoothstep(0.42, 0.63, great + 0.15 * exp(-square((off - uWide - 235.0) / 105.0)));
    // The canyon has steep walls all along, and behind me it is shut.
    tower = max(tower, canyon * (0.5 + 0.5 * tower) * smoothstep(330.0, 120.0, off));
    float shut = uShut * canyon * smoothstep(uFront + 0.012, uFront - 0.022, way.g) * smoothstep(260.0, 100.0, off);
    open = max(open, shut);
    tower = max(tower, shut * 0.8);
    room = mix(1e4, max(0.0, 58.0 - off) * 0.9, canyon * smoothstep(0.06, 0.0, shut)); // meters to the wall, at least
    return 14.0 + open * (30.0 + 315.0 * tower * uTall);
  }`;

const MARCH = `
  precision highp float;
  in vec2 vUv; out vec4 outColor;
  ${GRAIN}${CLOUD}
  uniform mat4 uBack; uniform float uNear; uniform vec3 uEye, uAhead, uStarWay, uDeep, uBody, uLit; uniform sampler2D uSolid;
  uniform vec4 uFlash[${FLASHES + 1}]; uniform vec4 uShip; uniform float uCalm, uGloom; uniform int uSteps;
  void main() {
    vec4 a = uBack * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    vec3 way = normalize(a.xyz / a.w);
    vec3 eye = uEye;
    float b = dot(eye, way), c2 = dot(eye, eye);
    float outer = b * b - c2 + square(R + ${HIGH.toFixed(1)}), core = b * b - c2 + square(R - 24.0);
    if (outer < 0.0) { outColor = vec4(0.0); return; }
    float from = max(${NEAR.toFixed(1)}, -b - sqrt(outer)), until = -b + sqrt(outer);
    bool floor_ = core > 0.0 && -b - sqrt(core) > 0.0;
    if (floor_) until = min(until, -b - sqrt(core));
    until = min(until, from + 3200.0);
    float solid = texture(uSolid, vUv).r;
    bool blocked = solid * dot(way, uAhead) > uNear && solid < until; // what is nearer hides the quad by itself
    if (blocked) until = solid;
    if (until <= from) { outColor = vec4(0.0); return; }

    // Uneven steps, so that no contour lines appear: nine different ones, over and over, which the
    // nine reads below take out again without a trace.
    int cell = (int(gl_FragCoord.x) % 3) + 3 * (int(gl_FragCoord.y) % 3);
    float jitter = (float(int[9](1, 6, 4, 8, 3, 0, 5, 2, 7)[cell]) + 0.5) / 9.0;
    float t = from + jitter * 14.0, light = 1.0, within = -1.0, uneven = 0.84 + 0.32 * (float(int[9](4, 0, 7, 2, 6, 3, 1, 8, 5)[cell]) + 0.5) / 9.0;
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 80; i++) {
      if (i >= uSteps || t > until || light < 0.03) break;
      vec3 p = eye + way * t;
      float r = length(p), h = r - R, tower, open;
      vec3 d = p / r;
      vec2 lumps = textureLod(uNoise, p * 0.0021 + vec3(0.0, -uTime * 0.0004, 0.0), 0.0).rg;
      float room, top = topOf(d, lumps, tower, open, room);
      float swell = (28.0 + 130.0 * tower) * mix(0.4, 1.0, open);
      float deep = top - h + (lumps.r - 0.42) * swell;
      // Thin violet air lies over everything and gives the distance its color.
      float stride;
      float mist = 0.00034 * exp(-max(h, 0.0) / 150.0) * (1.0 - 0.5 * uCalm);
      if (deep < -34.0) {
        within = deep;
        stride = max(11.0 + (t - from) * 0.028 + from * 0.005, h < 330.0 ? min(-deep * 0.66 - 10.0, 10.0 + room) : -deep * 0.66 - 10.0);
        stride = min(stride * uneven, until - t + 1.0);
        float k = 1.0 - exp(-mist * stride);
        sum += light * k * mix(uBody, uLit, 0.25 + 0.3 * max(0.0, dot(way, uStarWay))) * 0.9;
        light *= 1.0 - k;
        t += stride;
        continue;
      }
      vec4 mid = textureLod(uNoise, TURN_A * p * 0.0076 + vec3(uTime * 0.0011, 0.0, 0.0), clamp(t * 0.0012 - 0.6, 0.0, 3.0));
      deep += (mid.r - 0.42) * 46.0;
      if (t < 900.0) deep -= (1.0 - textureLod(uNoise, TURN_B * p * 0.027 - vec3(0.0, uTime * 0.003, 0.0), clamp(t * 0.005 - 0.7, 0.0, 4.0)).g) * 30.0 * smoothstep(900.0, 300.0, t) * smoothstep(60.0, 0.0, deep);
      if (t < 260.0) deep -= (1.0 - textureLod(uNoise, TURN_A * p * 0.083 + vec3(0.0, uTime * 0.006, 0.0), clamp(t * 0.012 - 0.7, 0.0, 3.0)).g) * 11.0 * smoothstep(260.0, 90.0, t) * smoothstep(40.0, 0.0, deep);
      within = deep;
      stride = (7.0 + (t - from) * 0.021 + from * 0.005) * uneven * (1.0 + 0.7 * smoothstep(25.0, 100.0, deep) * smoothstep(60.0, 200.0, t)); // deep inside there is less to see
      float thick = smoothstep(-2.0, 30.0, deep) * 0.03 * (0.14 + 0.86 * smoothstep(30.0, 230.0, t)); // thin right around the eye, so that from inside its shapes still show
      // Deep inside there are hollows and thicker banks, so that flying through it is never one flat color.
      thick *= mix(1.0, 0.06 + 2.1 * smoothstep(0.36, 0.68, mid.r * 0.7 + mid.b * 0.3), smoothstep(20.0, 90.0, deep) * smoothstep(800.0, 200.0, t));
      if (thick > 0.0003) {
        float k = 1.0 - exp(-(thick + mist) * stride);
        // Toward the star: how much cloud stands in between.
        vec3 q = p + uStarWay * 62.0;
        float shade = top - (length(q) - R) + (textureLod(uNoise, q * 0.0021 + vec3(0.0, -uTime * 0.0004, 0.0), 0.0).r - 0.42) * swell + (mid.r - 0.42) * 30.0;
        float sun = exp(-max(0.0, shade + 14.0) * 0.034);
        float lift = smoothstep(-30.0, 330.0, h);
        float soft = 1.0 - exp(-max(deep, 0.0) * 0.07);
        vec3 body = mix(uDeep, uBody, clamp(0.12 + 0.75 * lift + 0.35 * (mid.r - 0.4) + 0.3 * (1.0 - soft), 0.0, 1.0));
        vec3 c = body * (0.62 + 0.38 * sun) + uLit * sun * (0.16 + 0.84 * lift * lift) * (0.5 + 0.5 * soft);
        // Lightning, deep inside: near its heart the cloud itself burns.
        for (int f = 0; f <= ${FLASHES}; f++) {
          if (uFlash[f].w < 0.002) continue;
          float far = length(p - uFlash[f].xyz);
          c += vec3(0.52, 0.4, 1.0) * uFlash[f].w * (1.3 * exp(-far / 40.0) + 0.1 * exp(-far / 150.0)) * (0.55 + 0.9 * mid.r);
        }
        c += vec3(1.0, 0.6, 0.28) * uShip.w * exp(-length(p - uShip.xyz) / 46.0);
        sum += light * k * c;
        light *= 1.0 - k;
      }
      t += stride;
    }
    // What little would still shine through a thick cloud is cloud too, also where the steps ran out inside it.
    if (light < 0.03 || (within > 12.0 && t < until && light < 0.6)) { sum /= 1.0 - light; light = 0.0; }
    if (t < until && length(eye + way * t) - R < 260.0) { sum += light * mix(uBody, uLit, 0.2) * 0.8; light = 0.0; }
    // Below the clouds there is no light at all.
    if (floor_ && !blocked && t > until) { sum += light * uDeep * 0.6; light = 0.0; }
    sum *= 1.0 - 0.78 * uGloom;
    outColor = vec4(sum, 1.0 - light);
  }`;

export function createStorm() {
  const object = new THREE.Group();
  object.position.copy(CENTER);
  const uniforms = {
    uNoise: SHARED.uNoise, uTime: SHARED.uTime, uWay: { value: paintWay() }, uWide: { value: 0 }, uTall: { value: 1 }, uOld: { value: 0 }, uFront: { value: 0 }, uShut: { value: 0 },
    uBack: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uAhead: { value: new THREE.Vector3() }, uNear: { value: NEAR }, uStarWay: { value: TO_STAR }, uSolid: { value: null },
    uDeep: { value: new THREE.Color(0.016, 0.007, 0.05) }, uBody: { value: new THREE.Color(0.15, 0.075, 0.33) }, uLit: { value: new THREE.Color(0.95, 0.42, 0.62) },
    uFlash: { value: Array.from({ length: FLASHES + 1 }, () => new THREE.Vector4()) }, uShip: { value: new THREE.Vector4() },
    uCalm: { value: 0 }, uGloom: { value: 0 }, uSteps: { value: 48 },
  };

  // A thin breath of violet around its edge.
  const air = new THREE.Mesh(new THREE.SphereGeometry(R + 330, 64, 40), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 1 }, uStarWay: uniforms.uStarWay },
    vertexShader: 'varying vec3 vN, vV; void main() { vec4 at = modelMatrix * vec4(position, 1.0); vN = normalize(position); vV = normalize(cameraPosition - at.xyz); gl_Position = projectionMatrix * viewMatrix * at; }',
    fragmentShader: `varying vec3 vN, vV; uniform float uPower; uniform vec3 uStarWay;
      void main() {
        float deep = max(0.0, -dot(normalize(vN), normalize(vV)));
        float k = pow(smoothstep(0.0, 0.64, deep), 4.0) * smoothstep(0.95, 0.62, deep);
        gl_FragColor = vec4(mix(vec3(0.16, 0.08, 0.36), vec3(0.7, 0.28, 0.42), smoothstep(-0.3, 0.7, dot(vN, uStarWay))) * k * uPower * 0.4, 1.0);
      }`,
  }));
  object.add(air);

  // The volume, on its own picture.
  const march = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms, fragmentShader: MARCH,
    vertexShader: 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  }));
  march.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  march.frustumCulled = false;
  const stage = new THREE.Scene().add(march);
  const flat = new THREE.Camera();
  const picture = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  const solids = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const plain = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: '#include <common>\n#include <morphtarget_pars_vertex>\nvarying vec3 vAt; void main() { #include <begin_vertex>\n#include <morphtarget_vertex>\n#include <project_vertex>\nvAt = mvPosition.xyz; }'.replace('{ #', '{\n#'),
    fragmentShader: 'varying vec3 vAt; void main() { gl_FragColor = vec4(length(vAt)); }',
  });
  const over = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uPicture: { value: picture.texture }, uSolid: { value: solids.texture }, uTexel: { value: new THREE.Vector2() }, uDepth: { value: 0 } },
    vertexShader: 'varying vec2 vUv2; uniform float uDepth; void main() { vUv2 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, uDepth, 1.0); }',
    fragmentShader: `varying vec2 vUv2; uniform sampler2D uPicture, uSolid; uniform vec2 uTexel;
      void main() { // the pattern of uneven steps repeats every three pixels: nine reads take it out
        // Beside something solid, reads with more cloud count for more, or the sky would shine through along
        // its edge. Anywhere else that would turn the soft edges of the clouds into steps.
        vec4 plain_ = vec4(0.0), sum = vec4(0.0);
        float all_ = 0.0, solid = 0.0;
        for (int i = 0; i < 9; i++) {
          vec2 at = vUv2 + uTexel * vec2(float(i % 3) - 1.0, float(i / 3) - 1.0);
          vec4 one = texture2D(uPicture, at);
          if (i % 2 == 0) solid = max(solid, texture2D(uSolid, at).r); // the middle and the corners are enough to find an edge
          plain_ += one;
          sum += one * (0.03 + one.a);
          all_ += 0.03 + one.a;
        }
        gl_FragColor = solid > 0.0 ? sum / all_ : plain_ / 9.0;
      }`,
  }));
  over.frustumCulled = false;
  over.renderOrder = 4;

  const random = createRandom(61);
  const bolts = Array.from({ length: FLASHES }, (_, i) => ({ wait: 0.6 + i * 0.9, age: 9, strong: 1 }));
  let calmed = 0;
  let bright = 0;
  /** In the race two of the lights have a task: the first burns in the storm behind me, the second in the wall of the next bend. */
  const goes = [0, 0];
  function lightTheWay(flash, i, { race, time }, dt, still) {
    const { bends, long } = RUNS[race.run];
    const next = bends.find(({ s }) => s > race.s - 10);
    const flicker = still ? 0.7 : 0.55 + 0.45 * Math.max(0, Math.sin(time * 9 + i * 2) * Math.sin(time * 23.7 + i)) + 0.7 * Math.max(0, Math.sin(time * 3.1 + i) - 0.75);
    const wanted = i === 0 ? 1.7 : next ? 1.3 * smooth(420, 190, next.s - race.s) : 0;
    goes[i] += (wanted - goes[i]) * toward(dt, 3);
    const at = i === 0 ? pointAt(race.run, Math.max(0, race.front - 20)).position : next?.wall ?? pointAt(race.run, long).position;
    flash.set(at.x - CENTER.x, at.y - CENTER.y, at.z - CENTER.z, goes[i] * flicker);
    if (i === 1 && !next) flash.w = 0;
  }
  const ball = new THREE.Sphere(CENTER, R + HIGH);
  const view = new THREE.Frustum();
  const seen = new THREE.Matrix4();
  return {
    object, over, center: STORM.center, within: 9000,
    update({ state, dt, far, events, reducedMotion, gloom, staged }) {
      uniforms.uGloom.value = gloom; // a memory is darker than the storm of today, and nothing outshines the end
      calmed += ((state.done.storm ? 1 : 0) - calmed) * toward(dt, 0.35);
      uniforms.uCalm.value = calmed;
      uniforms.uTall.value = 1 - 0.6 * smooth(1700, 3000, far); // they rise as I come near, and from the Husk they leave the star free
      uniforms.uWide.value += ((staged ? 170 : 0) - uniforms.uWide.value) * (staged ? 1 : toward(dt, 2));
      uniforms.uBody.value.setRGB(0.075 + 0.05 * calmed, 0.034 + 0.035 * calmed, 0.17 + 0.03 * calmed);
      uniforms.uLit.value.setRGB(0.62 + 0.25 * calmed, 0.24 + 0.16 * calmed, 0.42 + 0.02 * calmed);
      uniforms.uOld.value = staged ? 1 : 0;
      const { race } = state;
      const racing = race.run !== null && race.caught === null && !staged;
      if (race.run !== null) uniforms.uFront.value = race.run + race.front / RUNS[race.run].long;
      uniforms.uShut.value = staged ? 0 : race.shut;
      const flashes = uniforms.uFlash.value;
      const { strike } = state;
      if (strike) flashes[FLASHES].set(strike.position.x - CENTER.x, strike.position.y - CENTER.y, strike.position.z - CENTER.z, 0);
      if (events.some(({ type, shows }) => type === 'strike' && !shows)) bright = reducedMotion ? 1 : 4.5;
      bright *= Math.exp(-dt * (reducedMotion ? 2.5 : 6));
      flashes[FLASHES].w = bright + (strike && !strike.struck ? (strike.seconds / T.storm.warning) ** 2 * 1.5 : 0);
      // Far lightning, again and again, in the towers around me.
      const p = state.ship.position;
      bolts.forEach((bolt, i) => {
        bolt.age += dt;
        if (racing && i < 2) { lightTheWay(flashes[i], i, state, dt, reducedMotion); bolt.wait = 1; return; }
        bolt.wait -= dt;
        if (bolt.wait <= 0) {
          const spot = far < 2600 ? new THREE.Vector3(p.x, p.y, p.z).sub(CENTER) : new THREE.Vector3(random() - 0.5, 0.2 + random(), random() - 0.1).normalize();
          spot.normalize();
          if (far < 2600) spot.add(new THREE.Vector3(random() - 0.5, 0, random() - 0.62).multiplyScalar(0.95)).normalize();
          spot.multiplyScalar(R + 20 + 190 * random());
          // Never so near that it fills the whole view.
          const apart = spot.clone().add(CENTER).sub(p);
          if (apart.length() < 380) spot.add(apart.setLength(380 - apart.length()));
          flashes[i].set(spot.x, spot.y, spot.z, 0);
          Object.assign(bolt, { age: 0, wait: 1.4 + 4.2 * random(), strong: 0.5 + 1.5 * random() ** 2 });
        }
        // Two or three beats, then a slow fading.
        const t = bolt.age;
        const beat = reducedMotion ? smooth(0, 0.7, t) * Math.exp(-t * 1.2) * 0.8 : Math.exp(-t * 9) + 0.8 * Math.exp(-((t - 0.16) ** 2) / 0.0012) + 0.55 * Math.exp(-((t - 0.34) ** 2) / 0.004) + 0.22 * Math.exp(-t * 2.4);
        flashes[i].w = t > 4 ? 0 : bolt.strong * beat * 1.5 * (1 - 0.85 * calmed);
      });
      uniforms.uShip.value.set(p.x - CENTER.x, p.y - CENTER.y, p.z - CENTER.z, staged ? 0 : 0.22 * Math.min(1, state.light / 60) + 0.5 * state.give.flow);
      air.material.uniforms.uPower.value = (1 - 0.7 * gloom) * smooth(R + 300, R + 1500, far);
    },
    /** Draws the clouds, before everything else. @param size of the whole picture, in its own pixels */
    paint({ renderer, scene, camera, width, height, quality }) {
      over.visible = object.visible && view.setFromProjectionMatrix(seen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsSphere(ball);
      if (!over.visible) return;
      const { share, steps } = LEVELS[quality] ?? LEVELS.medium;
      const w = Math.max(4, Math.round(width * share));
      const h = Math.max(4, Math.round(height * share));
      if (picture.width !== w || picture.height !== h) { picture.setSize(w, h); solids.setSize(w, h); }
      uniforms.uSteps.value = steps;
      const { layers } = camera;
      const kept = layers.mask;
      layers.set(SOLID_LAYER);
      scene.overrideMaterial = plain;
      renderer.setRenderTarget(solids);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      layers.mask = kept;
      uniforms.uSolid.value = solids.texture;
      // Directions only, so that the eye's own place cannot take away their sharpness.
      uniforms.uBack.value.copy(camera.matrixWorld).setPosition(0, 0, 0).multiply(camera.projectionMatrixInverse);
      uniforms.uEye.value.copy(camera.position).sub(CENTER);
      camera.getWorldDirection(uniforms.uAhead.value);
      const near = Math.max(NEAR, -uniforms.uAhead.value.dot(uniforms.uEye.value) - R - HIGH);
      uniforms.uNear.value = near;
      renderer.setRenderTarget(picture);
      renderer.render(stage, flat);
      over.material.uniforms.uTexel.value.set(1 / w, 1 / h);
      const p = camera.projectionMatrix.elements;
      over.material.uniforms.uDepth.value = (p[10] * -near + p[14]) / near;
    },
  };
}

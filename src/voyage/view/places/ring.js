// The Ringed World: a pale world of ice, half in the last light of the star, inside wide rings of
// ice and gold dust. The rings are three things that melt into each other: a disk from far off,
// drifting blocks of ice near by, and the dust itself, with the shadow of the world lying across it.

import * as THREE from 'three';
import { ICE, RING, RING_AXES, ringSpot, STAR } from '../../rules/map.js';
import { clamp, createRandom, smooth, toward } from '../../rules/math.js';
import { glowPoints, SHARED } from '../materials.js';
import { GRAIN } from './grain.js';
import { DUST, DUST_OVER, iceGeometry, iceMaterial } from './ice.js';

const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const TO_STAR = three(STAR.center).sub(three(RING.center)).normalize();
const SHINE = new THREE.Color(0.25, 0.41, 0.64);
const VARYINGS = 'varying vec3 vAt, vWorldAt;';
const VERTEX = `${VARYINGS} void main() { vAt = position; vec4 at = modelMatrix * vec4(position, 1.0); vWorldAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`;

/** The rings from the inside to the outside: how dense, and how gold. Hundreds of ringlets, a few real gaps. */
const LANES = 1024;
function paintLanes() {
  const random = createRandom(17);
  const waves = Array.from({ length: 26 }, (_, i) => ({ often: 1.6 * 1.32 ** i, phase: random() * 6.28, strong: 1 / (1 + i * 0.16) }));
  const gaps = [{ at: 0.2, wide: 0.012 }, { at: 0.47, wide: 0.026 }, { at: 0.505, wide: 0.004 }, { at: 0.79, wide: 0.012 }, { at: 0.9, wide: 0.005 }];
  const lanes = new Float32Array(LANES);
  const golden = new Float32Array(LANES);
  for (let i = 0; i < LANES; i++) {
    const t = i / (LANES - 1);
    let sum = 0;
    let all = 0;
    for (const { often, phase, strong } of waves) { if (often > LANES / 3) break; sum += strong * Math.sin(t * often * 6.28 + phase + 2 * Math.sin(t * often * 1.7 + phase * 3)); all += strong; }
    let k = smooth(-0.42, 0.42, (sum / all) * 2.3);
    k = 0.12 + 0.88 * k;
    k *= smooth(0, 0.05, t) * smooth(1, 0.93, t) * (0.45 + 0.55 * smooth(0.05, 0.4, t));
    for (const { at, wide } of gaps) k *= 0.04 + 0.96 * smooth(wide, wide * 1.6 + 0.003, Math.abs(t - at));
    lanes[i] = k;
    golden[i] = clamp(0.5 + 0.55 * Math.sin(t * 13 + 0.6) * Math.sin(t * 31 + 2) + 0.35 * (sum / all) * 2 + 0.25 * (t - 0.4));
  }
  const data = new Uint8Array(LANES * 4);
  lanes.forEach((k, i) => data.set([golden[i] * 255, k * 255, 0, 255], i * 4));
  const texture = new THREE.DataTexture(data, LANES, 1, THREE.RGBAFormat);
  Object.assign(texture, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true });
  return { texture, density: (radius) => lanes[clamp(Math.round(((radius - RING.inner) / (RING.outer - RING.inner)) * (LANES - 1)), 0, LANES - 1)] ?? 0 };
}

const LANE = `
  uniform sampler2D uLanes;
  vec2 laneAt(float r) { float t = (r - ${RING.inner.toFixed(1)}) / ${(RING.outer - RING.inner).toFixed(1)}; return t < 0.0 || t > 1.0 ? vec2(0.5, 0.0) : texture2D(uLanes, vec2(t, 0.5)).rg; }
  // How much of the star's light reaches a spot past the world itself. @param at from its middle
  float pastWorld(vec3 at, vec3 star) {
    float along = dot(at, star);
    float off = length(at - star * along);
    return along > 0.0 ? 1.0 : smoothstep(${(RING.radius * 0.93).toFixed(1)}, ${(RING.radius * 1.06).toFixed(1)}, off);
  }`;

export function createRing() {
  const object = new THREE.Group();
  object.position.copy(three(RING.center));
  const up = three(RING_AXES.n);
  DUST.uRingUp.value.copy(up);
  const lanes = paintLanes();
  const light = { uKey: { value: new THREE.Color(1, 0.7, 0.42) }, uStarWay: { value: TO_STAR } };
  const shared = { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uLanes: { value: lanes.texture }, ...light, ...DUST };

  // The world: bands of pale cloud over blue ice. Its night side still glows a little, blue.
  const planet = new THREE.Mesh(new THREE.SphereGeometry(RING.radius, 96, 64), new THREE.ShaderMaterial({
    uniforms: shared, vertexShader: VERTEX,
    fragmentShader: `${GRAIN}${LANE}${DUST_OVER}${VARYINGS} uniform float uTime; uniform vec3 uKey, uStarWay;
      void main() {
        vec3 d = normalize(vAt), n = normalize(vWorldAt - uRingAt), eye = normalize(cameraPosition - vWorldAt);
        float drift = uTime * 0.0006;
        // Bands, pulled into curls where they rub against each other.
        vec3 curl = grain(d * vec3(0.7, 1.6, 0.7) + vec3(drift, 0.0, 0.0)).rgb - 0.5;
        vec3 curl2 = grain(TURN_A * d * 2.1 + curl * 0.3).rgb - 0.5;
        float high = d.y + curl.b * 0.13 + curl2.b * 0.045;
        float bands = grain(vec3(0.31, high * 1.35, 0.7)).b * 0.6 + grain(vec3(0.7, high * 3.6, 0.2)).b * 0.4;
        float silk = grain(vec3(d.x * 1.4, high * 9.0, d.z * 1.4) + curl2 * 0.35).a;
        float fine = grain(vec3(d.x * 3.0, high * 24.0, d.z * 3.0) + curl2 * 0.5).b;
        float veil = smoothstep(0.42, 0.62, bands);
        vec3 c = mix(vec3(0.2, 0.34, 0.5), vec3(0.8, 0.86, 0.9), veil);
        c = mix(c, vec3(0.88, 0.74, 0.56), 0.6 * smoothstep(0.52, 0.7, grain(vec3(0.1, high * 2.1 + 0.4, 0.5)).b));
        c *= 0.72 + 0.38 * silk + 0.28 * (fine - 0.5);
        // Oval storms, white, along two of the bands.
        float ovals = smoothstep(0.8, 0.96, grain(vec3(atan(d.z, d.x) * 0.32, high * 0.9 + 0.37, 0.12)).r) * smoothstep(0.5, 0.2, abs(d.y));
        c = mix(c, vec3(0.95, 0.95, 0.92), 0.5 * ovals);
        float sun = dot(n, uStarWay);
        float day = smoothstep(-0.16, 0.7, sun);
        // The shadow of the rings: hundreds of fine lines across the day side.
        float climb = dot(uStarWay, uRingUp), h = dot(vWorldAt - uRingAt, uRingUp);
        vec3 through = (vWorldAt - uRingAt) - uStarWay * (h / climb);
        float shade = h / climb < 0.0 ? laneAt(length(through)).y : 0.0;
        float facing = max(0.0, dot(n, eye));
        vec3 lit = c * uKey * day * 1.35 * (1.0 - 0.8 * shade);
        lit += c * uShine * (0.2 + 0.16 * silk) * (0.35 + 0.65 * facing);
        // Air: a thin bright edge, gold toward the star and blue everywhere else.
        float rim = pow(abs(1.0 - facing), 3.2);
        lit += rim * (uShine * 0.55 + uKey * vec3(1.0, 0.86, 0.7) * 1.5 * smoothstep(-0.35, 0.5, sun));
        vec4 hidden = dustOver(cameraPosition, vWorldAt);
        gl_FragColor = vec4(lit * 0.72 * (1.0 - hidden.w) + hidden.rgb, 1.0);
      }`,
  }));
  planet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
  const air = new THREE.Mesh(new THREE.SphereGeometry(RING.radius * 1.06, 96, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: shared, vertexShader: VERTEX,
    fragmentShader: `${VARYINGS} uniform vec3 uKey, uStarWay, uShine, uRingAt;
      void main() {
        vec3 n = normalize(vWorldAt - uRingAt), eye = normalize(cameraPosition - vWorldAt);
        float deep = max(0.0, -dot(n, eye)); // from 0 at the outer edge
        float k = pow(abs(deep / 0.34), 2.6) * step(deep, 0.36);
        gl_FragColor = vec4((uShine * 0.3 + uKey * 0.9 * smoothstep(-0.3, 0.6, dot(n, uStarWay))) * min(k, 1.0), 1.0);
      }`,
  }));

  // The disk, from far off. Close by it thins out, and the ice and the dust take its place.
  const disk = new THREE.Mesh(new THREE.RingGeometry(RING.inner, RING.outer, 192, 1), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: shared, vertexShader: VERTEX,
    fragmentShader: `${GRAIN}${LANE}${DUST_OVER}${VARYINGS} uniform vec3 uKey, uStarWay;
      void main() {
        vec3 to = vWorldAt - cameraPosition;
        float far = length(to), r = length(vAt.xy);
        vec3 way = to / far;
        vec2 lane = laneAt(r);
        // Short arcs and clumps, so that it is never a printed record.
        float turn = atan(vAt.y, vAt.x);
        vec4 g = grain(vec3(turn * 1.3, r * 0.021, 0.4));
        float clumps = 0.72 + 0.56 * g.b;
        float flat_ = abs(dot(way, uRingUp));
        float a = 1.0 - exp(-lane.y * clumps * 1.5 / max(0.16, flat_));
        a *= mix(0.05, 0.92, smoothstep(160.0, 1000.0, far));
        // Near by, single grains.
        float near = smoothstep(900.0, 250.0, far);
        // drawn out along the way they circle.
        float grains = grain(vec3(turn * 7.0, r * 0.19, 0.2)).b * 0.6 + grain(vec3(turn * 19.0, r * 0.47, 0.6)).g * 0.5;
        a *= mix(1.0, 0.1 + 2.1 * smoothstep(0.38, 0.8, grains), near);
        vec3 c = mix(vec3(0.6, 0.76, 0.98), vec3(1.0, 0.74, 0.42), smoothstep(0.25, 0.95, lane.x));
        float past = pastWorld(vWorldAt - uRingAt, uStarWay);
        float behind = pow(max(0.0, dot(way, uStarWay)), 6.0); // light that comes through toward the eye
        vec3 lit = c * uKey * past * (0.5 + 2.2 * behind) + c * uShine * 0.42 * smoothstep(1100.0, 480.0, r);
        gl_FragColor = vec4(lit * min(a, 1.0), min(a, 1.0) * 0.86);
      }`,
  }));
  disk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), up);

  // The dust in the air of the rings, behind everything solid: gold clouds, and the world's long shadow.
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...shared, uBack: { value: new THREE.Matrix4() } },
    vertexShader: `uniform mat4 uBack; varying vec3 vWay;
      void main() { vec4 a = uBack * vec4(position.xy, 1.0, 1.0); vWay = a.xyz / a.w - cameraPosition; gl_Position = vec4(position.xy, 0.99999, 1.0); }`,
    fragmentShader: `${GRAIN}${LANE}${DUST_OVER} varying vec3 vWay; uniform float uTime; uniform vec3 uKey, uStarWay;
      void main() {
        vec3 way = normalize(vWay);
        float h = dot(cameraPosition - uRingAt, uRingUp), climb = dot(way, uRingUp);
        // From where the ray comes into the layer to where it leaves it.
        const float DEEP = 105.0;
        float a = (-sign(climb) * DEEP - h) / (abs(climb) < 1e-4 ? 1e-4 * sign(climb + 1e-9) : climb), b = (sign(climb) * DEEP - h) / (abs(climb) < 1e-4 ? 1e-4 * sign(climb + 1e-9) : climb);
        float from = clamp(a, 0.0, 1900.0), until = clamp(b, 0.0, 1900.0);
        if (until <= from) discard;
        const int STEPS = 12;
        float stride = (until - from) / float(STEPS), t = from + stride * weave(gl_FragCoord.xy), light = 1.0;
        vec3 sum = vec3(0.0);
        for (int i = 0; i < STEPS; i++) {
          vec3 at = cameraPosition + way * t - uRingAt;
          float high = dot(at, uRingUp), r = length(at - uRingUp * high);
          float thick = exp(-abs(high) / 34.0) * smoothstep(1100.0, 900.0, r) * smoothstep(470.0, 580.0, r);
          if (thick > 0.01) {
            float cloud = smoothstep(0.3, 0.72, grain(at * vec3(0.0021) + vec3(uTime * 0.0008, 0.0, 0.0)).b * 0.7 + grain(TURN_A * at * 0.0083).b * 0.3);
            float k = 1.0 - exp(-thick * (0.15 + 1.7 * cloud) * stride * 0.0021 * uDustPower * 0.8);
            float past = pastWorld(at, uStarWay);
            sum += light * k * (dustLight(way, at + uRingAt) * (0.12 + 0.88 * past) + uShine * 0.07);
            light *= 1.0 - k;
          }
          t += stride;
        }
        gl_FragColor = vec4(sum, 1.0 - light);
      }`,
  }));
  haze.frustumCulled = false;
  haze.renderOrder = 1;
  object.add(planet, air, disk, haze);

  // Ice, from blocks as large as a house down to gravel. The large ones can be bumped into.
  const ice = iceMaterial();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const random = createRandom(8);
  const spin = () => turn.setFromEuler(new THREE.Euler(random() * 6, random() * 6, random() * 6));
  const near = new THREE.Group();
  const SHAPES = 6;
  const blocks = Array.from({ length: SHAPES }, (_, s) => new THREE.InstancedMesh(iceGeometry(s + 1, 5), ice, Math.ceil(ICE.length / SHAPES)));
  ICE.forEach(({ position, radius }, i) => {
    size.set(radius, radius * (0.75 + 0.3 * random()), radius);
    blocks[i % SHAPES].setMatrixAt(Math.floor(i / SHAPES), matrix.compose(three(position).sub(object.position), spin(), size));
  });
  const SMALL = 4400;
  const gravel = Array.from({ length: 4 }, (_, s) => new THREE.InstancedMesh(iceGeometry(s + 20, 1, 11), ice, SMALL / 4));
  for (let i = 0; i < SMALL; i++) {
    let radius;
    do radius = RING.inner + (RING.outer - RING.inner) * random() ** 0.8; while (random() > lanes.density(radius) + 0.05); // where the rings are dense
    const at = ringSpot(random() * 360, radius, (random() + random() - 1) * 46);
    size.setScalar(0.5 + 5 * random() ** 5);
    size.y *= 0.6 + 0.8 * random();
    gravel[i % 4].setMatrixAt(Math.floor(i / 4), matrix.compose(three(at).sub(object.position), spin(), size));
  }
  // Gold: loose grains that catch the light.
  const GOLD = 7000;
  const gold = glowPoints({ count: GOLD, sizeMin: 1.3 });
  for (let i = 0; i < GOLD; i++) {
    let radius;
    do radius = RING.inner + (RING.outer - RING.inner) * random(); while (random() > lanes.density(radius) + 0.12);
    const at = ringSpot(random() * 360, radius, (random() + random() - 1) * 52);
    const k = 0.22 + 1.1 * random() ** 5;
    gold.set(i, at.x - RING.center.x, at.y - RING.center.y, at.z - RING.center.z, k, 0.64 * k, 0.24 * k, 0.5 + 1.4 * random() ** 5);
  }
  gold.done();
  near.add(...blocks, ...gravel, gold.points);
  for (const mesh of [...blocks, ...gravel]) mesh.frustumCulled = false;
  object.add(near);
  let power = 0;
  return {
    object, center: RING.center, size: RING.outer, within: 9000,
    update({ state, far, dt, camera, tone }) {
      near.visible = far < 2600;
      const inside = far < RING.reach * 1.5 ? 1 : 0;
      power += (inside - power) * toward(dt || 1, 0.8);
      DUST.uDustPower.value = power;
      DUST.uDust.value.copy(tone.dust).multiplyScalar(0.55);
      DUST.uShine.value.copy(SHINE).lerp(tone.shine, power);
      haze.visible = power > 0.01;
      if (haze.visible) haze.material.uniforms.uBack.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    },
  };
}

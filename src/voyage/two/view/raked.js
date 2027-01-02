// The ground under The Last to Leave: dust that its heartbeat has combed into rings, for longer
// than anyone could count. Each beat still runs out along them. A few stones lie in it, with rings of their
// own, and pale light falls on it from high above.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { createRandom, smooth } from '../../rules/math.js';
import { createDust } from '../../view/air.js';
import { lightOf, SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { cragGeometry } from '../../view/places/forms.js';
import { stoneMaterial } from '../../view/places/grown.js';
import { STAY } from '../map.js';

const DEEP = 205; // meters from the ship down to it
const REACH = 1500;
const FALLS = new THREE.Vector3(0.34, -1, 0.2).normalize(); // the way the light falls
// Around the middle: across, along, how wide. No two are alike and none are in a row.
const STONES = [[-330, 210, 46], [410, 120, 30], [150, 470, 62], [-520, -240, 74], [300, -420, 38], [-120, -640, 55], [760, -260, 80], [-760, 420, 58], [590, 640, 44]];
// Where light comes down: across, along, how wide, how bright.
const SHAFTS = [[-150, 300, 60, 1], [240, 210, 34, 0.7], [330, -160, 85, 0.9], [-420, 60, 48, 0.8], [-260, -330, 95, 0.75], [60, -520, 52, 0.8], [560, 380, 70, 0.8], [-60, 620, 90, 0.7], [-700, 330, 60, 0.6], [690, -480, 90, 0.7]];
const list = (all) => all.map((four) => new THREE.Vector4(...four, 0));

function createGround(uniforms) {
  const geometry = new THREE.PlaneGeometry(2 * REACH, 2 * REACH, 150, 150);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...uniforms, uStones: { value: list(STONES) }, uShafts: { value: list(SHAFTS) } },
    vertexShader: `${GRAIN} varying vec2 vAt; varying vec3 vWorld;
      void main() {
        vAt = position.xz; vec3 p = position;
        p.y += 34.0 * (textureLod(uNoise, vec3(vAt * 0.0011, 0.3), 0.0).r - 0.45) * smoothstep(60.0, 500.0, length(vAt));
        vec4 w = modelMatrix * vec4(p, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `${GRAIN} varying vec2 vAt; varying vec3 vWorld;
      uniform vec4 uStones[${STONES.length}], uShafts[${SHAFTS.length}]; uniform vec3 uRgb, uFalls; uniform float uSince, uBeat, uClear, uShown, uTime;
      const float EACH = 23.0; // from one furrow to the next
      // How far out one is, in the rings of whatever is nearest.
      float outward(vec2 p, out float stone) {
        vec2 off = vec2(grain(vec3(p * 0.0011, 0.1)).r, grain(vec3(p.yx * 0.0011, 0.6)).r) - 0.45;
        float r = length(p + off * 60.0); stone = 0.0;
        for (int i = 0; i < ${STONES.length}; i++) {
          vec4 s = uStones[i]; float far = length(p + off * 9.0 - s.xy), own = s.z * 1.25 + EACH * 3.0;
          if (far < own) { r = far; stone = 1.0; }
        }
        return r;
      }
      float high(vec2 p) {
        float stone, r = outward(p, stone), t = fract(r / EACH);
        return 3.6 * pow(abs(sin(3.14159 * t)), 0.62) + 1.1 * abs(sin(3.14159 * t * 4.0)); // a broad furrow, and the teeth of the comb in it
      }
      // From below it is a ceiling of dust that hangs down in soft folds, and the heartbeat shows through where it is thin.
      float hangs(vec2 p) {
        vec4 a = grain(vec3(p * 0.0017, 0.5 + uTime * 0.0006)), b = grain(vec3(p.yx * 0.0049 + a.rg * 0.2, 0.1 + uTime * 0.0009));
        return a.r * 90.0 + b.r * 34.0 + grain(vec3(p * 0.017 + b.rg * 0.12, 0.8)).r * 7.0;
      }
      float edgeAt(float r, float slow) { return smoothstep(${REACH.toFixed(1)}, ${(REACH * 0.55).toFixed(1)}, r + 300.0 * (slow - 0.45)); }
      void below(vec3 to, float far) {
        vec4 broad = grain(vec3(vAt * 0.0019, 0.6)); float e = 3.0 + far * 0.008, h = hangs(vAt), r = length(vAt);
        vec3 n = normalize(vec3(h - hangs(vAt + vec2(e, 0.0)), -e * 0.8, h - hangs(vAt + vec2(0.0, e))));
        float thin = smoothstep(72.0, 34.0, h), at1 = uSince * 330.0;
        vec3 c = vec3(0.105, 0.112, 0.125) * (0.55 + 0.75 * broad.r) * (vec3(0.11, 0.13, 0.17) + vec3(0.42, 0.44, 0.48) * pow(max(0.0, dot(n, normalize(vec3(-0.72, -0.2, -0.5)))), 1.5));
        for (int i = 0; i < ${SHAFTS.length}; i++) { vec4 s = uShafts[i]; float d = length(vAt - s.xy) / s.z; c += vec3(0.20, 0.17, 0.13) * s.w * exp(-d * d * 0.8) * (0.12 + thin); }
        c += uRgb * (0.10 + 0.5 * uBeat) * exp(-r / 210.0) * (0.15 + thin) + uRgb * exp(-pow(abs((r - at1) / 60.0), 2.0)) * exp(-uSince * 0.95) * 0.35 * (0.1 + thin);
        gl_FragColor = vec4(c, smoothstep(uClear * 1.7, uClear * 0.8, far) * edgeAt(r, broad.r) * smoothstep(4.0, 60.0, far) * uShown);
      }
      void main() {
        vec3 to = cameraPosition - vWorld; float far = length(to), stone;
        if (to.y < 0.0) { below(to, far); return; }
        float e = max(0.35, far * 0.0018), h = high(vAt);
        vec4 fine = grain(vec3(vAt * 0.06, 0.2)), broad = grain(vec3(vAt * 0.0019, 0.6));
        float keeps = 1.0 / (1.0 + pow(abs(far * 0.0011), 2.0) * 1.5); // far off the furrows run together
        vec3 n = normalize(vec3((h - high(vAt + vec2(e, 0.0))) * keeps, e * 1.5, (h - high(vAt + vec2(0.0, e))) * keeps) + (fine.rgb - 0.5).xzy * vec3(0.4, 0.0, 0.4) * e);
        float r = length(vAt), lit = max(0.0, dot(n, -uFalls));
        vec3 side = normalize(vec3(-0.72, 0.34, -0.5));
        vec3 c = vec3(0.105, 0.112, 0.125) * (0.55 + 0.75 * broad.r) * (0.75 + 0.5 * fine.g);
        vec3 light = vec3(0.16, 0.19, 0.25) * (0.4 + 0.6 * n.y) + vec3(1.05, 1.10, 1.18) * pow(max(0.0, dot(n, side)), 1.5) * 1.5;
        for (int i = 0; i < ${SHAFTS.length}; i++) { vec4 s = uShafts[i]; float d = length(vAt - s.xy) / s.z; light += vec3(1.25, 1.10, 0.88) * lit * s.w * 3.0 * (exp(-d * d * 1.4) + 0.3 * exp(-d * d * 0.35)); }
        // The heart: it shines on what is right below, and each beat runs out from ring to ring.
        float ridge = pow(clamp(h / 4.4, 0.0, 1.0), 3.0), at1 = uSince * 330.0, at2 = max(0.0, uSince - 0.28) * 330.0;
        light += uRgb * (0.45 + 2.2 * uBeat) * exp(-r / 190.0);
        float wave = exp(-pow(abs((r - at1) / 46.0), 2.0)) + 0.55 * step(0.28, uSince) * exp(-pow(abs((r - at2) / 40.0), 2.0)), trail = smoothstep(at1, at1 - 380.0, r) * step(r, at1);
        c = c * light + uRgb * (wave * 1.2 + 0.12 * trail) * (0.08 + 1.2 * ridge) * exp(-uSince * 0.95) * (0.5 + broad.g);
        float seen = smoothstep(uClear, uClear * 0.45, far) * edgeAt(r, broad.r);
        gl_FragColor = vec4(c, seen * uShown);
      }`,
  }));
  mesh.renderOrder = 3.5; // after the murk (play.js): it knows itself how much of it is seen through that
  mesh.frustumCulled = false;
  return mesh;
}

function createShafts(uniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(SHAFTS.flat()), 4));
  geometry.instanceCount = SHAFTS.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `attribute vec4 own; uniform vec3 uFalls; varying vec2 vAt; varying vec3 vWorld, vOwn;
      void main() {
        vec3 foot = (modelMatrix * vec4(own.x, 0.0, own.y, 1.0)).xyz, p = foot - uFalls * 980.0 * position.y;
        vec3 across = normalize(cross(uFalls, cameraPosition - p));
        p += across * position.x * own.z * (1.5 - 0.5 * position.y);
        vAt = position.xy; vWorld = p; vOwn = vec3(own.w, own.x, own.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `${GRAIN} varying vec2 vAt; varying vec3 vWorld, vOwn; uniform float uTime, uClear, uShown;
      void main() {
        float far = length(cameraPosition - vWorld), x = vAt.x;
        float rays = grain(vec3(x * vOwn.z * 0.006 + vOwn.y, 0.2, uTime * 0.004)).b * 0.6 + grain(vec3(x * vOwn.z * 0.021 + vOwn.y, 0.7, uTime * 0.007)).r * 0.4;
        float smoke = grain(vWorld * 0.0034 + vec3(0.0, uTime * 0.006, 0.0)).b;
        float k = exp(-x * x * 3.6) * smoothstep(1.0, 0.75, abs(x)) * (0.3 + 0.7 * smoothstep(0.28, 0.75, rays)) * (0.2 + 1.2 * smoke) * smoothstep(1.0, 0.45, vAt.y) * smoothstep(0.0, 0.05, vAt.y);
        k *= smoothstep(uClear * 1.25, uClear * 0.25, far) * smoothstep(20.0, 150.0, far) * smoothstep(-30.0, 40.0, cameraPosition.y - ${(STAY.center.y - DEEP).toFixed(1)}); // the ground hides them from below
        gl_FragColor = vec4(vec3(0.62, 0.63, 0.60) * k * vOwn.x * 0.27 * uShown, 1.0);
      }`,
  }));
  mesh.renderOrder = 3.6;
  mesh.frustumCulled = false;
  return mesh;
}

export function createRaked() {
  const uniforms = {
    uTime: SHARED.uTime, uNoise: SHARED.uNoise, uRgb: { value: new THREE.Color(...lightOf(BLOSSOMS.moon)) }, uFalls: { value: FALLS },
    uSince: { value: 9 }, uBeat: { value: 0 }, uClear: { value: 600 }, uShown: { value: 1 },
  };
  const group = new THREE.Group();
  group.position.set(STAY.center.x, STAY.center.y - DEEP, STAY.center.z);
  const random = createRandom(41);
  const rock = stoneMaterial({ tint: [0.045, 0.048, 0.055], pale: [0.16, 0.17, 0.185], rim: [0.03, 0.04, 0.05], scale: 0.05, smooth: true });
  const stones = STONES.map(([x, z, wide], i) => {
    const mesh = new THREE.Mesh(cragGeometry(11 + i, 60), rock);
    mesh.position.set(x, wide * 0.2, z);
    mesh.scale.set(wide * 0.8, wide * (0.8 + 0.9 * random()), wide * 0.7);
    mesh.rotation.y = random() * 6;
    return mesh;
  });
  group.add(createGround(uniforms), createShafts(uniforms), ...stones);
  const flakes = createDust();
  flakes.renderOrder = 5;
  flakes.material.uniforms.uStreak.value.set(0, -0.02, 0);
  return {
    objects: [group, flakes],
    /** @param beat how bright the heart is now @param clear how far one sees, in meters */
    update({ state, dt, camera, beat, clear, shown }) {
      const far = camera.position.distanceTo(group.position);
      group.visible = shown > 0.004 && far < REACH + clear;
      for (const stone of stones) stone.visible = camera.position.y > group.position.y - 8; // they lie in the dust and do not hang out of it below
      flakes.visible = shown > 0.004 && far < 1100;
      if (!group.visible) return;
      uniforms.uSince.value = state.heart.since;
      uniforms.uBeat.value = beat;
      uniforms.uClear.value = clear;
      uniforms.uShown.value = shown * (1 - smooth(REACH, REACH + clear, far));
      const { uDrift, uEye, uColor } = flakes.material.uniforms;
      uDrift.value.y = (uDrift.value.y - 3.2 * dt + 150) % 150;
      uDrift.value.x = (uDrift.value.x + 0.8 * dt) % 150;
      uEye.value.copy(camera.position);
      uColor.value.setRGB(0.5, 0.56, 0.6).multiplyScalar(shown * (1 - smooth(700, 1100, far)));
    },
  };
}

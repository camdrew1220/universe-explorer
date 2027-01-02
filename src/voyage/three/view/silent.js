// The Silent Galaxy: a wheel of faint silver dust around nothing, burned-out stars, and in its middle the sleeping seeds:
// scattered, drawn together by my roots, waiting, and at last opening in the light of my star. Young ships rise from them.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { TUNING as T } from '../../tuning.js';
import { createRandom, mix, smooth } from '../../rules/math.js';
import { crownGeometry, crownMaterial } from '../../two/view/flock.js';
import { growPlan } from '../../view/grown/plan.js';
import { createLook, grownMaterial } from '../../view/grown/wood.js';
import { glowPoints, glowSprite, SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { stoneMaterial } from '../../view/places/grown.js';
import { CRADLED } from '../../view/places/husk.js';
import { hullRadius, NOSE, TAIL } from '../../view/shapes.js';
import { homeOf, isWoven, ringShare } from '../cradle.js';
import { opensAt } from '../end.js';
import { GROUPS, HOLLOW, onRing, RING_AXES, SEEDS, SILENT } from '../map.js';
import { POD } from '../seed.js';
import { createLine } from './line.js';

const C = new THREE.Vector3(SILENT.center.x, SILENT.center.y, SILENT.center.z);
const RINGS = 10;
const HIGH = TAIL - NOSE;
/** Each child has a color of its own. None is mine. */
const PALETTE = [[0.45, 0.7, 1], [1, 0.45, 0.6], [0.5, 1, 0.75], [0.8, 0.6, 1], [1, 0.85, 0.45], [0.55, 0.95, 1], [1, 0.62, 0.85], [0.75, 1, 0.5]];
const ROOT = [1, 0.66, 0.3];

/** Where on the ring the first seed opens: on the side from which the end is seen (ending.js). */
const FRONT = (() => { let best = 0; let most = -Infinity; for (let i = 0; i < 360; i++) { const p = onRing((i / 360) * Math.PI * 2); const k = (p.x - C.x) * 0.39 - (p.z - C.z) * 0.92; if (k > most) { most = k; best = p; } } return best; })();
/** All seeds in one list, in the order in which they open. */
export const LIST = SEEDS.flatMap((group, k) => group.map((seed) => {
  const from = new THREE.Vector3(seed.home.x, seed.home.y, seed.home.z);
  return { ...seed, k, near: from.distanceTo(new THREE.Vector3(FRONT.x, FRONT.y, FRONT.z)) };
})).sort((a, b) => a.near - b.near);
export const COUNT = LIST.length;

function podShape() {
  const at = [];
  const index = [];
  for (let s = 0; s < 9; s++) {
    for (let i = 0; i <= RINGS; i++) for (const u of [-1, -0.35, 0.35, 1]) at.push(u, i / RINGS, s);
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < 3; j++) { const a = (s * (RINGS + 1) + i) * 4 + j; index.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
  }
  return { at, index };
}
const PROFILE = Array.from({ length: RINGS + 1 }, (_, i) => hullRadius(TAIL - (HIGH * i) / RINGS));

function createSeeds() {
  const { at, index } = podShape();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(index);
  const put = (name, size, of) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(LIST.flatMap(of)), size));
  put('from', 4, ({ from, k }) => [from.x - C.x, from.y - C.y, from.z - C.z, k]);
  put('home', 4, ({ home, size }) => [home.x - C.x, home.y - C.y, home.z - C.z, size]);
  put('own', 4, ({ spin, tilt, hue }, i) => [spin, tilt, hue, opensAt(i, COUNT)]);
  put('tint', 3, (_, i) => PALETTE[i % PALETTE.length]);
  geometry.instanceCount = COUNT;
  const uniforms = {
    uTime: SHARED.uTime, uNoise: SHARED.uNoise, uHome: { value: GROUPS.map(() => 0) }, uStirs: { value: GROUPS.map(() => 0) }, uAge: { value: -1 }, uSun: { value: 0 },
    uWarm: { value: 0 }, uWarmAt: { value: new THREE.Vector3() }, uWait: { value: 0 }, uGiven: { value: 0 }, uMine: { value: new THREE.Vector3() }, uMinePower: { value: 0 }, uNight: { value: new THREE.Color(0.022, 0.028, 0.042) }, uFace: { value: 0 },
    uPod: { value: new THREE.Vector3(POD.position.x, POD.position.y, POD.position.z).sub(C) }, uRoom: { value: 0 },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms,
    vertexShader: `
      attribute vec4 from, home, own; attribute vec3 tint;
      uniform float uTime, uHome[6], uStirs[6], uAge, uFace, uRoom; uniform vec3 uMine, uPod;
      varying vec3 vN, vW, vTint, vSkin; varying float vOpen, vStirs, vAway, vOwn;
      const float PROFILE[${RINGS + 1}] = float[${RINGS + 1}](${PROFILE.map((r) => r.toFixed(3)).join(', ')});
      float profile(float t) { float i = clamp(t, 0.0, 1.0) * ${RINGS.toFixed(1)}; int k = int(min(i, ${(RINGS - 1).toFixed(1)})); return mix(PROFILE[k], PROFILE[k + 1], i - float(k)); }
      void main() {
        int k = int(from.w + 0.5);
        float h = uHome[k], late = clamp(h * 1.35 - 0.35 * own.z, 0.0, 1.0); late *= late * (3.0 - 2.0 * late);
        vec3 drift = 9.0 * vec3(sin(uTime * 0.11 + own.x * 3.0), cos(uTime * 0.09 + own.y * 5.0), sin(uTime * 0.07 + own.z * 9.0)) * mix(1.0, 0.25, late);
        vec3 center = mix(from.xyz, home.xyz, late) + drift;
        float open = uAge < 0.0 ? 0.0 : smoothstep(0.0, 3.2, uAge - own.w); vOpen = open;
        // It sleeps any way around, and at home it turns its tip to the middle.
        vec3 wild = normalize(vec3(sin(own.y) * cos(own.x + uTime * 0.02), cos(own.y), sin(own.y) * sin(own.x + uTime * 0.02)));
        vec3 up = normalize(mix(wild, normalize(-home.xyz) + wild * 0.55, late * uFace + 0.35 * late * (1.0 - uFace)));
        vec3 x = normalize(cross(up, abs(up.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0))), z = cross(x, up);
        float t = position.y, u = position.x, wide = 3.1416 * profile(t) / 9.0;
        const float HINGE = 0.2;
        float s = max(0.0, t - HINGE) * ${HIGH.toFixed(1)}, bend = open * 0.3 * (1.0 + 0.2 * sin(position.z * 2.4 + own.x)) + 1e-4, a = bend * s;
        float outward = t < HINGE ? profile(t) : mix(profile(t), profile(HINGE), open) + (1.0 - cos(a)) / bend;
        float high = min(t, HINGE) * ${HIGH.toFixed(1)} + sin(a) / bend;
        float turn = position.z / 9.0 * 6.28318 + 0.42 * ${HIGH.toFixed(1)} * mix(t, min(t, HINGE), open) + own.x;
        vec3 out_ = x * cos(turn) + z * sin(turn), across = -x * sin(turn) + z * cos(turn);
        float scale = ${CRADLED.tall.toFixed(3)} * home.w, fat = ${CRADLED.fat.toFixed(2)};
        float bulge = -0.5 * u * u * wide * wide / max(0.3, profile(t)) * (1.0 - open);
        vec3 p = (out_ * (outward + bulge) * fat + across * u * wide * fat + up * (high - ${(HIGH / 2).toFixed(1)})) * scale;
        vN = normalize(out_ * cos(a) - up * sin(a) + across * u * 0.35);
        vec4 w = modelMatrix * vec4(center + p, 1.0);
        vW = w.xyz; vTint = tint; vSkin = vec3(u, t, position.z + own.x * 3.0); vStirs = uStirs[k]; vOwn = own.z;
        vAway = length(center - uMine);
        gl_Position = projectionMatrix * viewMatrix * w;
        if (distance(center, uPod) < uRoom) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `${GRAIN}
      varying vec3 vN, vW, vTint, vSkin; varying float vOpen, vStirs, vAway, vOwn;
      uniform float uTime, uSun, uWarm, uWait, uGiven, uMinePower; uniform vec3 uWarmAt, uMine, uNight;
      void main() {
        bool inner = !gl_FrontFacing;
        vec3 eye = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n, eye) < 0.0) n = -n;
        float side = min(1.0, abs(vSkin.x)), seam = smoothstep(0.62, 1.0, side);
        float bark = grain(vec3(vSkin.x * 0.05 + vSkin.z * 0.13, vSkin.y * 0.5, vSkin.z * 0.31)).b, fine = grain(vec3(vSkin.x * 0.17, vSkin.y * 1.6, vSkin.z * 0.7)).r;
        vec3 wood = mix(vec3(0.07, 0.055, 0.05), vec3(0.3, 0.22, 0.17), smoothstep(0.3, 0.7, bark * 0.6 + fine * 0.4)) * mix(1.0, 0.2, seam);
        vec3 silk = mix(vec3(0.4, 0.27, 0.18), vTint * 0.5 + 0.3, 0.35) * (0.6 + 0.6 * fine);
        vec3 body = mix(wood, silk, inner && vOpen > 0.02 ? 1.0 : 0.0);
        float edge = 1.0 - max(0.0, dot(n, eye));
        vec3 c = body * uNight * 9.0 * (0.6 + 0.4 * n.y) + uNight * edge * edge * edge * 1.9;
        vec3 sunAt = vec3(${C.toArray().map((x) => x.toFixed(1)).join(', ')}) - vW;
        c += body * vec3(1.0, 0.56, 0.27) * uSun * (max(0.0, dot(n, normalize(sunAt))) * 2.4 + 0.07);
        vec3 toMe = uMine + vec3(${C.toArray().map((x) => x.toFixed(1)).join(', ')}) - vW; float far = length(toMe);
        c += body * vec3(1.0, 0.62, 0.32) * uMinePower * (0.15 + max(0.0, dot(n, toMe / far))) * 5.0 / (1.0 + far * far / 26000.0);
        vec3 toWarm = uWarmAt - vW; float near = exp(-dot(toWarm, toWarm) / 42000.0);
        c += body * vec3(0.62, 0.86, 1.0) * uWarm * near * (0.3 + max(0.0, dot(n, normalize(toWarm)))) * 2.2;
        // What lives in it shines through the seams: when it is warm, when it waits, when a thread gathers it.
        float wave = 0.5 + 0.5 * sin(uTime * 1.3 - vAway * 0.006 + vOwn * 1.6);
        float life = vStirs * (0.3 + 0.3 * wave) + uWarm * near * 0.9 + uWait * (0.14 + 0.2 * wave * wave) * smoothstep(1500.0, 500.0, vAway) + uGiven * (0.35 + 0.25 * wave) + smoothstep(0.0, 0.15, vOpen) * (1.0 - 0.6 * vOpen) * 1.6;
        vec3 glow = mix(vec3(1.0, 0.6, 0.28), vTint, 0.25 + 0.75 * vOpen);
        c += glow * life * (0.09 + 0.9 * seam * seam + 0.25 * smoothstep(0.5, 1.0, vSkin.y)) * (inner ? 1.5 : 0.8);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  mesh.position.copy(C);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/** Where child number `i` is, `t` seconds after it left its seed. Some go around me before they leave. */
const axis = new THREE.Vector3(RING_AXES.n.x, RING_AXES.n.y, RING_AXES.n.z);
const AWAY = LIST.map(({ home }, i) => { const out = new THREE.Vector3(home.x, home.y, home.z).sub(C).normalize(); return out.multiplyScalar(0.55).addScaledVector(axis, 0.35 + 0.9 * ((i * 0.618) % 1) * (i % 3 ? 1 : -0.6)).add(new THREE.Vector3(0.5 * Math.sin(i * 2.1), 0.3 * Math.cos(i * 1.3), 0.5 * Math.cos(i * 2.9))).normalize(); });
const a = new THREE.Vector3();
const b = new THREE.Vector3();
const u = new THREE.Vector3(RING_AXES.u.x, RING_AXES.u.y, RING_AXES.u.z);
const v = new THREE.Vector3(RING_AXES.v.x, RING_AXES.v.y, RING_AXES.v.z);
function childAt(i, t, out) {
  const { home } = LIST[i];
  const rise = smooth(0, 4, t);
  a.set(home.x, home.y, home.z).addScaledVector(axis, 74 * rise + 5 * Math.min(t, 4));
  if (i % 4 && i > 2) return out.copy(a).addScaledVector(AWAY[i], 7 * Math.max(0, t - 2) ** 2 * 0.9);
  // Inward, around me, and out again.
  const turn = Math.atan2(b.copy(a).sub(C).dot(v), b.dot(u));
  const round = Math.max(0, t - 3);
  const angle = turn + 0.42 * Math.max(0, round - 1.5) * (i % 8 ? 1 : 0.8);
  const near = 300 + 24 * (i % 5);
  const far = mix(880, near, smooth(0, 6, round)) + 9 * Math.max(0, round - 12) ** 2;
  b.copy(C).addScaledVector(u, Math.cos(angle) * far).addScaledVector(v, Math.sin(angle) * far).addScaledVector(axis, 80 + 46 * Math.sin(angle * 2 + i) * smooth(0, 6, round));
  return out.copy(a).lerp(b, smooth(0, 3.4, round));
}

const SHIPS = 34;
function createChildren() {
  const plan = growPlan(9, true);
  const look = createLook({ wood: [0.3, 0.19, 0.12], sap: [1, 0.55, 0.22], core: [1, 0.86, 0.6] });
  Object.assign(look.uAge, { value: 0.8 });
  look.uFill.value = 1;
  look.uPower.value = 0.7;
  look.uRim.value.setRGB(0.5, 0.35, 0.22).multiplyScalar(0.4);
  const wood = grownMaterial('root', look, { value: 2 });
  wood.userData.uniforms.uLength.value = 6;
  wood.userData.uniforms.uSway.value = 0.3;
  wood.userData.uniforms.uSpread.value = 0.16;
  const bark = grownMaterial('wood', look, { value: 3 });
  const parts = [[plan.hull, bark], [plan.boughs, bark], [plan.roots, wood], [crownGeometry(plan), crownMaterial()]].map(([geometry, material]) => { const mesh = new THREE.InstancedMesh(geometry, material, SHIPS); mesh.frustumCulled = false; return mesh; });
  const tint = new THREE.Color();
  for (let i = 0; i < SHIPS; i++) parts[3].setColorAt(i, tint.setRGB(...PALETTE[i % PALETTE.length]));
  const lights = glowPoints({ count: COUNT * 3, sizeMin: 1.5 });
  const group = new THREE.Group();
  group.add(...parts, lights.points);
  const matrix = new THREE.Matrix4();
  const face = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const [p, q, way] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const zero = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  return {
    group,
    pose(age) {
      group.visible = age > 0;
      if (!group.visible) return;
      wood.userData.uniforms.uClock.value = SHARED.uTime.value * 1.8;
      for (let i = 0; i < COUNT; i++) {
        const t = age - opensAt(i, COUNT) - 2;
        if (t <= 0) { for (let n = 0; n < 3; n++) lights.hide(i * 3 + n); if (i < SHIPS) for (const mesh of parts) mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0)); continue; }
        childAt(i, t, p);
        const rgb = PALETTE[i % PALETTE.length];
        const shown = smooth(0, 1.6, t);
        const shine = (i < SHIPS ? 0.7 : 1.1) * shown;
        for (let n = 0; n < 3; n++) {
          childAt(i, Math.max(0, t - 0.22 * n), q);
          lights.set(i * 3 + n, q.x, q.y, q.z, rgb[0] * shine / (1 + n), rgb[1] * shine / (1 + n), rgb[2] * shine / (1 + n), 26 - 5 * n);
        }
        if (i >= SHIPS) continue;
        childAt(i, t + 0.06, q);
        way.copy(q).sub(p).normalize();
        face.lookAt(zero, way, up);
        turn.setFromRotationMatrix(face);
        matrix.compose(p, turn, size.setScalar(4.6 * (0.25 + 0.75 * shown)));
        for (const mesh of parts) mesh.setMatrixAt(i, matrix);
      }
      for (const mesh of parts) mesh.instanceMatrix.needsUpdate = true;
      lights.done();
    },
  };
}

/** The wheel of silver dust. */
function createWheel() {
  const uniforms = { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uPower: { value: 1 }, uStar: { value: 0 }, uLast: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying vec2 vAt; varying vec3 vSeen, vN; void main() { vAt = position.xy; vec4 p = modelViewMatrix * vec4(position, 1.0); vSeen = p.xyz; vN = normalMatrix * vec3(0.0, 0.0, 1.0); gl_Position = projectionMatrix * p; }',
    fragmentShader: `${GRAIN}
      varying vec2 vAt; varying vec3 vSeen, vN; uniform float uPower, uStar, uLast;
      void main() {
        float r = length(vAt); if (r > 1.0) discard;
        float a = atan(vAt.y, vAt.x), far = length(vSeen);
        vec2 d = vAt / max(r, 1e-3);
        float wind = 7.5 * log(r + 0.07);
        float c = cos(wind), s = sin(wind); vec2 w = mat2(c, s, -s, c) * vAt; // the same arms, unwound, so that the dust runs along them
        float arms = 0.5 + 0.5 * cos(2.0 * a + wind * 2.0), dust = grain(TURN_A * vec3(w * 1.9, 0.3)).b, broad = grain(TURN_B * vec3(vAt * 1.2, 0.7)).r, fine = grain(TURN_A * vec3(w * 7.0, 0.1)).b, lane = grain(TURN_B * vec3(w * 3.1, 0.5)).r;
        float k = (0.14 + 1.5 * arms * arms * arms) * smoothstep(0.26, 0.78, dust * 0.55 + broad * 0.3 + fine * 0.25) * mix(0.35, 1.0, smoothstep(0.4, 0.6, lane));
        k *= smoothstep(1.0, 0.45, r) * (0.25 + 0.75 * smoothstep(0.06, 0.2, r));
        k *= smoothstep(150.0, 1500.0, far) * smoothstep(0.02, 0.22, abs(dot(normalize(vN), normalize(vSeen))));
        vec3 silver = mix(vec3(0.05, 0.062, 0.09), vec3(0.085, 0.08, 0.088), broad) * uPower;
        vec3 lit = vec3(1.0, 0.5, 0.22) * uStar * 0.22 * exp(-r * 5.0) + vec3(0.9, 0.5, 0.35) * uLast * 0.1 * exp(-r * 4.0);
        gl_FragColor = vec4((silver + lit) * k, 1.0);
      }`,
  }));
  mesh.position.copy(C);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
  mesh.scale.setScalar(7600);
  mesh.renderOrder = -3;
  return { mesh, uniforms };
}

export const STILL = new THREE.Quaternion().setFromEuler(new THREE.Euler((50 * Math.PI) / 180, (200 * Math.PI) / 180, 0, 'YXZ')).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
/** The hollow: a bed of silver dust that has kept the shape of what lay in it, to the nine ribs. */
function createHollow() {
  const group = new THREE.Group();
  const position = [];
  const index = [];
  const [LONG, AROUND] = [56, 108];
  for (let i = 0; i <= LONG; i++) for (let j = 0; j <= AROUND; j++) {
    const t = i / LONG;
    const angle = (j / AROUND) * Math.PI * 2;
    const r = hullRadius(TAIL - HIGH * t) * (1 - 0.13 * Math.abs(Math.sin((angle - 0.42 * HIGH * t) * 4.5)) ** 6) + 0.02;
    position.push(Math.cos(angle) * r * CRADLED.fat, HIGH * t, Math.sin(angle) * r * CRADLED.fat);
    if (i && j) { const k = (i - 1) * (AROUND + 1) + j - 1; index.push(k, k + 1, k + AROUND + 1, k + 1, k + AROUND + 2, k + AROUND + 1); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const uniforms = { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uLight: { value: 0 }, uSun: { value: 0 }, uMine: { value: new THREE.Vector3() } };
  const make = (crust) => new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms, defines: crust ? { CRUST: 1 } : {},
    vertexShader: 'varying vec3 vAt, vW, vN; void main() { vAt = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${GRAIN}
      varying vec3 vAt, vW, vN; uniform float uLight, uSun, uTime; uniform vec3 uMine;
      void main() {
        vec3 q = vAt * 0.11;
        float broad = grain(TURN_A * q).r, fine = grain(TURN_B * q * 3.4).b;
        // Open on one side, as a bed is, with a crumbled edge.
        float lid = vAt.z + (broad - 0.5) * 2.2 + (fine - 0.5) * 0.7;
        if (lid > 0.42) discard;
        vec3 n = normalize(vN), eye = normalize(cameraPosition - vW); if (dot(n, eye) < 0.0) n = -n;
        float edge = smoothstep(0.1, 0.42, lid);
        vec3 dust = mix(vec3(0.2, 0.21, 0.25), vec3(0.5, 0.5, 0.54), fine) * (0.45 + 0.8 * broad);
        vec3 toMe = uMine - vW; float far = length(toMe);
        vec3 c = dust * (vec3(0.03, 0.038, 0.055) + vec3(1.0, 0.66, 0.36) * (0.2 + max(0.0, dot(n, toMe / far))) * 1.6 / (1.0 + far * far / 9000.0));
        #ifndef CRUST
          c += vec3(1.0, 0.62, 0.3) * uLight * (0.02 + 0.13 * dust); // a memory of warmth
        #endif
        c += vec3(0.5, 0.6, 0.8) * edge * (0.03 + 0.1 * uLight) + vec3(1.0, 0.56, 0.27) * uSun * dust * 0.5;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  const inner = make(false);
  const outer = make(true);
  outer.scale.set(1.16, 1.04, 1.16);
  outer.position.y = -0.16;
  group.add(inner, outer);
  const held = new THREE.Group().add(group);
  group.rotation.x = -Math.PI / 2; // as the pod lies in the cradle
  group.scale.setScalar(CRADLED.tall);
  group.position.z = CRADLED.foot;
  held.quaternion.copy(STILL);
  held.position.set(HOLLOW.x, HOLLOW.y, HOLLOW.z);
  return { object: held, uniforms };
}

export function createSilent() {
  const group = new THREE.Group();
  const seeds = createSeeds();
  const children = createChildren();
  const wheel = createWheel();
  const hollow = createHollow();
  const random = createRandom(52);
  const stone = stoneMaterial({ tint: [0.07, 0.07, 0.08], pale: [0.16, 0.16, 0.18], rim: [0.03, 0.036, 0.055], scale: 0.012, smooth: true });
  const ball = new THREE.SphereGeometry(1, 48, 32);
  for (let i = 0; i < 13; i++) { // burned-out stars
    const mesh = new THREE.Mesh(ball, stone);
    const turn = i * 2.4;
    const far = 1900 + 360 * i;
    const p = onRing(turn, far, (random() - 0.5) * 500);
    mesh.position.set(p.x, p.y, p.z);
    mesh.scale.setScalar(70 + 150 * random());
    group.add(mesh);
  }
  const DUST = 700;
  const dust = glowPoints({ count: DUST, sizeMin: 1.2 });
  for (let i = 0; i < DUST; i++) { const p = onRing(random() * 6.283, 300 + 2600 * Math.sqrt(random()), (random() - 0.5) * 420); const k = 0.05 + 0.16 * random() ** 3; dust.set(i, p.x, p.y, p.z, 0.8 * k, 0.9 * k, 1.1 * k, 3 + 5 * random()); }
  dust.done();
  const tied = GROUPS.map(() => createLine({ most: 360, rgb: ROOT, wide: 3.4, least: 1.5, runs: 0.9 }));
  const thread = createLine({ most: T.cradle.most + 2, rgb: ROOT, wide: 3.6, least: 1.8, runs: 1.2 });
  const loose = createLine({ most: T.cradle.most + 2, rgb: ROOT, wide: 3, least: 1.4 });
  const knot = glowSprite(ROOT, 46);
  const knotRing = glowSprite(ROOT, T.cradle.joins * 0.8, { ring: 1, thin: 0.05 });
  const hint = glowSprite(ROOT, 300);
  // The great ring: three threads that wind around each other.
  const ROUND = 241;
  const ring = [0, 1, 2].map((k) => {
    const line = createLine({ most: ROUND, rgb: ROOT, wide: 3.2, least: 1.3, runs: 0.9 });
    line.set(Array.from({ length: ROUND }, (_, i) => { const turn = (i / (ROUND - 1)) * Math.PI * 2; const w = turn * 7 + (k / 3) * Math.PI * 2; return onRing(turn, SILENT.ring + 100 * Math.cos(w), 74 * Math.sin(w)); }));
    return line;
  });
  for (const one of [knot, knotRing, hint]) one.renderOrder = 6;
  group.add(wheel.mesh, dust.points, seeds.mesh, children.group, hollow.object, ...[...tied, thread, loose, ...ring].map(({ mesh }) => mesh), knot, knotRing, hint);
  const mine = new THREE.Vector3();
  const glows = GROUPS.map(() => 0);
  const bed = glowSprite([1, 0.66, 0.36], 60);
  bed.position.copy(hollow.object.position);
  group.add(bed);
  return {
    group, seeds, wheel,
    /** @param past the scene: my threads are not there yet @param warm `{ at, power }` the old ship above them @param age seconds since my star lit @param last the last star there, 0 to 1 */
    update({ state, dt, camera, shipView, past = false, warm = null, age = -1, sun = 0, last = 0, given = 0, next = null, dim = 1 }) {
      const { cradle } = state;
      const time = SHARED.uTime.value;
      const far = camera.position.distanceTo(C);
      group.visible = far < 24000;
      const near = far < 9000;
      for (const one of [seeds.mesh, dust.points, hollow.object]) one.visible = near;
      const u = seeds.uniforms;
      shipView.heart(mine);
      u.uMine.value.copy(mine).sub(C);
      u.uMinePower.value = past || age >= 0 ? 0 : 0.5 + 0.5 * shipView.shown.light;
      u.uAge.value = age;
      u.uRoom.value = state.phase === 'seed' ? 230 : 0; // nothing stands in the way of the new seed
      u.uSun.value = sun;
      u.uGiven.value = given;
      u.uWarm.value = warm?.power ?? 0;
      if (warm) u.uWarmAt.value.copy(warm.at);
      u.uWait.value += ((state.done.silent && !past ? 1 : 0) - u.uWait.value) * Math.min(1, dt * 0.5);
      const whole = ringShare(state);
      u.uFace.value += ((state.done.silent && !past ? 1 : 0) - u.uFace.value) * Math.min(1, dt * 0.25);
      wheel.uniforms.uStar.value = sun;
      wheel.uniforms.uLast.value = last;
      wheel.uniforms.uPower.value = 0.35 + 0.65 * smooth(14000, 6000, far) * (1 - 0.3 * sun);
      hollow.uniforms.uSun.value = sun;
      hollow.uniforms.uMine.value.copy(warm ? warm.at : mine);
      const wantsLight = isWoven(state) && !past ? (state.done.silent ? 0.35 : 0.5 + 0.5 * Math.sin(time * 2.4) + state.things.hollow.given / T.things.hollow.needs) : 0;
      hollow.uniforms.uLight.value += (wantsLight - hollow.uniforms.uLight.value) * Math.min(1, dt * 2);
      bed.material.uniforms.uPower.value = 0.16 * hollow.uniforms.uLight.value * (age >= 0 ? 0 : 1);
      children.pose(age);

      GROUPS.forEach((one, i) => {
        u.uHome.value[i] = homeOf(state, i);
        const wanted = past || cradle.tied.some((each) => each.i === i) ? 0 : cradle.thread?.i === i ? 0.55 + 0.45 * cradle.thread.around : next?.id === one.id ? 0.7 : 0.12;
        glows[i] += (wanted - glows[i]) * Math.min(1, dt * 1.5);
        u.uStirs.value[i] = glows[i];
        // A closed thread draws the group together, and becomes a part of the ring.
        const done = cradle.tied.find((each) => each.i === i);
        const line = tied[i];
        line.mesh.visible = near && !past && Boolean(done?.line?.length) && whole < 1 && dim > 0.1;
        if (!line.mesh.visible) return;
        const h = homeOf(state, i);
        const k = mix(1, 0.34, smooth(0, 0.8, h));
        const [c, to] = [one.center, one.home];
        line.set([...done.line, done.line[0]].slice(0, 360).map((p) => ({ x: mix(c.x, to.x, h) + (p.x - c.x) * k, y: mix(c.y, to.y, h) + (p.y - c.y) * k, z: mix(c.z, to.z, h) + (p.z - c.z) * k })));
        line.uniforms.uPower.value = 0.8 * (1 - whole);
      });
      const p = state.ship.position;
      const { thread: now } = cradle;
      thread.mesh.visible = Boolean(now) && !past;
      knot.visible = knotRing.visible = thread.mesh.visible;
      if (thread.mesh.visible) {
        thread.set([...now.points, p]);
        const pulled = smooth(T.cradle.tears * 0.7, T.cradle.tears, Math.hypot(p.x - GROUPS[now.i].center.x, p.y - GROUPS[now.i].center.y, p.z - GROUPS[now.i].center.z));
        thread.uniforms.uPower.value = 1 - 0.6 * pulled;
        thread.uniforms.uTorn.value = 0.8 * pulled;
        const at = now.points[0];
        knot.position.set(at.x, at.y, at.z);
        knotRing.position.copy(knot.position);
        const calls = smooth(0.45, 0.75, now.around);
        knot.material.uniforms.uSize.value = Math.max(46, camera.position.distanceTo(knot.position) * 0.06);
        knot.material.uniforms.uPower.value = 0.7 + calls * (0.6 + 0.6 * Math.sin(time * 2.4));
        knotRing.material.uniforms.uPower.value = 0.55 * calls;
      }
      const gone = cradle.loose;
      loose.mesh.visible = Boolean(gone) && !past;
      if (loose.mesh.visible) { loose.set(gone.points.map((one, i) => ({ x: one.x, y: one.y - 3 * gone.seconds ** 2, z: one.z + 2 * Math.sin(i * 0.2) * gone.seconds }))); loose.uniforms.uPower.value = 0.7 * (1 - gone.seconds / 3); loose.uniforms.uTorn.value = Math.min(1, gone.seconds); }
      const beside = !past && !now && next?.id?.startsWith('group');
      hint.visible = Boolean(beside) && near;
      if (beside) { hint.position.set(next.position.x, next.position.y, next.position.z); const d = camera.position.distanceTo(hint.position); hint.material.uniforms.uSize.value = Math.max(230, d * 0.11); hint.material.uniforms.uPower.value = 0.16 + 0.12 * Math.sin(time * 2.4); }
      for (const line of ring) {
        line.mesh.visible = !past && whole > 0.01 && far < 20000;
        line.uniforms.uPower.value = (0.42 * whole * (1 + 0.8 * given)) * (1 - smooth(5, 13, age)) * (1 - 0.55 * sun) * (0.9 + 0.1 * Math.sin(time * 1.1));
      }
    },
  };
}

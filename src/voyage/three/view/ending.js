// The end of the game, drawn: the gleam that stands still at last, my light going out to the seeds, my leaves, my roots of
// light, the silence, my star, and then the new seed. `end.js` has the time of everything.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { TUNING as T } from '../../tuning.js';
import { clamp, createRandom, mix, smooth, toward } from '../../rules/math.js';
import { createBirth } from '../../two/view/birth.js';
import { createSun } from '../../two/view/suns.js';
import { createPod, podWood } from '../../view/garden.js';
import { glowPoints, glowRay, glowSprite, SHARED } from '../../view/materials.js';
import { createArch } from '../../view/places/arches.js';
import { CRADLED } from '../../view/places/husk.js';
import { afterAt, givenAt } from '../end.js';
import { FIRST_HUSK, onRing, RING_AXES, SILENT } from '../map.js';
import { ARCH, POD } from '../seed.js';
import { LIST } from './silent.js';

const L = T.last;
const C = new THREE.Vector3(SILENT.center.x, SILENT.center.y, SILENT.center.z);
const W = new THREE.Vector3(FIRST_HUSK.center.x, FIRST_HUSK.center.y, FIRST_HUSK.center.z);
const MINE = BLOSSOMS.mine;

// My roots of light. Long ones reach all the seeds, and many short ones hold me in the empty dark.
function createRoots() {
  const random = createRandom(88);
  const curves = [];
  const wild = (k) => new THREE.Vector3((random() - 0.5) * k, (random() - 0.5) * k, (random() - 0.5) * k);
  const tail = () => C.clone().add(new THREE.Vector3((random() - 0.5) * 8, (random() - 0.5) * 8, 20 + 8 * random()));
  const LONG = 46;
  for (let i = 0; i < LONG; i++) {
    const { home } = LIST[Math.floor(((i + random()) / LONG) * LIST.length)];
    const to = new THREE.Vector3(home.x, home.y, home.z);
    const out = to.clone().sub(C);
    curves.push({ points: [tail(), C.clone().add(new THREE.Vector3(0, 0, 90)).addScaledVector(out, 0.07).add(wild(50)), C.clone().addScaledVector(out, 0.45).add(wild(190)), to], far: 1, wide: 1.25 });
  }
  for (let i = 0; i < 120; i++) { // all around, most of them behind me and below, as roots do
    const way = wild(2).add(new THREE.Vector3(0, -0.25, 0.75)).normalize();
    const long = 90 + 260 * random() ** 1.5;
    curves.push({ points: [tail(), C.clone().add(new THREE.Vector3(0, 0, 34)).addScaledVector(way, long * 0.25), C.clone().add(new THREE.Vector3(0, 0, 30)).addScaledVector(way, long * 0.65).add(wild(60)), C.clone().addScaledVector(way, long).add(wild(110))], far: 0, wide: 0.9 });
  }
  const STEPS = 64;
  const [position, before, side, own, index] = [[], [], [], [], []];
  curves.forEach(({ points, far, wide }, k) => {
    const curve = new THREE.CubicBezierCurve3(...points);
    const line = Array.from({ length: STEPS + 1 }, (_, i) => { const p = curve.getPoint(i / STEPS); const t = i / STEPS; return p.add(new THREE.Vector3(Math.sin(t * 17 + k), Math.sin(t * 13 + k * 2), Math.sin(t * 15 + k * 3)).multiplyScalar(9 * Math.sin(Math.PI * t))); });
    line.forEach((p, i) => {
      const q = i ? line[i - 1] : p.clone().multiplyScalar(2).sub(line[1]);
      for (const s of [-1, 1]) { position.push(p.x - C.x, p.y - C.y, p.z - C.z); before.push(q.x - C.x, q.y - C.y, q.z - C.z); side.push(s, i / STEPS); own.push(far, wide, (k * 0.618) % 1); }
      if (i) { const a = position.length / 3 - 2; index.push(a - 2, a - 1, a, a - 1, a + 1, a); }
    });
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['before', before, 3], ['side', side, 2], ['own', own, 3]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  geometry.setIndex(index);
  const uniforms = { uTime: SHARED.uTime, uPixels: SHARED.uPixels, uFar: { value: 0 }, uNear: { value: 0 }, uPower: { value: 1 }, uFlow: { value: 0 }, uColor: { value: new THREE.Color(1, 0.52, 0.2) }, uClock: { value: 0 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 before, own; attribute vec2 side; uniform float uPixels, uFar, uNear; varying vec2 vAt; varying vec3 vOwn; varying float vThin, vGrown;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0), was = modelViewMatrix * vec4(before, 1.0);
        vec3 across = cross(normalize(at.xyz - was.xyz + vec3(1e-5, 0.0, 0.0)), normalize(at.xyz)); across /= max(0.05, length(across));
        float pixel = max(0.1, -at.z) / uPixels, wide = own.y * mix(1.5, 0.35, side.y), wanted = max(wide, 1.3 * pixel);
        vThin = min(1.0, 0.25 + wide / wanted) * smoothstep(15.0, 170.0, -at.z); vAt = side; vOwn = own;
        vGrown = mix(uNear, uFar, own.x) * 1.5 - 0.4 * own.z; // how far along it has grown
        gl_Position = projectionMatrix * vec4(at.xyz + across * side.x * wanted, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vAt; varying vec3 vOwn; varying float vThin, vGrown; uniform vec3 uColor; uniform float uPower, uFlow, uClock;
      void main() {
        float left = vGrown - vAt.y; if (left < 0.0) discard;
        float d = abs(vAt.x) / max(0.02, smoothstep(0.0, 0.12, left)), k = exp(-d * d * 7.0);
        float tip = exp(-left * 26.0) * smoothstep(1.3, 1.0, vGrown);
        float run = pow(0.5 + 0.5 * sin(vAt.y * 15.0 - uClock * 2.1 + vOwn.z * 40.0), 10.0);
        k *= (0.24 + 0.9 * run * (0.25 + 0.75 * uFlow) + 2.0 * tip) * mix(1.1, 0.8, vAt.y);
        gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.86, 0.62), 0.5 * run) * k * uPower * vThin, 1.0);
      }`,
  }));
  mesh.position.copy(C);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, uniforms };
}

/** My last leaves open, shine, and drift away. Each has a second of its own on the clock of `held`. */
function createLeaves(plan) {
  const geometry = new THREE.InstancedBufferGeometry();
  const COUNT = 210;
  const random = createRandom(5);
  const ROWS = 5;
  const position = [];
  const index = [];
  for (let i = 0; i <= ROWS; i++) for (const s of [-1, 0, 1]) position.push(s, i / ROWS, 0);
  for (let i = 0; i < ROWS; i++) for (const j of [0, 1]) { const a = i * 3 + j; index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  const from = [];
  const own = [];
  for (let i = 0; i < COUNT; i++) {
    const { point } = plan.leaves[Math.floor(random() * plan.leaves.length)];
    from.push(point.x, point.y, point.z);
    own.push(15 + 34 * random(), random(), random(), 0.3 + 0.35 * random());
  }
  geometry.setAttribute('from', new THREE.InstancedBufferAttribute(new Float32Array(from), 3));
  geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own), 4));
  geometry.instanceCount = COUNT;
  const uniforms = { uClock: { value: 0 }, uPower: { value: 1 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms,
    vertexShader: `
      attribute vec3 from; attribute vec4 own; uniform float uClock; varying vec2 vAt; varying float vShine, vTurn;
      void main() {
        float t = uClock - own.x, free = max(0.0, t), life = 15.0 + 12.0 * own.y;
        vec3 out_ = normalize(vec3(from.xy, 0.25 * from.z) + 0.01), side = normalize(vec3(-out_.y, out_.x, 0.3 - own.z));
        float far = 1.3 * free + 0.035 * free * free, a = free * (0.5 + own.z) + own.y * 20.0, b = free * 0.7 + own.z * 30.0;
        vec3 p = from + out_ * far + side * (1.2 * sin(free * 0.6 + own.y * 9.0) * smoothstep(0.0, 4.0, free)) + vec3(0.0, 0.05 * free, -0.28 * free * own.y);
        float size = own.w * smoothstep(-3.0, 0.0, t) * smoothstep(life, life * 0.55, free);
        float x = position.x * 0.36 * sin(3.1416 * pow(abs(position.y * 0.94 + 0.03), 0.8)), y = position.y - 0.5, z = 0.28 * y * y + 0.18 * position.x * position.x;
        vec3 q = vec3(x, y * cos(b) - z * sin(b), y * sin(b) + z * cos(b));
        q = vec3(q.x * cos(a) + q.z * sin(a), q.y, -q.x * sin(a) + q.z * cos(a));
        vAt = position.xy; vTurn = abs(sin(a)) ; vShine = smoothstep(-2.0, 1.5, t) * smoothstep(life, life * 0.5, free);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p + q * size * 1.6, 1.0);
        if (size < 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vAt; varying float vShine, vTurn; uniform float uPower;
      void main() {
        float vein = exp(-vAt.x * vAt.x * 60.0) + 0.35 * pow(0.5 + 0.5 * cos((vAt.y * 9.0 - abs(vAt.x) * 2.5) * 6.2832), 8.0);
        vec3 c = mix(vec3(0.28, 0.3, 0.05), vec3(1.0, 0.55, 0.14), 0.35 + 0.5 * vAt.y) * (0.35 + 0.3 * vTurn) + vec3(1.0, 0.72, 0.32) * vein * 0.55;
        gl_FragColor = vec4(c * vShine * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

/** Where the camera stands while I give myself away: before me and to the side, with the Crossing behind me. `t`: 0 to 1. */
const AHEAD = new THREE.Vector3(0, 0.02, 1); // where the lanterns are, from here
const ship = new THREE.Vector3();
function givingView(t, size, eye, look) {
  const angle = mix(0.66, 0.4, smooth(0, 1, t));
  const away = size * mix(21, 38, smooth(0, 1, t));
  eye.set(Math.sin(angle) * away, away * mix(0.17, 0.25, t), -Math.cos(angle) * away).add(C);
  ship.copy(C).sub(eye).normalize();
  look.copy(ship).multiplyScalar(0.56).addScaledVector(AHEAD, 0.44).normalize().multiplyScalar(100).add(eye);
}
/** Where on the ring the camera comes to stand: the seeds that open first are the ones there. */
const FRONT = Math.atan2(...['v', 'u'].map((k) => (LIST[0].home.x - C.x) * RING_AXES[k].x + (LIST[0].home.y - C.y) * RING_AXES[k].y + (LIST[0].home.z - C.z) * RING_AXES[k].z));
const ringAt = (turn, far, high) => { const p = onRing(turn, far, high); return new THREE.Vector3(p.x, p.y, p.z); };

export function createEnding(shipView) {
  const group = new THREE.Group();
  const gleam = new THREE.Group();
  const [core, halo, ray, across] = [glowSprite([1, 0.86, 0.62], 16), glowSprite([1, 0.62, 0.3], 90), glowRay([1, 0.78, 0.48], 340, 3), glowSprite([1, 0.7, 0.4], 40, { ring: 1, thin: 0.04 })];
  for (const one of [core, halo, ray, across]) { one.renderOrder = 6; gleam.add(one); }
  const roots = createRoots();
  const leaves = createLeaves(shipView.tree.plan);
  leaves.mesh.visible = false;
  shipView.body.add(leaves.mesh);
  const sun = createSun({ rgb: MINE, radius: L.radius });
  sun.group.position.copy(C);
  const point = sun.group.children[2]; // how it looks from very far off
  const birth = createBirth({ rgb: MINE, core: [1, 0.9, 0.74], radius: L.radius, embers: 0.4 });
  const flash = glowSprite([1, 0.5, 0.22], 700, { depthTest: false });
  flash.position.copy(C);
  const wash = glowSprite([1, 0.56, 0.26], 1700); // its light in the dust around it
  wash.position.copy(C);
  // The silence: all of it goes dark but my heart.
  const night = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { uDark: { value: 0 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform float uDark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, uDark); }',
  }));
  night.frustumCulled = false;
  night.renderOrder = 50;
  const heart = [glowSprite([1, 0.5, 0.2], 24, { depthTest: false }), glowSprite([1, 0.8, 0.55], 6, { depthTest: false })];
  for (const one of heart) one.renderOrder = 60;
  // A few others, in the great darkness.
  const others = glowPoints({ count: 5, sizeMin: 2.2, depthTest: true });
  [[-7200, 2300, -23000, [0.6, 0.75, 1]], [8600, -1500, -22500, [1, 0.85, 0.7]], [5200, 4700, -23500, [0.75, 0.95, 1]], [-10500, -2600, -21500, [1, 0.7, 0.5]], [-2900, -5600, -23500, [0.9, 0.85, 1]]]
    .forEach(([x, y, z, [r, g, b]], i) => others.set(i, x, y, z, r, g, b, 190));
  others.done();
  // The pod I wake in again, and the arch ahead.
  const skin = podWood();
  const pod = createPod(skin);
  pod.mesh.scale.set(CRADLED.tall * CRADLED.fat, CRADLED.tall, CRADLED.tall * CRADLED.fat);
  pod.mesh.position.set(0, 0, CRADLED.foot);
  pod.mesh.rotation.x = -Math.PI / 2;
  const cradled = new THREE.Group().add(pod.mesh);
  cradled.position.set(POD.position.x, POD.position.y, POD.position.z);
  cradled.rotation.set(POD.pitch, POD.yaw, 0, 'YXZ');
  const arch = new THREE.Group();
  const built = createArch('star', 5);
  arch.add(built.object);
  arch.position.set(ARCH.position.x, ARCH.position.y - 42, ARCH.position.z);
  arch.rotation.y = ARCH.yaw;
  arch.scale.setScalar(2.1);
  const calls = glowSprite([1, 0.66, 0.34], 60);
  calls.position.set(ARCH.position.x, ARCH.position.y, ARCH.position.z);
  group.add(gleam, roots.mesh, sun.group, birth.group, flash, wash, night, ...heart, others.points, cradled, arch, calls);

  let reach = 0;
  let held = 0; // follows the clock of the rules softly, so that letting go is no jolt
  const at = new THREE.Vector3();
  const [eye, look, other, goal] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  return {
    group,
    /** What the other parts of the picture need: seconds since the star lit or -1, how bright it is, how much of me has gone out to the seeds, and the morning. */
    now: { age: -1, sun: 0, given: 0, morning: null },
    /** @param stage where the camera is told to stand */
    update({ state, dt, camera, reducedMotion, stage, heartLight }) {
      const { end, phase, seed } = state;
      if (camera.far !== reach) { camera.far = reach = 60000; camera.updateProjectionMatrix(); } // the long view back goes farther than any other
      const time = SHARED.uTime.value;
      const lit = phase === 'after' ? end.lit : phase === 'seed' ? 999 : -1;
      const size = shipView.shown.size;
      if (Math.abs(end.held - held) > 12 || end.held < held - 2) held = end.held; else held += (end.held - held) * toward(dt, 3);
      const gives = phase === 'fly' && state.done.silent;
      const given = givenAt(gives || phase === 'after' ? held : 0);

      // The gleam.
      const still = gives && !end.sunk;
      gleam.visible = still || (gives && end.part === 'sinks');
      if (gleam.visible) {
        const t = end.part === 'sinks' ? clamp(end.seconds / L.sinking) : 0;
        shipView.heart(at);
        gleam.position.copy(C).lerp(at, smooth(0, 0.85, t));
        const far = camera.position.distanceTo(gleam.position);
        const beat = 0.85 + 0.15 * Math.sin(time * 1.3);
        const small = 1 - 0.75 * smooth(0.2, 0.95, t);
        const fades = 1 - smooth(0.85, 1, t);
        core.material.uniforms.uSize.value = Math.max(15, far * 0.016) * small;
        halo.material.uniforms.uSize.value = Math.max(80, far * 0.07) * small;
        core.material.uniforms.uPower.value = 2.6 * beat * fades;
        halo.material.uniforms.uPower.value = 0.62 * beat * fades;
        ray.material.uniforms.uPower.value = 0.8 * beat * (1 - smooth(0, 0.5, t));
        across.material.uniforms.uSize.value = 30 + 110 * ((time * 0.16) % 1);
        across.material.uniforms.uPower.value = 0.35 * (1 - ((time * 0.16) % 1)) * smooth(900, 300, far) * (1 - t);
      }

      // I give.
      const after = lit >= 0;
      roots.mesh.visible = (gives && held > 0.05) || (after && lit < 30);
      roots.uniforms.uFar.value = given.light;
      roots.uniforms.uNear.value = given.roots;
      roots.uniforms.uFlow.value = after ? 1 : end.flow;
      roots.uniforms.uClock.value += dt * (0.25 + 0.75 * (after ? 1 : end.flow));
      roots.uniforms.uPower.value = after ? 1.3 * smooth(0.4, 3, lit) * (1 - smooth(10, 28, lit)) : 0.55 + 0.45 * given.glow;
      leaves.mesh.visible = gives && held > 11 && held < L.whole + 3;
      leaves.uniforms.uClock.value = held;
      const { pose } = shipView.tree;
      if (gives) pose.spread = mix(pose.spread, 1, given.roots);

      // My heart, which has grown warmer with everything I gave.
      shipView.heart(at);
      const hush = gives ? given.dark : 0;
      const open = phase === 'seed' ? 0 : heartLight;
      const kindles = lit >= 0 && lit < 3 ? 1 - smooth(1.2, 3, lit) : 0;
      const shows = gives || phase === 'fly' || phase === 'dormant' ? 1 : kindles;
      const pulse = 1 + 0.07 * Math.sin(time * 1.9) + hush * 0.25 * Math.sin(time * 2.6);
      for (const one of heart) { one.visible = shows > 0.01 && open > 0.02 && !stage.on; one.position.copy(at); }
      const strength = mix(open * (1 + 0.5 * given.glow), 0.95, hush) * shows * pulse;
      heart[0].material.uniforms.uSize.value = size * (1.7 + 2.2 * open) * (1 - 0.25 * hush);
      heart[1].material.uniforms.uSize.value = size * (0.5 + 0.6 * open) * (1 - 0.2 * hush);
      heart[0].material.uniforms.uPower.value = 0.5 * strength;
      heart[1].material.uniforms.uPower.value = 1.3 * strength;
      night.visible = hush > 0.005 || (after && lit < 0.6);
      night.material.uniforms.uDark.value = after ? 0.985 * (1 - smooth(0, 0.6, lit)) : 0.985 * hush;

      // My star.
      const now = after ? afterAt(lit) : null;
      const seedPhase = phase === 'seed';
      const share = seedPhase ? 1 : after ? now.star : 0;
      sun.set(share, camera);
      stage.gone = after && !seedPhase && lit > 0.9;
      const away = camera.position.distanceTo(C);
      if (share > 0) {
        point.material.uniforms.uSize.value = Math.max(L.radius * 3, away * 0.025);
        point.material.uniforms.uPower.value = 1.9 * share * smooth(L.radius * 9, L.radius * 20, away) * (1 + 0.05 * Math.sin(time * 1.3));
      }
      birth.group.visible = after && lit < 16;
      if (birth.group.visible) birth.pose({ center: C, opens: smooth(0.2, 5.5, lit), shine: 1.1 * smooth(0.1, 1.2, lit) * (1 - smooth(7, 15, lit)), age: lit, eye: camera.position });
      flash.visible = after && lit < 6;
      if (flash.visible) { flash.material.uniforms.uSize.value = 120 + 1500 * (1 - Math.exp(-lit * 1.3)); flash.material.uniforms.uPower.value = 1.5 * now.flash; }
      wash.visible = share > 0.01;
      wash.material.uniforms.uPower.value = 0.2 * share * smooth(600, 1500, away);
      const back = after && !seedPhase ? now.view === 'back' : false;
      others.points.visible = back || seedPhase;
      others.material.uniforms.uFade.value = back ? 0.25 + 0.75 * now.back : 0.8;

      // The new seed.
      cradled.visible = arch.visible = calls.visible = seedPhase;
      if (seedPhase) {
        const { seconds, free, crack, part } = seed;
        const leaving = part === 'free';
        pod.pose(leaving ? 0.16 + 0.7 * smooth(0, 3.5, free) : 0.05 * smooth(3, 7, seconds) + 0.11 * crack);
        const breath = 0.8 + 0.2 * Math.sin(time * 1.5);
        skin.userData.uniforms.uThrough.value.setRGB(1, 0.44, 0.14).multiplyScalar((0.05 + 0.15 * smooth(1, 6, seconds) + 0.35 * crack) * breath * (leaving ? 1 - 0.6 * smooth(0, 4, free) : 1));
        skin.userData.uniforms.uLift.value.setRGB(0.05, 0.022, 0.01).multiplyScalar(0.3 + 0.7 * smooth(1, 6, seconds));
        const d = camera.position.distanceTo(calls.position);
        calls.material.uniforms.uSize.value = Math.max(70, d * 0.06);
        calls.material.uniforms.uPower.value = 0.75 * (leaving ? smooth(0, 1.5, free) : 0) * (0.75 + 0.25 * Math.sin(time * 1.7));
      }

      Object.assign(this.now, { age: seedPhase ? 40 : lit, sun: share * (seedPhase ? 0.5 : 1 + 1.5 * (now?.flash ?? 0)), given: given.light * (1 - given.dark), morning: null });
      if (after && !seedPhase && now.view !== 'star') this.now.morning = { way: goal.copy(C).sub(W).normalize(), rgb: [1, 0.66, 0.4], day: 0.25 + 1.1 * now.morning, alive: 0.75 * smooth(0.3, 1, now.morning) };
      if (seedPhase) this.now.morning = { way: goal.copy(C).sub(W).normalize(), rgb: [1, 0.66, 0.4], day: 1.35, alive: 0.75 };

      // Where it is watched from.
      if (seedPhase) { stage.curtain = Math.max(1 - smooth(0.8, 5, seed.seconds), seed.over ? smooth(0, L.out - 0.5, seed.free - seed.overAt) : 0); return; }
      if (gives && end.here > 0.001) {
        givingView(reducedMotion ? 0.7 : held / L.whole, size, eye, look);
        stage.watch = end.here;
        stage.eye.copy(eye);
        stage.look.copy(look);
      }
      if (!after) return;
      stage.watch = 1;
      stage.curtain = now.closed;
      if (now.view === 'star') {
        givingView(1, size, eye, look);
        // Back, until the sleeping seeds stand before it; there the first ones open. Then up, until all can be seen.
        const k1 = reducedMotion ? 1 : smooth(0.4, 15, lit);
        const k2 = reducedMotion ? 0 : smooth(24, 45, lit);
        other.copy(ringAt(FRONT, 1290, 150)).lerp(goal.copy(ringAt(FRONT + 0.5, 1750, 820)), k2);
        eye.lerp(other, k1);
        look.sub(eye).normalize();
        goal.copy(C).lerp(ringAt(FRONT, 900, 40), 0.3 * k1 * (1 - k2));
        look.copy(C).lerp(goal, k1);
        // At first it looks where it looked before.
        if (lit < 4) { givingView(1, size, other, goal); look.lerp(goal.sub(other).normalize().multiplyScalar(other.distanceTo(C)).add(other), 1 - smooth(0, 4, lit)); }
      } else if (now.view === 'world') {
        const t = reducedMotion ? 0.55 : smooth(0, 1, (lit - L.morning[0]) / (L.back[0] - L.morning[0]));
        eye.set(mix(760, 1030, t), mix(190, 330, t), mix(980, -60, t)).add(W);
        look.copy(W).add(other.set(mix(190, 60, t), mix(20, 0, t), mix(-500, -60, t)));
      } else {
        const t = reducedMotion ? 1 : now.back;
        const k = t * t * (3 - 2 * t);
        // Over the path of lanterns, and on until the star is a point.
        eye.set(mix(210, 330, k) + 260 * Math.sin(k * 5), mix(340, 1150, smooth(0, 0.5, k)) + 3400 * k * k, mix(C.z + 1900, 13500, k));
        look.copy(C).lerp(other.set(0, -900, C.z), smooth(0.3, 1, k));
      }
      stage.eye.copy(eye);
      stage.look.copy(look);
    },
  };
}

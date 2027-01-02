// The First Husk: a small blue world under ice in the dark, the stones that fall toward it, the shield that I leave there,
// and above it the oldest and smallest husk, with its window toward the world.

import * as THREE from 'three';
import { TUNING as T } from '../../tuning.js';
import { createRandom, smooth, toward } from '../../rules/math.js';
import { createVeil } from '../../view/grown/veil.js';
import { createLostShip } from '../../view/lost.js';
import { glowPoints, glowSprite, SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { iceGeometry, iceMaterial } from '../../view/places/ice.js';
import { FIRST_HUSK, HUSK_AT, STONES } from '../map.js';
import { FACES, TALES } from '../tales.js';
import { wayOf } from '../stones.js';
import { createLine } from './line.js';

const { center: C, radius: R } = FIRST_HUSK;
const ICY = [0.5, 0.82, 1];

/** The world. `uAlive`: 1 with its sun, its sea open and blue; 0 frozen. */
function createWorld() {
  const uniforms = {
    uNoise: SHARED.uNoise, uTime: SHARED.uTime, uSun: { value: new THREE.Vector3(0, 0, -1) }, uSunRgb: { value: new THREE.Color(1, 0.9, 0.7) }, uDay: { value: 0 }, uAlive: { value: 0 },
    uFound: { value: STONES.map(({ x, y, z }) => new THREE.Vector4(x, y, z, 0)) }, uBurst: { value: 0 },
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 88), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vAt, vW; void main() { vAt = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${GRAIN}
      varying vec3 vAt, vW; uniform vec3 uSun, uSunRgb; uniform float uDay, uAlive, uTime; uniform vec4 uFound[${STONES.length}];
      void main() {
        vec3 d = normalize(vAt), eye = normalize(cameraPosition - vW);
        vec3 bend = grain(TURN_A * d * 0.4).rgb - 0.5;
        float land = smoothstep(0.52, 0.6, grain(TURN_B * (d + bend * 0.35) * 0.55 + 0.3).r * 0.7 + grain(TURN_A * d * 1.7).b * 0.3);
        float snow = grain(TURN_A * (d + bend * 0.2) * 3.1).b, fine = grain(TURN_B * d * 7.0).b;
        // Cracks in the ice of the sea, where the dark water shows.
        vec3 q = d * 2.2 + bend * 0.5;
        float crack = pow(max(0.0, 1.0 - abs(2.0 * grain(TURN_A * q).b - 1.0)), 14.0) + 0.5 * pow(max(0.0, 1.0 - abs(2.0 * grain(TURN_B * q * 2.3).b - 1.0)), 16.0);
        vec3 ice = mix(vec3(0.3, 0.5, 0.66), vec3(0.62, 0.78, 0.88), snow) * (0.6 + 0.6 * fine);
        ice = mix(ice, vec3(0.03, 0.12, 0.22), min(1.0, crack * 1.3) * (1.0 - land));
        ice = mix(ice, vec3(0.5, 0.56, 0.62) * (0.5 + 0.7 * fine), land);
        vec3 sea = mix(vec3(0.012, 0.085, 0.2), vec3(0.02, 0.2, 0.32), snow);
        vec3 green = mix(vec3(0.1, 0.15, 0.06), vec3(0.3, 0.24, 0.13), fine);
        float cap = smoothstep(0.72, 0.86, abs(d.y) + 0.12 * (snow - 0.5)), thaw = smoothstep(0.0, 1.0, uAlive * 1.5 - 0.5 * snow);
        vec3 ground = mix(ice, mix(mix(sea, green, land), ice, cap), thaw);
        float sun = dot(d, uSun), day = smoothstep(-0.12, 0.35, sun);
        vec3 c = ground * uSunRgb * day * max(0.05, sun + 0.1) * 1.7 * uDay;
        // Light on open water, and on ice.
        vec3 halfway = normalize(uSun + eye);
        float shine = pow(max(0.0, dot(d, halfway)), mix(60.0, 240.0, thaw)) * (1.0 - land) * (0.4 + 0.6 * (1.0 - crack));
        c += uSunRgb * shine * 1.6 * uDay * day;
        // Clouds, while it lives.
        float cloud = smoothstep(0.52, 0.72, grain(TURN_A * (d + bend * 0.3) * 1.3 + vec3(uTime * 0.0012, 0.0, 0.0)).b * 0.7 + 0.3 * fine) * thaw;
        c = mix(c, vec3(0.9, 0.93, 1.0) * uSunRgb * (0.03 + day * max(0.0, sun + 0.15)) * 1.3 * uDay, cloud * 0.75);
        // In the dark: a breath of starlight, and what the light of the stones has shown me.
        float edge = 1.0 - max(0.0, dot(d, eye));
        vec3 night = ground * vec3(0.03, 0.045, 0.075) + vec3(0.05, 0.1, 0.17) * pow(edge, 3.0);
        for (int i = 0; i < ${STONES.length}; i++) {
          float near = dot(d, uFound[i].xyz), share = uFound[i].w;
          float seen = smoothstep(1.0 - 1.15 * min(1.0, share), 1.0 - 0.25 * min(1.0, share), near) * min(1.0, share);
          night += ground * vec3(0.5, 0.74, 1.0) * seen * 0.34 * (0.5 + 0.7 * max(0.0, near));
          night += ground * vec3(0.8, 0.95, 1.0) * seen * max(0.0, share - 1.0) * 1.5;
          night += vec3(0.16, 0.5, 0.62) * crack * (1.0 - land) * seen * 0.16; // a little light under the ice
        }
        c += night * (1.0 - min(1.0, uDay) * (0.72 + 0.22 * max(day, uAlive))); // by day, the dark side is dark
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.055, 96, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying vec3 vN, vV, vD; void main() { vD = normalize(position); vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vN, vV, vD; uniform vec3 uSun, uSunRgb; uniform float uDay, uAlive;
      void main() {
        float k = max(0.0, -dot(normalize(vN), normalize(vV)));
        float thin = smoothstep(0.0, 0.34, k) * (1.0 - smoothstep(0.3, 0.75, k));
        float day = smoothstep(-0.35, 0.5, dot(vD, uSun));
        vec3 c = mix(vec3(0.12, 0.3, 0.6), vec3(0.9, 0.5, 0.26), pow(max(0.0, 1.0 - abs(dot(vD, uSun))), 6.0) * 0.6) * thin * day * uDay * (0.5 + 0.9 * uAlive) * uSunRgb + vec3(0.02, 0.045, 0.085) * thin;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  air.renderOrder = 1;
  const object = new THREE.Group().add(mesh, air);
  object.position.set(C.x, C.y, C.z);
  return { object, mesh, air, uniforms };
}

export function createFirst() {
  const group = new THREE.Group();
  const world = createWorld();
  // My shield, when it is theirs: a thin shining skin of petals.
  const veil = createVeil({ petals: 11, rgb: [1, 0.72, 0.42] });
  veil.mesh.scale.setScalar(R * 1.09);
  veil.mesh.rotation.x = -Math.PI / 2;
  const under = createVeil({ petals: 11, rgb: [1, 0.62, 0.36] });
  under.mesh.scale.setScalar(R * 1.09);
  under.mesh.rotation.x = Math.PI / 2;
  for (const one of [veil, under]) { one.mesh.position.copy(world.object.position); one.mesh.renderOrder = 2; one.uniforms.uFill.value = 0.02; }
  // While I hold it: in front of me, and large.
  const guard = createVeil({ petals: 7, rgb: [1, 0.72, 0.42] });
  guard.mesh.renderOrder = 7;

  const husk = createLostShip({ size: 5.2, blossoms: 'first', seed: 3, tint: [0.16, 0.16, 0.18], rim: [0.3, 0.38, 0.5], open: 0.06, frost: 0.25 });
  husk.group.rotation.order = 'YXZ';
  husk.group.rotation.set((FACES.lean * Math.PI) / 180, Math.PI + (FACES.turn * Math.PI) / 180, 0);
  husk.group.position.set(HUSK_AT.x, HUSK_AT.y, HUSK_AT.z);

  const stone = new THREE.Mesh(iceGeometry(91, 3, 9), iceMaterial({ scale: 0.03 }));
  const glow = glowSprite(ICY, 90);
  const line = createLine({ most: 2, rgb: ICY, wide: 3, least: 1.4 });
  const mark = glowSprite(ICY, 90, { ring: 1, thin: 0.06 });
  const burst = glowSprite([0.75, 0.93, 1], 300);
  const COUNT = 260;
  const sparks = glowPoints({ count: COUNT, sizeMin: 1.4 });
  const random = createRandom(8);
  const ways = Array.from({ length: COUNT }, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(0.4 + 0.6 * random()));
  const tail = createLine({ most: 24, rgb: [1, 0.86, 0.66], wide: 7, least: 2 });
  for (const one of [glow, mark, burst]) one.renderOrder = 6;
  group.add(world.object, veil.mesh, under.mesh, guard.mesh, husk.group, stone, glow, line.mesh, mark, burst, sparks.points, tail.mesh);
  const out = new THREE.Vector3();
  const at = new THREE.Vector3();
  let shielded = 0;
  return {
    group, world, husk,
    thing: { entry: { kind: 'soul', id: 'burst' }, far: 1e9, made: { light: 0, rgb: [0.8, 0.95, 1], lampAt: new THREE.Vector3() } },
    /** @param sun `{ way, rgb, day, alive }` of a scene or of the morning @param past nothing of mine is there */
    update({ state, dt, camera, shipView, past = false, sun = null, dim = 1 }) {
      const { stones } = state;
      const S = T.stones;
      const u = world.uniforms;
      const far = camera.position.distanceTo(world.object.position);
      group.visible = far < 42000 || sun !== null;
      if (sun) { u.uSun.value.copy(sun.way); u.uSunRgb.value.setRGB(...sun.rgb); }
      u.uDay.value = sun?.day ?? 0;
      u.uAlive.value = sun?.alive ?? 0;
      STONES.forEach((_, i) => {
        const one = u.uFound.value[i];
        const fresh = stones.burst?.i === i ? Math.exp(-stones.burst.seconds * 0.9) : 0;
        const wanted = past ? 0 : stones.caught.includes(i) ? 1 + fresh : 0;
        one.w += (wanted - one.w) * toward(dt, 1.1);
        if (past) one.w = 0;
      });
      shielded += ((past ? 0 : stones.veil) - shielded) * toward(dt, 1.6);
      if (past) shielded = 0;
      for (const one of [veil, under]) { one.mesh.visible = shielded > 0.01; one.uniforms.uShut.value = 0.25 + 0.72 * shielded; one.uniforms.uPower.value = (0.3 - 0.2 * Math.min(1, u.uDay.value)) * shielded * (1 + 1.6 * (1 - Math.abs(2 * stones.veil - 1))) * dim; }
      const open = past ? 0 : stones.shield * (1 - 0.85 * stones.veil);
      guard.mesh.visible = open > 0.01;
      if (guard.mesh.visible) {
        const { position } = state.ship;
        const way = stones.now && !past ? STONES[stones.now.i] : null;
        if (way) out.set(way.x, way.y, way.z); else out.set(position.x - C.x, position.y - C.y, position.z - C.z).normalize();
        guard.mesh.position.set(position.x, position.y, position.z);
        guard.mesh.quaternion.setFromUnitVectors(at.set(0, 0, -1), out);
        guard.mesh.scale.setScalar(95 * (0.5 + 0.5 * open));
        guard.uniforms.uShut.value = 0.2 + 0.5 * open;
        guard.uniforms.uPower.value = 0.45 * open; // the world stays in sight behind it
      }
      husk.group.visible = !past;
      const told = state.done.first ? 0.25 : state.things['first-ship'].given / T.things.oldest.needs;
      husk.glow(0.18 * told + (state.stones.veil >= 1 && !state.done.first ? 0.06 + 0.05 * Math.sin(SHARED.uTime.value * 2.4) : 0));

      const { now } = stones;
      const comes = Boolean(now) && !past;
      for (const one of [stone, glow, line.mesh, mark]) one.visible = comes;
      if (comes) {
        const spot = wayOf(now.i, now.far);
        const rise = now.part === 'glows' ? smooth(0, 2.5, now.seconds) : 1;
        stone.position.set(spot.x, spot.y, spot.z);
        stone.scale.setScalar(26 * rise);
        stone.rotation.set(now.seconds * 0.4 + now.i, now.seconds * 0.3, 0);
        glow.position.copy(stone.position);
        const away = camera.position.distanceTo(stone.position);
        glow.material.uniforms.uSize.value = Math.max(120, away * 0.07);
        glow.material.uniforms.uPower.value = rise * (0.85 + 0.35 * Math.sin(SHARED.uTime.value * 2.4));
        line.set([wayOf(now.i, now.far), wayOf(now.i, R * 1.05)]);
        line.uniforms.uPower.value = 0.3 * rise;
        const wait = wayOf(now.i, S.waits);
        mark.position.set(wait.x, wait.y, wait.z);
        mark.material.uniforms.uSize.value = S.catches * 0.95;
        mark.material.uniforms.uPower.value = 0.8 * rise * (0.7 + 0.3 * Math.sin(SHARED.uTime.value * 2.4));
      }
      const b = past ? null : stones.burst;
      burst.visible = sparks.points.visible = Boolean(b);
      const { made } = this.thing;
      made.light = 0;
      if (b) {
        const t = b.seconds;
        burst.position.set(b.position.x, b.position.y, b.position.z);
        burst.material.uniforms.uSize.value = 120 + 220 * (1 - Math.exp(-t * 1.5));
        burst.material.uniforms.uPower.value = 1.5 * Math.exp(-t * 1.4);
        made.light = 3 * Math.exp(-t * 0.9);
        made.lampAt.copy(burst.position);
        ways.forEach((w, i) => { const r = 340 * (1 - Math.exp(-t * 0.8)); const k = 1.6 * Math.exp(-t * 0.8) * (0.5 + w.length()); sparks.set(i, burst.position.x + w.x * r, burst.position.y + w.y * r - 4 * t * t, burst.position.z + w.z * r, 0.7 * k, 0.92 * k, k, 7); });
        sparks.done();
      }
      this.thing.far = camera.position.distanceTo(made.lampAt);
      const trail = past ? null : stones.trail;
      tail.mesh.visible = Boolean(trail) && trail.seconds < 2.6;
      if (tail.mesh.visible) { // it burns up over the ice
        const d = STONES[trail.i];
        const side = at.set(d.y, -d.x, 0.3).normalize();
        const head = Math.min(1, trail.seconds / 1.5);
        tail.set(Array.from({ length: 24 }, (_, i) => { const t = (head * i) / 23; const long = 620 * t; const high = R + 64 - 30 * t; out.set(d.x, d.y, d.z).multiplyScalar(high).addScaledVector(side, long).normalize().multiplyScalar(high); return { x: C.x + out.x, y: C.y + out.y, z: C.z + out.z }; }));
        tail.uniforms.uPower.value = 1.6 * smooth(2.6, 0.8, trail.seconds);
      }
    },
  };
}
export const SUN_AT = TALES['first-ship'].sun.from;

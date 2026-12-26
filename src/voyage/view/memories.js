// What the lost ships remember, drawn where it happened: the ships as they were, alive, the star
// that went out, the front of the dark. rules/echoes.js says who is where at each second.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { TUNING as T } from '../tuning.js';
import { cameraAt, curtainOf, ECHOES, isStaged, shipAt, trackAt } from '../rules/echoes.js';
import { THINGS } from '../rules/map.js';
import { createRandom, smooth } from '../rules/math.js';
import { glowPoints, glowSprite, NOISE, SHARED } from './materials.js';
import { createLivingShip, createRingIce } from './lost.js';

const BY_ID = new Map(THINGS.map((thing) => [thing.id, thing]));
const GRAINS = 170;
const STAR_LIGHT = [1, 0.84, 0.58];

/** The front of the dark: tall soft cards of nothing, side by side, that come closer. */
function createDark() {
  const random = createRandom(77);
  const COUNT = 54;
  const geometry = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(1, 1);
  geometry.index = card.index;
  geometry.setAttribute('position', card.attributes.position);
  const place = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) place.set([(random() - 0.5) * 1300, -120 + 520 * random(), 340 * random() ** 1.4, 230 + 210 * random()], i * 4);
  geometry.setAttribute('place', new THREE.InstancedBufferAttribute(place, 4));
  geometry.instanceCount = COUNT;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: SHARED.uTime },
    vertexShader: `
      attribute vec4 place; uniform float uTime; varying vec2 vAt; varying float vKind, vShow;
      void main() {
        vAt = position.xy * 2.0; vKind = place.x;
        vec4 center = modelViewMatrix * vec4(place.xyz, 1.0);
        vShow = smoothstep(place.w * 0.4, place.w * 1.2, -center.z);
        float a = place.x + uTime * 0.05, c = cos(a), s = sin(a);
        gl_Position = projectionMatrix * (center + vec4(mat2(c, s, -s, c) * position.xy * place.w, 0.0, 0.0));
      }`,
    fragmentShader: `${NOISE}
      varying vec2 vAt; varying float vKind, vShow; uniform float uTime;
      void main() {
        float d = length(vAt); if (d > 1.0) discard;
        float n = layers(vec3(vAt * 1.9, vKind + uTime * 0.12));
        float a = smoothstep(1.0, 0.35, d + (n - 0.5) * 0.9) * vShow;
        gl_FragColor = vec4(vec3(0.006, 0.004, 0.014) + vec3(0.05, 0.03, 0.1) * smoothstep(0.5, 0.8, n) * (1.0 - d), a * 0.96);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 7; // over the clouds
  return mesh;
}

export function createMemories() {
  const group = new THREE.Group();
  const random = createRandom(12);
  const heart = [new THREE.Vector3(), new THREE.Vector3()];
  const scenes = Object.fromEntries(Object.entries(ECHOES).map(([id, script]) => {
    const { position } = BY_ID.get(id);
    const place = new THREE.Group();
    place.position.set(position.x, position.y, position.z);
    place.visible = false;
    group.add(place);
    const ships = script.ships.map((one) => {
      const ship = createLivingShip({ size: one.size, blossoms: one.color, seed: one.seed, open: one.hull });
      const halo = glowSprite(BLOSSOMS[one.color], one.size * 13);
      place.add(ship.group, halo);
      return { one, ship, halo };
    });
    const ice = id === 'ring-lost' ? createRingIce() : null;
    if (ice) place.add(ice.group);
    let star = null;
    if (script.star) {
      star = { wide: glowSprite(STAR_LIGHT, script.star.size * 3), core: glowSprite([1, 0.95, 0.85], script.star.size * 0.55) };
      for (const one of Object.values(star)) { one.position.set(script.star.x, script.star.y, script.star.z); place.add(one); }
    }
    const gifts = (script.gifts ?? []).map((gift) => {
      const grains = glowPoints({ count: GRAINS, sizeMin: 1.6 });
      grains.points.renderOrder = 8;
      place.add(grains.points);
      return { gift, grains, list: Array.from({ length: GRAINS }, () => ({ p: random(), a: random() * 6.28, wide: random(), size: 0.6 + random(), x: random() - 0.5, y: random() - 0.5 })) };
    });
    let dark = null;
    if (script.dark) { dark = createDark(); place.add(dark); }
    let shield = null;
    if (script.shield) {
      shield = new THREE.Mesh(new THREE.SphereGeometry(82, 48, 24, 0, Math.PI), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uPower: { value: 0 }, uTime: SHARED.uTime, uHit: { value: 0 } },
        vertexShader: 'varying vec3 vAt, vN, vV; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
        fragmentShader: `${NOISE}
          varying vec3 vAt, vN, vV; uniform float uPower, uTime, uHit;
          void main() {
            float e = 1.0 - abs(dot(normalize(vN), normalize(vV)));
            float cells = smoothstep(0.08, 0.0, abs(noise(vAt * 0.09 + uTime * 0.25) - 0.5));
            float rim = smoothstep(0.0, 26.0, vAt.z);
            gl_FragColor = vec4(vec3(0.62, 0.42, 1.0) * (0.06 + 0.7 * e * e * e + 0.3 * cells) * rim * uPower * 0.75 * (1.0 + 1.4 * uHit), 1.0);
          }`,
      }));
      shield.renderOrder = 8;
      place.add(shield);
    }
    return [id, { script, place, ships, ice, star, gifts, dark, shield, hit: 0 }];
  }));

  // The last spark of a lost ship, on its way to mine.
  const spark = glowPoints({ count: 90, sizeMin: 2 });
  spark.points.renderOrder = 8;
  spark.points.visible = false;
  group.add(spark.points);
  const from = new THREE.Vector3();
  const at = new THREE.Vector3();
  const to = new THREE.Vector3();

  const stage = { on: false, id: null, eye: new THREE.Vector3(), look: new THREE.Vector3(), light: new THREE.Vector3(), rgb: [1, 1, 1], power: 0, cold: 0, curtain: 0 };
  return {
    group,
    /** What the rest of the view must know: where the camera stands, and what lights the scene. */
    stage,
    /** Before the camera is placed. */
    update({ state, dt, events, shipView, reducedMotion }) {
      const { echo } = state;
      stage.curtain = curtainOf(echo);
      stage.on = isStaged(echo);
      stage.id = stage.on ? echo.id : null;
      for (const [id, scene] of Object.entries(scenes)) {
        scene.place.visible = stage.id === id;
        for (const event of events) if (event.type === 'cue' && event.cue === 'bolt' && event.id === id) scene.hit = 1;
        scene.hit = Math.max(0, scene.hit - dt / 0.7);
        if (scene.place.visible) play(scene, echo.seconds, reducedMotion);
      }
      flySpark(state, shipView);
    },
  };

  function play(scene, seconds, reducedMotion) {
    const { script, place, ships, ice, star, gifts, dark, shield } = scene;
    const time = SHARED.uTime.value;
    const view = cameraAt(script, seconds, reducedMotion);
    stage.eye.set(view.ex, view.ey, view.ez).add(place.position);
    stage.look.set(view.lx, view.ly, view.lz).add(place.position);
    const poses = ships.map(({ one }) => shipAt(one, seconds));
    ships.forEach(({ one, ship, halo }, i) => {
      const pose = poses[i];
      ship.pose(pose);
      heart[i].set(pose.x, pose.y, pose.z);
      halo.position.copy(heart[i]);
      halo.material.uniforms.uSize.value = Math.max(one.size * 13, stage.eye.distanceTo(at.copy(heart[i]).add(place.position)) * 0.03);
      halo.material.uniforms.uPower.value = 0.2 * pose.light * (0.4 + 0.6 * pose.lit) * (0.92 + 0.08 * Math.sin(time * 3 + i));
    });
    const [first] = poses;
    ice?.grow(first.frost);
    stage.light.copy(heart[0]).add(place.position);
    stage.light.y += 14;
    stage.rgb = BLOSSOMS[script.ships[0].color];
    stage.power = first.light * (0.25 + 0.75 * first.lit);
    stage.cold = first.frost;

    if (star) {
      const k = trackAt(script.star.moments, seconds) * (0.93 + 0.07 * Math.sin(time * 5.1) * Math.sin(time * 3.3));
      star.wide.material.uniforms.uPower.value = 0.7 * k;
      star.core.material.uniforms.uPower.value = 5 * k * k;
    }
    for (const { gift, grains, list } of gifts) {
      const t = (seconds - gift.start) / (gift.end - gift.start);
      grains.points.visible = t > 0 && t < 1;
      if (!grains.points.visible) continue;
      from.copy(heart[gift.from]);
      if (gift.to === 'star') to.set(script.star.x, script.star.y, script.star.z); else to.copy(heart[gift.to]);
      const color = BLOSSOMS[script.ships[gift.from].color];
      const wide = gift.back ? 34 : 26;
      list.forEach((grain, i) => {
        // It sets out, slows, and is called back; or else it goes all the way, one after another.
        const u = gift.back ? gift.reach * Math.sin(Math.PI * t) ** 0.8 * (0.15 + 0.85 * grain.p) : t * 1.5 - grain.p * 0.5;
        if (u <= 0 || u >= 1) { grains.hide(i); return; }
        const e = gift.back ? u : u * u * (3 - 2 * u);
        at.lerpVectors(from, to, e);
        const swing = gift.back ? Math.min(1, u * 14) : Math.sin(Math.PI * u);
        at.x += Math.cos(grain.a + time * 0.7) * wide * grain.wide * swing;
        at.y += Math.sin(grain.a + time * 0.7) * wide * grain.wide * swing + 20 * (gift.back ? 0 : swing);
        const k = smooth(0, 0.12, gift.back ? t : u) * (gift.back ? smooth(1, 0.8, t) : smooth(1, 0.9, u)) * 2.2;
        grains.set(i, at.x, at.y, at.z, (color[0] * 0.6 + 0.4) * k, (color[1] * 0.6 + 0.35) * k, (color[2] * 0.6 + 0.2) * k, 2.6 * grain.size);
      });
      grains.done();
    }
    if (dark) dark.position.z = trackAt(script.dark, seconds);
    if (shield) {
      const k = trackAt(script.shield, seconds);
      shield.visible = k > 0.01;
      shield.position.set(first.x, first.y, first.z - 22);
      shield.material.uniforms.uPower.value = k;
      shield.material.uniforms.uHit.value = scene.hit;
    }
  }

  /** Back in the present: what was left in the wreck leaves it, and becomes part of me. */
  function flySpark(state, shipView) {
    const { echo } = state;
    const t = echo?.first ? (echo.seconds - ECHOES[echo.id].seconds) / T.echo.spark : -1;
    spark.points.visible = t > 0;
    if (t <= 0) return;
    const { position } = BY_ID.get(echo.id);
    const color = BLOSSOMS[ECHOES[echo.id].ships[0].color];
    from.set(position.x, position.y + 10, position.z + 14);
    shipView.heart(to);
    const e = smooth(0.14, 0.92, t);
    for (let i = 0; i < 90; i++) {
      const u = Math.max(0, smooth(0.14, 0.92, t - i * 0.0022));
      at.lerpVectors(from, to, i ? u : e);
      const swing = Math.sin(Math.PI * u);
      at.y += swing * 24 + (i ? Math.sin(i * 2.4 + t * 9) * 1.6 * swing : 0);
      at.x += i ? Math.cos(i * 2.4 + t * 9) * 1.6 * swing : 0;
      const k = (i ? 0.9 * (1 - i / 90) : 2.6) * smooth(0, 0.12, t) * (1 - 0.7 * smooth(0.94, 1, t));
      spark.set(i, at.x, at.y, at.z, (color[0] + 0.5) * k, (color[1] + 0.4) * k, (color[2] + 0.3) * k, i ? 1.4 : 7 - 3.5 * e);
    }
    spark.done();
  }
}

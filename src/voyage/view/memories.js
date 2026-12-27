// What the lost ships remember, drawn where it happened: the ships as they were, alive, the star
// that went out, the front of the dark. rules/echoes.js says who is where at each second.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { TUNING as T } from '../tuning.js';
import { cameraAt, curtainOf, ECHOES, isStaged, LAST, namesAt, shipAt, trackAt, vigilAt, youngAt } from '../rules/echoes.js';
import { STORM, THINGS } from '../rules/map.js';
import { createRandom, mix, smooth } from '../rules/math.js';
import { createBraid } from './gift.js';
import { createVeil } from './grown/veil.js';
import { glowPoints, glowSprite, lightOf, SHARED } from './materials.js';
import { GRAIN } from './places/grain.js';
import { createLivingShip, createRingIce } from './lost.js';
import { createYoungShips } from './garden.js';

const BY_ID = new Map(THINGS.map((thing) => [thing.id, thing]));
const GRAINS = 110;

/** The front of the dark: tall soft cards of nothing that pour over the brow of the storm world like a tide, some reaching ahead. */
function createDark(from) {
  const random = createRandom(77);
  const COUNT = 76;
  const geometry = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(1, 1);
  geometry.index = card.index;
  geometry.setAttribute('position', card.attributes.position);
  const place = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    const ahead = i % 4 === 0; // arms that reach out of it
    place.set([(random() - 0.5) * (ahead ? 700 : 1500), -70 + 400 * random() ** 1.3, ahead ? -60 * random() : 360 * random() ** 1.4, ahead ? 130 + 90 * random() : 340 + 260 * random()], i * 4);
  }
  geometry.setAttribute('place', new THREE.InstancedBufferAttribute(place, 4));
  geometry.instanceCount = COUNT;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uAhead: { value: 0 }, uMiddle: { value: new THREE.Vector3(STORM.center.x - from.x, STORM.center.y - from.y, STORM.center.z - from.z) } },
    vertexShader: `
      attribute vec4 place; uniform float uTime, uAhead; uniform vec3 uMiddle; varying vec2 vAt; varying float vKind, vShow, vFront;
      void main() {
        vAt = position.xy * 2.0; vKind = place.x; vFront = smoothstep(70.0, -10.0, place.z);
        // place.y is how high it stands over the ground there.
        vec2 way = vec2(place.x, place.z + uAhead) - uMiddle.xz;
        float ground = uMiddle.y + sqrt(max(0.0, ${(STORM.radius ** 2).toFixed(1)} - dot(way, way)));
        vec4 center = modelViewMatrix * vec4(place.x, ground + place.y, place.z + uAhead, 1.0);
        vShow = smoothstep(place.w * 0.4, place.w * 1.2, -center.z);
        float a = place.x + uTime * 0.05, c = cos(a), s = sin(a);
        gl_Position = projectionMatrix * (center + vec4(mat2(c, s, -s, c) * position.xy * place.w, 0.0, 0.0));
      }`,
    fragmentShader: `${GRAIN}
      varying vec2 vAt; varying float vKind, vShow, vFront; uniform float uTime;
      void main() {
        float d = length(vAt); if (d > 1.0) discard;
        vec3 p = vec3(vAt * 0.3, vKind * 0.37 + uTime * 0.012);
        vec4 lumps = grain(p + 0.12 * (grain(p * 1.7).rgb - 0.5));
        float fine = grain(TURN_A * p * 3.1).a;
        float edge = d + (0.5 - lumps.b) * mix(0.45, 1.5, vFront) + (0.5 - fine) * mix(0.12, 0.35, vFront);
        float a = smoothstep(0.95, mix(0.68, 0.4, vFront), edge) * smoothstep(1.0, 0.8, d) * vShow;
        // A last bruise of color along the torn edges of what reaches ahead. Behind it is a wall: colored edges there
        // would lie over each other and make a net of smoke with holes in it.
        float torn = smoothstep(0.4, 0.75, edge) * smoothstep(1.0, 0.75, edge);
        gl_FragColor = vec4(vec3(0.004, 0.003, 0.009) + vec3(0.03, 0.012, 0.06) * torn * vFront * (0.3 + fine), a * 0.97);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 7; // over the clouds
  return mesh;
}

/** A star far away: a hot disk, streamers that turn slowly around it, and a wide glow. As it dies it gutters, reddens and shrinks. */
function createFarStar(size) {
  const uniforms = { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uLife: { value: 1 }, uFlicker: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `varying vec2 vAt;
      void main() { vAt = position.xy; gl_Position = projectionMatrix * (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0) + vec4(position.xy * ${(size * 3.4).toFixed(1)}, 0.0, 0.0)); }`,
    fragmentShader: `${GRAIN}
      varying vec2 vAt; uniform float uTime, uLife, uFlicker;
      void main() {
        float d = length(vAt); if (d > 1.0) discard;
        vec2 way = vAt / max(d, 1e-4);
        float big = 0.075 * (0.55 + 0.45 * uLife);
        float r = d / big;
        vec3 hot = mix(vec3(1.0, 0.16, 0.03), vec3(1.0, 0.8, 0.52), smoothstep(0.15, 0.9, uLife));
        vec3 far = mix(vec3(0.8, 0.07, 0.03), vec3(1.0, 0.5, 0.2), smoothstep(0.1, 0.9, uLife));
        float spots = grain(vec3(vAt / big * 0.21, uTime * 0.01)).b;
        float disk = smoothstep(1.04, 0.94, r) * (0.55 + 0.45 * sqrt(max(0.0, 1.0 - r * r))) * mix(smoothstep(0.62, 0.3, spots) + 0.12, 1.0, uLife);
        float streams = grain(vec3(way * 0.55, uTime * 0.006)).b * 0.6 + grain(vec3(way * 1.9, 0.4 - uTime * 0.012 + d * 0.3)).r * 0.4;
        float rays = pow(smoothstep(0.34, 0.72, streams), 2.0);
        float out_ = max(0.0, r - 1.0);
        float crown = exp(-out_ * 1.5) * (0.35 + 1.1 * rays) + exp(-out_ * 0.42) * (0.05 + 0.42 * rays) + 0.05 / (1.0 + out_ * 0.6);
        crown *= smoothstep(0.92, 1.0, r) * smoothstep(1.0, 0.35, d);
        vec3 c = hot * disk * (1.2 + 5.0 * uLife) + mix(far, hot, exp(-out_ * 0.9)) * crown * (0.25 + 1.3 * uLife);
        gl_FragColor = vec4(c * uFlicker * smoothstep(0.0, 0.1, uLife), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1; // behind everything else that shines
  return { mesh, uniforms };
}

export function createMemories() {
  const group = new THREE.Group();
  const random = createRandom(12);
  const heart = [new THREE.Vector3(), new THREE.Vector3()];
  const scenes = Object.fromEntries(Object.entries(ECHOES).filter(([, script]) => !script.present).map(([id, script]) => {
    const { position } = BY_ID.get(id);
    const place = new THREE.Group();
    place.position.set(position.x, position.y, position.z);
    place.visible = false;
    group.add(place);
    const ships = script.ships.map((one) => {
      const ship = createLivingShip({ size: one.size, blossoms: one.color, seed: one.seed, open: one.hull, shield: one.shield ?? 0 });
      const halo = glowSprite(lightOf(BLOSSOMS[one.color]), one.size * 13);
      place.add(ship.group, ship.trails, halo);
      return { one, ship, halo };
    });
    const ice = id === 'ring-lost' ? createRingIce() : null;
    if (ice) place.add(ice.group);
    const young = script.young ? createYoungShips() : null;
    if (young) place.add(young.group);
    let star = null;
    if (script.star) {
      star = createFarStar(script.star.size);
      star.mesh.position.set(script.star.x, script.star.y, script.star.z);
      place.add(star.mesh);
    }
    const gifts = (script.gifts ?? []).map((gift) => {
      const grains = glowPoints({ count: GRAINS, sizeMin: 1.6 });
      grains.points.renderOrder = 8;
      const braid = createBraid();
      const rgb = lightOf(BLOSSOMS[script.ships[gift.from].color]);
      braid.uniforms.uStart.value.setRGB(...rgb).multiplyScalar(0.9);
      braid.uniforms.uGoal.value.setRGB(...(gift.to === 'star' ? rgb : lightOf(BLOSSOMS[script.ships[gift.to].color])));
      place.add(grains.points, braid.mesh);
      return { gift, grains, braid, rgb, list: Array.from({ length: GRAINS }, () => ({ p: random(), a: random() * 6.28, wide: random(), size: 0.6 + random(), x: random() - 0.5, y: random() - 0.5 })) };
    });
    let dark = null;
    if (script.dark) { dark = createDark(position); place.add(dark); }
    let shield = null;
    if (script.shield) {
      shield = createVeil({ petals: 9, rgb: [0.5, 0.3, 1] });
      shield.mesh.scale.setScalar(82);
      shield.mesh.rotation.y = Math.PI; // toward the dark
      shield.mesh.renderOrder = 8;
      place.add(shield.mesh);
    }
    return [id, { script, place, ships, young, ice, star, gifts, dark, shield, hit: 0 }];
  }));

  // The last spark of a lost ship, on its way to mine.
  const spark = glowPoints({ count: 90, sizeMin: 2 });
  spark.points.renderOrder = 8;
  spark.points.visible = false;
  group.add(spark.points);
  const from = new THREE.Vector3();
  const at = new THREE.Vector3();
  const to = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  const stage = { on: false, id: null, eye: new THREE.Vector3(), look: new THREE.Vector3(), light: new THREE.Vector3(), rgb: [1, 1, 1], power: 0, cold: 0, curtain: 0, sun: { on: false, way: new THREE.Vector3(), power: 0 }, watch: 0, hush: 0 };
  const names = []; // `{ id, share, at, under }`: a name, how clearly it shows, and the middle and size of the ship above it
  let side = 0; // where a moment of today is watched from: decided once, so that it stays
  return {
    group,
    names,
    /** What the rest of the view must know: where the camera stands, and what lights the scene. */
    stage,
    /** Before the camera is placed. */
    update({ state, dt, events, shipView, reducedMotion }) {
      const { echo } = state;
      stage.curtain = curtainOf(echo);
      stage.on = isStaged(echo);
      stage.id = stage.on ? echo.id : null;
      stage.sun.on = false;
      watch(echo, state);
      nameThem(echo);
      for (const [id, scene] of Object.entries(scenes)) {
        scene.place.visible = stage.id === id;
        for (const event of events) if (event.type === 'cue' && event.cue === 'bolt' && event.id === id) {
          scene.hit = 1;
          if (scene.shield) scene.shield.uniforms.uHitAt.value.set(-event.x, event.y - 4, -event.z).normalize(); // the shield is turned around
        }
        scene.hit = Math.max(0, scene.hit - dt / 0.7);
        if (scene.place.visible) play(scene, echo.seconds, reducedMotion);
      }
      flySpark(state, shipView);
    },
  };

  /** Under which ships a name stands now. */
  function nameThem(echo) {
    names.length = 0;
    if (!echo || echo.seconds < 0) return;
    const script = ECHOES[echo.id];
    const base = BY_ID.get(echo.id).position;
    for (const { id, of, share, voice = null } of echo.names ?? namesAt(script, echo.seconds)) {
      const spot = new THREE.Vector3(base.x, base.y, base.z);
      let under = 8;
      if (of === 'seeds') {
        const [a, b] = ['moon-seed-1', 'moon-seed-2'].map((seed) => BY_ID.get(seed).position);
        spot.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        under = 11;
      } else if (of === 'last') { const { x, y, z } = youngAt(LAST, echo.seconds); spot.add(from.set(x, y, z)); under = 7; } else { const { x, y, z } = shipAt(script.ships[of], echo.seconds); spot.add(from.set(x, y, z)); under = script.ships[of].size * 2.3; }
      names.push({ id, share, voice, at: spot, under });
    }
  }

  function play(scene, seconds, reducedMotion) {
    const { script, place, ships, young, ice, star, gifts, dark, shield } = scene;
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
    if (first) {
      ice?.grow(first.frost);
      stage.light.copy(heart[0]).add(place.position);
      stage.light.y += 14;
      stage.rgb = lightOf(BLOSSOMS[script.ships[0].color]);
      stage.power = first.light * (0.25 + 0.75 * first.lit);
      stage.cold = first.frost;
    }
    if (young) {
      young.pose(seconds);
      const last = youngAt(LAST, seconds); // the one that stays lights the two seeds
      stage.light.set(last.x, last.y + 3, last.z).add(place.position);
      stage.rgb = [1, 0.7, 0.4];
      stage.power = 0.3 * last.shown * last.light;
      stage.cold = 0;
    }

    if (star) {
      const k = trackAt(script.star.moments, seconds) * (0.93 + 0.07 * Math.sin(time * 5.1) * Math.sin(time * 3.3));
      star.uniforms.uLife.value = Math.min(1, k);
      star.uniforms.uFlicker.value = 0.94 + 0.06 * Math.sin(time * 7.3) * Math.sin(time * 4.1);
      if (script.star.rise) star.mesh.position.y = trackAt(script.star.rise, seconds);
      if (script.star.sun) {
        stage.sun.on = true;
        stage.sun.way.copy(star.mesh.position).normalize();
        stage.sun.power = k * smooth(-700, 60, star.mesh.position.y);
      }
    }
    for (const { gift, grains, braid, rgb, list } of gifts) {
      const t = (seconds - gift.start) / (gift.end - gift.start);
      grains.points.visible = braid.mesh.visible = t > 0 && t < 1;
      if (t <= 0 || t >= 1) continue;
      from.copy(heart[gift.from]);
      if (gift.to === 'star') to.set(script.star.x, script.star.y, script.star.z); else to.copy(heart[gift.to]);
      if (gift.back) to.lerpVectors(from, to, gift.reach);
      // It sets out, slows, and is called back; or else it goes all the way, one heartbeat after another.
      const head = gift.back ? Math.sin(Math.PI * t) ** 0.8 : smooth(0, 0.16, t) * 1.13;
      const u = braid.uniforms;
      const reach = from.distanceTo(to);
      heading.subVectors(to, from).normalize();
      u.uFrom.value.copy(from);
      u.uTo.value.copy(to);
      u.uMiddle.value.copy(from).lerp(to, 0.45).addScaledVector(UP, reach * (gift.back ? 0.05 : 0.5));
      u.uSide.value.crossVectors(heading, UP).normalize();
      u.uUp.value.crossVectors(u.uSide.value, heading);
      u.uHead.value = head * (gift.back ? 0.98 : 1);
      u.uTail.value = gift.back ? 0 : 1.1 * smooth(0.84, 1, t);
      u.uWide.value = gift.back ? 17 : 8;
      u.uThin.value = gift.back ? 2.4 : 1.25;
      u.uBeats.value = (seconds - gift.start) * T.give.beats * (gift.back ? 0.8 : 1.1);
      u.uPower.value = gift.back ? 1.1 * smooth(0, 0.1, t) * smooth(1, 0.9, t) : 1.3;
      list.forEach((grain, i) => {
        const e = gift.back ? head * (0.1 + 0.9 * grain.p) : t * 1.6 - grain.p * 0.6;
        if (e <= 0 || e >= 1) { grains.hide(i); return; }
        at.copy(from).multiplyScalar((1 - e) ** 2).addScaledVector(u.uMiddle.value, 2 * e * (1 - e)).addScaledVector(to, e * e);
        const wide = (gift.back ? 24 * (0.3 + grain.p) : 16) * grain.wide * Math.sin(Math.PI * Math.min(1, e + 0.05));
        const around = grain.a + e * 4 + time * 0.7;
        at.addScaledVector(u.uSide.value, Math.cos(around) * wide).addScaledVector(u.uUp.value, Math.sin(around) * wide);
        const k = smooth(0, 0.1, e) * (gift.back ? smooth(0, 0.1, t) * smooth(1, 0.8, t) : smooth(1, 0.92, e)) * (0.65 + 0.35 * Math.sin(time * 6 + i)) * 1.5;
        grains.set(i, at.x, at.y, at.z, (rgb[0] * 0.8 + 0.25) * k, (rgb[1] * 0.8 + 0.16) * k, (rgb[2] * 0.8 + 0.08) * k, 0.9 + grain.size);
      });
      grains.done();
    }
    if (dark) dark.material.uniforms.uAhead.value = trackAt(script.dark, seconds);
    if (shield) {
      const k = trackAt(script.shield, seconds);
      shield.mesh.visible = k > 0.01;
      shield.mesh.position.set(first.x, first.y, first.z - 22);
      shield.uniforms.uPower.value = 0.75 * k;
      shield.uniforms.uShut.value = smooth(0, 1, k);
      shield.uniforms.uHit.value = scene.hit;
    }
  }

  /** A moment of today is watched from the side: what it is about in front, my ship beyond it. */
  function watch(echo, state) {
    const seconds = vigilAt(echo);
    if (seconds < 0) { stage.watch = stage.hush = side = 0; return; }
    const { from: spots } = ECHOES[echo.id].spark;
    const { position } = BY_ID.get(echo.id);
    const middle = at.set(0, 0, 0);
    for (const [x, y, z] of spots) middle.add(from.set(x, y, z));
    middle.divideScalar(spots.length).add(from.set(position.x, position.y, position.z));
    const p = state.ship.position;
    to.set(p.x, p.y, p.z).sub(middle); // from them to my ship
    // Square to the two, so that they stand side by side, and with my ship on their far side.
    const [one, other] = spots;
    const flat = Math.hypot(other[0] - one[0], other[2] - one[2]);
    const x = (other[2] - one[2]) / flat;
    const z = -(other[0] - one[0]) / flat;
    if (!side) side = x * to.x + z * to.z > 0 ? -1 : 1;
    const crossing = Math.max(0, seconds - ECHOES[echo.id].seconds);
    const toShip = smooth(0.2, 2, crossing);
    const far = mix(50, 38, smooth(2, 9, seconds)) + 14 * toShip;
    stage.eye.set(x * side, 0, z * side).multiplyScalar(far).add(middle);
    stage.eye.y += 7;
    stage.look.copy(middle).addScaledVector(to, 0.45 * toShip);
    stage.hush = trackAt(ECHOES[echo.id].hush, seconds);
    // Like a blink there and back, because a camera flying across would pass through what stands between.
    const back = T.echo.spark - 0.5;
    stage.watch = seconds > 0.45 && crossing < back ? 1 : 0;
    stage.curtain = Math.max(smooth(0, 0.42, seconds) * (1 - smooth(0.48, 1.2, seconds)), smooth(back - 0.42, back, crossing) * (1 - smooth(back, back + 0.45, crossing)));
  }

  /** Back in the present: what was left in the wreck leaves it, and becomes part of me. */
  function flySpark(state, shipView) {
    const { echo } = state;
    const script = echo ? ECHOES[echo.id] : null;
    const t = echo?.first && script.ends ? (echo.seconds - script.seconds) / T.echo.spark : -1;
    spark.points.visible = t > 0;
    if (t <= 0) return;
    const { position } = BY_ID.get(echo.id);
    const { rgb: color, from: spots } = script.spark ?? { rgb: BLOSSOMS[script.ships[0].color], from: [[0, 10, 14]] };
    shipView.heart(to);
    const each = 90 / spots.length;
    for (let i = 0; i < 90; i++) {
      const spot = spots[Math.floor(i / each)];
      const n = i % each; // 0 is the spark itself, the rest its trail
      from.set(position.x + spot[0], position.y + spot[1], position.z + spot[2]);
      const u = Math.max(0, smooth(0.14, 0.92, t - n * 0.0022 * spots.length));
      at.lerpVectors(from, to, u);
      const swing = Math.sin(Math.PI * u);
      at.y += swing * 24 + (n ? Math.sin(n * 2.4 + t * 9) * 1.6 * swing : 0);
      at.x += n ? Math.cos(n * 2.4 + t * 9) * 1.6 * swing : 0;
      const k = (n ? 0.9 * (1 - n / each) : 2.6) * smooth(0, 0.12, t) * (1 - 0.7 * smooth(0.94, 1, t));
      spark.set(i, at.x, at.y, at.z, (color[0] + 0.5) * k, (color[1] + 0.4) * k, (color[2] + 0.3) * k, n ? 1.4 : 7 - 3.5 * u);
    }
    spark.done();
  }
}

// Light on the move: sparks to gather, the stream of Give, buds at a shelter and
// rings of light such as the pulse. Dust and lightning are in `air.js`.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { FACES, THINGS } from '../rules/map.js';
import { capacityOf } from '../rules/growth.js';
import { createRandom, smooth, toward } from '../rules/math.js';
import { createFlowers } from './grown/flowers.js';
import { createLeaves } from './grown/leaves.js';
import { createVeil } from './grown/veil.js';
import { smoothTube } from './places/forms.js';
import { merge } from './shapes.js';
import { createGift } from './gift.js';
import { behindStorm } from './order.js';
import { glowPoints, glowSprite, lightOf, NOISE, SHARED } from './materials.js';

const v = (p) => new THREE.Vector3(p.x, p.y, p.z);

/** @param things and `faces`: of both chapters, if there are two */
export function createEffects({ things = THINGS, faces = FACES } = {}) {
  const BY_ID = new Map(things.map((thing) => [thing.id, thing]));
  const group = new THREE.Group();
  const random = createRandom(99);

  // Sparks ---------------------------------------------------------------------------
  // One set behind the storm's clouds and one before them.
  const motes = [0, 1].map(() => glowPoints({ count: 260, sizeMin: 2 }));
  motes[1].points.renderOrder = 5;
  group.add(...motes.map(({ points }) => points));

  const gift = createGift(things);
  group.add(gift.group);
  const heart = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const at = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  // The guide: when nothing has been woken for a while, a few sparks fly ahead along the way.
  const GUIDES = 30;
  const guides = glowPoints({ count: GUIDES, sizeMin: 2 });
  group.add(guides.points);
  guides.points.renderOrder = 5; // these fly close to me, before any cloud
  const guide = { since: 0, t: Infinity, way: new THREE.Vector3(), far: 0 };
  // Light on its way from one thing to another: out of the lost ship to the blossoms it waits for,
  // and from each of them to the ship.
  const LINES = 6;
  const EACH = 46;
  const strands = glowPoints({ count: LINES * EACH, sizeMin: 1.8 });
  group.add(strands.points);
  strands.points.renderOrder = 5;
  const flights = Array.from({ length: LINES }, () => ({ t: 9, from: new THREE.Vector3(), to: new THREE.Vector3() }));
  let nextFlight = 0;
  const send = (from, to) => { const one = flights[nextFlight++ % LINES]; one.t = 0; one.from.copy(v(BY_ID.get(from).position)); one.to.copy(v(BY_ID.get(to).position)); };
  // Rest: what I gave comes back from the lights of the arch.
  const BACK = 90;
  const back = glowPoints({ count: BACK, sizeMin: 1.6 });
  group.add(back.points);
  back.points.renderOrder = 5;
  const returning = Array.from({ length: BACK }, (_, i) => ({ t: i / BACK, a: random() * Math.PI, wide: random() - 0.5, size: 0.5 + random() }));
  let filling = 0;

  // Rings of light: the pulse, and what answers when something wakes.
  const waves = Array.from({ length: 6 }, () => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uPower: { value: 0 }, uColor: { value: new THREE.Color() }, uTime: SHARED.uTime },
      vertexShader: 'varying vec3 vN, vV, vAt; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      // No hard edge anywhere: a breath of light that comes apart into threads as it spreads.
      fragmentShader: `${NOISE}
        varying vec3 vN, vV, vAt; uniform float uPower, uTime; uniform vec3 uColor;
        void main() {
          float e = 1.0 - abs(dot(normalize(vN), normalize(vV)));
          float threads = layers(vAt * vec3(5.0, 5.0, 5.0) + vec3(0.0, uTime * 0.25, 0.0));
          float k = pow(e, 4.0) * smoothstep(1.0, 0.72, e) * (0.25 + 2.2 * smoothstep(0.42, 0.72, threads)) + 0.03 * smoothstep(0.5, 0.7, threads);
          gl_FragColor = vec4(uColor * k * uPower, 1.0);
        }`,
    }));
    mesh.visible = false;
    mesh.renderOrder = 5;
    group.add(mesh);
    return { mesh, age: 1, seconds: 1, reach: 1, power: 1 };
  });
  let nextWave = 0;
  function wave(position, rgb, reach, seconds, power) {
    const one = waves[nextWave++ % waves.length];
    Object.assign(one, { age: 0, reach, seconds, power });
    one.mesh.position.copy(position);
    one.mesh.material.uniforms.uColor.value.setRGB(...rgb);
  }

  // What answers when something wakes: a cloud of sparks that opens and hangs in the air.
  const BURSTS = 4;
  const SPARKS = 80;
  const cloud = glowPoints({ count: BURSTS * SPARKS, sizeMin: 1.5 });
  cloud.points.visible = false;
  group.add(cloud.points);
  cloud.points.renderOrder = 5;
  const bursts = Array.from({ length: BURSTS }, () => ({ t: Infinity, seconds: 4, reach: 30, at: new THREE.Vector3(), rgb: [1, 1, 1], list: Array.from({ length: SPARKS }, () => ({ way: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), far: 0.25 + 0.75 * random() ** 0.7, size: 0.4 + random() ** 2, phase: random() * 6.28 })) }));
  let nextBurst = 0;
  function burst(position, rgb, reach, seconds) { Object.assign(bursts[nextBurst++ % BURSTS], { t: 0, reach, seconds, rgb }).at.copy(position); }

  // Buds: what a shelter offers, floating in an arc over the ship --------------------------------
  // Each is a small piece of the real thing: a knot of roots, a sprig, petals of light, a flower.
  const full = { value: 3 };
  const sap = { value: 1 };
  const rootShape = merge(Array.from({ length: 7 }, (_, i) => smoothTube(Array.from({ length: 16 }, (__, k) => {
    const t = k / 15;
    const a = (i / 7) * 6.28 + 1.9 * t + 0.25 * Math.sin(t * 9 + i * 2);
    const r = 0.07 + (0.34 + 0.2 * random()) * t ** 1.6;
    return new THREE.Vector3(Math.cos(a) * r, 0.62 - 1.3 * t, Math.sin(a) * r);
  }), (t) => 0.1 * (1 - 0.86 * t) + 0.012, 7)));
  const rootBud = new THREE.Mesh(rootShape, new THREE.ShaderMaterial({
    uniforms: { uPower: sap },
    vertexShader: 'varying vec3 vN, vV, vAt; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vN, vV, vAt; uniform float uPower;
      void main() {
        vec3 n = normalize(vN);
        float edge = 1.0 - abs(dot(n, normalize(vV)));
        float down = clamp(0.5 - vAt.y * 0.75, 0.0, 1.0);
        float grain = 0.7 + 0.3 * sin(atan(vAt.z, vAt.x) * 9.0 + vAt.y * 26.0 + 2.0 * sin(vAt.y * 11.0));
        vec3 wood = vec3(0.3, 0.135, 0.05) * (0.35 + 0.65 * (0.5 + 0.5 * n.y)) * grain;
        gl_FragColor = vec4(wood * (0.6 + 0.5 * uPower) + vec3(1.0, 0.4, 0.08) * (0.5 * pow(edge, 2.5) + 0.9 * pow(down, 5.0)) * uPower, 1.0);
      }`,
  }));
  const sprig = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    const a = i * 2.4;
    const out = i === 10 ? 0.05 : 1;
    return {
      point: new THREE.Vector3(0.06 * Math.sin(t * 3), -0.62 + 1.0 * t, 0.03 * Math.cos(t * 4)), axis: new THREE.Vector3(Math.cos(a) * out, 0.55 + 0.9 * t, Math.sin(a) * out).normalize(),
      face: new THREE.Vector3(-Math.cos(a) * 0.4, 1, 0.5 - Math.sin(a) * 0.4).normalize(), size: 0.62 - 0.2 * t, phase: i * 1.7, tint: random(), born: -1, order: 1,
    };
  });
  const leafBud = createLeaves(sprig, full);
  leafBud.mesh.add(new THREE.Mesh(smoothTube(Array.from({ length: 12 }, (_, k) => new THREE.Vector3(0.06 * Math.sin((k / 11) * 3.3), -0.85 + 1.25 * (k / 11), 0.03 * Math.cos(k * 0.4))), (t) => 0.035 * (1.1 - t), 6), rootBud.material));
  const veilBud = createVeil({ petals: 5, rgb: [0.55, 0.4, 1] });
  const flowerBud = createFlowers([{ point: new THREE.Vector3(0, -0.25, 0), axis: new THREE.Vector3(0, 0.55, 0.83), size: 0.95, born: -1, index: 0, phase: 0.4 }], full, lightOf(BLOSSOMS.mine), { halo: 0.5 });
  flowerBud.uniforms.uLit.value = 1;
  const buds = { roots: rootBud, leaves: leafBud.mesh, shield: veilBud.mesh, blossoms: flowerBud.group };
  const budSize = { roots: 1.35, leaves: 1.35, shield: 1.0, blossoms: 1.5 };
  // My light, still seen when my ship is too far off to be more than that.
  const parting = glowSprite([1, 0.66, 0.3], 1);
  parting.renderOrder = 5;
  group.add(parting);
  const budGlow = glowSprite([1, 0.8, 0.5], 3.4);
  const budShown = { roots: 0, leaves: 0, shield: 0, blossoms: 0 };
  const budPicked = { roots: 0, leaves: 0, shield: 0, blossoms: 0 };
  for (const mesh of Object.values(buds)) { mesh.visible = false; mesh.frustumCulled = false; group.add(mesh); }
  group.add(budGlow);
  const budPlaces = { roots: new THREE.Vector3(), leaves: new THREE.Vector3(), shield: new THREE.Vector3(), blossoms: new THREE.Vector3() };

  return {
    group,
    budPlaces,
    get flow() { return gift.flow; },
    update({ state, dt, events, camera, shipView }) {
      const time = SHARED.uTime.value;
      const { ship, give } = state;

      const off = state.phase === 'end' ? camera.position.distanceTo(ship.position) : 0;
      const shines = 0.9 * smooth(60, 420, off);
      parting.visible = shines > 0;
      if (parting.visible) {
        parting.position.copy(ship.position);
        parting.material.uniforms.uSize.value = 5 + off * 0.02;
        parting.material.uniforms.uPower.value = shines;
      }
      // After the star has gone out they fade, or they would look like stars that shine through it.
      const night = state.phase === 'dark' ? 1 - smooth(0, 6, state.since) : state.phase === 'end' ? 0 : 1;
      state.motes.forEach((mote, i) => {
        const shown = behindStorm(camera.position, mote.position) ? 0 : 1;
        motes[1 - shown].hide(i);
        if (mote.gone > 0) { motes[shown].hide(i); return; }
        const near = 1 - smooth(500, 900, Math.hypot(mote.position.x - ship.position.x, mote.position.y - ship.position.y, mote.position.z - ship.position.z));
        const k = (0.35 + 0.9 * near) * (0.8 + 0.2 * Math.sin(time * 2.6 + i * 1.7));
        const wobble = mote.pulled ? 0 : 1.6;
        motes[shown].set(i, mote.position.x + wobble * Math.sin(time * 0.7 + i), mote.position.y + wobble * Math.sin(time * 0.9 + i * 2.1), mote.position.z + wobble * Math.cos(time * 0.6 + i), 1.6 * k * night, 0.98 * k * night, 0.36 * k * night, 3 + 1.4 * near);
      });
      for (let i = state.motes.length; i < 260; i++) for (const one of motes) one.hide(i);
      for (const one of motes) one.done();

      shipView.heart(heart);
      gift.update({ state, dt, shipView, budPlaces });
      for (const event of events) {
        if (event.type === 'passed') for (const to of event.to) send(event.from, to);
        if (event.type === 'wake' && event.kind === 'blossom' && event.place === 'ring' && !state.things['ring-lost'].awake) send(event.id, 'ring-lost');
      }
      strands.points.visible = flights.some(({ t }) => t < 1.5);
      if (strands.points.visible) {
        flights.forEach((one, n) => {
          one.t += dt / T.ring.flight;
          for (let i = 0; i < EACH; i++) {
            const t = one.t - i * 0.009;
            if (t <= 0 || t >= 1) { strands.hide(n * EACH + i); continue; }
            const e = t * t * (3 - 2 * t);
            at.lerpVectors(one.from, one.to, e);
            const swing = Math.sin(Math.PI * t);
            at.y += swing * 26 + Math.sin(t * 14 + i * 0.4) * 2.5;
            at.x += Math.cos(t * 14 + i * 0.4) * 2.5;
            const k = (1 - i / EACH) * 2.4;
            strands.set(n * EACH + i, at.x, at.y, at.z, 1.5 * k, 1.05 * k, 0.4 * k, (i ? 2.4 : 7) + 0.006 * at.distanceTo(camera.position));
          }
        });
        strands.done();
      }
      const G = T.guide;
      if (events.some(({ type }) => ['wake', 'finished', 'grown', 'rest', 'moved'].includes(type)) || give.on || state.rest.at || state.phase !== 'fly') guide.since = 0;
      else guide.since += dt;
      const onward = BY_ID.get(state.gleam.goal);
      if (onward && guide.since > G.after && guide.t > G.every) {
        guide.t = 0;
        guide.far = goal.copy(v(onward.position)).sub(heart).length();
        guide.way.copy(goal).normalize();
      }
      guide.t += dt;
      guides.points.visible = guide.t < G.seconds;
      if (guides.points.visible) {
        for (let i = 0; i < GUIDES; i++) {
          const t = Math.max(0, guide.t - i * 0.028); // one behind the other
          const gone = Math.min(guide.far, 6 + G.speed * t * (1 + 0.25 * t));
          const turnBy = t * 3.2 + i * 0.05;
          at.copy(heart).addScaledVector(guide.way, gone);
          at.x += Math.cos(turnBy) * 2.4;
          at.y += Math.sin(turnBy) * 2.4;
          const k = smooth(0, 0.3, t) * (1 - smooth(G.seconds * 0.6, G.seconds, guide.t)) * (1 - i / GUIDES) * 2;
          guides.set(i, at.x, at.y, at.z, 1.5 * k, 1 * k, 0.45 * k, (i ? 1.5 : 4) + 0.012 * gone);
        }
        guides.done();
      }
      const from = state.rest.at && BY_ID.get(state.rest.at);
      filling += ((from && from.kind === 'shelter' && !give.on && state.light < capacityOf(state) - 0.5 ? 1 : 0) - filling) * toward(dt, 4);
      back.points.visible = filling > 0.01;
      if (back.points.visible && from) {
        const way = { x: -Math.sin(faces[from.id]), z: -Math.cos(faces[from.id]) };
        returning.forEach((grain, i) => {
          grain.t = (grain.t + dt * (0.35 + 0.25 * grain.size)) % 1;
          const e = grain.t * grain.t;
          const across = Math.cos(grain.a) * 28;
          at.set(from.position.x - way.z * across, from.position.y + Math.sin(grain.a) * 30 - 4, from.position.z + way.x * across);
          at.lerp(heart, e);
          at.y += Math.sin(Math.PI * e) * 5 * grain.wide;
          const k = filling * smooth(0, 0.15, grain.t) * 1.5;
          back.set(i, at.x, at.y, at.z, 1.5 * k, 0.95 * k, 0.4 * k, (1.1 - 0.75 * e) * (0.5 + 0.5 * grain.size));
        });
        back.done();
      }
      for (const event of events) {
        if (event.type === 'pulse') wave(v(state.pulse.from), BLOSSOMS.mine, state.pulse.reach, state.pulse.reach / T.pulse.speed, 1.4);
        if (event.type === 'wake') {
          const entry = BY_ID.get(event.id);
          const rgb = entry.color ? BLOSSOMS[entry.color] : entry.kind === 'lost' || entry.kind === 'blossom' ? BLOSSOMS[entry.style ?? entry.place] ?? BLOSSOMS.mine : entry.kind === 'garden' ? BLOSSOMS.moon : [1, 0.76, 0.42];
          if (!['star', 'lost', 'dead', 'memory'].includes(entry.kind)) {
            wave(v(entry.position), rgb, entry.kind === 'garden' ? 420 : 90, entry.kind === 'garden' ? 4 : 2, 0.6);
            burst(v(entry.position), rgb, { garden: 90, seed: 14, lamp: 30 }[entry.kind] ?? 42, 5);
          }
        }
        if (event.type === 'grown') burst(v(ship.position), BLOSSOMS.mine, 13, 3.4);
      }
      cloud.points.visible = bursts.some(({ t, seconds }) => t < seconds);
      if (cloud.points.visible) {
        bursts.forEach((one, n) => {
          one.t += dt;
          one.list.forEach((grain, i) => {
            const t = one.t / one.seconds;
            if (t >= 1) { cloud.hide(n * SPARKS + i); return; }
            const r = one.reach * grain.far * (1 - Math.exp(-one.t * 1.5));
            const k = smooth(0, 0.04, t) * (1 - t) ** 1.4 * (0.65 + 0.35 * Math.sin(time * 5 + grain.phase)) * 1.7;
            const drift = one.reach * 0.05 * t;
            cloud.set(n * SPARKS + i, one.at.x + grain.way.x * r + drift * Math.sin(time * 0.9 + grain.phase), one.at.y + grain.way.y * r + drift * 2, one.at.z + grain.way.z * r + drift * Math.cos(time * 0.7 + grain.phase),
              (one.rgb[0] + 0.2) * k, (one.rgb[1] * one.rgb[1] + 0.12) * k, (one.rgb[2] * one.rgb[2] + 0.04) * k, (0.16 + 0.018 * one.reach) * (0.5 + grain.size));
          });
        });
        cloud.done();
      }
      for (const one of waves) {
        one.age += dt / one.seconds;
        one.mesh.visible = one.age < 1;
        if (!one.mesh.visible) continue;
        one.mesh.scale.setScalar(Math.max(0.1, one.reach * (1 - (1 - one.age) ** 1.7)));
        one.mesh.material.uniforms.uPower.value = one.power * (1 - one.age) ** 1.5;
      }

      updateBuds(state, dt, camera, shipView, time);
    },
  };

  function updateBuds(state, dt, camera, shipView, time) {
    const offered = state.phase === 'fly' && state.rest.at && !state.growing ? state.rest.buds ?? [] : [];
    const chosen = offered[state.rest.choice];
    side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    budGlow.visible = Boolean(chosen);
    const size = shipView.shown.size;
    for (const [part, mesh] of Object.entries(buds)) {
      const i = offered.indexOf(part);
      budShown[part] += ((i >= 0 ? 1 : 0) - budShown[part]) * toward(dt, 4);
      budPicked[part] += ((part === chosen ? 1 : 0) - budPicked[part]) * toward(dt, 9);
      mesh.visible = budShown[part] > 0.02;
      if (!mesh.visible) continue;
      if (i >= 0) {
        const a = (i - (offered.length - 1) / 2) * 0.52;
        budPlaces[part].set(shipView.root.position.x, shipView.root.position.y, shipView.root.position.z)
          .addScaledVector(side, Math.sin(a) * 7 * size).addScaledVector(up, (Math.cos(a) * 7 - 1.6) * size + 0.12 * Math.sin(time * 1.3 + i));
      }
      const share = state.buds[part] / T.growth.cost;
      mesh.position.copy(budPlaces[part]);
      mesh.quaternion.copy(camera.quaternion);
      if (part === 'roots') mesh.rotateX(0.2);
      if (part === 'shield') mesh.rotateX(0.35);
      mesh.rotateY(part === 'blossoms' ? 0 : Math.sin(time * 0.6) * 0.4);
      mesh.scale.setScalar(budShown[part] * budSize[part] * size * (0.72 + 0.34 * budPicked[part] + 0.4 * share));
      const power = 0.5 + 1.1 * budPicked[part] + 1.8 * share;
      if (part === 'blossoms') { flowerBud.uniforms.uPower.value = 0.6 * power; flowerBud.uniforms.uOpen.value = 0.45 + 0.55 * budPicked[part]; }
      if (part === 'roots') sap.value = power;
      if (part === 'shield') { veilBud.uniforms.uPower.value = 0.8 * power; veilBud.uniforms.uShut.value = 0.72 + 0.28 * budPicked[part]; }
      if (part === 'leaves') leafBud.uniforms.uGlow.value.setRGB(0.05, 0.13, 0.03).multiplyScalar(power);
      if (part === chosen) {
        budGlow.position.copy(mesh.position);
        budGlow.material.uniforms.uPower.value = 0.22 + 0.5 * share;
        budGlow.material.uniforms.uSize.value = 2.6 * size;
      }
    }
  }
}

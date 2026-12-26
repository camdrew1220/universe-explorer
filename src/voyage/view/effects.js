// Light on the move: sparks to gather, the stream of Give, the pulse, buds at a shelter,
// lightning, echoes, and the dust that shows how fast the ship flies.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { ECHOES, ghostAt } from '../rules/echoes.js';
import { THINGS } from '../rules/map.js';
import { capacityOf } from '../rules/growth.js';
import { clamp, createRandom, smooth, toward } from '../rules/math.js';
import { flowerGeometry, leafGeometry, merge, tubeGeometry } from './shapes.js';
import { glowPoints, glowSprite, petalMaterial, SHARED } from './materials.js';
import { createGhost } from './lost.js';

const BY_ID = new Map(THINGS.map((thing) => [thing.id, thing]));
const v = (p) => new THREE.Vector3(p.x, p.y, p.z);

export function createEffects() {
  const group = new THREE.Group();
  const random = createRandom(99);

  // Sparks ---------------------------------------------------------------------------
  const motes = glowPoints({ count: 260, sizeMin: 2 });
  group.add(motes.points);

  // Dust: short lines that stand still in space, stretched by the ship's own speed.
  const DUST = 420;
  const BOX = 150;
  const dustPlace = new Float32Array(DUST * 2 * 4);
  for (let i = 0; i < DUST; i++) {
    const p = [random() * BOX, random() * BOX, random() * BOX];
    dustPlace.set([...p, 0, ...p, 1], i * 8);
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 2 * 3), 3));
  dustGeometry.setAttribute('place', new THREE.BufferAttribute(dustPlace, 4));
  const dust = new THREE.LineSegments(dustGeometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uEye: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uStreak: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() } },
    vertexShader: `
      attribute vec4 place;
      uniform vec3 uEye, uDrift, uStreak; varying float vShow;
      void main() {
        const float box = ${BOX.toFixed(1)};
        vec3 p = mod(place.xyz + uDrift - uEye, box) - box * 0.5;
        float far = length(p);
        vShow = smoothstep(box * 0.5, box * 0.28, far) * smoothstep(4.0, 16.0, far) * (1.0 - 0.75 * place.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + uEye + uStreak * place.w, 1.0);
      }`,
    fragmentShader: 'uniform vec3 uColor; varying float vShow; void main() { gl_FragColor = vec4(uColor * vShow, 1.0); }',
  }));
  dust.frustumCulled = false;
  group.add(dust);
  const drift = new THREE.Vector3();

  // Give ----------------------------------------------------------------------------------
  const STREAM = 420;
  const stream = glowPoints({ count: STREAM, sizeMin: 1.6 });
  group.add(stream.points);
  const grains = Array.from({ length: STREAM }, () => ({ t: 2, speed: 1, angle: random() * 6.28, wide: random(), size: 0.5 + random(), from: new THREE.Vector3(), lost: false, way: new THREE.Vector3() }));
  const landing = glowSprite([1, 0.66, 0.3], 18);
  const leaving = glowSprite([1, 0.68, 0.32], 9);
  group.add(landing, leaving);
  const heart = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const at = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  // The guide: when nothing has been woken for a while, a few sparks fly ahead along the way.
  const GUIDES = 30;
  const guides = glowPoints({ count: GUIDES, sizeMin: 2 });
  group.add(guides.points);
  const guide = { since: 0, t: Infinity, way: new THREE.Vector3(), far: 0 };
  // Light on its way from one thing to another: out of the lost ship to the blossoms it waits for,
  // and from each of them to the ship.
  const LINES = 6;
  const EACH = 46;
  const strands = glowPoints({ count: LINES * EACH, sizeMin: 1.8 });
  group.add(strands.points);
  const flights = Array.from({ length: LINES }, () => ({ t: 9, from: new THREE.Vector3(), to: new THREE.Vector3() }));
  let nextFlight = 0;
  const send = (from, to) => { const one = flights[nextFlight++ % LINES]; one.t = 0; one.from.copy(v(BY_ID.get(from).position)); one.to.copy(v(BY_ID.get(to).position)); };
  // Rest: what I gave comes back from the lights of the arch.
  const BACK = 90;
  const back = glowPoints({ count: BACK, sizeMin: 1.6 });
  group.add(back.points);
  const returning = Array.from({ length: BACK }, (_, i) => ({ t: i / BACK, a: random() * Math.PI, wide: random() - 0.5, size: 0.5 + random() }));
  let filling = 0;
  let owed = 0;
  let flow = 0;
  let nextGrain = 0;
  const lastGoal = new THREE.Vector3();

  // Rings of light: the pulse, and what answers when something wakes.
  const waves = Array.from({ length: 6 }, () => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uPower: { value: 0 }, uColor: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vN, vV; uniform float uPower; uniform vec3 uColor; void main() { float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uColor * (pow(e, 5.0) * smoothstep(1.0, 0.8, e) * 1.6 + 0.012) * uPower, 1.0); }',
    }));
    mesh.visible = false;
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

  // Lightning ------------------------------------------------------------------------------
  const BOLT = 26;
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.4, 8), side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  bolt.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BOLT * 3 * 12 * 3), 3));
  bolt.frustumCulled = false;
  bolt.visible = false;
  const warning = glowSprite([0.8, 0.66, 1], 70);
  warning.visible = false;
  bolt.renderOrder = 6; // over the clouds
  warning.renderOrder = 6;
  group.add(bolt, warning);
  let boltAge = 9;

  // Buds: what a shelter offers, floating in an arc over the ship --------------------------------
  const plain = (rgb) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uColor: { value: new THREE.Color(...rgb) }, uPower: { value: 1 } },
    vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 vN, vV; uniform vec3 uColor; uniform float uPower; void main() { float e = 1.0 - abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uColor * (0.35 + e * 0.9) * uPower, 1.0); }',
  });
  const rootShape = merge(Array.from({ length: 6 }, (_, i) => tubeGeometry(Array.from({ length: 8 }, (__, k) => {
    const t = k / 7;
    const a = (i / 6) * 6.28;
    return new THREE.Vector3(Math.cos(a) * (0.12 + 0.5 * t * t), 0.55 - 1.2 * t, Math.sin(a) * (0.12 + 0.5 * t * t));
  }), (t) => 0.075 * (1 - 0.8 * t), 5)));
  const flowerShape = flowerGeometry({ layers: 2 });
  flowerShape.setAttribute('bloom', new THREE.InstancedBufferAttribute(new Float32Array([1, 1, 1, 0.9]), 4));
  const flowerBud = new THREE.InstancedMesh(flowerShape, petalMaterial(), 1);
  flowerBud.setMatrixAt(0, new THREE.Matrix4());
  const leafBud = new THREE.Mesh(leafGeometry(), plain([0.35, 0.95, 0.25]));
  leafBud.geometry.translate(0, -0.5, 0);
  const buds = {
    roots: new THREE.Mesh(rootShape, plain([1, 0.62, 0.26])),
    leaves: leafBud,
    shield: new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 12, 0, 6.2832, 0, 1.45), plain([0.6, 0.45, 1])),
    blossoms: flowerBud,
  };
  const budSize = { roots: 1.35, leaves: 1.8, shield: 1.35, blossoms: 1.2 };
  const budGlow = glowSprite([1, 0.8, 0.5], 3.4);
  const budShown = { roots: 0, leaves: 0, shield: 0, blossoms: 0 };
  const budPicked = { roots: 0, leaves: 0, shield: 0, blossoms: 0 };
  for (const mesh of Object.values(buds)) { mesh.visible = false; mesh.frustumCulled = false; group.add(mesh); }
  group.add(budGlow);
  const budPlaces = { roots: new THREE.Vector3(), leaves: new THREE.Vector3(), shield: new THREE.Vector3(), blossoms: new THREE.Vector3() };

  // Echoes ------------------------------------------------------------------------------------
  // A dark sheet between the world and the ghosts, so that nothing else is bright while one remembers.
  const hush = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { uDark: { value: 0 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform float uDark; void main() { gl_FragColor = vec4(0.004, 0.005, 0.012, uDark); }',
  }));
  hush.frustumCulled = false;
  hush.visible = false;
  hush.renderOrder = 20;
  group.add(hush);
  const ghosts = Object.fromEntries(Object.entries(ECHOES).map(([id, echo], k) => [id, echo.ghosts.map((script, i) => {
    const ghost = createGhost({ size: 9 * script.size / 1.5, color: script.color, density: 2.2, seed: 21 + k * 12 + i, depthTest: false });
    ghost.points.renderOrder = 21;
    ghost.points.visible = false;
    group.add(ghost.points);
    return { script, ghost };
  })]));

  return {
    group,
    budPlaces,
    get flow() { return flow; },
    update({ state, dt, events, camera, shipView, reducedMotion, tone, stage }) {
      const time = SHARED.uTime.value;
      const { ship, give } = state;

      state.motes.forEach((mote, i) => {
        if (mote.gone > 0) { motes.hide(i); return; }
        const near = 1 - smooth(500, 900, Math.hypot(mote.position.x - ship.position.x, mote.position.y - ship.position.y, mote.position.z - ship.position.z));
        const k = (0.35 + 0.9 * near) * (0.8 + 0.2 * Math.sin(time * 2.6 + i * 1.7));
        const wobble = mote.pulled ? 0 : 1.6;
        motes.set(i, mote.position.x + wobble * Math.sin(time * 0.7 + i), mote.position.y + wobble * Math.sin(time * 0.9 + i * 2.1), mote.position.z + wobble * Math.cos(time * 0.6 + i), 1.6 * k, 0.98 * k, 0.36 * k, 3 + 1.4 * near);
      });
      motes.done();

      const { wind, storm } = state.weather;
      drift.set(drift.x + wind.x * dt * 2, drift.y + wind.y * dt * 2, drift.z + wind.z * dt * 2);
      for (const axis of ['x', 'y', 'z']) drift[axis] %= 150;
      dust.material.uniforms.uDrift.value.copy(drift);
      dust.material.uniforms.uEye.value.copy(camera.position);
      const streak = reducedMotion ? 0.004 : 0.05 + 0.03 * storm;
      dust.material.uniforms.uStreak.value.set(
        -(ship.velocity.x - wind.x * 2) * streak - 0.05, -(ship.velocity.y - wind.y * 2) * streak - 0.05, -(ship.velocity.z - wind.z * 2) * streak - 0.05);
      dust.material.uniforms.uColor.value.copy(tone.dust).multiplyScalar(0.5 + 0.7 * smooth(8, 60, ship.speed ?? 0) + 0.8 * clamp(ship.burst * 2));

      // Where the light goes: to a sleeper, to a bud, or out into the dark.
      shipView.heart(heart);
      const target = give.target && BY_ID.get(give.target);
      ahead.set(0, 0, -1).applyQuaternion(shipView.root.quaternion);
      const nothing = !target && !give.bud;
      if (target) {
        goal.copy(v(target.position));
        if (target.kind === 'star') goal.lerp(heart, 0.62);
        if (target.kind === 'garden') goal.y -= 18;
      } else if (give.bud) goal.copy(budPlaces[give.bud]);
      else goal.copy(heart).addScaledVector(ahead, 40);
      if (give.on) lastGoal.copy(goal); else goal.copy(lastGoal);
      flow += ((give.on ? 0.25 + 0.75 * give.flow : 0) - flow) * toward(dt, give.on ? 9 : 6);
      owed += give.on ? dt * (60 + 230 * give.flow) * (nothing ? 0.5 : 1) : 0;
      while (owed > 1) {
        owed -= 1;
        const grain = grains[nextGrain++ % STREAM];
        grain.t = 0;
        grain.speed = (nothing ? 0.34 : give.bud ? 0.7 : 0.62) * (0.8 + 0.4 * random());
        grain.angle = random() * 6.28;
        grain.wide = random();
        grain.lost = nothing;
        grain.from.copy(heart).addScaledVector(ahead, -5 * random());
        grain.way.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(16 + 26 * random()).addScaledVector(ahead, 26);
      }
      const reach = heart.distanceTo(goal);
      side.crossVectors(ahead, up.set(0, 1, 0)).normalize();
      grains.forEach((grain, i) => {
        if (grain.t >= 1) { stream.hide(i); return; }
        grain.t += dt * grain.speed * (0.45 + 1.5 * grain.t); // slow to leave, then falling toward it
        const t = Math.min(1, grain.t);
        if (grain.lost) {
          at.copy(grain.from).addScaledVector(grain.way, 1 - (1 - t) ** 2);
          const k = (1 - t) * smooth(0, 0.1, t) * 1.3;
          stream.set(i, at.x, at.y, at.z, 1.5 * k, 0.88 * k, 0.32 * k, 0.3 * grain.size + 0.22);
          return;
        }
        // One long bend, with the grains winding around it.
        middle.copy(grain.from).lerp(goal, 0.45).addScaledVector(up, reach * 0.12).addScaledVector(ahead, reach * 0.1);
        at.copy(grain.from).multiplyScalar((1 - t) ** 2).addScaledVector(middle, 2 * t * (1 - t)).addScaledVector(goal, t * t);
        const around = grain.angle + t * 5 + time * 0.8;
        const wide = (0.3 + reach * 0.045 * grain.wide) * Math.sin(Math.PI * Math.min(1, t + 0.06)) + 0.1;
        at.addScaledVector(side, Math.cos(around) * wide).addScaledVector(up, Math.sin(around) * wide);
        const k = smooth(0, 0.08, t) * (1.15 - 0.45 * t) * 1.5;
        stream.set(i, at.x, at.y, at.z, 1.55 * k, (0.95 - 0.1 * t) * k, (0.36 - 0.1 * t) * k, (give.bud ? 0.16 : 0.46) * (0.5 + grain.size * 0.8));
      });
      stream.done();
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
        const way = state.gleam.direction;
        const flat = Math.hypot(way.x, way.z) || 1;
        returning.forEach((grain, i) => {
          grain.t = (grain.t + dt * (0.35 + 0.25 * grain.size)) % 1;
          const e = grain.t * grain.t;
          const across = Math.cos(grain.a) * 28;
          at.set(from.position.x + (way.x / flat) * 52 - (way.z / flat) * across, from.position.y + Math.sin(grain.a) * 30 - 4, from.position.z + (way.z / flat) * 52 + (way.x / flat) * across);
          at.lerp(heart, e);
          at.y += Math.sin(Math.PI * e) * 5 * grain.wide;
          const k = filling * smooth(0, 0.15, grain.t) * 1.5;
          back.set(i, at.x, at.y, at.z, 1.5 * k, 0.95 * k, 0.4 * k, (1.1 - 0.75 * e) * (0.5 + 0.5 * grain.size));
        });
        back.done();
      }
      leaving.position.copy(heart);
      leaving.material.uniforms.uPower.value = 0.85 * flow;
      landing.visible = flow > 0.01 && !nothing;
      landing.position.copy(goal);
      landing.material.uniforms.uSize.value = give.bud ? 3.2 : target?.kind === 'star' ? 90 : 22;
      landing.material.uniforms.uPower.value = 0.75 * flow * (0.85 + 0.15 * Math.sin(time * 9));

      for (const event of events) {
        if (event.type === 'pulse') wave(v(state.pulse.from), BLOSSOMS.mine, state.pulse.reach, state.pulse.reach / T.pulse.speed, 1.4);
        if (event.type === 'wake') {
          const entry = BY_ID.get(event.id);
          const rgb = entry.kind === 'lost' || entry.kind === 'blossom' ? BLOSSOMS[entry.place] ?? BLOSSOMS.mine : entry.kind === 'garden' ? BLOSSOMS.moon : [1, 0.76, 0.42];
          if (entry.kind !== 'star' && entry.kind !== 'lost') wave(v(entry.position), rgb, entry.kind === 'garden' ? 520 : 130, entry.kind === 'garden' ? 4 : 1.8, 1.1);
        }
        if (event.type === 'full') wave(v(ship.position), BLOSSOMS.mine, 20, 1.2, 0.7);
        if (event.type === 'grown') wave(v(ship.position), BLOSSOMS.mine, 26, 1.4, 0.9);
        if (event.type === 'strike') {
          boltAge = 0;
          drawBolt(event.position);
        }
      }
      for (const one of waves) {
        one.age += dt / one.seconds;
        one.mesh.visible = one.age < 1;
        if (!one.mesh.visible) continue;
        one.mesh.scale.setScalar(Math.max(0.1, one.reach * (1 - (1 - one.age) ** 1.7)));
        one.mesh.material.uniforms.uPower.value = one.power * (1 - one.age) ** 1.5;
      }

      const { strike } = state;
      warning.visible = Boolean(strike && !strike.struck);
      if (warning.visible) {
        warning.position.copy(v(strike.position));
        warning.material.uniforms.uPower.value = 0.7 * (strike.seconds / T.storm.warning) ** 1.5 * (reducedMotion ? 1 : 0.7 + 0.3 * Math.sin(time * 38));
      }
      boltAge += dt;
      bolt.visible = boltAge < 0.34;
      bolt.material.opacity = clamp(1 - boltAge / 0.34) * (reducedMotion ? 0.35 : 1);

      updateBuds(state, dt, camera, shipView, time);

      hush.material.uniforms.uDark.value = T.echo.dim * smooth(0, 1, stage);
      hush.visible = stage > 0;
      for (const [id, list] of Object.entries(ghosts)) {
        const on = state.echo?.id === id;
        for (const { script, ghost } of list) {
          ghost.points.visible = on;
          if (!on) continue;
          const now = ghostAt(script, state.echo.seconds);
          const { position } = BY_ID.get(id);
          ghost.points.position.set(position.x + now.position.x, position.y + now.position.y, position.z + now.position.z);
          ghost.points.rotation.y = Math.PI + (now.turn * Math.PI) / 180;
          ghost.uniforms.uSpread.value = now.spread;
          ghost.uniforms.uLight.value = now.light * T.echo.bright;
          ghost.uniforms.uLoose.value = 1 - smooth(0, 1, now.light);
        }
      }
    },
  };

  function drawBolt(position) {
    const line = bolt.geometry.attributes.position;
    let n = 0;
    for (let b = 0; b < 3; b++) {
      const from = v(position).add(new THREE.Vector3((random() - 0.5) * 130, 190, (random() - 0.5) * 130));
      const to = b === 0 ? v(position).add(new THREE.Vector3(0, -120, 0)) : v(position).add(new THREE.Vector3((random() - 0.5) * 150, -60 * random(), (random() - 0.5) * 150));
      let last = from.clone();
      for (let i = 1; i <= BOLT; i++) {
        const t = i / BOLT;
        const next = from.clone().lerp(to, t).add(new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.4, random() - 0.5).multiplyScalar(17 * Math.sin(Math.PI * t) + 3));
        // Two crossed ribbons, because browsers draw plain lines only one pixel wide.
        const wide = (b === 0 ? 1.1 : 0.45) * (1 - 0.6 * t);
        for (const [x, z] of [[wide, 0], [0, wide]]) {
          for (const [end, way] of [[last, -1], [last, 1], [next, 1], [last, -1], [next, 1], [next, -1]]) line.setXYZ(n++, end.x + x * way, end.y, end.z + z * way);
        }
        last = next;
      }
    }
    line.needsUpdate = true;
  }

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
      if (part === 'blossoms') {
        const { bloom } = mesh.geometry.attributes;
        bloom.setXYZW(0, power * BLOSSOMS.mine[0] * 0.7, power * BLOSSOMS.mine[1] * 0.7, power * BLOSSOMS.mine[2] * 0.7, 0.35 + 0.6 * budPicked[part]);
        bloom.needsUpdate = true;
      } else mesh.material.uniforms.uPower.value = power;
      if (part === chosen) {
        budGlow.position.copy(mesh.position);
        budGlow.material.uniforms.uPower.value = 0.22 + 0.5 * share;
        budGlow.material.uniforms.uSize.value = 2.6 * size;
      }
    }
  }
}

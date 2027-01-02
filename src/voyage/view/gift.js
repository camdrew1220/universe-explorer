// Give, the one key that everything turns on: my light on its way to something else.
//
// A braid of light grows out of the ship's heart, bends over to whatever takes it and follows every
// move of mine. It comes in heartbeats, and each runs down the braid as a brighter wave. Sparks wind
// around it, and petals of my own blossoms come loose and go along: it costs something. When the key
// is let go, the last of it still finds its way.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { STAR, THINGS } from '../rules/map.js';
import { createRandom, smooth, toward } from '../rules/math.js';
import { glowPoints, glowSprite, SHARED } from './materials.js';

const STRANDS = 8;
const STEPS = 56;
const GRAINS = 300;
const PETALS = 26;
const GOLD = [1, 0.6, 0.22];

/** A braid of light from `uFrom` over `uMiddle` to `uTo`. What lies between `uTail` and `uHead` (0 to 1) shines. */
export function createBraid() {
  const place = [];
  const strand = [];
  const index = [];
  for (let n = 0; n < STRANDS; n++) {
    for (let i = 0; i <= STEPS; i++) {
      for (const s of [-1, 1]) { place.push(i / STEPS, s, 0); strand.push(n, (n * 0.618) % 1); }
      if (i) { const a = (n * (STEPS + 1) + i - 1) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute('strand', new THREE.Float32BufferAttribute(strand, 2));
  geometry.setIndex(index);
  const vector = () => ({ value: new THREE.Vector3() });
  const uniforms = {
    uTime: SHARED.uTime, uFrom: vector(), uMiddle: vector(), uTo: vector(), uSide: vector(), uUp: vector(),
    uHead: { value: 0 }, uTail: { value: 0 }, // the part of the way that is alight
    uPower: { value: 0 }, uBeats: { value: 0 }, uWide: { value: 1 }, uThin: { value: 0.2 }, uLost: { value: 0 },
    uStart: { value: new THREE.Color(1, 0.44, 0.1) }, uGoal: { value: new THREE.Color(1, 0.6, 0.3) },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec2 strand;
      uniform vec3 uFrom, uMiddle, uTo, uSide, uUp; uniform float uTime, uWide, uThin;
      varying vec3 vAt; varying float vStrand;
      vec3 spot(float t) {
        vec3 p = mix(mix(uFrom, uMiddle, t), mix(uMiddle, uTo, t), t);
        float own = strand.y;
        float a = strand.x * 2.39996 + t * (4.0 + 5.0 * own) - uTime * (0.7 + 0.5 * own);
        float r = strand.x < 0.5 ? 0.0 : uWide * (0.3 + 0.9 * own) * sin(3.14159 * pow(t, 0.8)) * (1.0 + 0.3 * sin(uTime * 1.3 + own * 20.0 + t * 7.0)) + 0.12 * uThin;
        return p + (uSide * cos(a) + uUp * sin(a)) * r;
      }
      void main() {
        float t = position.x;
        vec4 at = modelViewMatrix * vec4(spot(t), 1.0), next = modelViewMatrix * vec4(spot(t + 0.01), 1.0);
        vec3 way = next.xyz - at.xyz, across = normalize(cross(way, at.xyz) + vec3(1e-6));
        float thick = uThin * (strand.x < 0.5 ? 2.6 : 0.35 + 0.6 * strand.y) * (0.55 + 0.45 * sin(3.14159 * t));
        at.xyz += across * position.y * max(thick, -at.z * 0.0012);
        vAt = vec3(t, position.y, strand.y); vStrand = strand.x;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      uniform float uHead, uTail, uPower, uTime, uBeats, uLost; uniform vec3 uStart, uGoal;
      varying vec3 vAt; varying float vStrand;
      void main() {
        float t = clamp(vAt.x, 0.0, 1.0), k = max(0.0, 1.0 - vAt.y * vAt.y); // on the edge of a thin sliver both can come in far out of range
        float shown = smoothstep(uHead, uHead - 0.12, t) * smoothstep(uTail - 0.02, uTail + 0.1, t);
        // Heartbeats on their way, faster and closer to white the nearer they are.
        float wave = pow(0.5 + 0.5 * cos(6.28318 * (uBeats - t * 1.25)), 7.0);
        float run = 0.55 + 0.45 * sin(t * (24.0 + 30.0 * vAt.z) - uTime * (7.0 + 5.0 * vAt.z) + vAt.z * 40.0);
        float front = exp(-pow(abs((t - uHead + 0.04) / 0.035), 2.0)) * step(uHead, 0.999);
        bool core = vStrand < 0.5;
        float light = core ? 0.22 + 0.75 * wave : 0.4 * run + 1.1 * wave;
        vec3 c = mix(uStart, uGoal, smoothstep(0.45, 1.0, t) * 0.75);
        c = mix(c, uStart * 0.4 + vec3(0.6, 0.64, 0.46), 0.55 * wave * k + 0.3 * front);
        float ends = smoothstep(0.0, 0.03, t) * (core ? 1.0 : smoothstep(1.0, 0.93, t));
        light *= mix(1.0, (1.0 - t) * (1.0 - t), uLost);
        gl_FragColor = vec4(c * (light + 1.5 * front) * k * (core ? k * k : k) * shown * ends * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  mesh.visible = false;
  return { mesh, uniforms, on: false, target: null };
}

/** One petal, a little cupped. */
export function petalGeometry() {
  const position = [];
  const index = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const half = 0.42 * Math.max(0, Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.04) ** 1.2)) ** 0.7;
    for (const s of [-1, 0, 1]) position.push(s * half, t - 0.5, 0.25 * s * s * half + 0.25 * (t - 0.5) ** 2);
    if (i) { const a = (i - 1) * 3; for (const s of [0, 1]) index.push(a + s, a + s + 1, a + s + 3, a + s + 1, a + s + 4, a + s + 3); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
}

export function createGift(things = THINGS) {
  const BY_ID = new Map(things.map((thing) => [thing.id, thing]));
  const group = new THREE.Group();
  const random = createRandom(303);
  // Two, so that a new one can set out while the last of the old one is still on its way.
  const braids = [createBraid(), createBraid()];
  let now = braids[0];
  const sparks = glowPoints({ count: GRAINS, sizeMin: 1.6 });
  sparks.points.renderOrder = 8;
  const grains = Array.from({ length: GRAINS }, () => ({ t: 2, speed: 1, angle: 0, wide: random(), size: 0.5 + random(), from: new THREE.Vector3(), lost: false, way: new THREE.Vector3() }));
  const petals = new THREE.InstancedMesh(petalGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PETALS);
  petals.frustumCulled = false;
  petals.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(PETALS * 3), 3);
  const loose = Array.from({ length: PETALS }, () => ({ t: 2, from: new THREE.Vector3(), spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), turn: 2 + 4 * random(), angle: 6.28 * random(), wide: random(), speed: 0.3 + 0.14 * random() }));
  const landing = glowSprite(GOLD, 18);
  const leaving = glowSprite([1, 0.5, 0.16], 9);
  landing.renderOrder = leaving.renderOrder = 8;
  group.add(...braids.map(({ mesh }) => mesh), sparks.points, petals, landing, leaving);

  const heart = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const lastGoal = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const over = new THREE.Vector3();
  const at = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();
  const goalColor = new THREE.Color();
  let flow = 0;
  let owed = 0;
  let owedPetals = 0;
  let nextGrain = 0;
  let nextPetal = 0;
  let arrived = 0;
  let nothing = false;
  let kind = null;

  /** Along the bend from the ship to its goal. */
  const along = (from, t) => {
    middle.copy(from).lerp(goal, 0.42).addScaledVector(up, from.distanceTo(goal) * 0.13).addScaledVector(ahead, from.distanceTo(goal) * 0.12);
    return at.copy(from).multiplyScalar((1 - t) ** 2).addScaledVector(middle, 2 * t * (1 - t)).addScaledVector(goal, t * t);
  };

  return {
    group,
    get flow() { return flow; },
    /** @param budPlaces where the parts to choose from float */
    update({ state, dt, shipView, budPlaces }) {
      const time = SHARED.uTime.value;
      const { give } = state;
      shipView.heart(heart);
      ahead.set(0, 0, -1).applyQuaternion(shipView.root.quaternion);
      const size = shipView.shown.size;
      const target = give.target && BY_ID.get(give.target);
      if (give.on || flow < 0.02) {
        nothing = !target && !give.bud;
        kind = target?.kind ?? (give.bud ? 'bud' : null);
        if (target) {
          goal.set(target.position.x, target.position.y, target.position.z);
          if (kind === 'star') goal.lerp(heart, (STAR.radius * 1.01) / goal.distanceTo(heart)); // where it touches the fire
          if (kind !== 'star' && target.radius) goal.lerp(heart, Math.min(0.9, (target.radius * 1.02) / goal.distanceTo(heart)));
          if (kind === 'garden') goal.y -= 18;
          if (kind === 'lost') goal.y += 6;
          goalColor.setRGB(...(target.color ? BLOSSOMS[target.color] : kind === 'star' ? [1, 0.4, 0.1] : kind === 'garden' ? BLOSSOMS.moon : kind === 'lost' || kind === 'blossom' ? BLOSSOMS[target.style ?? target.place] ?? GOLD : GOLD));
        } else if (give.bud) { goal.copy(budPlaces[give.bud]); goalColor.setRGB(...GOLD); } else { goal.copy(heart).addScaledVector(ahead, 46).addScaledVector(up, 4); goalColor.setRGB(...GOLD); }
        lastGoal.copy(goal);
      } else if (nothing) goal.copy(heart).addScaledVector(ahead, 46).addScaledVector(up, 4);
      else goal.copy(lastGoal);
      flow += ((give.on ? 0.25 + 0.75 * give.flow : 0) - flow) * toward(dt, give.on ? 9 : 6);
      const reach = heart.distanceTo(goal);
      side.crossVectors(ahead, up).normalize();
      over.crossVectors(side, ahead).normalize();

      // The braid.
      const pace = kind === 'bud' ? 2.4 : 1.25;
      if (give.on && !now.on) {
        now = braids.find(({ mesh }) => !mesh.visible) ?? braids.find((one) => one !== now);
        now.on = true;
        now.uniforms.uHead.value = now.uniforms.uTail.value = 0;
        now.mesh.visible = true;
      }
      if (!give.on) now.on = false;
      for (const braid of braids) {
        if (!braid.mesh.visible) continue;
        const u = braid.uniforms;
        u.uHead.value = Math.min(1.13, u.uHead.value + dt * pace * (0.7 + 0.9 * u.uHead.value));
        if (!braid.on) u.uTail.value += dt * pace * (0.7 + 0.9 * u.uTail.value);
        if (u.uTail.value > 1.05) { braid.mesh.visible = false; continue; }
        if (braid === now) {
          along(heart, 0);
          u.uFrom.value.copy(heart);
          u.uMiddle.value.copy(middle);
          u.uTo.value.copy(goal);
          u.uSide.value.copy(side);
          u.uUp.value.copy(over);
          u.uGoal.value.copy(goalColor);
          u.uWide.value = kind === 'bud' ? 0.35 * size : Math.min(9, 0.5 + reach * 0.045);
          u.uThin.value = kind === 'bud' ? 0.07 * size : Math.min(1.5, 0.12 + reach * 0.0042);
          u.uLost.value = nothing ? 1 : 0;
          u.uBeats.value = give.on ? give.held * T.give.beats : u.uBeats.value + dt * T.give.beats;
          u.uPower.value = braid.on ? 0.35 + 0.75 * give.flow : u.uPower.value;
        }
      }
      arrived += ((give.on && now.uniforms.uHead.value > 0.9 ? 1 : 0) - arrived) * toward(dt, give.on ? 5 : 2.2);

      // Sparks that wind around it.
      owed += give.on ? dt * (30 + 130 * give.flow) * (nothing ? 0.7 : 1) : 0;
      while (owed > 1) {
        owed -= 1;
        const grain = grains[nextGrain++ % GRAINS];
        Object.assign(grain, { t: 0, speed: (nothing ? 0.34 : kind === 'bud' ? 0.8 : 0.62) * (0.8 + 0.4 * random()), angle: random() * 6.28, wide: random(), lost: nothing });
        grain.from.copy(heart).addScaledVector(ahead, -4 * random() * size);
        grain.way.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(9 + 16 * random()).addScaledVector(ahead, 34);
      }
      let any = false;
      grains.forEach((grain, i) => {
        if (grain.t >= 1) { sparks.hide(i); return; }
        any = true;
        grain.t += dt * grain.speed * (0.45 + 1.5 * grain.t); // slow to leave, then falling toward it
        const t = Math.min(1, grain.t);
        const glint = 0.6 + 0.4 * Math.sin(time * 9 + i * 2.1);
        if (grain.lost) {
          at.copy(grain.from).addScaledVector(grain.way, 1 - (1 - t) ** 2);
          const k = (1 - t) * smooth(0, 0.1, t) * 1.2 * glint;
          sparks.set(i, at.x, at.y, at.z, 1.5 * k, 0.72 * k, 0.2 * k, (0.24 * grain.size + 0.14) * size);
          return;
        }
        along(grain.from, t);
        const around = grain.angle + t * 5 + time * 0.8;
        const wide = (0.3 + reach * 0.06 * grain.wide) * Math.sin(Math.PI * Math.min(1, t + 0.06)) + 0.1;
        at.addScaledVector(side, Math.cos(around) * wide).addScaledVector(over, Math.sin(around) * wide);
        const k = smooth(0, 0.08, t) * (1.15 - 0.45 * t) * 1.3 * glint;
        sparks.set(i, at.x, at.y, at.z, 1.5 * k, 0.76 * k, 0.24 * k, (kind === 'bud' ? 0.13 : 0.2 + reach * 0.0022) * (0.4 + grain.size * 0.8));
      });
      sparks.points.visible = any;
      if (any) sparks.done();

      // Petals of my own.
      const flowers = shipView.shown.blossoms;
      owedPetals += give.on && !nothing && kind !== 'bud' && flowers > 0.5 ? dt * (0.8 + 2.4 * give.flow) : 0;
      while (owedPetals > 1) {
        owedPetals -= 1;
        const one = loose[nextPetal++ % PETALS];
        one.t = 0;
        shipView.blossom(Math.floor(random() * (flowers > 2 ? 22 : flowers > 1 ? 13 : 6)), one.from);
      }
      let flying = false;
      loose.forEach((one, i) => {
        if (one.t < 1) { one.t += dt * one.speed * (0.4 + 1.5 * one.t); flying = true; }
        const t = Math.min(1, one.t);
        along(one.from, t);
        const around = one.angle + t * 4 + time * 0.6;
        const wide = (0.6 + reach * 0.075 * (0.4 + one.wide)) * Math.sin(Math.PI * t);
        at.addScaledVector(side, Math.cos(around) * wide).addScaledVector(over, Math.sin(around) * wide);
        const k = one.t >= 1 ? 1e-4 : size * (0.3 + 0.2 * one.wide + reach * 0.0035) * smooth(0, 0.06, t) * (1 - smooth(0.88, 1, t));
        petals.setMatrixAt(i, matrix.compose(at, turn.setFromAxisAngle(one.spin, one.angle + time * one.turn), scale.setScalar(Math.max(1e-4, k))));
        const [r, g, b] = BLOSSOMS.mine;
        const power = 0.75 + 0.5 * t;
        petals.setColorAt(i, color.setRGB(r * power, g * g * 1.25 * power, b * b * 1.4 * power));
      });
      petals.visible = flying;
      if (flying) petals.instanceMatrix.needsUpdate = petals.instanceColor.needsUpdate = true;

      const { beat, bloomed } = shipView.shown;
      leaving.position.copy(heart);
      leaving.material.uniforms.uSize.value = (7 + 3 * beat) * size;
      leaving.material.uniforms.uPower.value = 0.2 * flow + 0.42 * beat + 0.7 * bloomed;
      leaving.visible = leaving.material.uniforms.uPower.value > 0.004;
      landing.visible = arrived > 0.01 && !nothing;
      landing.position.copy(goal);
      landing.material.uniforms.uColor.value.copy(goalColor);
      const pulse = Math.max(0, Math.cos(6.28318 * (now.uniforms.uBeats.value - 1.25))) ** 5;
      landing.material.uniforms.uSize.value = (kind === 'bud' ? 3.2 * size : kind === 'star' ? 120 : kind === 'lost' ? 60 : 24) * (1 + 0.25 * pulse);
      landing.material.uniforms.uPower.value = arrived * (0.32 + 0.5 * pulse) * (kind === 'bud' ? 0.6 : 1);
    },
  };
}

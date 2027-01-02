// The pictures of what there is to do in each place of Chapter 2 (../play.js has its rules): stars that
// flare, seeds that follow, rings of torn light, the dust and the great roots, and the rings at the center.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { TUNING as T } from '../../tuning.js';
import { smooth, toward } from '../../rules/math.js';
import { createPod, podWood } from '../../view/garden.js';
import { createTrails } from '../../view/grown/trails.js';
import { glowSprite, lightOf, NOISE, SHARED } from '../../view/materials.js';
import { cragGeometry, smoothTube } from '../../view/places/forms.js';
import { GRAIN } from '../../view/places/grain.js';
import { barkMaterial, stoneMaterial } from '../../view/places/grown.js';
import { ARC, at, GATES, gateWay, SLOW, standsAt, STAY, THINGS } from '../map.js';
import { ROOTS, SEEDS } from '../play.js';
import { flareAt } from '../sail.js';
import { isMyTurn, isSung, shineOf } from '../song.js';
import { createPool } from './circle.js';
import { colorOf } from './colors.js';
import { createRaked } from './raked.js';
import { LENS, LENS_UNIFORMS, R } from './lens.js';

const vec3 = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const UP = new THREE.Vector3(0, 1, 0);

/** The light of a burned-out star that I woke: it draws in, bursts out, and burns on while its beam does. @returns `{ objects, set(now, beam, far) }` */
export function createFlare(rgb, radius) {
  const heart = glowSprite(rgb, radius * 5, { depthTest: false });
  const wide = glowSprite(rgb, radius * 16);
  const waves = [0, 1, 2].map(() => glowSprite(rgb, radius, { ring: 1, depthTest: false }));
  for (const one of [heart, wide, ...waves]) one.renderOrder = 6;
  return {
    objects: [heart, wide, ...waves],
    set({ awake, since }, beam = 0, far = 1e3) {
      const F = T.flare;
      const power = awake ? Math.max(flareAt(since), 0.55 * beam) : 0;
      const draws = awake ? smooth(0.2, F.after, since) * (1 - smooth(F.after, F.after + 0.4, since)) : 0;
      const shakes = 0.92 + 0.08 * Math.sin(since * 23) * Math.sin(since * 9);
      heart.material.uniforms.uSize.value = radius * (2.4 + 3.4 * power + 1.2 * (1 - draws) * (power > 0 ? 0 : 1));
      heart.material.uniforms.uPower.value = (3.4 * power + 1.1 * draws) * shakes * (0.16 + 0.84 * smooth(radius * 2, radius * 8, far));
      wide.material.uniforms.uPower.value = 1.1 * power * shakes * (0.06 + 0.94 * smooth(radius * 2.5, radius * 14, far)); // from inside, both would only wash everything out
      waves.forEach((wave, i) => {
        // Before: rings close in on it. After: rings run out from it.
        const inward = since < F.after;
        const t = inward ? 1 - ((since / F.after) * 1.5 + i / 3) % 1 : ((since - F.after) * 0.62 + i / 3) % 1;
        wave.visible = awake && since < F.after + F.rises + F.holds + 1;
        wave.material.uniforms.uSize.value = radius * (inward ? 1.2 + 3.4 * t : 1.5 + 11 * t);
        wave.material.uniforms.uPower.value = inward ? 0.9 * draws * (1 - t) : 1.1 * flareAt(since) * (1 - t) ** 1.5;
      });
      for (const one of [heart, wide]) one.visible = power + draws > 0.01;
      return power;
    },
  };
}

/** A seed: asleep on a ledge in the cold, then behind me, then around the pink star, where it opens. */
export function seedling(entry) {
  const which = SEEDS.indexOf(entry.id);
  const warm = [1, 0.62 - 0.05 * which, 0.42 + 0.07 * which];
  const object = new THREE.Group();
  const SIZE = 1.05;
  const wood = podWood();
  const pod = createPod(wood);
  pod.mesh.scale.setScalar(SIZE);
  const lean = new THREE.Group();
  pod.mesh.position.y = -4 * SIZE; // it turns around its middle
  lean.add(pod.mesh);
  const glow = glowSprite(warm, 20);
  const flying = new THREE.Group();
  flying.add(lean, glow);
  const ledge = new THREE.Mesh(cragGeometry(7 + which), stoneMaterial({ tint: [0.035, 0.02, 0.03], pale: [0.08, 0.045, 0.06], rim: [0.1, 0.03, 0.06], scale: 0.12, smooth: true }));
  ledge.position.y = -7.5;
  ledge.scale.set(9, 4, 8);
  // While it plays, a ribbon of its light shows where it went.
  const tail = createTrails({ count: 1, points: 26, every: 0.05, wide: 0.55, colors: [warm] });
  tail.mesh.position.copy(vec3(entry.position)).negate();
  tail.mesh.renderOrder = 6;
  const tip = { p: new THREE.Vector3(), light: 0 };
  let plays = 0;
  object.add(ledge, flying, tail.mesh);
  const last = vec3(entry.position);
  const here = vec3(entry.position);
  const way = new THREE.Vector3(0, 1, 0);
  const wanted = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  let shine = 0;
  let open = 0;
  return {
    object, rgb: warm, lampAt: here,
    get light() { return 0.85 * shine; },
    update({ now, share, answer, dt, state }) {
      const one = state.flock.find(({ id }) => id === entry.id);
      const time = SHARED.uTime.value;
      const p = one?.position ?? entry.position;
      here.set(p.x, p.y, p.z);
      flying.position.copy(here).sub(object.position);
      if (one && one.home === null) flying.position.y += 0.8 * Math.sin(time * 1.7 + which * 2);
      // It points where it flies, and stands upright at rest.
      wanted.copy(here).sub(last).divideScalar(Math.max(1e-3, dt));
      last.copy(here);
      const fast = smooth(6, 40, wanted.length());
      wanted.normalize().multiplyScalar(fast).addScaledVector(UP, 1.02 - fast).normalize();
      way.lerp(wanted, toward(dt, 2.4)).normalize();
      lean.quaternion.copy(turn.setFromUnitVectors(UP, way));
      const beat = 0.8 + 0.2 * Math.sin(time * 2.6 + which);
      shine += ((now.awake ? 1 : 0.55 * share + 0.12 * answer) - shine) * toward(dt, 3);
      open += ((state.done.nursery ? 0.72 : now.awake ? 0.05 : 0) - open) * toward(dt, 0.7);
      pod.pose(open);
      wood.userData.uniforms.uLift.value.setRGB(0.05 + 0.05 * shine, 0.075, 0.12 - 0.05 * shine);
      wood.userData.uniforms.uThrough.value.setRGB(...warm).multiplyScalar(1.15 * shine * beat);
      const eye = state.ship.position;
      const far = Math.hypot(eye.x - here.x, eye.y - here.y, eye.z - here.z);
      plays += ((one?.run ? 1 : 0) - plays) * toward(dt, 4);
      if (plays > 0.02) flying.rotation.y += dt * 5 * plays; // it cannot keep still for joy
      glow.material.uniforms.uSize.value = Math.max(20, 0.075 * far * plays);
      glow.material.uniforms.uPower.value = (0.06 + (one && one.home === null ? 0.34 : 0.5) * shine) * beat + 1.1 * plays;
      tip.p.copy(here);
      tip.light = 2.6 * plays;
      if (plays > 0.02) tail.update([tip], dt); else tail.cut();
      ledge.visible = !(one?.home > 1);
    },
  };
}

/**
 * The rings of torn light around the black hole: long threads that race around it, and one round opening in each.
 * The threads part before the opening and close behind it, as a stream does around a stone, so that they lead the eye there.
 */
export function createGates() {
  const group = new THREE.Group();
  const shells = GATES.map(({ radius, wide }, k) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 84), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { ...LENS_UNIFORMS, uTime: SHARED.uTime, uNoise: SHARED.uNoise, uGate: { value: new THREE.Vector3() }, uWide: { value: wide }, uPower: { value: 0 }, uHit: { value: 0 }, uNow: { value: 0 }, uTint: { value: new THREE.Color(...[[1, 0.42, 0.16], [1, 0.5, 0.2], [1, 0.62, 0.32]][k]) } },
      vertexShader: `${LENS} varying vec3 vAt, vP, vN;
        void main() {
          vAt = normalize(position);
          vec4 w = modelMatrix * vec4(position, 1.0);
          vec4 p = viewMatrix * vec4(lensAt(w.xyz), 1.0);
          vP = p.xyz; vN = normalMatrix * vAt; gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `${GRAIN}
        varying vec3 vAt, vP, vN; uniform vec3 uGate, uTint, uHole; uniform float uTime, uWide, uPower, uHit, uNow;
        void main() {
          vec3 d = normalize(vAt);
          float turn = atan(d.z, d.x), far = length(vP);
          float angle = acos(clamp(dot(d, uGate), -1.0, 1.0));
          // Threads, long around it and thin up and down, pushed aside by the opening.
          float inside = min(1.0, uWide * uWide * 1.1 / max(angle * angle, 1e-4));
          float line = d.y - (d.y - uGate.y) * inside * smoothstep(1.5, 0.6, angle);
          float spin = uTime * ${(0.055 + 0.02 * k).toFixed(3)} + 0.5 * line; // the turned circle keeps the seam away
          vec2 ring = vec2(cos(turn - spin), sin(turn - spin));
          vec4 wide = grain(vec3(ring * 0.13, line * 1.7 + ${(0.31 * k).toFixed(2)})), fine = grain(vec3(ring.yx * 0.23, line * 6.1));
          vec4 thin = grain(vec3(ring * 0.31, line * 17.0));
          float body = smoothstep(0.36, 0.74, wide.r * 0.55 + wide.b * 0.45);
          float thread = smoothstep(0.42, 0.8, fine.r * 0.6 + fine.b * 0.4) * (0.35 + 1.1 * smoothstep(0.35, 0.75, thin.r));
          float streak = body * (0.16 + 1.5 * thread) + 0.35 * thread * thread;
          float hole = smoothstep(uWide * mix(0.8, 0.93, uNow), uWide * mix(1.7, 1.1, uNow), angle); // soft, where it is not my turn yet
          float frayed = angle + 0.035 * (fine.r - 0.5);
          // Right beside me the edge of the opening is a fine strand without a haze, or it would wash out the whole view as I dive through.
          float beside = smoothstep(40.0, 420.0, far);
          float rim = exp(-pow(abs((frayed - uWide) / (0.016 * mix(0.14, 1.0, beside))), 2.0)) * mix(0.6, 1.9, beside) + 0.32 * beside * beside * exp(-pow(abs((frayed - uWide) / 0.085), 2.0));
          float edge = pow(abs(1.0 - abs(dot(normalize(vN), normalize(vP)))), 2.0);
          float close = 1.0 + 1.8 * exp(-far / 130.0); // a wall, when I am near it
          float past = length(cross(normalize(vP), (viewMatrix * vec4(uHole, 1.0)).xyz));
          float behind = step(length(uHole - cameraPosition), far) * smoothstep(${(2.75 * R).toFixed(1)}, ${(2.5 * R).toFixed(1)}, past);
          vec3 tint = mix(uTint, vec3(0.62, 0.34, 0.95), 0.75 * smoothstep(0.2, 0.95, abs(line)) * smoothstep(0.75, 0.3, thread)); // ember in the middle, violet toward its poles
          streak *= smoothstep(0.0, 0.3, abs(dot(normalize(vN), normalize(vP)))); // it melts away at its rim, or it would end in a hard line
          vec3 c = tint * streak * hole * (0.05 + 0.34 * edge) * close + vec3(1.0, 0.84, 0.54) * 1.35 * uNow * rim * (0.75 + 0.25 * sin(uTime * 2.4));
          gl_FragColor = vec4(c * uPower * smoothstep(8.0, 170.0, far) * (1.0 + uHit) * (1.0 - behind), 1.0);
        }`,
    }));
    mesh.position.copy(vec3(SLOW.center));
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    group.add(mesh);
    return { mesh, power: 0 };
  });
  return {
    group,
    update({ state, dt, visible, events = [] }) {
      const far = Math.hypot(state.ship.position.x - SLOW.center.x, state.ship.position.y - SLOW.center.y, state.ship.position.z - SLOW.center.z);
      const there = visible && !state.done.slow;
      shells.forEach((shell, k) => {
        const { uniforms } = shell.mesh.material;
        const wanted = there && state.gates <= k ? (state.gates === k ? 1 : 0.16) * (1 - smooth(2000, 2700, far)) : 0;
        shell.power += (wanted - shell.power) * toward(dt, wanted ? 1.6 : 2.4);
        shell.mesh.visible = visible && shell.power > 0.004;
        uniforms.uPower.value = shell.power;
        if (state.gates === k && events.some(({ type }) => type === 'torn')) uniforms.uHit.value = 1;
        uniforms.uHit.value *= Math.exp(-dt * 3);
        uniforms.uNow.value += ((state.gates === k ? 1 : 0) - uniforms.uNow.value) * toward(dt, 2); // only the opening that comes next is marked
        const { x, y, z } = gateWay(k, state.time);
        uniforms.uGate.value.set(x, y, z);
      });
    },
  };
}

/** The great roots, from the tail of the old ship to their tips. Light that I give a tip runs along it into the ship. */
function createRoots() {
  const group = new THREE.Group();
  const bark = barkMaterial({ tint: [0.21, 0.155, 0.12], rim: [0.07, 0.085, 0.09] });
  const roots = ROOTS.map((id, k) => {
    const tip = vec3(at(id)).sub(vec3(STAY.center));
    // Out of the ship's tail, on backward, and then around in one long sweep. It begins thin, inside the wood of the tail.
    const out = new THREE.Vector3(Math.sin(k * 1.26), Math.cos(k * 1.26), 0);
    const tail = out.clone().multiplyScalar(4).add(new THREE.Vector3(0, 0, -44));
    const reach = tip.distanceTo(tail);
    const side = new THREE.Vector3(tip.x, tip.y * 0.4, 0).normalize();
    const curve = new THREE.CubicBezierCurve3(tail, tail.clone().addScaledVector(out, 12).addScaledVector(side, 0.1 * reach).add(new THREE.Vector3(0, 0, -0.62 * reach)),
      tip.clone().addScaledVector(side, 0.12 * reach).add(new THREE.Vector3(0, 0.16 * reach * (k % 2 ? 1 : -0.6), -0.36 * reach)), tip);
    const points = curve.getPoints(150);
    const wander = (p, t, i, much) => { // as a root winds, wide and slow with small knees in it
      const grown = much * Math.min(1, t * 4) * Math.min(1, (1 - t) * 7);
      p.x += grown * (7 * Math.sin(i * 0.085 + k * 1.7) + 2.2 * Math.sin(i * 0.31 + k));
      p.y += grown * (6 * Math.cos(i * 0.097 + k * 2.3) + 2 * Math.sin(i * 0.27 + k * 3));
      p.z += grown * 2.4 * Math.sin(i * 0.23 + k * 5);
    };
    points.forEach((p, i) => wander(p, i / 150, i, 1));
    const knots = (t) => 1 + 0.1 * Math.sin(t * 41 + k * 2) + 0.07 * Math.sin(t * 97 + k);
    const thick = (t) => (0.5 + 8.4 * (1 - t) ** 1.15 + 0.5 * Math.min(1, (1 - t) * 14)) * knots(t) * (0.25 + 0.75 * smooth(0, 0.09, t));
    const wood = new THREE.Mesh(smoothTube(points, thick, 14), bark);
    // Finer roots leave it on the way, each bending off to its own side.
    for (let n = 0; n < 7; n++) {
      const from = 38 + n * 15;
      const start = points[from];
      const ahead = points[from + 6].clone().sub(start).normalize();
      const away = new THREE.Vector3(Math.sin(n * 2.4 + k), Math.cos(n * 2.4 + k), 0.4 * Math.sin(n * 5 + k)).projectOnPlane(ahead).normalize();
      const long = (54 + 26 * Math.sin(n * 3.1 + k * 2)) * (1 - 0.35 * n / 7);
      const twig = new THREE.QuadraticBezierCurve3(start, start.clone().addScaledVector(ahead, long * 0.5).addScaledVector(away, long * 0.12), start.clone().addScaledVector(ahead, long * 0.85).addScaledVector(away, long * 0.62)).getPoints(28);
      twig.forEach((p, i) => { const t = i / 28; p.x += 2.6 * t * Math.sin(i * 0.4 + n); p.y += 2.6 * t * Math.cos(i * 0.36 + n * 2); });
      const base = thick(from / 150) * 0.46;
      wood.add(new THREE.Mesh(smoothTube(twig, (t) => base * (1 - t) ** 0.8 + 0.08, 8), bark));
    }
    const light = new THREE.Mesh(smoothTube(points, (t) => thick(t) * 1.05 + 0.3, 14), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uLit: { value: 0 }, uBeat: { value: 0 }, uRgb: { value: new THREE.Color(...lightOf(BLOSSOMS.moon)) } },
      vertexShader: 'attribute float along; attribute vec3 fiber; varying float vT; varying vec3 vF, vN, vV; void main() { vT = along; vF = fiber; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `${NOISE} varying float vT; varying vec3 vF, vN, vV; uniform float uLit, uBeat, uTime; uniform vec3 uRgb;
        void main() {
          float back = 1.0 - vT; // from the tip to the ship
          float come = smoothstep(uLit * 1.15, uLit * 1.15 - 0.12, back) * step(0.001, uLit);
          float veins = smoothstep(0.52, 0.8, noise(vF * vec3(1.1, 0.06, 1.1))) + 0.4 * smoothstep(0.5, 0.8, noise(vF * vec3(3.1, 0.12, 3.1) + 3.0));
          float front = exp(-pow(abs((back - uLit * 1.15) / 0.05), 2.0)) * step(uLit, 0.98) * step(0.001, uLit);
          float pulse = uBeat * exp(-pow(abs((fract(back * 0.5 + uTime * 0.0) - 0.25) / 0.4), 2.0));
          float face = abs(dot(normalize(vN), normalize(vV)));
          float k = come * veins * (0.42 + 0.5 * uBeat) + front * 1.6 + 0.12 * pulse * veins;
          gl_FragColor = vec4(uRgb * k * (0.35 + 0.65 * face), 1.0);
        }`,
    }));
    light.renderOrder = 5;
    group.add(wood, light);
    return { id, light, lit: 0 };
  });
  group.position.copy(vec3(STAY.center));
  return {
    group,
    update(state, dt, beat) {
      for (const root of roots) {
        const awake = state.things[root.id].awake;
        const over = state.things['stay-ship'].awake;
        root.lit = awake && !over ? Math.min(1, root.lit + dt / 3) : over ? Math.max(0, root.lit - dt) : 0;
        root.light.material.uniforms.uLit.value = root.lit;
        root.light.material.uniforms.uBeat.value = over ? 0 : beat;
      }
    },
  };
}

/** The tip of a great root, faintly alive. */
export function rootTip(entry) {
  const rgb = lightOf(BLOSSOMS.moon);
  const glow = glowSprite(rgb, 34);
  // When to press: a ring closes in on the tip, and touches it with the heartbeat.
  const mark = glowSprite([1, 0.72, 0.36], 14, { ring: 1, thin: 0.07, depthTest: false });
  const closing = glowSprite([1, 0.72, 0.36], 14, { ring: 1, thin: 0.035, depthTest: false });
  const flash = glowSprite([1, 0.72, 0.36], 30, { depthTest: false });
  for (const one of [mark, closing, flash]) one.renderOrder = 6;
  const object = new THREE.Group();
  object.add(glow, mark, closing, flash);
  let shine = 0;
  let near = 0;
  return {
    object, rgb, lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 9, entry.position.z + 6),
    get light() { return 0.7 * shine; },
    update({ now, share, answer, dt, state }) {
      const over = state.things['stay-ship'].awake;
      shine += ((over ? 0 : now.awake ? 1 : 0.5 * share + 0.2 * answer) - shine) * toward(dt, 2.5);
      const beat = Math.exp(-3 * state.heart.since) * 0.5;
      glow.material.uniforms.uPower.value = shine * 0.9 + (over || now.awake ? 0 : beat);
      const p = state.ship.position;
      const far = Math.hypot(p.x - entry.position.x, p.y - entry.position.y, p.z - entry.position.z);
      const shown = !over && !now.awake && !state.echo && state.murk > 0.1 ? 1 - smooth(T.things.root.range, T.things.root.range * 1.4, far) : 0;
      near += (shown - near) * toward(dt, 4);
      for (const one of [mark, closing, flash]) one.visible = near > 0.01;
      const { wait, pours } = state.heart;
      const left = Math.min(1, Math.max(0, wait / T.beat.every));
      closing.material.uniforms.uSize.value = 14 + 46 * left;
      closing.material.uniforms.uPower.value = 1.7 * near * smooth(1, 0.75, left);
      mark.material.uniforms.uPower.value = near * (0.7 + 1.6 * beat);
      flash.material.uniforms.uPower.value = 1.6 * near * smooth(0, T.beat.pours, pours);
    },
  };
}

/**
 * Where one of the others will stand at the center. While the song is played (../song.js) it is a dark ring that stands
 * upright, and shines in its own color with its note. Once all shine, each lies down and goes to its place in the arc.
 */
export function placeRing(entry) {
  const { who } = entry;
  const rgb = lightOf(colorOf(entry));
  const object = new THREE.Group();
  const wide = who === 'stayed' ? 40 : who === 'slept' ? 30 : 26;
  const circle = createPool(rgb, wide, 5 + (Object.keys(ARC).indexOf(who) * 3) % 5); // the same flower of light that lies under it at the end
  const glow = glowSprite(rgb, wide * 1.7);
  const flash = glowSprite(rgb, 150, { depthTest: false });
  const wave = glowSprite(rgb, 60, { ring: 1, thin: 0.05, depthTest: false }); // runs out from it with each note
  const mark = glowSprite([1, 0.86, 0.62], 60, { ring: 1, thin: 0.03, depthTest: false }); // I point at this one
  for (const one of [flash, wave, mark]) one.renderOrder = 6;
  // A little darkness around it, so that it stands clear of the bright threads behind (harp.js).
  const hush = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uSize: { value: 1 }, uPower: { value: 0 } },
    vertexShader: 'uniform float uSize; varying vec2 vAt; void main() { vAt = position.xy * 2.0; gl_Position = projectionMatrix * (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0) + vec4(position.xy * uSize * 2.0, 0.0, 0.0)); }',
    fragmentShader: 'uniform float uPower; varying vec2 vAt; void main() { float d = length(vAt); gl_FragColor = vec4(0.004, 0.004, 0.006, uPower * smoothstep(1.0, 0.35, d)); }',
  }));
  hush.renderOrder = 2;
  circle.mesh.renderOrder = glow.renderOrder = 3;
  object.add(hush, circle.mesh, glow, flash, wave, mark);
  const low = -(who === 'stayed' ? 16 : who === 'slept' ? 24 : 9);
  const from = vec3(entry.position);
  const to = vec3(standsAt(who));
  const which = Object.keys(ARC).indexOf(who);
  const lampAt = new THREE.Vector3(from.x, from.y + 6, from.z);
  let shine = 0;
  let there = 0;
  let marked = 0;
  let since = 9; // seconds since its last note
  let before = 0;
  let goes = 0; // seconds since all are lit
  return {
    object, rgb, lampAt,
    get light() { return 0.7 * Math.min(1, shine); },
    update({ now, dt, state }) {
      const sung = isSung(state);
      const note = state.song.lights[entry.id] ?? 0;
      since = note > before + 0.3 ? 0 : since + dt;
      before = note;
      goes = !sung ? 0 : now.since > 900 ? 99 : goes + dt;
      const t = smooth(1.6 + 0.25 * which, 5.8 + 0.25 * which, goes);
      object.position.copy(from).lerp(to, t);
      object.position.y += 90 * Math.sin(Math.PI * t);
      lampAt.copy(object.position).setY(object.position.y + 6);
      there += ((state.done.stay && !state.done.center ? 1 : 0) - there) * toward(dt, 3);
      const wanted = there * (sung ? Math.max(1, note) : shineOf(state, entry.id));
      shine += (wanted - shine) * toward(dt, wanted > shine ? 14 : 4);
      // Upright and larger while the song is played; then it lies down.
      const size = 1.45 - 0.45 * t;
      circle.mesh.scale.setScalar((wide / 0.36) * size);
      const { x, y, z } = state.ship.position;
      const away = Math.hypot(x - object.position.x, z - object.position.z);
      circle.mesh.rotation.set(-(Math.PI / 2) * t - Math.atan2(y - object.position.y, away) * (1 - t), Math.atan2(x - object.position.x, z - object.position.z) * (1 - t), 0, 'YXZ'); // it looks at me until it lies down
      circle.mesh.position.y = glow.position.y = low * t;
      circle.uniforms.uPower.value = 1.7 * shine + 0.55 * there;
      circle.uniforms.uHum.value = shine;
      hush.material.uniforms.uPower.value = 0.5 * there * (1 - 0.8 * shine) * (1 - t);
      hush.material.uniforms.uSize.value = wide * size * 1.75;
      glow.material.uniforms.uSize.value = wide * 1.7 * size;
      glow.material.uniforms.uPower.value = 0.45 * shine;
      const bright = smooth(T.song.held, 1, shine) * (1 - t);
      flash.material.uniforms.uPower.value = 1.15 * bright;
      wave.material.uniforms.uSize.value = wide * size * (1.4 + 2.6 * since);
      wave.material.uniforms.uPower.value = 1.5 * (1 - t) * Math.exp(-2.6 * since) * smooth(1.6, 1.2, since);
      marked += ((state.give.target === entry.id && isMyTurn(state) ? 1 : 0) - marked) * toward(dt, 9);
      mark.material.uniforms.uSize.value = wide * size * (1.9 - 0.35 * marked);
      mark.material.uniforms.uPower.value = 1.1 * marked;
      flash.visible = bright > 0.01;
      wave.visible = since < 1.6;
      mark.visible = marked > 0.01;
      object.visible &&= there > 0.01;
    },
  };
}

/** Thick dust: three skins of it around the eye, so that what is near is clear and what is far is gone. */
function createMurk() {
  const group = new THREE.Group();
  const heart = new THREE.Vector3();
  const skins = [[620, 0.96], [330, 0.76], [165, 0.42]].map(([radius, most], i) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 80), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide,
      uniforms: { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uPower: { value: 0 }, uHeart: { value: heart }, uBeat: { value: 0 }, uWave: { value: 9 }, uMine: { value: 0 }, uRgb: { value: new THREE.Color(...lightOf(BLOSSOMS.moon)) } },
      // The large banks are worked out at the corners only: this covers the whole picture three times.
      vertexShader: `${NOISE} varying vec3 vWorld, vWay; varying float vBig; uniform float uTime; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vWay = position; vBig = layers(vWorld * 0.0052 + vec3(0.0, uTime * 0.012, 0.0)); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `${NOISE} varying vec3 vWorld, vWay; varying float vBig; uniform float uPower, uBeat, uTime, uWave; uniform vec3 uHeart, uRgb;
        void main() {
          vec3 way = normalize(vWay);
          float fine = noise(vWorld * 0.021 + 5.0) * 0.62 + noise(vWorld * 0.07) * 0.38;
          float thick = smoothstep(0.24, 0.62, vBig * 0.72 + fine * 0.28);
          vec3 toHeart = normalize(uHeart);
          float angle = acos(clamp(dot(way, toHeart), -1.0, 1.0));
          // The heartbeat: light swells where it is, and a ring of it runs out through the dust.
          float glow = exp(-angle * angle * 7.0) * uBeat + 0.25 * exp(-angle * angle * 34.0) * uBeat;
          float ring = exp(-pow(abs((angle - uWave * 0.95) / 0.13), 2.0)) * exp(-uWave * 1.5);
          // Light from above comes through it in long leaning shafts.
          vec2 fall = vWorld.xz + vWorld.y * vec2(0.34, 0.20);
          float shaft = smoothstep(0.42, 0.80, noise(vec3(fall * 0.0062, 0.2)) * 0.6 + noise(vec3(fall * 0.021, 0.6)) * 0.4);
          vec3 c = mix(vec3(0.008, 0.012, 0.019), vec3(0.046, 0.056, 0.070), thick * thick) * (0.55 + 0.75 * smoothstep(-0.5, 0.8, way.y));
          c += vec3(0.085, 0.088, 0.086) * shaft * smoothstep(-0.45, 0.75, way.y) * (0.35 + 0.8 * thick);
          c += uRgb * (glow * 0.34 + ring * 0.12) * (0.35 + 0.9 * thick);
          gl_FragColor = vec4(c, uPower * ${most.toFixed(2)} * (0.72 + 0.28 * thick));
        }`,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3 + i * 0.1; // the farthest first, and all before what shines near me
    group.add(mesh);
    return mesh;
  });
  return {
    group,
    update(state, camera, visible) {
      group.visible = visible && state.murk > 0.01;
      if (!group.visible) return;
      group.position.copy(camera.position);
      heart.copy(vec3(STAY.center)).sub(camera.position);
      const { since, near } = state.heart;
      const beat = (Math.exp(-3.2 * since) + 0.6 * Math.exp(-3.2 * Math.max(0, since - 0.28)) * (since > 0.28 ? 1 : 0)) * (0.55 + 0.75 * near);
      for (const { material: { uniforms } } of skins) { uniforms.uPower.value = state.murk; uniforms.uBeat.value = beat; uniforms.uWave.value = since; }
    },
  };
}

export function createDustPlace() {
  const roots = createRoots();
  const murk = createMurk();
  const raked = createRaked();
  let clear = 600;
  return {
    objects: [roots.group, murk.group, ...raked.objects],
    update({ state, dt, camera, stage }) {
      const eye = camera.position;
      const { x, y, z } = STAY.center;
      const far = Math.hypot(eye.x - x, eye.y - y, eye.z - z);
      roots.group.visible = far < 1900 && (!stage.on || (stage.id === 'stay-ship' && stage.part === 'present'));
      const here = !stage.on || (stage.id === 'stay-ship' && stage.tone !== 'ages' && stage.part !== 'recall');
      const { since } = state.heart;
      const beat = Math.exp(-2.4 * since) + 0.5 * Math.exp(-2.4 * Math.max(0, since - 0.28)) * (since > 0.28 ? 1 : 0);
      roots.update(state, dt, beat);
      murk.update(state, camera, !stage.on);
      const wanted = stage.on ? 1100 : state.done.stay ? 2400 : 1000 - 150 * state.murk; // how far one sees along the ground
      clear += (wanted - clear) * (stage.on ? 1 : toward(dt, 0.7));
      raked.update({ state, dt, camera, beat, clear, shown: here && far < 3600 ? 1 : 0 });
    },
  };
}

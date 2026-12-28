// What hangs in the air and what tears it: the dust that shows how fast the ship flies, and lightning.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { THINGS } from '../rules/map.js';
import { clamp, createRandom, smooth } from '../rules/math.js';
import { glowSprite } from './materials.js';

const three = (p) => new THREE.Vector3(p.x, p.y, p.z);
const GRAINS = 460;
const BOX = 150; // meters: the same block of dust, again and again around the eye
const BOLT_POINTS = 1100;

/** Soft grains that stand still in space, drawn out into threads by the ship's own speed. */
export function createDust() {
  const random = createRandom(98);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: GRAINS * 4 }, (_, i) => (i % 4 === 3 ? random() : random() * BOX))), 4));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uEye: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3() }, uStreak: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() } },
    vertexShader: `
      attribute vec4 place;
      uniform vec3 uEye, uDrift, uStreak; varying vec2 vAt; varying float vShow, vLong;
      void main() {
        const float box = ${BOX.toFixed(1)};
        vec3 p = mod(place.xyz + uDrift - uEye, box) - box * 0.5;
        float far = length(p), wide = 0.045 + 0.09 * place.w * place.w + far * 0.0011;
        vAt = position.xy;
        // The longer the thread, the thinner its light.
        vShow = smoothstep(box * 0.5, box * 0.28, far) * smoothstep(4.0, 16.0, far) * (0.35 + 0.65 * place.w) * wide / (wide + 0.22 * length(uStreak)) * 2.4;
        vLong = 0.5 * length(uStreak) / wide;
        vec3 way = uStreak + vec3(0.0, 0.0001, 0.0);
        vec3 across = normalize(cross(way, p) + vec3(1e-5));
        p += normalize(way) * (position.x * 0.5 * (length(way) + 2.0 * wide)) + across * position.y * wide;
        gl_Position = projectionMatrix * viewMatrix * vec4(p + uEye, 1.0);
      }`,
    fragmentShader: `uniform vec3 uColor; varying vec2 vAt; varying float vShow, vLong;
      void main() { // a thread with round ends
        float k = max(0.0, 1.0 - length(vec2(max(0.0, abs(vAt.x) * (vLong + 1.0) - vLong), vAt.y)));
        gl_FragColor = vec4(uColor * vShow * k * k * 1.6 * mix(1.0, 1.0 - vAt.x * vAt.x, min(1.0, vLong * 0.2)), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/** Lightning: jagged paths with branches, drawn as ribbons that always face the eye: a white thread in a violet glow. */
function createBolt(random) {
  const geometry = new THREE.BufferGeometry();
  const place = new THREE.BufferAttribute(new Float32Array(BOLT_POINTS * 6), 3);
  const along = new THREE.BufferAttribute(new Float32Array(BOLT_POINTS * 6), 3);
  const look = new THREE.BufferAttribute(new Float32Array(BOLT_POINTS * 6), 3); // side, width, strength
  geometry.setAttribute('position', place);
  geometry.setAttribute('along', along);
  geometry.setAttribute('look', look);
  const index = new THREE.BufferAttribute(new Uint16Array(BOLT_POINTS * 6), 1);
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uPower: { value: 1 } },
    vertexShader: `attribute vec3 along, look; varying float vSide, vStrong, vThin;
      void main() {
        vec3 to = position - cameraPosition; float far = length(to);
        float wide = look.y * 9.0 + far * 0.004;
        vThin = clamp((look.y * 0.55 + far * 0.0011) / wide, 0.0, 1.0);
        vSide = look.x; vStrong = look.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(position + normalize(cross(along, to) + vec3(1e-5)) * look.x * wide, 1.0);
      }`,
    fragmentShader: `varying float vSide, vStrong, vThin; uniform float uPower;
      void main() {
        float d = abs(vSide), glow = exp(-d * 4.6) * (1.0 - d);
        gl_FragColor = vec4((vec3(7.0, 6.4, 10.0) * smoothstep(vThin, vThin * 0.35, d) + vec3(0.62, 0.42, 1.6) * glow) * vStrong * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 6; // over the clouds
  let points = 0;
  let quads = 0;
  const way = new THREE.Vector3();
  function path(from, to, width, strong, rough, deep) {
    // Halved again and again, each time pushed aside: straight from afar and ragged from close by.
    let line = [from, to];
    let push = from.distanceTo(to) * rough;
    const rounds = deep === 0 ? 6 : 4;
    for (let round = 0; round < rounds; round++) {
      const finer = [line[0]];
      for (let i = 1; i < line.length; i++) {
        const middle = line[i - 1].clone().lerp(line[i], 0.4 + 0.2 * random());
        middle.add(way.set(random() - 0.5, (random() - 0.5) * 0.5, random() - 0.5).multiplyScalar(push));
        finer.push(middle, line[i]);
      }
      line = finer;
      push *= 0.52;
    }
    if (points + line.length > BOLT_POINTS) return;
    const branches = [];
    line.forEach((p, i) => {
      const t = i / (line.length - 1);
      way.copy(line[Math.min(line.length - 1, i + 1)]).sub(line[Math.max(0, i - 1)]).normalize();
      const fade = deep === 0 ? 1 : 1 - t * 0.85;
      for (const side of [-1, 1]) {
        const n = points * 2 + (side > 0 ? 1 : 0);
        place.setXYZ(n, p.x, p.y, p.z);
        along.setXYZ(n, way.x, way.y, way.z);
        look.setXYZ(n, side, width * (0.4 + 0.6 * fade), strong * fade);
      }
      if (i) { const n = points * 2; [n - 2, n - 1, n + 1, n - 2, n + 1, n].forEach((v, k) => index.setX(quads * 6 + k, v)); quads++; }
      points++;
      if (deep < 2 && i && i < line.length - 2 && random() < (deep === 0 ? 0.17 : 0.12)) {
        const reach = from.distanceTo(to) * (0.12 + 0.22 * random());
        const end = p.clone().addScaledVector(way, reach).add(new THREE.Vector3(random() - 0.5, (random() - 0.5) * 0.6, random() - 0.5).multiplyScalar(reach * 1.5));
        branches.push([p.clone(), end]);
      }
    });
    for (const [start, end] of branches) path(start, end, width * 0.5, strong * 0.5, rough * 1.1, deep + 1);
  }
  return {
    mesh,
    draw(paths) {
      points = quads = 0;
      for (const [from, to, width, strong, rough] of paths) path(from, to, width, strong, rough, 0);
      geometry.setDrawRange(0, quads * 6);
      for (const attribute of [place, along, look, index]) attribute.needsUpdate = true;
    },
  };
}

export function createAir() {
  const group = new THREE.Group();
  const random = createRandom(97);
  const dust = createDust();
  const bolt = createBolt(random);
  const sparks = createBolt(random); // small arcs that crackle where it is about to strike
  const warning = glowSprite([0.7, 0.55, 1], 70);
  warning.visible = false;
  warning.renderOrder = 6;
  group.add(dust, bolt.mesh, sparks.mesh, warning);
  const drift = new THREE.Vector3();
  let age = 9;
  let nextSpark = 0;
  const strikeAt = (position, high = 1) => {
    const at = three(position);
    const aside = (wide, y) => new THREE.Vector3((random() - 0.5) * wide, y, (random() - 0.5) * wide).add(at);
    bolt.draw([[aside(240, 330 * high), at.clone(), 1, 1, 0.24], [at.clone(), aside(70, -170), 0.9, 0.9, 0.2], [at.clone(), aside(230, -60 * random()), 0.5, 0.6, 0.26]]);
  };

  return {
    group,
    update({ state, dt, events, camera, reducedMotion, tone }) {
      const { ship, strike } = state;
      const { wind, storm } = state.weather;
      drift.set(drift.x + wind.x * dt * 2, drift.y + wind.y * dt * 2, drift.z + wind.z * dt * 2);
      for (const axis of ['x', 'y', 'z']) drift[axis] %= BOX;
      const { uDrift, uEye, uStreak, uColor } = dust.material.uniforms;
      uDrift.value.copy(drift);
      uEye.value.copy(camera.position);
      const streak = reducedMotion ? 0.004 : 0.045 + 0.03 * storm + 0.05 * (state.race?.draft ?? 0);
      uStreak.value.set(-(ship.velocity.x - wind.x * 2) * streak, -(ship.velocity.y - wind.y * 2) * streak, -(ship.velocity.z - wind.z * 2) * streak);
      uColor.value.copy(tone.dust).multiplyScalar(0.55 + 0.6 * smooth(8, 60, ship.speed ?? 0) + 0.9 * clamp(ship.burst * 2) + 1.1 * (state.race?.draft ?? 0));

      for (const event of events) {
        if (event.type === 'cue' && event.cue === 'bolt') { // in a memory
          const { x, y, z } = THINGS.find(({ id }) => id === event.id).position;
          age = -0.12;
          strikeAt({ x: x + event.x, y: y + event.y, z: z + event.z });
        }
        if (event.type === 'strike') {
          age = 0;
          strikeAt(event.position);
        }
      }
      warning.visible = Boolean(strike && !strike.struck);
      sparks.mesh.visible = warning.visible && !reducedMotion;
      if (warning.visible) {
        const near = strike.seconds / T.storm.warning;
        warning.position.copy(strike.position);
        warning.material.uniforms.uPower.value = 0.7 * near ** 1.5 * (reducedMotion ? 1 : 0.7 + 0.3 * Math.sin(state.time * 38));
        nextSpark -= dt;
        if (sparks.mesh.visible && nextSpark <= 0) {
          nextSpark = 0.07;
          const at = three(strike.position);
          const out = () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar((9 + 24 * near) * (0.5 + random())).add(at);
          sparks.draw(Array.from({ length: 4 }, () => [at.clone(), out(), 0.13, 0.35 + 0.4 * near, 0.4]));
        }
      }
      // It flares, breaks off and flares again, along the same path.
      age += dt;
      bolt.mesh.visible = age < 0.5;
      const beat = Math.exp(-Math.max(0, age) * 13) + 0.75 * Math.exp(-((age - 0.13) ** 2) / 0.0009) + 0.4 * Math.exp(-((age - 0.27) ** 2) / 0.002);
      bolt.mesh.material.uniforms.uPower.value = reducedMotion ? 0.3 * clamp(1 - age / 0.5) : beat;
    },
  };
}

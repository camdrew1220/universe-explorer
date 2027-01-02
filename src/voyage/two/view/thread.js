// The way out of the black hole: a thread of light that I draw behind me around it. It bends around the
// dark like everything else, winds up again if I fly back, and once it goes all the way around it flares
// and lets me go (`climb` in ../play.js).

import * as THREE from 'three';
import { smooth } from '../../rules/math.js';
import { SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { holdsMe } from '../play.js';
import { LENS, LENS_UNIFORMS } from './lens.js';

const MOST = 260;

export function createThread() {
  const data = { position: new Float32Array(MOST * 6), next: new Float32Array(MOST * 6), at: new Float32Array(MOST * 4) };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data.position, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('next', new THREE.BufferAttribute(data.next, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('at', new THREE.BufferAttribute(data.at, 2).setUsage(THREE.DynamicDrawUsage)); // meters along it, and which edge
  geometry.setIndex(Array.from({ length: MOST - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat());
  const uniforms = { ...LENS_UNIFORMS, uTime: SHARED.uTime, uNoise: SHARED.uNoise, uPower: { value: 0 }, uFlare: { value: 0 }, uLong: { value: 1 }, uWide: { value: 4 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `${LENS}
      attribute vec3 next; attribute vec2 at; uniform float uWide, uFlare; varying vec2 vAt; varying float vFar, vHid;
      void main() {
        vec3 p = lensAt(position), q = lensAt(next), v = p - cameraPosition;
        vHid = lensHides(position); vFar = length(v); vAt = at;
        vec3 side = normalize(cross(q - p, v) + vec3(1e-5));
        gl_Position = projectionMatrix * viewMatrix * vec4(p + side * at.y * (uWide * (1.0 + 1.5 * uFlare) + 0.002 * vFar), 1.0);
      }`,
    fragmentShader: `${GRAIN}
      varying vec2 vAt; varying float vFar, vHid; uniform float uTime, uPower, uFlare, uLong;
      void main() {
        float line = vAt.x * 0.004;
        vec4 g = grain(vec3(line - uTime * 0.05, vAt.y * 0.16, 0.3)), f = grain(vec3(line * 2.3 - uTime * 0.08, vAt.y * 0.5, 0.7));
        float y = vAt.y + 0.5 * (g.r - 0.5);
        float strand = exp(-pow(abs(y / 0.13), 2.0)) * 1.6 + exp(-pow(abs((y - 0.75 * (f.r - 0.5)) / 0.07), 2.0)) + 0.16 * exp(-pow(abs(y / 0.42), 2.0)) * (0.5 + f.b);
        float ends = smoothstep(0.0, 70.0, vAt.x) * smoothstep(6.0, 190.0, uLong - vAt.x);
        vec3 c = mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.84, 0.54), exp(-pow(abs(y / 0.2), 2.0)));
        gl_FragColor = vec4(c * strand * ends * uPower * (0.6 + 2.6 * uFlare) * smoothstep(3.0, 40.0, vFar) * (1.0 - vHid), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;

  let spots = []; // { x, y, z, gone }: the way I came
  let flare = 0;
  let power = 0;
  function lay(ship) {
    const all = [...spots, ship];
    const { position, next, at } = data;
    let long = 0;
    for (let i = 0; i < MOST; i++) {
      const p = all[Math.min(i, all.length - 1)];
      const q = all[i + 1] ?? null;
      const before = all[Math.min(i, all.length - 1) - 1] ?? p;
      if (i > 0 && i < all.length) long += Math.hypot(p.x - before.x, p.y - before.y, p.z - before.z);
      const to = q ?? { x: 2 * p.x - before.x, y: 2 * p.y - before.y, z: 2 * p.z - before.z };
      for (const [k, side] of [[0, -1], [1, 1]]) {
        position.set([p.x, p.y, p.z], (2 * i + k) * 3);
        next.set([to.x, to.y, to.z], (2 * i + k) * 3);
        at.set([long, side], (2 * i + k) * 2);
      }
    }
    uniforms.uLong.value = long;
    geometry.setDrawRange(0, Math.max(0, Math.min(all.length, MOST) - 1) * 6);
    for (const name of ['position', 'next', 'at']) geometry.attributes[name].needsUpdate = true;
  }
  return {
    mesh,
    update({ state, dt, visible }) {
      const { climb, ship: { position } } = state;
      const winding = holdsMe(state) && !climb.free;
      if (winding) {
        flare = 0;
        while (spots.length && spots.at(-1).gone > climb.gone) spots.pop();
        const last = spots.at(-1);
        if (!last || climb.gone - last.gone > 1 / (MOST - 20)) spots.push({ ...position, gone: climb.gone });
      } else if (climb.free && spots.length) flare += dt;
      power += ((winding ? 1 : 0) - power) * Math.min(1, dt * (winding ? 2 : 0.7));
      uniforms.uPower.value = power;
      uniforms.uFlare.value = climb.free ? Math.exp(-flare * 1.1) * smooth(0, 0.15, flare) : 0;
      if (!winding && power < 0.004) spots = [];
      mesh.visible = visible && spots.length > 1;
      if (mesh.visible && winding) lay(position);
    },
  };
}

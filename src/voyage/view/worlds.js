// The five places themselves. Simple shapes for now: each world is a function that returns
// `{ object, center, within, update(frame) }`, and is hidden while the ship is farther than `within`.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { HUSK, ICE, MOON, RING, RING_AXES, ringSpot, SPIRES, STORM, stormSpot } from '../rules/map.js';
import { clamp, createRandom, smooth, toward } from '../rules/math.js';
import { rockGeometry } from './shapes.js';
import { glowPoints, glowSprite, NOISE, SHARED, solid } from './materials.js';
import { createLostShip } from './lost.js';
import { createStar } from './star.js';
import { createRing } from './places/ring.js';
import { createStorm } from './places/storm.js';

const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const VARYINGS = 'varying vec3 vAt, vNormalAt, vViewAt;';
const BALL_VERTEX = `${VARYINGS}
  void main() {
    vAt = position; vNormalAt = normalize(normalMatrix * normal);
    vec4 at = modelViewMatrix * vec4(position, 1.0); vViewAt = normalize(-at.xyz);
    gl_Position = projectionMatrix * at;
  }`;

/** The Husk: my shell in cracked pieces, cradled between the roots of a far larger ship. */
function husk() {
  const object = new THREE.Group();
  const random = createRandom(3);
  const shell = solid({ tint: [0.17, 0.11, 0.08], rough: 0.95, rim: [0.5, 0.14, 0.06], side: THREE.DoubleSide, flat: true });
  const seeds = Array.from({ length: 19 }, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize());
  const lists = seeds.map(() => []);
  const ball = new THREE.IcosahedronGeometry(1, 26);
  const p = ball.attributes.position;
  const mid = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const window = new THREE.Vector3(0.24, 0.3, -0.92).normalize();
  for (let i = 0; i < p.count; i += 3) {
    mid.set(0, 0, 0);
    for (let k = 0; k < 3; k++) mid.add(corner.fromBufferAttribute(p, i + k));
    mid.normalize();
    if (mid.angleTo(window) < 0.19) continue; // the small round window
    // Torn borders between the pieces.
    let best = 0;
    let near = -2;
    let second = -2;
    seeds.forEach((seed, s) => {
      const d = mid.dot(seed) + 0.05 * Math.sin(mid.x * 19 + s) * Math.sin(mid.y * 17) + 0.03 * Math.sin(mid.z * 31);
      if (d > near) { second = near; near = d; best = s; } else if (d > second) second = d;
    });
    if (near - second < 0.01 + 0.012 * Math.sin(mid.x * 7 + mid.y * 5)) continue; // light comes in between them
    for (let k = 0; k < 3; k++) {
      corner.fromBufferAttribute(p, i + k);
      const r = HUSK.shellRadius * (1 + 0.03 * Math.sin(corner.x * 14 + corner.z * 6) + 0.025 * Math.sin(corner.y * 23));
      lists[best].push(corner.x * r * 0.92, corner.y * r * 0.92, corner.z * r * 1.2);
    }
  }
  const pieces = lists.map((list, s) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, shell);
    object.add(mesh);
    const front = seeds[s].z < 0.25;
    return { mesh, way: seeds[s].clone(), front, spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5) };
  });
  const frame = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.34, 6, 30), shell);
  frame.position.copy(window).multiply(new THREE.Vector3(12, 12, 15.6));
  frame.lookAt(0, 0, 0);
  object.add(frame);
  const beam = glowSprite([1, 0.2, 0.08], 26);
  beam.position.copy(frame.position).multiplyScalar(1.5);
  object.add(beam);

  const great = createLostShip({ size: 62, blossoms: 'husk', tint: [0.13, 0.095, 0.08], rim: [0.34, 0.12, 0.07], open: 0.2, seed: 44 });
  great.group.position.copy(three(HUSK.ship.center));
  object.add(great.group);
  let open = 0;
  return {
    object, center: HUSK.center, within: 3600,
    update({ state, dt }) {
      const free = state.phase !== 'husk';
      open = free ? Math.min(60, open + dt) : 0;
      const loose = state.crack;
      pieces.forEach(({ mesh, way, front, spin }) => {
        const step = Math.floor(loose * T.husk.cracks) / T.husk.cracks;
        let out = 0.15 + 0.9 * step + (front ? 0.5 * loose : 0);
        if (free) out = 1 + (front ? 62 * (1 - Math.exp(-open * 0.75)) + open * 0.6 : 3);
        mesh.position.copy(way).multiplyScalar(out);
        const turn = free && front ? 1 - Math.exp(-open * 0.4) : 0;
        mesh.rotation.set(spin.x * turn * 5, spin.y * turn * 5, spin.z * turn * 5);
      });
      beam.material.uniforms.uPower.value = free ? 0 : 0.12 + 0.6 * smooth(0, T.husk.wakeSeconds + 2, state.time) + 0.4 * loose;
      great.glow(0);
    },
  };
}

function moon() {
  const object = new THREE.Group();
  object.position.copy(three(MOON.center));
  const glass = solid({ tint: [0.1, 0.12, 0.15], rough: 0.3, rim: [0.02, 0.035, 0.04] });
  const ball = new THREE.Mesh(rockGeometry(4, 22, 0.012), glass);
  ball.scale.setScalar(MOON.radius);
  const spires = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5, 1), solid({ tint: [0.12, 0.14, 0.18], rough: 0.22, rim: [0.03, 0.05, 0.06], flat: true }), SPIRES.length);
  spires.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  SPIRES.forEach(({ foot, tip, radius }, i) => {
    const a = three(foot);
    const b = three(tip);
    const along = b.clone().sub(a);
    matrix.compose(a.add(b).multiplyScalar(0.5).sub(object.position), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()),
      new THREE.Vector3(radius * 1.25, along.length() * 1.1, radius * 1.25));
    spires.setMatrixAt(i, matrix);
  });
  // A thin ring of light around its edge, so that a hole in the stars can be found.
  const edge = new THREE.Mesh(new THREE.SphereGeometry(MOON.radius * 1.012, 64, 40), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 1 } },
    vertexShader: BALL_VERTEX,
    fragmentShader: `${VARYINGS} uniform float uPower;
      void main() { float f = 1.0 - max(0.0, dot(normalize(vNormalAt), normalize(vViewAt))); gl_FragColor = vec4(vec3(0.16, 0.3, 0.34) * pow(f, 5.0) * uPower, 1.0); }`,
  }));
  object.add(ball, spires, edge);
  return {
    object, center: MOON.center, within: 9000,
    update({ state, far }) {
      edge.material.uniforms.uPower.value = (1 - 0.75 * state.weather.dark) * smooth(MOON.radius * 1.3, MOON.radius * 2.2, far);
      edge.visible = edge.material.uniforms.uPower.value > 0.01;
      spires.visible = far < 1800;
    },
  };
}

export function createWorlds() {
  const group = new THREE.Group();
  const worlds = { husk: husk(), ring: createRing(), storm: createStorm(), moon: moon(), star: createStar() };
  for (const world of Object.values(worlds)) group.add(world.object);
  return {
    group, worlds,
    update(frame) {
      const p = frame.state.ship.position;
      for (const world of Object.values(worlds)) {
        const far = Math.hypot(p.x - world.center.x, p.y - world.center.y, p.z - world.center.z);
        world.object.visible = far < world.within;
        if (world.object.visible) world.update({ ...frame, far });
      }
    },
  };
}

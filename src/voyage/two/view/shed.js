// The leaves and petals that the strong one of the Two loses while it gives. Each lets go where it grew,
// drifts away from the ship, turns over and over, and goes dark.

import * as THREE from 'three';
import { createRandom, mix, smooth } from '../../rules/math.js';
import { leafShape } from '../../view/grown/leaves.js';
import { poseOf, TALES } from '../tales.js';

const COUNT = 240;
const BORN = new THREE.Vector3();
const AWAY = new THREE.Vector3();

/** A leaf with one half in shade, a bright vein and a bright tip. */
function leaf() {
  const { position, index } = leafShape();
  const shade = [];
  for (let i = 0; i < position.length / 3; i++) { const k = [0.5, 1.5, 1][i % 3] * (0.7 + 0.5 * position[i * 3 + 1]); shade.push(k, k, k); }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  geometry.setIndex(index);
  return geometry;
}

/** @param id of the scene, whose `sheds` says who and when @param one that ship (cast.js) */
export function createShed(id, one) {
  const { ship, from, until, calm } = TALES[id].sheds;
  const random = createRandom(83);
  const places = one.ship.tree.plan.leaves.filter(({ born }) => born >= 0);
  const petals = one.ship.tree.plan.blossoms;
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const list = Array.from({ length: COUNT }, (_, k) => {
    const petal = k % 3 === 0;
    // It loses them only while it gives.
    const share = (k + random()) / COUNT;
    const given = calm[0] - from + until - calm[1];
    const at = from + share * given < calm[0] ? from + share * given : calm[1] + share * given - (calm[0] - from);
    const now = poseOf(id, ship, at);
    const place = petal ? petals[Math.floor(random() * petals.length)] : places[Math.floor(random() * places.length)];
    turn.setFromEuler(euler.set((now.lean * Math.PI) / 180, Math.PI + (now.turn * Math.PI) / 180, 0));
    const start = BORN.copy(place.point).multiplyScalar(one.size).applyQuaternion(turn).clone();
    const way = AWAY.copy(start).normalize().multiplyScalar(2.5 + 3 * random()).add(new THREE.Vector3(3 * (random() - 0.5), -2.2 - 3.4 * random(), 3 * (random() - 0.5))).clone();
    start.add(new THREE.Vector3(now.x, now.y, now.z));
    return { at, start, way, petal, size: (petal ? 4.4 : 5.4) * (0.7 + 0.6 * random()), spin: 0.7 + 1.3 * random(), phase: random() * 6.28, lasts: 7 + 4 * random() };
  });
  const mesh = new THREE.InstancedMesh(leaf(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, vertexColors: true }), COUNT);
  mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();
  for (let k = 0; k < COUNT; k++) mesh.setColorAt(k, color); // or its shader is made only when the first leaf falls
  return {
    mesh,
    pose(seconds) {
      mesh.visible = seconds > from && seconds < until + 11;
      if (!mesh.visible) return;
      list.forEach(({ at, start, way, petal, size, spin, phase, lasts }, k) => {
        const t = seconds - at;
        const shown = smooth(0, 0.4, t) * (1 - smooth(lasts * 0.6, lasts, t));
        const slow = 1.6 * (1 - Math.exp(-Math.max(0, t) / 1.6)) + 0.35 * Math.max(0, t); // it flutters off, and then hangs in the air
        spot.copy(start).addScaledVector(way, slow);
        spot.x += 1.2 * Math.sin(t * spin * 1.7 + phase);
        spot.y += 0.8 * Math.cos(t * spin * 2.1 + phase);
        turn.setFromEuler(euler.set(t * spin + phase, t * spin * 0.7 + phase * 2, Math.sin(t * spin + phase)));
        mesh.setMatrixAt(k, matrix.compose(spot, turn, scale.setScalar(Math.max(1e-4, size * shown))));
        // Each turns its bright side to the light and its dark side away, and its own light goes out.
        const side = 0.35 + 0.65 * Math.abs(Math.sin(t * spin + phase));
        const light = mix(0.16, 1.1, Math.exp(-Math.max(0, t) * 0.55)) * side;
        mesh.setColorAt(k, petal ? color.setRGB(0.34 * light, 0.5 * light, 1.25 * light) : k % 3 === 1 ? color.setRGB(0.72 * light, 0.27 * light, 0.08 * light) : color.setRGB(0.12 * light, 0.52 * light, 0.46 * light));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
  };
}

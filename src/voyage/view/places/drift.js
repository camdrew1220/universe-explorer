// What is on the way from world to world: broken stone that hangs in the dark in loose swarms. It is not solid.
// Its only work is to show how fast I fly and how large the emptiness is, so it stays beside the straight
// ways, and what I steer into drifts out of my way.

import * as THREE from 'three';
import { HUSK, MOON, RING, STAR, STORM } from '../../rules/map.js';
import { createRandom } from '../../rules/math.js';
import { cragGeometry } from './forms.js';
import { stoneMaterial } from './grown.js';

// Not from the Husk to the storm: there the star over its clouds is all I should see.
const WAYS = [[HUSK, RING], [HUSK, MOON], [RING, MOON], [RING, STORM], [MOON, STORM], [RING, STAR], [MOON, STAR]];
const WORLDS = [[HUSK, 850], [RING, 1350], [STORM, 1650], [MOON, 700], [STAR, 1500]]; // nothing drifts nearer to them than this
const SWARMS = 4; // on each way
const EACH = 11; // stones in a swarm
const SHAPES = 4;
const DRAWN_WITHIN = 2200;
const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);

/** Where every stone is, always the same. */
function scatter() {
  const random = createRandom(4021);
  const spread = () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5);
  const stones = [];
  for (const [from, to] of WAYS) {
    const [a, b] = [three(from.center), three(to.center)];
    const along = b.clone().sub(a).normalize();
    for (let s = 0; s < SWARMS; s++) {
      const aside = spread().cross(along).normalize();
      const middle = a.clone().lerp(b, 0.14 + (0.72 * (s + 0.2 + 0.6 * random())) / SWARMS).addScaledVector(aside, 130 + 150 * random());
      for (let i = 0; i < EACH; i++) {
        const size = 4 + 26 * random() ** 4;
        const base = middle.clone().add(spread().multiplyScalar(230));
        const line = base.clone().sub(a);
        const off = line.addScaledVector(along, -line.dot(along));
        if (off.length() < 45 + size) base.add(off.setLength(45 + size - off.length()));
        if (WORLDS.some(([world, clear]) => base.distanceTo(three(world.center)) < clear)) continue;
        stones.push({ base, size, wide: new THREE.Vector3(1, 0.55 + 0.5 * random(), 0.7 + 0.4 * random()), axis: spread().normalize(), turn: random() * 6.28, speed: (0.02 + 0.09 * random()) / Math.sqrt(size / 4) });
      }
    }
  }
  return stones;
}

export function createDrift() {
  const stones = scatter();
  const material = stoneMaterial({ tint: [0.12, 0.105, 0.13], pale: [0.3, 0.26, 0.3], rim: [0.05, 0.018, 0.02], scale: 0.16, smooth: true });
  const most = Math.ceil(stones.length / SHAPES);
  const meshes = Array.from({ length: SHAPES }, (_, i) => new THREE.InstancedMesh(cragGeometry(i + 21, 48), material, most));
  const object = new THREE.Group();
  object.add(...meshes);
  for (const mesh of meshes) mesh.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const away = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  let left = 1; // how much of them is left
  return {
    object,
    update({ state, camera, reducedMotion, dt }, time) {
      const ship = state.ship.position;
      // None in the last look back, which is at the worlds alone. And none while I am down among the storm's
      // clouds: they are hardly seen from there, where every millisecond counts.
      const inStorm = Math.hypot(ship.x - STORM.center.x, ship.y - STORM.center.y, ship.z - STORM.center.z) < STORM.radius + 230;
      const ended = state.phase === 'dark' || state.phase === 'end';
      left = Math.max(0, Math.min(1, left + (ended ? -dt / 6 : inStorm ? -dt / 2 : dt / 2)));
      const counts = meshes.map(() => 0);
      if (left > 0) stones.forEach((stone, i) => {
        const far = stone.base.distanceTo(camera.position);
        if (far > DRAWN_WITHIN) return;
        at.copy(stone.base);
        away.copy(at).sub(ship);
        const clear = stone.size * 1.25 + 9;
        if (away.lengthSq() < clear * clear) at.copy(ship).add(away.setLength(clear));
        turn.setFromAxisAngle(stone.axis, stone.turn + (reducedMotion ? 0 : time * stone.speed));
        // They come out of the dark small, so that none appears all at once.
        size.copy(stone.wide).multiplyScalar(stone.size * left * Math.min(1, (DRAWN_WITHIN - far) / 500) + 1e-5);
        meshes[i % SHAPES].setMatrixAt(counts[i % SHAPES]++, matrix.compose(at, turn, size));
      });
      meshes.forEach((mesh, i) => { mesh.count = counts[i]; mesh.visible = counts[i] > 0; mesh.instanceMatrix.needsUpdate = true; });
    },
  };
}

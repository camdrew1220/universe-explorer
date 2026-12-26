// The garden on the Dark Moon: pods of nine strands that stand upright. Fifteen have long been
// open, two never opened. And the young ships that once came out of them, for the memory.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { SHELLS } from '../rules/map.js';
import { youngAt } from '../rules/echoes.js';
import { smooth } from '../rules/math.js';
import { hullGeometry, hullRadius, leafGeometry, NOSE, TAIL } from './shapes.js';
import { glowPoints, SHARED, solid } from './materials.js';

const STRANDS = 9;
const RINGS = 26;
const SIDES = 5;
const HINGE = 0.2; // share of its height that stays closed around the foot
/** Its height before scaling. It stands on 0 and points along +Y. */
export const POD_HEIGHT = TAIL - NOSE;

/** The strands, bent outward by `peel` radians at their tips. */
function strands(peel) {
  // The outline of one strand, from foot to tip: how far out and how high.
  const line = [];
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS;
    const closed = { out: hullRadius(TAIL - POD_HEIGHT * t), up: POD_HEIGHT * t };
    if (t <= HINGE || !peel) { line.push(closed); continue; }
    const before = hullRadius(TAIL - POD_HEIGHT * (t - 1 / RINGS));
    const step = Math.hypot(closed.out - before, POD_HEIGHT / RINGS);
    const bend = Math.atan2(closed.out - before, POD_HEIGHT / RINGS) * (1 - peel / 2.6) + peel * ((t - HINGE) / (1 - HINGE)) ** 0.75;
    const last = line.at(-1);
    line.push({ out: last.out + Math.sin(bend) * step, up: last.up + Math.cos(bend) * step });
  }
  const position = [];
  const index = [];
  for (let s = 0; s < STRANDS; s++) {
    for (let i = 0; i <= RINGS; i++) {
      const t = i / RINGS;
      const wide = (Math.PI * hullRadius(TAIL - POD_HEIGHT * t)) / STRANDS; // half of it
      const grain = 0.42 * POD_HEIGHT * (peel ? Math.min(t, HINGE) + 0.35 * Math.max(0, t - HINGE) * (1 - peel / 2.6) : t);
      const a = (s / STRANDS) * Math.PI * 2 + grain;
      const { out, up } = line[i];
      for (let j = 0; j <= SIDES; j++) {
        const u = (j / SIDES) * 2 - 1;
        const across = u * wide * 1.03;
        const r = Math.sqrt(Math.max(0, out * out - (peel ? 0.4 : 1) * across * across)) + 0.1 * (1 - u * u) * Math.sin(Math.PI * t);
        position.push(Math.cos(a) * r - Math.sin(a) * across, up, Math.sin(a) * r + Math.cos(a) * across);
      }
    }
  }
  for (let s = 0; s < STRANDS; s++) {
    for (let i = 0; i < RINGS; i++) {
      for (let j = 0; j < SIDES; j++) {
        const a = (s * (RINGS + 1) + i) * (SIDES + 1) + j;
        index.push(a, a + SIDES + 1, a + 1, a + 1, a + SIDES + 1, a + SIDES + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

let shape = null;
/** One pod. `open` 0 is a sleeping seed and 1 lies open like a flower. */
export function createPod(material) {
  if (!shape) {
    shape = strands(0);
    const [half, wide] = [strands(1), strands(2.2)];
    shape.morphAttributes.position = [half.attributes.position, wide.attributes.position];
    shape.morphAttributes.normal = [half.attributes.normal, wide.attributes.normal];
  }
  const mesh = new THREE.Mesh(shape, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    pose(open) {
      mesh.morphTargetInfluences[0] = open < 0.5 ? open * 2 : 2 - open * 2;
      mesh.morphTargetInfluences[1] = Math.max(0, open * 2 - 1);
    },
  };
}
export const podWood = () => solid({ tint: [0.34, 0.25, 0.18], rough: 0.8, rim: [0.14, 0.17, 0.15], side: THREE.DoubleSide });

/** Ships as small as mine was, each with a light in the color its blossoms will have. */
export function createYoungShips() {
  const group = new THREE.Group();
  const count = SHELLS.length;
  const bark = solid({ tint: [0.42, 0.27, 0.17], rough: 0.75, rim: [0.4, 0.26, 0.12] });
  const hulls = new THREE.InstancedMesh(hullGeometry({ rings: 18, sides: 27 }), bark, count);
  const green = solid({ tint: [0.2, 0.44, 0.12], rough: 0.6, side: THREE.DoubleSide });
  green.userData.uniforms.uLift.value.setRGB(0.05, 0.1, 0.02);
  const leaves = new THREE.InstancedMesh(leafGeometry(), green, count * 2);
  hulls.frustumCulled = leaves.frustumCulled = false;
  const TAILS = 26;
  const lights = glowPoints({ count: count * TAILS, sizeMin: 1.6 });
  group.add(hulls, leaves, lights.points);
  const names = ['ring', 'sheltered', 'star', 'storm', 'husk', 'mine', 'moon'];
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const own = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const offset = new THREE.Vector3();
  const Z = new THREE.Vector3(0, 0, 1);
  return {
    group,
    pose(seconds) {
      const time = SHARED.uTime.value;
      for (let k = 0; k < count; k++) {
        const one = youngAt(k, seconds);
        const size = 1.7 * one.shown;
        turn.setFromEuler(euler.set(one.pitch, one.yaw, 0.12 * Math.sin(time * 1.3 + k)));
        hulls.setMatrixAt(k, matrix.compose(place.set(one.x, one.y, one.z), turn, scale.setScalar(Math.max(1e-4, size))));
        for (const side of [0, 1]) {
          offset.set(side ? 0.4 : -0.4, 1, -0.9).multiplyScalar(size).applyQuaternion(turn).add(place);
          own.copy(turn).multiply(new THREE.Quaternion().setFromAxisAngle(Z, (side ? -1 : 1) * (0.55 + 0.12 * Math.sin(time * 3 + k))));
          leaves.setMatrixAt(k * 2 + side, matrix.compose(offset, own, scale.setScalar(Math.max(1e-4, size * 1.5))));
        }
        const rgb = BLOSSOMS[names[k % names.length]];
        for (let i = 0; i < TAILS; i++) {
          // A trail of light behind it, as long as it is fast.
          const past = i === 0 ? one : youngAt(k, seconds - i * 0.035);
          const power = one.shown * one.light * (i === 0 ? 1.5 : 0.32 * (1 - i / TAILS)) * smooth(0, 1, past.shown);
          lights.set(k * TAILS + i, past.x, past.y, past.z, (rgb[0] + 0.15) * power, (rgb[1] + 0.12) * power, (rgb[2] + 0.08) * power, i === 0 ? 9 : 3.4 * (1 - i / TAILS) + 0.6);
        }
      }
      hulls.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
      lights.done();
    },
  };
}

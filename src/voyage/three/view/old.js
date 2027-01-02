// The ship that carried me, alive: the same plant as the great dead one in Chapter 1, with its pale closed bells. What it holds
// in its roots is the cradle of that chapter with my pod in it, and lies between them exactly as it does there.

import * as THREE from 'three';
import { HUSK } from '../../rules/map.js';
import { mix, smooth } from '../../rules/math.js';
import { createBells } from '../../view/grown/bells.js';
import { createPod, podWood } from '../../view/garden.js';
import { createLivingShip } from '../../view/lost.js';
import { glowSprite } from '../../view/materials.js';
import { CRADLED, cradle, cradleWood, GREAT } from '../../view/places/husk.js';

const C = HUSK.ship.center;
export function createOld() {
  const ship = createLivingShip({ ...GREAT, wood: GREAT.tint, glare: 0.9 });
  const bells = createBells(ship.tree.plan.blossoms, { shade: 0.36 });
  ship.group.add(bells.group);
  // From the measure of Chapter 1 into that of the ship.
  const frame = new THREE.Group();
  frame.scale.setScalar(1 / GREAT.size);
  frame.rotation.y = Math.PI;
  frame.position.set(C.x, -C.y, C.z).divideScalar(GREAT.size);
  const wood = cradleWood();
  const roots = cradle(wood);
  frame.add(...roots);
  ship.group.add(frame);
  const counts = roots.map(({ geometry }) => geometry.index.count);

  const skin = podWood();
  const pod = createPod(skin);
  pod.mesh.scale.set(CRADLED.tall * CRADLED.fat, CRADLED.tall, CRADLED.tall * CRADLED.fat);
  pod.mesh.rotation.x = -Math.PI / 2;
  pod.mesh.position.z = CRADLED.foot;
  const spun = new THREE.Group().add(pod.mesh);
  const seed = new THREE.Group().add(spun); // stands in the scene and not in the ship, so that it can float free
  const glow = glowSprite([1, 0.62, 0.26], 60);
  glow.renderOrder = 6;
  seed.add(glow);
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  const rim = new THREE.Color(...GREAT.rim);
  return {
    objects: [ship.group, ship.trails, seed], ship, seed, pod, skin, wood,
    /** @param now what tales.js says about it @param free where the pod floats by itself: `{ position, quaternion, share }` @param twist how far it is still turned */
    pose(now, cut, { free = null, twist = 0, red = 0 } = {}) {
      const { hold = 1, heart = 0.5, light } = now;
      ship.pose({ ...now, lit: 0, open: 0 }, cut);
      ship.tree.flowers.group.visible = false; // it has bells instead
      bells.shade.value = 0.36 + 0.75 * light;
      const dead = smooth(0.12, 0, light);
      ship.look.uRim.value.lerp(rim, dead);
      roots.forEach((mesh, i) => {
        mesh.visible = hold > 0.02;
        const cord = i >= roots.length - 3; // the cord around the mouth ties it last
        const share = cord ? smooth(0.9, 1, hold) : hold;
        mesh.geometry.setDrawRange(0, Math.floor((counts[i] * share) / 6) * 6);
      });
      ship.group.updateMatrix();
      frame.updateMatrix();
      matrix.multiplyMatrices(ship.group.matrix, frame.matrix).decompose(seed.position, seed.quaternion, size);
      if (free?.share) { seed.position.lerp(free.position, free.share); seed.quaternion.slerp(free.quaternion, free.share); }
      spun.rotation.z = twist;
      pod.pose(0);
      const time = ship.tree.time.value;
      const beat = heart * (0.55 + 0.45 * Math.sin(time * 1.9) ** 8);
      skin.userData.uniforms.uThrough.value.setRGB(1, 0.55, 0.16).multiplyScalar(1.5 * beat);
      skin.userData.uniforms.uLift.value.setRGB(0.05 + 0.2 * red, 0.026 + 0.03 * red, 0.02);
      wood.userData.uniforms.uHeart.value = 1.1 * beat;
      glow.material.uniforms.uPower.value = 0.75 * beat;
      glow.material.uniforms.uSize.value = mix(46, 64, beat);
    },
  };
}

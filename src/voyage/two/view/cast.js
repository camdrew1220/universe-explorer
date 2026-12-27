// Every ship that returns or is met in Chapter 2, once. It stands in its place, plays its part in the
// scenes and comes to the center, always as the same plant in the same color, with its one feature.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { createFlowers } from '../../view/grown/flowers.js';
import { createLivingShip } from '../../view/lost.js';
import { glowSprite, lightOf } from '../../view/materials.js';

const LOOKS = {
  held: { size: 9, color: 'ring', seed: 21 },
  turned: { size: 9.5, color: 'storm', seed: 33, shield: 3 },
  small: { size: 8, color: 'sheltered', seed: 34, shield: 3 }, // its burned root
  know: { size: 10, color: 'know', seed: 51, eye: true }, // the great flower on its brow
  blue: { size: 9.5, color: 'blue', seed: 41 },
  green: { size: 9, color: 'green', seed: 42 },
  stayed: { size: 26, color: 'moon', seed: 77, crest: true, wood: [0.36, 0.25, 0.17] }, // its crest
};

export function createCast() {
  const made = {};
  const get = (who) => (made[who] ??= make(LOOKS[who]));
  function make({ size, color, seed, shield = 0, eye = false, crest = false, wood }) {
    const rgb = lightOf(BLOSSOMS[color]);
    const ship = createLivingShip({ size, blossoms: color, seed, shield, crest, ...(wood ? { wood } : {}) });
    const halo = glowSprite(rgb, size * 13);
    const group = new THREE.Group();
    group.add(ship.group, ship.trails, halo);
    let flower = null;
    if (eye) { // one great flower where others have only a window: it looks at everything
      flower = createFlowers([{ point: new THREE.Vector3(0, 0.15, -4.7), axis: new THREE.Vector3(0, 0.16, -1).normalize(), size: 3.4, born: -9, index: 0, phase: 0.2 }], { value: 3 }, rgb, { halo: 0.7, detail: { outer: 11, inner: 8, stamens: 17, rows: 14 } });
      flower.uniforms.uLit.value = 1;
      ship.group.add(flower.group);
    }
    return {
      group, ship, halo, size, rgb,
      /** @param pose as in rules/echoes.js, and `grow`, `eye` @param ghost 0 to 1: it is made of light */
      pose(pose, eyeAt, { ghost = 0, cut = false } = {}) {
        const { grow = 1, light, lit = 1 } = pose;
        ship.pose(pose, cut);
        ship.group.scale.setScalar(size * grow);
        ship.group.updateMatrix();
        if (ghost) { ship.look.uLift.value.setRGB(...rgb).multiplyScalar(0.42 * ghost * light); ship.look.uPower.value *= 1 + ghost; }
        if (flower) {
          const open = pose.eye ?? 1;
          flower.uniforms.uOpen.value = 0.08 + 0.9 * open;
          flower.group.position.z = 1.1 * (1 - open); // half closed, it draws back to the wood
          flower.uniforms.uPower.value = 0.12 + 0.85 * open * Math.min(1.2, light + 0.25);
        }
        halo.position.set(pose.x ?? 0, pose.y ?? 0, pose.z ?? 0);
        halo.material.uniforms.uSize.value = Math.max(size * grow * 13, eyeAt * 0.03);
        halo.material.uniforms.uPower.value = 0.2 * light * (0.4 + 0.6 * lit);
      },
    };
  }
  return { get, looks: LOOKS };
}

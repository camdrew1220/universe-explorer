// The last stage of growth. When the old ship has given me what it saved, seven slender boughs rise from
// my back, and on each opens a flower of somebody I have met, in its own color and shape. The two who
// slept are there already: my pale pair. Nobody says so. At the center each ship comes out of its flower.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { mix, smooth, toward } from '../../rules/math.js';
import { createBuilder } from '../../view/grown/build.js';
import { createFlowers } from '../../view/grown/flowers.js';
import { createTresses } from '../../view/grown/tresses.js';
import { grownMaterial } from '../../view/grown/wood.js';
import { lightOf } from '../../view/materials.js';
import { hullRadius } from '../../view/shapes.js';
import { LOOKS } from './cast.js';

/** Who sits where: how far from the top it leans out, where on the hull it begins, and how long it is. Low and to the sides, so that the way ahead stays free. */
const PLACES = [
  ['know', -0.42, 0.9, 3.1], ['small', -0.86, 0.2, 3.5], ['turned', -1.22, -0.5, 3.5], ['held', -1.6, 0.6, 3.1],
  ['stayed', 0.42, 0.7, 3.4], ['blue', 0.92, 0, 3.6], ['green', 1.36, -0.5, 3.4],
];
const STEPS = 18;
const LAST = 3; // the level at which all of it has grown
const v = (x, y, z) => new THREE.Vector3(x, y, z);

export function createKin(look) {
  const group = new THREE.Group();
  const level = { value: 0 };
  const builder = createBuilder();
  const flowers = {};
  PLACES.forEach(([who, off, z, long], i) => {
    const out = v(Math.sin(off), Math.cos(off), 0);
    const points = [out.clone().multiplyScalar(hullRadius(z) * 0.82).setZ(z)];
    const heading = out.clone().add(v(0, 0.1, -0.12)).normalize();
    for (let k = 1; k <= STEPS; k++) { // up and out, then back in a long bow, and up again at the end
      const t = k / STEPS;
      heading.add(v(0.03 * Math.sin(t * 7 + i * 2), t > 0.6 ? 0.09 : 0.012, mix(0.1, 0.03, t))).normalize();
      points.push(points[k - 1].clone().addScaledVector(heading, long / STEPS));
    }
    const start = i * 0.12;
    builder.tube(points, (t) => 0.1 * (1 + 0.9 * (1 - smooth(0, 0.14, t))) * mix(1, 0.3, t), { sides: 7, born: (t) => start + 1.1 * t, moss: 0.4, seed: 40 + i, fill: () => 0.6 });
    const { color, throat, form, core } = LOOKS[who];
    const rgb = lightOf(BLOSSOMS[color]);
    const point = points.at(-1);
    const axis = heading.clone().add(v(0, 0.5, 0.25)).normalize();
    const flower = createFlowers([{ point, axis, size: 0.86, born: start + 1.35, index: 0, phase: i * 1.1 }], level, rgb, { halo: 0.8, fine: { throat, form } });
    flower.uniforms.uLit.value = 1;
    flower.uniforms.uOpen.value = 0.85;
    const hair = createTresses(Array.from({ length: 5 }, (_, k) => ({ point, way: v(axis.x + 0.6 * Math.cos(k * 2.4), 0.1, 0.5 + 0.6 * Math.sin(k * 2.4)).normalize(), long: 1.6 + 1.7 * ((k * 0.618 + i * 0.3) % 1), phase: i * 2 + k })), rgb, { core, hang: 0.42, wide: 0.013 });
    group.add(flower.group, hair.mesh);
    flowers[who] = { flower, hair, point, flare: 0 };
  });
  const wood = new THREE.Mesh(builder.geometry(), grownMaterial('wood', look, level));
  wood.frustumCulled = false;
  group.add(wood);
  const awake = Object.values(flowers);

  return {
    group,
    /** @param grown has the last stage come? @param light 0 to 1, of my ship @param rush how fast it flies, 0 to 1 @param comes who comes out of its flower now, `{ who: 0 to 1 }` @param gone whose flower I have given away, 0 to 1 */
    update({ grown, light, rush, dt, comes = {}, at, gone = null }) {
      level.value = at ?? (grown ? Math.min(LAST, level.value + dt * 0.42) : 0);
      group.visible = level.value > 0;
      if (!group.visible) return;
      for (const [who, one] of Object.entries(flowers)) {
        one.flare += ((comes[who] ?? 0) - one.flare) * toward(dt, 5);
        const { uniforms } = one.flower;
        uniforms.uPower.value = (0.35 + 0.6 * light) * (1 + 1.4 * one.flare);
        uniforms.uFlare.value = one.flare;
        one.hair.uniforms.uPower.value = (0.2 + 0.7 * light) * smooth(1.6, LAST, level.value) * (1 + one.flare);
        one.hair.rush(rush);
        one.hair.mesh.visible = level.value > 1.6;
        if (!gone) continue;
        const left = 1 - (gone[who] ?? 0);
        uniforms.uPower.value *= left;
        one.hair.uniforms.uPower.value *= left;
        uniforms.uOpen.value = 0.85 * left;
        one.flower.group.visible = left > 0.02;
        one.hair.mesh.visible &&= left > 0.02;
      }
    },
    /** Where the flower of `who` is in the world. */
    flower: (who, target) => target.copy(flowers[who].point).applyMatrix4(group.matrixWorld),
    count: awake.length,
  };
}

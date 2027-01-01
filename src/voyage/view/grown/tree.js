// A whole tree-ship: hull, window, roots, boughs, leaves, blossoms and shield, grown to any level.
// My ship, the wrecks and the ships in the memories are all made here.

import * as THREE from 'three';
import { SHARED } from '../materials.js';
import { placeWindow } from '../shapes.js';
import { createFlowers } from './flowers.js';
import { createLeaves } from './leaves.js';
import { growPlan } from './plan.js';
import { ROOT_LENGTH } from './roots.js';
import { createLook, grownMaterial } from './wood.js';

/** Between the levels too. */
export const byLevel = (list, level) => {
  const low = Math.floor(THREE.MathUtils.clamp(level, 0, 3));
  return list[low] + (list[Math.min(3, low + 1)] - list[low]) * (level - low);
};

/** The hollow behind the window: a small dark room with the last of a warm light in it. */
function createHollow() {
  const uniforms = { uGlow: { value: new THREE.Color(0, 0, 0) } };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vAt; varying vec3 vWay; void main() { vAt = position.xy / 0.4; vec4 p = modelViewMatrix * vec4(position, 1.0); vWay = normalize(p.xyz) * mat3(modelViewMatrix); gl_Position = projectionMatrix * p; }',
    fragmentShader: `
      varying vec2 vAt; varying vec3 vWay; uniform vec3 uGlow;
      void main() {
        // Look a little way in: the back wall, lower on one side, where somebody could sit.
        vec2 back = vAt + normalize(vWay).xy / max(0.25, abs(normalize(vWay).z)) * 0.9;
        float wall = smoothstep(1.25, 0.2, length(back));
        float seat = smoothstep(0.1, -0.12, length((back - vec2(0.0, -0.35)) * vec2(1.0, 1.7)) - 0.42);
        vec3 c = uGlow * (0.12 + 0.95 * wall) * (1.0 - 0.72 * seat);
        float rim = smoothstep(0.8, 1.0, length(vAt));
        gl_FragColor = vec4(c * (1.0 - 0.7 * rim) + uGlow * 0.12 * pow(max(0.0, 1.0 - length(vAt - vec2(-0.35, 0.45)) * 1.8), 2.0) + 0.004, 1.0);
      }`,
  }));
  return { mesh, uniforms };
}

/**
 * @param seed the same seed is the same plant @param rich blossoms at the ends of the boughs too
 * @param rgb the color of its blossoms @param wood of its bark @param sap of the light in it
 * @param fine the finer finish of Chapter 2's ships: `{ core, throat, form }`, see wood.js and flowers.js
 * @param bare no blossoms of its own near its nose, see plan.js
 * @param order the number of each blossom, by which they go out
 */
export function createTree({ seed = 77, rich = false, rgb, wood, sap, halo = 1, order = null, side = THREE.FrontSide, fine = null, bare = false }) {
  const plan = growPlan(seed, rich, bare);
  const group = new THREE.Group();
  const look = createLook({ wood, sap, core: fine?.core });
  const level = { roots: { value: 0 }, leaves: { value: 0 }, shield: { value: 0 }, blossoms: { value: 0 } };
  const mesh = (geometry, material) => { const one = new THREE.Mesh(geometry, material); one.frustumCulled = false; group.add(one); return one; };
  const bark = grownMaterial('wood', look, level.leaves, { side });
  const hull = mesh(plan.hull, bark);
  const boughs = mesh(plan.boughs, bark);
  const rootWood = grownMaterial('root', look, level.roots);
  const roots = mesh(plan.roots, rootWood);
  const plateWood = grownMaterial('plate', look, level.shield, { rough: 0.6 });
  const plates = mesh(plan.plates, plateWood);
  const stalks = mesh(plan.stalks, grownMaterial('wood', look, level.blossoms));
  const leaves = createLeaves(plan.leaves, level.leaves);
  const flowers = createFlowers(plan.blossoms, level.blossoms, rgb, { halo, order, fine });
  const hollow = createHollow();
  const window = new THREE.Group();
  window.add(hollow.mesh);
  placeWindow(window);
  group.add(leaves.mesh, flowers.group, window);
  const pose = { spread: 0.4, length: 8, sway: 0, clock: 0, bendX: 0, bendY: 0 };
  return {
    group, plan, look, level, pose, hull, boughs, roots, plates, leaves, flowers, window,
    bark: bark.userData.uniforms, tip: rootWood.userData.uniforms.uTip.value, seam: plateWood.userData.uniforms.uTip.value, hinge: plateWood.userData.uniforms.uOpen,
    hollow: hollow.uniforms.uGlow.value,
    /** One root burned by lightning, black and stiff. @param burned 0 to 1 @param ember how it still glows */
    burn(burned, ember) {
      const u = rootWood.userData.uniforms;
      u.uBurn.value.x = burned;
      u.uEmber.value = ember;
    },
    /** Hand the pose of the roots to the graphics card, and leave out what has not grown. */
    settle() {
      const u = rootWood.userData.uniforms;
      pose.length = byLevel(ROOT_LENGTH, level.roots.value);
      u.uSpread.value = pose.spread;
      u.uLength.value = pose.length;
      u.uSway.value = pose.sway;
      u.uClock.value = pose.clock;
      u.uBend.value.set(pose.bendX, pose.bendY);
      plates.visible = level.shield.value > 0.01;
      stalks.visible = flowers.group.visible = level.blossoms.value > 0.01;
      leaves.mesh.visible = leaves.uniforms.uWither.value < 0.999;
    },
    time: SHARED.uTime,
  };
}

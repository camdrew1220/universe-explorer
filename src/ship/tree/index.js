// The Samara: a living tree-ship grown from a seed. The hull is 15 m of braided
// wood; with its roots it is about 27 m long. An original design, made in code.

import * as THREE from 'three';
import { approach } from '../../flight/handling.js';
import { createBark } from './bark.js';
import { createTreeCockpit } from './cockpit.js';
import { createRandom } from './growth.js';
import {
  createBlossoms, createDew, createLeaves, createRoots, createShield, createStreams, createWood, createWoodMaterial,
} from './parts.js';
import { growRoots, poseRoots, ROOT_STEPS } from './root-motion.js';
import { createSharedUniforms, MAX_SHADES } from './shading.js';
import { createWoodBuilder, crownShade, growCrown, growHull, growHusk, growVines, placeFoliage } from './wood.js';

// Root light: sea green in normal flight, violet above light speed, ember in reverse.
const SAP = { forward: new THREE.Color(0.08, 0.95, 0.62), ftl: new THREE.Color(0.52, 0.3, 1.0), reverse: new THREE.Color(1.0, 0.36, 0.07) };

export const TREE_VIEW = Object.freeze({
  pilotEye: Object.freeze({ x: 0, y: 0.1, z: -6.9 }),
  framing: Object.freeze({ left: 12, up: 6.5, back: 38 }),
});

export function createTreeShip(renderer) {
  const root = new THREE.Group();
  const shared = createSharedUniforms();
  const bark = createBark(renderer);
  const random = createRandom(2026);

  const builder = createWoodBuilder();
  growHull(builder);
  growHusk(builder);
  const vines = growVines(builder, random);
  const twigs = growCrown(builder, random);
  const { leaves, blossoms } = placeFoliage(twigs, vines, random);
  crownShade(leaves).slice(0, MAX_SHADES).forEach(({ center, radii }, i) => {
    shared.uShadeCenter.value[i].fromArray(center);
    shared.uShadeRadii.value[i].fromArray(radii);
  });

  const roots = growRoots();
  const table = new Float32Array(roots.length * (ROOT_STEPS + 1) * 4);
  const tableTexture = new THREE.DataTexture(table, ROOT_STEPS + 1, roots.length, THREE.RGBAFormat, THREE.FloatType);

  const outside = new THREE.Group();
  const shield = createShield(shared);
  outside.add(
    createWood(createWoodMaterial(shared, bark), builder, blossoms),
    createRoots(shared, bark, roots, tableTexture),
    createLeaves(shared, leaves), createBlossoms(shared, blossoms), createDew(shared),
    createStreams(shared, roots, tableTexture), shield,
  );
  const cockpit = createTreeCockpit(shared, bark);
  root.add(outside, cockpit.group);

  const pose = { spread: 0, curl: 0, sway: 0.3, clock: 0, bendX: 0, bendY: 0 };
  const facing = new THREE.Quaternion();
  const toShip = new THREE.Quaternion();
  const lastFacing = new THREE.Quaternion();
  const turned = new THREE.Quaternion();
  let started = false;
  const sap = new THREE.Color();

  return {
    root,
    ...TREE_VIEW,
    /** `power` and `reverse` run from 0 to 1. `eye` is the camera from the ship, in meters, world axes. */
    update({ dt, power, reverse, ftl, inCockpit, light, orientation, eye, reducedMotion }) {
      const u = shared;
      const step = Math.min(dt, 0.1);
      u.uPower.value += (power - u.uPower.value) * approach(dt, power > u.uPower.value ? 0.35 : 0.7);
      u.uReverse.value += (reverse - u.uReverse.value) * approach(dt, 0.45);
      const p = u.uPower.value;
      const back = u.uReverse.value;
      sap.copy(ftl ? SAP.ftl : SAP.forward).lerp(SAP.reverse, reverse);
      u.uSap.value.lerp(sap, approach(dt, 0.4));

      const calm = reducedMotion ? 0.35 : 1;
      u.uTime.value = (u.uTime.value + step) % 3600;
      u.uFlow.value += step * (0.25 + 1.5 * p) * calm;
      u.uBreeze.value += step * (0.8 + 1.6 * p) * calm;
      u.uPulse.value += step * (1.1 + 0.9 * p) * calm;
      u.uGust.value = p;

      facing.set(orientation.x, orientation.y, orientation.z, orientation.w);
      toShip.copy(facing).invert();
      u.uEye.value.set(eye.x, eye.y, eye.z).applyQuaternion(toShip);
      u.uSun.value.copy(light.sunDirection).applyQuaternion(toShip);
      u.uBounce.value.copy(light.bounceDirection).applyQuaternion(toShip);
      u.uBounceColor.value.setRGB(...light.bounceColor);
      u.uSunlit.value = light.sunlit;

      // Roots trail behind a turn, like hair in water.
      turned.copy(lastFacing).invert().multiply(facing);
      const sign = turned.w < 0 ? -2 : 2;
      const rate = started && dt > 0 && dt < 0.5 ? sign / dt : 0;
      const limit = (x) => 2.6 * Math.tanh(x);
      const follow = approach(dt, 0.35);
      pose.bendX += (limit(-turned.y * rate) * calm * (1 - back) - pose.bendX) * follow;
      pose.bendY += (limit(turned.x * rate) * calm * (1 - back) - pose.bendY) * follow;
      lastFacing.copy(facing);
      started = true;

      pose.spread = p;
      pose.curl = back;
      pose.sway = 0.34 * calm;
      pose.clock += step * (0.55 + 1.9 * p) * calm;
      outside.visible = !inCockpit;
      cockpit.group.visible = inCockpit;
      if (!inCockpit) {
        poseRoots(roots, pose, table);
        tableTexture.needsUpdate = true;
      }
    },
  };
}

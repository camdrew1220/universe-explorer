// The Samara: a living tree-ship grown from a seed. The hull is 15 m of braided
// wood; with its roots it is about 27 m long. An original design, made in code.

import * as THREE from 'three';
import { approach } from '../../flight/handling.js';
import { createBark } from './bark.js';
import { EYE } from './cabin.js';
import { createTreeCockpit } from './cockpit.js';
import { createRandom, smooth } from './growth.js';
import {
  createBlossoms, createDew, createLeaves, createRoots, createShield, createStreams, createWood, createWoodMaterial,
} from './parts.js';
import { growRoots, mendPose, poseRoots, ROOT_STEPS } from './root-motion.js';
import { createSharedUniforms, MAX_SHADES } from './shading.js';
import { createWatch } from './watch.js';
import { createWoodBuilder, crownShade, growCrown, growHull, growHusk, growVines, placeFoliage } from './wood.js';

// Root light: sea green in normal flight, violet above light speed, ember in reverse.
const SAP = { forward: new THREE.Color(0.05, 0.95, 0.6), ftl: new THREE.Color(0.46, 0.2, 1.0), reverse: new THREE.Color(1.0, 0.36, 0.07) };

// On The Last Journey everything the ship lights dims, and rises and falls together, as slowly as breath in sleep.
const BLOOM = new THREE.Color(0.95, 0.34, 0.62);
const BREATH_SECONDS = 10;
const DIMMED = Object.freeze({ bloom: [0.14, 0.62], sap: 0.17, starlight: 0.29 });

const FRAMING = Object.freeze({
  chase: Object.freeze({ up: 4.6, back: 50, side: 24.5 }), // low and to the left, clear of the planet ahead and Saturn's rings
  eye: Object.freeze({ x: EYE[0], y: EYE[1], z: EYE[2] }),
  hull: Object.freeze({ radius: 6, halfLength: 13 }),
});

export function createTreeShip(renderer) {
  const root = new THREE.Group();
  root.scale.setScalar(0.001); // built in meters, shown in kilometers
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

  const outside = new THREE.Group();
  const shield = createShield(shared);
  const leafMesh = createLeaves(shared, leaves);
  const wood = createWood(createWoodMaterial(shared, bark), builder, blossoms);
  const rootMesh = createRoots(shared, bark, roots);
  const streams = createStreams(shared, roots);
  outside.add(wood, rootMesh, leafMesh, createBlossoms(shared, blossoms), createDew(shared), streams, shield);
  const watch = createWatch(renderer, wood, rootMesh);
  const cockpit = createTreeCockpit(shared, bark);
  root.add(outside, cockpit.group);

  const pose = { spread: 0, curl: 0, sway: 0.3, clock: 0, bendX: 0, bendY: 0 };
  const facing = new THREE.Quaternion();
  const toShip = new THREE.Quaternion();
  const lastFacing = new THREE.Quaternion();
  const turned = new THREE.Quaternion();
  let started = false;
  let breath = 0;
  const sap = new THREE.Color();

  return {
    root,
    framing: FRAMING,
    /** For the title sequence: where things grow, the parts seen from outside, and the shared uniforms. */
    grown: { leaves, blossoms }, outside, shared,
    leafSizes: leafMesh.geometry.getAttribute('spot'),
    /** Whether the graphics card really drew the roots: `{ seen, lost }`, see watch.js. */
    get rootsReport() { return watch.report; },
    /** See src/ship/index.js for the signals. */
    update({ dt, power, reverse, ftl, inCockpit, light, orientation, eye, reducedMotion, wake, calm: rest = 0 }) {
      const u = shared;
      const step = Math.min(dt, 0.1);
      if (!Number.isFinite(u.uPower.value + u.uReverse.value)) u.uPower.value = u.uReverse.value = 0;
      u.uPower.value += (power - u.uPower.value) * approach(dt, power > u.uPower.value ? 0.35 : 0.7);
      u.uReverse.value += (reverse - u.uReverse.value) * approach(dt, 0.45);
      const p = u.uPower.value;
      const back = u.uReverse.value;
      sap.copy(ftl ? SAP.ftl : SAP.forward).lerp(SAP.reverse, reverse);
      if (wake) sap.multiplyScalar(wake.sap);
      breath = (breath + step / BREATH_SECONDS) % 1;
      // In a little faster than out, and a rest before the next.
      const full = breath < 0.42 ? smooth(0, 0.42, breath) : 1 - smooth(0.42, 0.92, breath);
      const [low, high] = DIMMED.bloom;
      u.uBloom.value.copy(BLOOM).multiplyScalar(1 + (low + (high - low) * full - 1) * rest);
      sap.multiplyScalar(1 + (DIMMED.sap * (0.75 + 0.5 * full) - 1) * rest);
      u.uSap.value.lerp(sap, wake ? 1 : approach(dt, 0.4));
      u.uWake.value = wake?.front ?? 1e3;
      u.uSpark.value = wake?.spark ?? 1;
      u.uStarlight.value = wake?.starlight ?? 1 + (DIMMED.starlight - 1) * rest;

      const calm = reducedMotion ? 0.35 : 1;
      u.uTime.value = (u.uTime.value + step) % 3600;
      u.uFlow.value += step * (0.25 + 1.5 * p) * calm;
      u.uBreeze.value += step * (0.8 + 1.6 * p) * calm;
      u.uPulse.value += step * (1.1 + 0.9 * p) * calm * (1 - 0.7 * rest);
      u.uGust.value = p;

      facing.set(orientation.x, orientation.y, orientation.z, orientation.w);
      toShip.copy(facing).invert();
      u.uEye.value.set(eye.x, eye.y, eye.z).applyQuaternion(toShip);
      u.uSun.value.copy(light.sunDirection).applyQuaternion(toShip);
      u.uBounce.value.copy(light.bounceDirection).applyQuaternion(toShip);
      u.uBounceColor.value.setRGB(...light.bounceColor);
      u.uSunlit.value = light.sunlit;
      u.uSunColor.value.setRGB(...light.sunColor);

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
      u.uInside.value = inCockpit ? 1 : 0;
      outside.visible = !inCockpit;
      cockpit.group.visible = inCockpit;
      if (!inCockpit) {
        poseRoots(roots, mendPose(pose), table);
        rootMesh.userData.pose(table);
        streams.userData.pose(table);
        watch.update(dt);
      }
    },
  };
}

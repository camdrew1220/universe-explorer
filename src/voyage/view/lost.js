// The lost ships: the still wrecks, and the same ships as they were when they were alive.
// Every one faces the dark with its roots spread, and has the same small empty window.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { clamp, createRandom, smooth } from '../rules/math.js';
import { hullPoint } from './shapes.js';
import { lightOf, SHARED } from './materials.js';
import { iceGeometry, iceMaterial } from './places/ice.js';
import { rootAt } from './grown/roots.js';
import { createCrest } from './grown/crest.js';
import { createTrails } from './grown/trails.js';
import { createTree } from './grown/tree.js';

const WOOD = [0.33, 0.2, 0.12];
/** A grown ship with the blossoms at the ends of its boughs too. They go out here and there, not in a row. */
function grown({ seed, blossoms, open, wood = WOOD, shield = 0, halo = 1, fine = null }) {
  const count = 40;
  const own = BLOSSOMS[blossoms];
  // Pure gold turns to lime when it is bright, so those petals lean toward amber.
  const tree = createTree({ seed, rich: true, rgb: own[1] > 0.6 ? lightOf(own) : own, wood, halo, fine, order: (i) => ((i * 0.382) % 1) * count, side: open > 0 ? THREE.DoubleSide : THREE.FrontSide,
    sap: fine?.sap ?? lightOf(BLOSSOMS[blossoms]).map((c, i) => c * 0.75 + [0.25, 0.14, 0.04][i]) });
  if (fine?.leaf) { tree.leaves.uniforms.uYoung.value.setRGB(...fine.leaf[0]); tree.leaves.uniforms.uOld.value.setRGB(...fine.leaf[1]); }
  Object.assign(tree.level.roots, { value: 3 });
  Object.assign(tree.level.leaves, { value: 3 });
  Object.assign(tree.level.blossoms, { value: 3 });
  Object.assign(tree.level.shield, { value: shield });
  tree.look.uLining.value.setRGB(0.05, 0.035, 0.03);
  return { tree, count };
}

/** @param tint its dead wood @param open share of the hull that has fallen away @param frost 0 to 1, ice over all of it @param shield how many rings of scales it has */
export function createLostShip({ size, blossoms, tint = WOOD, rim = [0.1, 0.09, 0.09], open = 0.1, seed = 9, frost = 0, shield = 0 }) {
  const { tree, count } = grown({ seed, blossoms, open, wood: tint, shield });
  const { group, look, flowers, pose } = tree;
  group.scale.setScalar(size);
  group.rotation.y = Math.PI; // toward the dark
  look.uWither.value = 1;
  look.uBroken.value = open;
  look.uFrost.value = frost;
  look.uFill.value = 0;
  look.uPower.value = 0;
  look.uRim.value.setRGB(...rim);
  tree.leaves.uniforms.uWither.value = 1;
  tree.hinge.value = 0;
  pose.spread = 1;
  tree.settle();
  const petals = flowers.uniforms;
  petals.uFrost.value = frost;
  petals.uWither.value = 1;
  petals.uAmbient.value.setRGB(0.12, 0.13, 0.17);
  const rgb = BLOSSOMS[blossoms];
  return {
    group, tree, wood: tree.hull.material,
    /** @param light 0 to 1: how much of what it was given still shows @param lit 0 to 1: the share of its blossoms already lit */
    glow(light, lit = 0) {
      const time = SHARED.uTime.value;
      const some = Math.max(lit, smooth(0, 0.35, light));
      petals.uLit.value = some * (count + 1);
      petals.uPower.value = Math.max(0.9 * light, lit > 0 ? 0.7 : 0) * (0.9 + 0.1 * Math.sin(time * 0.9));
      petals.uOpen.value = 0.12 + 0.7 * Math.max(light, 0.8 * lit);
      tree.hollow.setRGB(rgb[0], rgb[1], rgb[2]).multiplyScalar(0.01 + 0.5 * light);
      look.uFill.value = clamp(light * 1.1);
      look.uPower.value = 0.9 * light;
      look.uLift.value.setRGB(rgb[0], rgb[1], rgb[2]).multiplyScalar(0.03 * light);
    },
  };
}

/** The ice around the wreck in the rings: a berg about its roots, and crystals over its wood. `grow` 0 to 1. */
export function createRingIce() {
  const group = new THREE.Group();
  const ice = iceMaterial({ scale: 0.05 });
  const random = createRandom(61);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const berg = Array.from({ length: 11 }, (_, k) => {
    const rock = new THREE.Mesh(iceGeometry(k + 80, 4, 11), ice);
    const a = random() * 6.28;
    const r = 24 + 40 * random();
    rock.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.75 - 8, -52 - 34 * random());
    group.add(rock);
    return { rock, full: 15 + 17 * random(), at: 0.55 * random() };
  });
  // The crystals creep forward from the roots to the nose.
  const COUNT = 150;
  const crystals = new THREE.InstancedMesh(iceGeometry(5, 1, 7), iceMaterial({ scale: 0.24, clear: 0.6 }), COUNT);
  crystals.frustumCulled = false;
  const spots = Array.from({ length: COUNT }, (_, k) => {
    const z = 3.2 - 7.2 * (k / COUNT);
    const p = hullPoint(z, random() * 6.28, 0.02).multiplyScalar(9);
    return { p: new THREE.Vector3(-p.x, p.y, -p.z), full: 1.2 + 2.6 * random() ** 2, long: 1 + 1.4 * random(), at: 0.15 + 0.72 * (k / COUNT) };
  });
  group.add(crystals);
  let last = -1;
  const grow = (k) => {
    if (k === last) return;
    last = k;
    for (const { rock, full, at } of berg) {
      const s = smooth(at, at + 0.45, k);
      rock.visible = s > 0.001;
      rock.scale.setScalar(Math.max(0.001, full * s));
    }
    spots.forEach(({ p, full, long, at }, i) => {
      const s = Math.max(1e-4, full * smooth(at, at + 0.13, k));
      turn.setFromEuler(new THREE.Euler(i * 1.7, i * 2.3, i));
      crystals.setMatrixAt(i, matrix.compose(p, turn, size.set(s, s * long, s)));
    });
    crystals.instanceMatrix.needsUpdate = true;
  };
  grow(1);
  return { group, grow };
}

const FACE = new THREE.Vector3();
/**
 * A grown ship, alive: the same plant as the wreck with this seed, but with warm wood, running sap,
 * leaves and a crown of open blossoms. `pose` takes what rules/echoes.js gives.
 * @param fine how the ships of Chapter 2 are finished: `{ core, throat, form, sap?, leaf? }` (grown/tree.js, two/view/cast.js)
 * @param crest does it wear the crest of The Last to Leave?
 * @param open share of its hull that will be gone when it is a wreck @param wood the color of its bark @param glare how strongly its light shows
 */
export function createLivingShip({ size, blossoms, seed = 9, open = 0, wood = WOOD, glare = 1, shield = 0, halo = 0.45, crest = false, fine = null }) {
  const { tree, count } = grown({ seed, blossoms, open, wood, shield, halo, fine });
  const { group, look, flowers, leaves, pose } = tree;
  const rgb = lightOf(BLOSSOMS[blossoms]);
  const antlers = crest ? createCrest(look, rgb, fine) : null;
  if (antlers) group.add(antlers.group);
  group.scale.setScalar(size);
  group.rotation.order = 'YXZ';
  const petals = flowers.uniforms;
  // Light that its roots leave behind when it flies. Kept beside it, in the place of the scene.
  const RIBBONS = 9;
  const trails = createTrails({ count: RIBBONS, points: 44, every: 0.034, wide: 0.055 * size, rgb: rgb.map((c, i) => 0.6 * c + [0.4, 0.26, 0.12][i]), late: rgb.map((c) => c * c * 0.8) });
  const tips = Array.from({ length: RIBBONS }, () => ({ p: new THREE.Vector3(), light: 0 }));
  const last = new THREE.Vector3();
  let lastTime = 0;
  let speed = 0;
  const clock = { leaves: 0, roots: 0 }; // each runs at its own speed, and never leaps when that changes
  return {
    group, trails: trails.mesh, look, tree, crest: antlers, petals, leaves,
    /** How fast it flies, 0 to 1. */
    get rush() { return smooth(0.3, 6, speed); },
    /** @param cut it was not here a moment ago. In the pose, `leaves` is the share of its leaves that it still has. */
    pose({ x = 0, y = 0, z = 0, turn = 0, lean = 0, spread, lit, open: opened, light, frost = 0, burn = 0, ember = 0, crest: worn = light, bank = lean / 2, leaves: left = 1 }, cut = false) {
      const time = SHARED.uTime.value;
      const dt = clamp(time - lastTime, 0, 0.2);
      group.position.set(x, y, z);
      const leaps = last.distanceTo(group.position) > 40 * size * Math.max(dt, 0.004); // the picture was cut, and it is somewhere else
      if (cut || leaps || time - lastTime > 0.3) { last.copy(group.position); trails.cut(); }
      lastTime = time;
      if (dt > 0) speed += (last.distanceTo(group.position) / dt / size - speed) * clamp(dt * 4);
      last.copy(group.position);
      const rush = smooth(0.3, 6, speed);
      clock.leaves += dt * (0.8 + rush);
      clock.roots += dt * (0.7 + 1.2 * rush);
      group.rotation.set((lean * Math.PI) / 180, Math.PI + (turn * Math.PI) / 180, (bank * Math.PI) / 180);
      const wither = clamp(1 - light * 1.6);
      look.uWither.value = wither;
      look.uBroken.value = open * smooth(0.5, 1, wither);
      look.uFrost.value = frost;
      look.uFill.value = clamp(light * 1.05);
      look.uRun.value += dt * clamp(light - 1) * 0.8;
      look.uPower.value = (0.25 + 0.6 * Math.min(1.8, light)) * glare * smooth(0, 0.15, light);
      look.uLift.value.setRGB(...rgb).multiplyScalar(0.035 * light * glare);
      look.uRim.value.setRGB(0.2 + 0.3 * rgb[0] * light, 0.28 + 0.2 * rgb[1] * light - 0.1 * light, 0.4 - 0.25 * Math.min(1, light)).multiplyScalar(0.8 * glare);
      if (fine) { // most of its light stands in its wood and flowers, and the rest of it may be dark
        look.uLift.value.multiplyScalar(0.45);
        look.uRim.value.setRGB(...rgb).multiplyScalar(0.12 + 0.5 * Math.min(1.6, light)).addScalar(0.06);
      }
      tree.hollow.setRGB(1, 0.62, 0.26).multiplyScalar(0.01 + 0.7 * light * glare);
      petals.uLit.value = lit * (count + 1);
      petals.uPower.value = (0.5 + 0.22 * light) * glare * (fine ? 0.8 : 1);
      petals.uOpen.value = 0.08 + 0.92 * opened;
      petals.uFlare.value = 0.5 * clamp(light - 1);
      petals.uFrost.value = frost;
      petals.uWither.value = wither;
      petals.uAmbient.value.setRGB(0.12, 0.13, 0.17);
      leaves.uniforms.uWither.value = Math.max(wither, 1 - left);
      leaves.uniforms.uClock.value = clock.leaves;
      leaves.uniforms.uGust.value = 0.15 + 0.7 * rush;
      leaves.uniforms.uGlow.value.setRGB(0.55, 0.5, 0.4).multiplyScalar(light);
      leaves.uniforms.uVein.value.setRGB(...rgb).multiplyScalar(0.12 * light);
      tree.hinge.value = 1 - smooth(0.6, 1, spread);
      Object.assign(pose, { spread, clock: clock.roots, sway: (0.15 + 0.3 * rush) * (1 - wither) });
      const push = 0.9 * rush * Math.min(1, light) + 0.12 * light;
      tree.tip.setRGB(...rgb).multiplyScalar(push);
      tree.burn(burn, ember);
      antlers?.glow(worn);
      tree.settle();
      group.updateMatrix();
      tips.forEach((tip, i) => { rootAt(tree.plan.rootSet[i], 1, pose, tip.p).applyMatrix4(group.matrix); tip.light = 0.9 * rush * Math.min(1.5, light) * glare; });
      trails.update(tips, dt);
    },
    /** Which way it looks, in its scene. */
    ahead: () => FACE.set(0, 0, -1).applyQuaternion(group.quaternion),
  };
}

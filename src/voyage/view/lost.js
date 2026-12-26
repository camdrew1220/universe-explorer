// The lost ships: the still wrecks, and the same ships as they were when they were alive.
// Every one faces the dark with its roots spread, and has the same small empty window.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { clamp, createRandom, smooth } from '../rules/math.js';
import { flowerGeometry, growRootSet, hullGeometry, hullPoint, leafGeometry, merge, placeWindow, rockGeometry, rootPoint, tubeGeometry, veinGeometry, windowGeometry } from './shapes.js';
import { petalMaterial, SHARED, solid } from './materials.js';

const ROOTS = 13;
const LENGTH = 8.2;

function rootTubes(spread, seed) {
  return growRootSet(ROOTS, seed).map((root) => tubeGeometry(
    Array.from({ length: 16 }, (_, i) => rootPoint(root, i / 15, { spread, length: LENGTH })),
    (t) => root.thick * (0.2 * (1 - t) ** 0.8 + 0.02), 6));
}

/** @param tint its dead wood @param open share of the hull that has fallen away */
export function createLostShip({ size, blossoms, tint, rim = [0.1, 0.09, 0.09], open = 0.1, seed = 9 }) {
  const group = new THREE.Group();
  const wood = solid({ tint, rough: 0.9, rim, side: THREE.DoubleSide });
  const hull = new THREE.Mesh(hullGeometry({ open }), wood);
  const roots = new THREE.Mesh(merge(rootTubes(1, seed)), wood);
  const pane = windowGeometry();
  const window = new THREE.Group();
  const glass = new THREE.Mesh(pane.glass, new THREE.MeshBasicMaterial({ color: 0x000000 }));
  window.add(new THREE.Mesh(pane.frame, wood), glass);
  placeWindow(window);
  const count = 9;
  const flowers = new THREE.InstancedMesh(flowerGeometry({ layers: 2 }), petalMaterial(), count);
  flowers.frustumCulled = false;
  const bloom = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  flowers.geometry.setAttribute('bloom', bloom);
  const matrix = new THREE.Matrix4();
  const out = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const z = -1.6 + 4 * ((i * 0.618 + 0.2) % 1);
    const foot = hullPoint(z, Math.PI / 2 + (((i * 0.381) % 1) - 0.5) * 2.6 - z * 0.42, 0.04);
    out.set(foot.x, foot.y, 0.2).normalize();
    flowers.setMatrixAt(i, matrix.compose(foot, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out), new THREE.Vector3().setScalar(0.5)));
  }
  group.add(hull, roots, window, flowers);
  group.scale.setScalar(size);
  group.rotation.y = Math.PI; // toward the dark
  const rgb = BLOSSOMS[blossoms];
  return {
    group,
    wood,
    /** @param light 0 to 1: how much of what it was given still shows @param lit 0 to 1: the share of its blossoms already lit */
    glow(light, lit = 0) {
      for (let i = 0; i < count; i++) {
        const kept = clamp(lit * count - i);
        const k = 0.025 + Math.max(light, 0.8 * kept) * (0.9 + 0.2 * Math.sin(SHARED.uTime.value * 0.9 + i));
        bloom.setXYZW(i, rgb[0] * k, rgb[1] * k, rgb[2] * k, 0.1 + 0.8 * Math.max(light, kept));
      }
      bloom.needsUpdate = true;
      glass.material.color.setRGB(rgb[0], rgb[1], rgb[2]).multiplyScalar(0.02 + 0.5 * light);
      wood.userData.uniforms.uLift.value.setRGB(rgb[0], rgb[1], rgb[2]).multiplyScalar(0.035 * light);
    },
  };
}

/** The ice around the wreck in the rings: a berg about its roots, and crystals over its wood. `grow` 0 to 1. */
export function createRingIce() {
  const group = new THREE.Group();
  const ice = solid({ tint: [0.52, 0.66, 0.82], rough: 0.2, rim: [0.18, 0.28, 0.42], flat: true });
  const random = createRandom(61);
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const berg = Array.from({ length: 11 }, (_, k) => {
    const rock = new THREE.Mesh(rockGeometry(k + 80, 1, 0.55), ice);
    const a = random() * 6.28;
    const r = 24 + 40 * random();
    rock.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.75 - 8, -52 - 34 * random());
    group.add(rock);
    return { rock, full: 15 + 17 * random(), at: 0.55 * random() };
  });
  // The crystals creep forward from the roots to the nose.
  const COUNT = 150;
  const crystals = new THREE.InstancedMesh(rockGeometry(5, 0, 0.6), ice, COUNT);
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

/**
 * A grown ship, alive: the same roots, hull and window as the wreck with this seed, but with warm
 * wood, running sap, leaves and a crown of open blossoms. `pose` takes what rules/echoes.js gives.
 * @param wood the color of its bark @param glare how strongly its light shows
 */
export function createLivingShip({ size, blossoms, seed = 9, open = 0, wood = [0.36, 0.22, 0.13], count = 26, glare = 1 }) {
  const group = new THREE.Group();
  const rgb = BLOSSOMS[blossoms];
  const bark = solid({ tint: wood, rough: 0.8, rim: rgb.map((c) => 0.25 + 0.5 * c), side: THREE.DoubleSide });
  const hull = new THREE.Mesh(hullGeometry({ open }), bark);
  // One shape for trailing roots and one for open ones; the graphics card goes between them.
  const trailing = merge(rootTubes(0.06, seed));
  const half = merge(rootTubes(0.5, seed));
  const wide = merge(rootTubes(1, seed));
  trailing.morphAttributes.position = [half.attributes.position, wide.attributes.position];
  trailing.morphAttributes.normal = [half.attributes.normal, wide.attributes.normal];
  const roots = new THREE.Mesh(trailing, bark);
  roots.frustumCulled = false;
  const sap = new THREE.MeshBasicMaterial();
  const veins = new THREE.Mesh(veinGeometry(), sap);
  const pane = windowGeometry();
  const window = new THREE.Group();
  const glass = new THREE.Mesh(pane.glass, new THREE.MeshBasicMaterial());
  window.add(new THREE.Mesh(pane.frame, bark), glass);
  placeWindow(window);

  const flowers = new THREE.InstancedMesh(flowerGeometry({ layers: 2 }), petalMaterial(), count);
  flowers.frustumCulled = false;
  const bloom = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  flowers.geometry.setAttribute('bloom', bloom);
  const FORWARD = new THREE.Vector3(0, 0, 1);
  const UP = new THREE.Vector3(0, 1, 0);
  const spots = Array.from({ length: count }, (_, i) => {
    const z = -1.6 + 4 * ((i * 0.618 + 0.2) % 1);
    const foot = hullPoint(z, Math.PI / 2 + (((i * 0.381) % 1) - 0.5) * (i < 9 ? 2.6 : 3.6) - z * 0.42, 0.04);
    return { foot, turn: new THREE.Quaternion().setFromUnitVectors(FORWARD, new THREE.Vector3(foot.x, foot.y, 0.2).normalize()), order: (i * 0.382) % 1, i };
  });
  const random = createRandom(seed + 7);
  const LEAVES = 44;
  const green = solid({ tint: [0.16, 0.34, 0.1], rough: 0.6, side: THREE.DoubleSide });
  const leaves = new THREE.InstancedMesh(leafGeometry(), green, LEAVES);
  leaves.frustumCulled = false;
  const leafSpots = Array.from({ length: LEAVES }, () => {
    const z = -2 + 4.8 * random();
    const foot = hullPoint(z, Math.PI / 2 + (random() - 0.5) * 4 - z * 0.42, 0.02);
    return { foot, turn: new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(foot.x, foot.y, 0.9 + random()).normalize()), size: 0.5 + 0.5 * random() };
  });
  group.add(hull, roots, veins, window, flowers, leaves);
  group.scale.setScalar(size);
  group.rotation.order = 'YXZ';
  const matrix = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const alive = new THREE.Color(...wood);
  const DEAD = new THREE.Color(0.17, 0.15, 0.15);
  return {
    group, bark, sap,
    pose({ x = 0, y = 0, z = 0, turn = 0, lean = 0, spread, lit, open: opened, light, frost = 0 }) {
      const time = SHARED.uTime.value;
      group.position.set(x, y, z);
      group.rotation.set((lean * Math.PI) / 180, Math.PI + (turn * Math.PI) / 180, (lean * Math.PI) / 360);
      roots.morphTargetInfluences[0] = spread < 0.5 ? spread * 2 : 2 - spread * 2;
      roots.morphTargetInfluences[1] = Math.max(0, spread * 2 - 1);
      const wither = clamp(1 - light * 1.6);
      bark.color.lerpColors(alive, DEAD, wither);
      bark.userData.uniforms.uLift.value.setRGB(...rgb).multiplyScalar(0.05 * light * glare);
      bark.userData.uniforms.uRim.value.setRGB(0.2 + 0.3 * rgb[0] * light, 0.28 + 0.2 * rgb[1] * light - 0.1 * light, 0.4 - 0.25 * Math.min(1, light)).multiplyScalar(glare);
      const flow = light * (0.85 + 0.15 * Math.sin(time * 2.2));
      sap.color.setRGB(...rgb).multiplyScalar(0.02 + 1.7 * flow * glare);
      glass.material.color.setRGB(1, 0.78, 0.46).multiplyScalar(0.01 + 0.9 * light * glare);
      spots.forEach(({ foot, turn: way, order, i }, k) => {
        const on = clamp((lit * 1.15 - order) / 0.15); // they go out one after another
        const full = (i < 9 ? 0.5 : 0.001) + (i < 9 ? 0.32 : 0.78) * (0.25 + 0.75 * opened) * (1 - clamp((frost - 0.3) * 2)) * (i < 9 ? 1 : 1 - 0.9 * wither);
        flowers.setMatrixAt(k, matrix.compose(foot, way, scale.setScalar(full)));
        const power = 0.025 + on * (0.5 + 0.3 * light) * (0.9 + 0.1 * Math.sin(time * 1.4 + i)) * glare;
        bloom.setXYZW(k, rgb[0] * power, rgb[1] * power, rgb[2] * power, 0.1 + 0.85 * opened);
      });
      flowers.instanceMatrix.needsUpdate = true;
      bloom.needsUpdate = true;
      leafSpots.forEach(({ foot, turn: way, size: large }, k) => leaves.setMatrixAt(k, matrix.compose(foot, way, scale.setScalar(Math.max(1e-4, large * (1 - wither))))));
      leaves.instanceMatrix.needsUpdate = true;
      green.userData.uniforms.uLift.value.setRGB(0.05, 0.1, 0.02).multiplyScalar(light);
    },
  };
}

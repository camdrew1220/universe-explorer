// My ship: everything that shows how much light it has and what has grown.
//
// Light: sap stands in the veins like water in a glass, blossoms go out one after another,
// leaves lose their color and fold. Growth: `shown` follows the real levels slowly, so roots
// lengthen, leaves unfold and plates close while you watch.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { clamp, createRandom, smooth, toward } from '../rules/math.js';
import { capacityOf } from '../rules/growth.js';
import {
  flowerGeometry, growRootSet, hullGeometry, hullPoint, leafGeometry, placeWindow, rootPoint, veinGeometry, windowGeometry,
} from './shapes.js';
import { color, petalMaterial, SHARED, solid } from './materials.js';

const ROOTS = [3, 7, 10, 13];
const ROOT_LENGTH = [1.9, 5.2, 6.7, 8.2];
const LEAVES = [2, 18, 32, 48];
const FLOWERS = [0, 5, 9, 14];
const STEPS = 13;
const SIDES = 5;
/** A list by level, read between levels too. */
const at = (list, level) => {
  const low = Math.floor(clamp(level, 0, 3));
  const high = Math.min(3, low + 1);
  return list[low] + (list[high] - list[low]) * (level - low);
};

export function createShipView() {
  const root = new THREE.Group();
  const body = new THREE.Group(); // breathes and shivers inside `root`
  root.add(body);

  const bark = solid({ tint: [0.36, 0.23, 0.15], rough: 0.8, rim: [0.3, 0.2, 0.1] });
  const hull = new THREE.Mesh(hullGeometry(), bark);
  const veins = new THREE.Mesh(veinGeometry(), new THREE.ShaderMaterial({
    uniforms: { uFill: { value: 1 }, uTime: SHARED.uTime, uPower: { value: 1 }, uColor: { value: new THREE.Color(1, 0.58, 0.18) }, uFlow: { value: 0 } },
    vertexShader: 'attribute float along; varying float vAlong; void main() { vAlong = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uFill, uTime, uPower, uFlow; uniform vec3 uColor;
      varying float vAlong;
      void main() {
        // Bright up to where the light stands, with slow beats running toward the nose.
        float lit = smoothstep(uFill + 0.03, uFill - 0.05, vAlong);
        float beat = 0.72 + 0.28 * sin(vAlong * 11.0 - uTime * (1.5 + 5.0 * uFlow));
        float top = exp(-pow((vAlong - uFill) * 16.0, 2.0)) * step(0.01, uFill);
        gl_FragColor = vec4(uColor * uPower * (lit * beat * 2.1 + top * 1.6) + vec3(0.025, 0.014, 0.009), 1.0);
      }`,
  }));
  const pane = windowGeometry();
  const window = new THREE.Group();
  const glass = new THREE.Mesh(pane.glass, new THREE.MeshBasicMaterial({ color: 0x000000 }));
  window.add(new THREE.Mesh(pane.frame, bark), glass);
  placeWindow(window);
  body.add(hull, veins, window);

  // Roots -------------------------------------------------------------------------
  const roots = growRootSet(ROOTS[3]);
  const rootGeometry = new THREE.BufferGeometry();
  const count = roots.length * STEPS * (SIDES + 1);
  const rootPosition = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const rootNormal = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const rootAlong = new Float32Array(count);
  const rootIndex = [];
  roots.forEach((_, r) => {
    for (let i = 0; i < STEPS; i++) {
      for (let j = 0; j <= SIDES; j++) {
        const v = (r * STEPS + i) * (SIDES + 1) + j;
        rootAlong[v] = i / (STEPS - 1);
        if (i < STEPS - 1 && j < SIDES) rootIndex.push(v, v + 1, v + SIDES + 1, v + 1, v + SIDES + 2, v + SIDES + 1);
      }
    }
  });
  rootGeometry.setAttribute('position', rootPosition);
  rootGeometry.setAttribute('normal', rootNormal);
  rootGeometry.setAttribute('along', new THREE.BufferAttribute(rootAlong, 1));
  rootGeometry.setIndex(rootIndex);
  const rootLight = { uTip: { value: new THREE.Color() }, uTime: SHARED.uTime };
  const rootBark = solid({ tint: [0.32, 0.2, 0.13], rim: [0.36, 0.21, 0.1] });
  const withRim = rootBark.onBeforeCompile;
  rootBark.onBeforeCompile = (shader) => {
    withRim(shader);
    Object.assign(shader.uniforms, rootLight);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float along; varying float vAlong;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAlong = along;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlong; uniform vec3 uTip; uniform float uTime;')
      .replace('totalEmissiveRadiance += uRim', 'totalEmissiveRadiance += uTip * (pow(vAlong, 2.2) * 1.5 + 0.35 * smoothstep(0.75, 1.0, sin(vAlong * 9.0 - uTime * 7.0)) * vAlong);\n totalEmissiveRadiance += uRim');
  };
  const rootMesh = new THREE.Mesh(rootGeometry, rootBark);
  rootMesh.frustumCulled = false;
  body.add(rootMesh);
  const pose = { spread: 0.4, bendX: 0, bendY: 0, bendSpeedX: 0, bendSpeedY: 0, sway: 0.3, clock: 0 };
  const spine = Array.from({ length: STEPS }, () => new THREE.Vector3());

  function poseRoots(level) {
    const length = at(ROOT_LENGTH, level);
    const have = at(ROOTS, level);
    const ahead = new THREE.Vector3();
    const side = new THREE.Vector3();
    const over = new THREE.Vector3();
    roots.forEach((one, r) => {
      const grown = clamp(have - r);
      for (let i = 0; i < STEPS; i++) rootPoint(one, (i / (STEPS - 1)) * grown, { ...pose, length, time: pose.clock }, spine[i]);
      for (let i = 0; i < STEPS; i++) {
        const t = i / (STEPS - 1);
        ahead.copy(spine[Math.min(i + 1, STEPS - 1)]).sub(spine[Math.max(i - 1, 0)]);
        if (ahead.lengthSq() < 1e-8) ahead.set(0, 0, 1);
        ahead.normalize();
        side.set(0, 1, 0).cross(ahead).normalize();
        over.crossVectors(ahead, side);
        const thick = grown * one.thick * (0.17 * (1 - t) ** 0.8 + 0.016) * (0.8 + 0.12 * level);
        for (let j = 0; j <= SIDES; j++) {
          const a = (j / SIDES) * Math.PI * 2;
          const c = Math.cos(a);
          const s = Math.sin(a);
          const nx = side.x * c + over.x * s;
          const ny = side.y * c + over.y * s;
          const nz = side.z * c + over.z * s;
          const v = (r * STEPS + i) * (SIDES + 1) + j;
          rootPosition.setXYZ(v, spine[i].x + nx * thick, spine[i].y + ny * thick, spine[i].z + nz * thick);
          rootNormal.setXYZ(v, nx, ny, nz);
        }
      }
    });
    rootPosition.needsUpdate = rootNormal.needsUpdate = true;
  }

  // Leaves and blossoms ---------------------------------------------------------------
  const random = createRandom(77);
  const leafMaterial = solid({ tint: [0.16, 0.34, 0.1], rough: 0.55, rim: [0.06, 0.12, 0.03], side: THREE.DoubleSide });
  const leaves = new THREE.InstancedMesh(leafGeometry(), leafMaterial, LEAVES[3]);
  leaves.frustumCulled = false;
  const leafSpots = Array.from({ length: LEAVES[3] }, (_, i) => {
    // The first pair sits high behind the window. The rest fill the crown.
    const z = i < 2 ? -0.9 : -2.9 + 5 * ((i * 0.618) % 1);
    const angle = i < 2 ? Math.PI / 2 + (i ? 0.5 : -0.5) - z * 0.42 : Math.PI / 2 + (random() - 0.5) * 2.7 - z * 0.42;
    const foot = hullPoint(z, angle, -0.02);
    const out = new THREE.Vector3(foot.x, foot.y, 0).normalize();
    return { foot, out, size: i < 2 ? 0.95 : 0.75 + 0.6 * random(), phase: random() * 6.28, lean: 0.55 + 0.5 * random() };
  });
  const flowers = new THREE.InstancedMesh(flowerGeometry({ layers: 2 }), petalMaterial(), FLOWERS[3]);
  flowers.frustumCulled = false;
  const bloom = new THREE.InstancedBufferAttribute(new Float32Array(FLOWERS[3] * 4), 4).setUsage(THREE.DynamicDrawUsage);
  flowers.geometry.setAttribute('bloom', bloom);
  const flowerSpots = Array.from({ length: FLOWERS[3] }, (_, i) => {
    const z = -1.5 + 4 * ((i * 0.618 + 0.35) % 1);
    const angle = Math.PI / 2 + (((i * 0.381) % 1) - 0.5) * 2.5 - z * 0.42;
    const foot = hullPoint(z, angle, 0.34);
    return { foot, out: new THREE.Vector3(foot.x, foot.y, 0.25).normalize(), size: 0.5 + 0.22 * random() };
  });
  body.add(leaves, flowers);

  // Shield: five plates that close around the front, and a skin of light when it is needed.
  const plates = new THREE.Group();
  const plateMaterial = solid({ tint: [0.36, 0.27, 0.2], rough: 0.5, rim: [0.35, 0.28, 0.5], side: THREE.DoubleSide });
  const plateShape = new THREE.SphereGeometry(1, 10, 10, -0.5, 1, 0.12, 1.25);
  for (let i = 0; i < 5; i++) {
    const hinge = new THREE.Group();
    hinge.rotation.z = (i / 5) * Math.PI * 2 + 0.3;
    const plate = new THREE.Mesh(plateShape, plateMaterial);
    plate.rotation.set(Math.PI / 2, Math.PI, 0);
    plate.scale.set(1.62, 3.2, 1.62);
    hinge.add(plate);
    plates.add(hinge);
  }
  const skin = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPower: { value: 0 }, uHeat: { value: 0 }, uTime: SHARED.uTime },
    vertexShader: 'varying vec3 vN, vV, vP; void main() { vP = position; vec4 at = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-at.xyz); gl_Position = projectionMatrix * at; }',
    fragmentShader: `
      uniform float uPower, uHeat, uTime; varying vec3 vN, vV, vP;
      void main() {
        float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
        float ripple = 0.75 + 0.25 * sin(vP.z * 14.0 - uTime * 9.0 + 3.0 * sin(vP.x * 5.0 + uTime));
        vec3 c = mix(vec3(0.5, 0.36, 1.0), vec3(1.0, 0.34, 0.12), uHeat);
        gl_FragColor = vec4(c * edge * ripple * uPower, 1.0);
      }`,
  }));
  skin.scale.set(2.7, 2.6, 5.4);
  body.add(plates, skin);

  // Following the rules ----------------------------------------------------------------
  const shown = { roots: 0, leaves: 0, shield: 0, blossoms: 0, size: T.growth.size[0], light: 0, flow: 0, bloom: 0, bloomed: 0, folded: 0, chosen: { roots: 0, leaves: 0, shield: 0, blossoms: 0 } };
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const tilt = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const OUT = new THREE.Vector3(0, 0, 1);
  const direction = new THREE.Vector3();
  let started = false;

  return {
    root,
    shown,
    /** @param quiet 0 to 1, how much of a long rest has gone by @param chosen the part picked at a shelter @param full there is no more room for light */
    update({ state, dt, reducedMotion, size, chosen = null, full = false }) {
      const { ship, grown } = state;
      const slow = toward(dt, 0.75);
      for (const part of ['roots', 'leaves', 'shield', 'blossoms']) {
        shown[part] += (grown[part] - shown[part]) * (started ? slow : 1);
        shown.chosen[part] += ((chosen === part ? 1 : 0) - shown.chosen[part]) * toward(dt, 6);
      }
      shown.size += (size - shown.size) * (started ? toward(dt, 0.6) : 1);
      const fraction = state.light / capacityOf(state);
      shown.light += (fraction - shown.light) * (started ? toward(dt, 5) : 1);
      shown.flow += ((state.give.on ? state.give.flow : 0) - shown.flow) * toward(dt, 7);
      if (full) shown.bloom = 1;
      shown.bloom = Math.max(0, shown.bloom - dt / T.halo.bloom);
      started = true;
      const bloomed = shown.bloomed = Math.sin(Math.PI * Math.sqrt(1 - shown.bloom)); // rises quickly, falls slowly
      const light = shown.light;
      const vigor = smooth(0, T.light.low * 1.2, light); // 1 when well, 0 when almost out
      const time = SHARED.uTime.value;
      // A weak ship flickers, as an ember does.
      const flicker = 1 - (1 - vigor) * 0.4 * (0.5 + 0.5 * Math.sin(time * 5.3) * Math.sin(time * 3.1 + 1));
      const calmer = reducedMotion ? 0.35 : 1;

      root.position.set(ship.position.x, ship.position.y, ship.position.z);
      root.rotation.set(ship.pitch, ship.yaw, ship.roll, 'YXZ');
      root.scale.setScalar(shown.size);
      const breath = Math.sin(time * 1.25);
      const plump = 0.86 + 0.14 * smooth(T.growth.size[0], 1, shown.size);
      body.scale.set(plump * (1 + 0.012 * breath + 0.05 * shown.flow), plump * (1 + 0.012 * breath + 0.05 * shown.flow), 1);
      body.position.y = reducedMotion ? 0 : 0.1 * Math.sin(time * 0.8);

      veins.material.uniforms.uFill.value = light;
      veins.material.uniforms.uPower.value = (0.55 + 1.05 * vigor + 1.5 * shown.flow + 4 * bloomed) * flicker;
      veins.material.uniforms.uFlow.value = shown.flow;
      const inside = 0.05 + 0.42 * vigor * flicker;
      glass.material.color.setRGB(inside, inside * 0.6, inside * 0.25);
      bark.userData.uniforms.uRim.value.setRGB(0.6, 0.34, 0.14).multiplyScalar(0.2 + 0.8 * vigor + shown.flow);

      // Roots trail behind a turn and swing past it a little.
      const wanted = { x: -ship.yawRate * 0.34, y: ship.pitchRate * 0.34 };
      const spring = Math.min(dt, 0.05);
      pose.bendSpeedX += ((wanted.x - pose.bendX) * 46 - pose.bendSpeedX * 7.5) * spring;
      pose.bendSpeedY += ((wanted.y - pose.bendY) * 46 - pose.bendSpeedY * 7.5) * spring;
      pose.bendX += pose.bendSpeedX * spring;
      pose.bendY += pose.bendSpeedY * spring;
      const burst = clamp(ship.burst * 3);
      const asleep = state.phase === 'dormant' ? 1 - vigor : 0;
      const resting = state.rest.at ? 0.72 : 0.42;
      const spread = asleep ? 0.1 : resting * (1 - 0.86 * ship.thrust) + 0.05 + 0.35 * shown.flow + (state.rest.at ? 0.15 : 0.5) * ship.brake;
      pose.spread += ((burst ? 0 : spread) - pose.spread) * toward(dt, burst ? 9 : 2.6 + 4 * ship.brake);
      pose.sway += ((0.22 + 0.2 * ship.thrust + 0.25 * burst) * (0.35 + 0.65 * vigor) * calmer - pose.sway) * toward(dt, 3);
      pose.clock += dt * (0.7 + 2.4 * ship.thrust + 5 * burst) * calmer;
      poseRoots(shown.roots);
      const push = (ship.thrust * 1.1 + burst * 3.4 + 0.12) * (0.25 + 0.75 * vigor) * flicker + 1.8 * shown.chosen.roots;
      rootLight.uTip.value.setRGB(1 * push, 0.62 * push, 0.24 * push);

      // Leaves unfold with growth and fold with loss.
      shown.folded += (Math.max(1 - vigor, asleep) - shown.folded) * toward(dt, 1.4);
      const have = at(LEAVES, shown.leaves);
      leafSpots.forEach((leaf, i) => {
        const grownBy = clamp(have - i);
        const flutter = (0.09 * Math.sin(time * 2.1 + leaf.phase) + 0.07 * ship.thrust * Math.sin(time * 11 + leaf.phase * 3)) * calmer;
        const back = 0.35 + leaf.lean * 0.6 + ship.thrust * 0.35 + shown.folded * 0.75 + flutter - 0.55 * ship.brake * (1 - shown.folded);
        direction.copy(leaf.out).multiplyScalar(Math.cos(back)).addScaledVector(OUT, Math.sin(back)).normalize();
        turn.setFromUnitVectors(UP, direction);
        scale.setScalar(Math.max(1e-4, grownBy * leaf.size * (1 - 0.25 * shown.folded)));
        leaves.setMatrixAt(i, matrix.compose(leaf.foot, turn, scale));
      });
      leaves.instanceMatrix.needsUpdate = true;
      const green = (0.05 + 0.2 * vigor * flicker) * (1 + 1.4 * shown.flow + 2 * bloomed) + 0.55 * shown.chosen.leaves;
      leafMaterial.userData.uniforms.uLift.value.setRGB(0.42 * green, 0.92 * green, 0.2 * green);
      leafMaterial.color.setRGB(0.16 + 0.1 * shown.folded, 0.34 - 0.18 * shown.folded, 0.1);

      // Blossoms go out one after another, the last near the window.
      const open = at(FLOWERS, shown.blossoms);
      const lit = light * 1.15 * Math.max(1, open);
      flowerSpots.forEach((flower, i) => {
        const grownBy = clamp(open - i);
        const on = smooth(0, 1, lit - i) * flicker;
        turn.setFromUnitVectors(OUT, flower.out);
        tilt.setFromAxisAngle(OUT, i * 1.3);
        scale.setScalar(Math.max(1e-4, grownBy * flower.size));
        flowers.setMatrixAt(i, matrix.compose(flower.foot, turn.multiply(tilt), scale));
        const k = 0.03 + (1.35 + 0.15 * Math.sin(time * 1.1 + i)) * on + 1.3 * on * shown.flow + 1.6 * on * bloomed + shown.chosen.blossoms;
        bloom.setXYZW(i, BLOSSOMS.mine[0] * k, BLOSSOMS.mine[1] * k, BLOSSOMS.mine[2] * k, 0.12 + 0.88 * on * grownBy);
      });
      flowers.instanceMatrix.needsUpdate = true;
      bloom.needsUpdate = true;

      // Plates lie open in calm places and close when it storms.
      const { weather } = state;
      const need = Math.max(weather.storm, weather.heat);
      const armor = shown.shield;
      plates.visible = armor > 0.02;
      plates.children.forEach((hinge, i) => {
        const plate = hinge.children[0];
        const shut = clamp(need + 0.35 * burst);
        plate.scale.set(1.45 + 0.12 * armor, (1.6 + 0.62 * armor) * clamp(armor), 1.45 + 0.12 * armor);
        plate.position.set(0, 0.32 * (1 - shut) * clamp(armor), -0.9 - 0.3 * (1 - shut));
        plate.rotation.x = Math.PI / 2 - 0.22 * (1 - shut) + 0.02 * Math.sin(time * 1.1 + i);
      });
      plateMaterial.userData.uniforms.uLift.value.setRGB(0.5, 0.36, 1).multiplyScalar(0.7 * shown.chosen.shield);
      skin.material.uniforms.uPower.value = clamp(armor) * (need * (0.45 + 0.18 * armor) + 1.2 * shown.chosen.shield) * (0.4 + 0.6 * vigor);
      skin.material.uniforms.uHeat.value = weather.heat > weather.storm ? 1 : 0;
      skin.visible = skin.material.uniforms.uPower.value > 0.004;
    },
    /** A spot on the ship in the world, for streams of light. */
    heart(target) { return target.set(0, 0.5, -2.6).applyMatrix4(root.matrixWorld); },
  };
}

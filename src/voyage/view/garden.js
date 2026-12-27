// The garden on the Dark Moon: pods of nine strands that stand upright. Fifteen have long been
// open, two never opened. And the young ships that once came out of them, for the memory.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { SHELLS } from '../rules/map.js';
import { LAST, youngAt } from '../rules/echoes.js';
import { smooth } from '../rules/math.js';
import { hullRadius, leafGeometry, NOSE, TAIL } from './shapes.js';
import { glowPoints, lightOf, NOISE, SHARED, solid } from './materials.js';
import { BARK } from './grown/bark.js';
import { growPlan } from './grown/plan.js';
import { createCrest } from './grown/crest.js';
import { createTrails } from './grown/trails.js';
import { createTree } from './grown/tree.js';
import { createLook, grownMaterial } from './grown/wood.js';

const STRANDS = 9;
const RINGS = 30;
const SIDES = 8;
const HINGE = 0.2; // share of its height that stays closed around the foot
/** Its height before scaling. It stands on 0 and points along +Y. */
export const POD_HEIGHT = TAIL - NOSE;

/** The outline of one strand, from foot to tip: how far out and how high. */
function outline(peel) {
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
  return line;
}

/** The strands, bent outward by about `peel` radians at their tips. No two hang alike. */
function strands(peel) {
  const position = [];
  const skin = []; // across, along, and which strand
  const index = [];
  for (let s = 0; s < STRANDS; s++) {
    const own = Math.sin(s * 2.4 + 1) * 0.5 + Math.sin(s * 5.1) * 0.5;
    const line = outline(peel ? peel * (1 + 0.16 * own) : 0);
    for (let i = 0; i <= RINGS; i++) {
      const t = i / RINGS;
      const wide = (Math.PI * hullRadius(TAIL - POD_HEIGHT * t)) / STRANDS; // half of it
      const grain = 0.42 * POD_HEIGHT * (peel ? Math.min(t, HINGE) + 0.35 * Math.max(0, t - HINGE) * (1 - peel / 2.6) : t);
      const a = (s / STRANDS) * Math.PI * 2 + grain + (peel ? 0.12 * own * t : 0);
      const { out, up } = line[i];
      for (let j = 0; j <= SIDES; j++) {
        const u = (j / SIDES) * 2 - 1;
        const across = u * wide * 1.03;
        const r = Math.sqrt(Math.max(0, out * out - (peel ? 0.4 : 1) * across * across)) + 0.1 * (1 - u * u) * Math.sin(Math.PI * t) + (peel ? 0.12 * peel * u ** 4 * t : 0); // open, its edges curl in
        position.push(Math.cos(a) * r - Math.sin(a) * across, up, Math.sin(a) * r + Math.cos(a) * across);
        skin.push(u, t, s);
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
  geometry.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 3));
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

/**
 * The skin of a pod: bark outside, and a pale silk lining. `userData.uniforms.uLift` is a light in the
 * air on it, and `uThrough` light from within, which shines through where a strand is thin.
 */
export function podWood() {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.78, side: THREE.DoubleSide });
  const uniforms = { ...BARK, uTime: SHARED.uTime, uLift: { value: new THREE.Color(0, 0, 0) }, uThrough: { value: new THREE.Color(0, 0, 0) } };
  material.userData.uniforms = uniforms;
  material.customProgramCacheKey = () => 'voyage-pod';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 skin; varying vec3 vSkin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = skin;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uBark, uRelief; uniform vec3 uLift, uThrough; uniform float uTime; varying vec3 vSkin;
        ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 podUv = vec2(vSkin.x * 0.13 + vSkin.z * 0.317, vSkin.y * 1.9 + vSkin.z * 0.211);
        vec4 bark = texture2D(uBark, podUv), fine = texture2D(uBark, podUv * 3.7 + 0.3);
        float side = abs(vSkin.x), inner = gl_FrontFacing ? 0.0 : 1.0;
        float high = bark.r * 0.65 + fine.r * 0.35;
        vec3 outer = mix(vec3(0.125, 0.082, 0.054), mix(vec3(0.27, 0.18, 0.115), vec3(0.42, 0.32, 0.22), bark.b), smoothstep(0.12, 0.85, high));
        outer *= mix(1.0, 0.16, smoothstep(0.62, 1.0, side)) * mix(0.55, 1.0, smoothstep(0.0, 0.25, vSkin.y));
        // Silk, with fine veins that run up from the foot, darker down where it was joined.
        float veins = pow(abs(cos(vSkin.x * 9.0 + 0.7 * sin(vSkin.y * 6.0 + vSkin.z))), 10.0);
        vec3 silk = mix(vec3(0.44, 0.27, 0.16), vec3(0.62, 0.48, 0.33), smoothstep(0.1, 0.95, vSkin.y + 0.25 * (bark.b - 0.5))) * (0.62 + 0.5 * fine.r) * (1.0 - 0.42 * veins);
        silk *= mix(1.0, 0.55, smoothstep(0.55, 1.0, side));
        silk *= mix(0.4, 1.0, smoothstep(0.02, 0.45, vSkin.y));
        diffuseColor.rgb = mix(outer, silk, inner);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.85, 0.46, inner);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 relief = texture2D(uRelief, podUv).xyz * 2.0 - 1.0;
          relief.xy += 0.5 * (texture2D(uRelief, podUv * 3.7 + 0.3).xy * 2.0 - 1.0);
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          float ax = dFdx(vSkin.x), ay = dFdy(vSkin.x);
          vec3 across = px * ax + py * ay;
          across = normalize(across - normal * dot(across, normal) + vec3(1e-6));
          normal = normalize(normal + (across * relief.x + cross(normal, across) * relief.y) * (1.0 - 0.85 * inner));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = 1.0 - abs(dot(normalize(vViewPosition), normal));
        totalEmissiveRadiance += (vec3(0.012, 0.014, 0.012) + uLift) * (edge * edge * edge + 0.5) * (0.5 + 0.8 * high);
        // As light shines through a hand: along the edges and between the fibers.
        float thin = 0.05 + 0.95 * pow(side, 5.0) + 0.28 * veins * (1.0 - side) + 0.16 * (1.0 - high);
        totalEmissiveRadiance += uThrough * mix(thin * (0.75 + 0.25 * sin(vSkin.y * 9.0 - uTime * 1.6)), 0.9, inner) * smoothstep(0.0, 0.2, vSkin.y);`);
  };
  return material;
}

/** Ships as small as mine was, each with a trail of light in the color its blossoms will have. */
export function createYoungShips() {
  const group = new THREE.Group();
  const count = SHELLS.length;
  const plan = growPlan(77, false);
  const look = createLook({ wood: [0.4, 0.25, 0.15], sap: [1, 0.5, 0.14] });
  look.uAge.value = 0.25;
  look.uPower.value = 0.26;
  look.uRim.value.setRGB(0.3, 0.19, 0.09);
  const none = { value: 0 };
  const rootWood = grownMaterial('root', look, none);
  Object.assign(rootWood.userData.uniforms.uSpread, { value: 0.3 });
  Object.assign(rootWood.userData.uniforms.uLength, { value: 2.6 });
  Object.assign(rootWood.userData.uniforms.uSway, { value: 0.25 });
  const hulls = new THREE.InstancedMesh(plan.hull, grownMaterial('wood', look, none), count);
  const roots = new THREE.InstancedMesh(plan.roots, rootWood, count);
  const green = solid({ tint: [0.2, 0.4, 0.09], rough: 0.55, side: THREE.DoubleSide });
  green.userData.uniforms.uLift.value.setRGB(0.05, 0.09, 0.02);
  const leaves = new THREE.InstancedMesh(leafGeometry(), green, count * 2);
  // The one that stays is seen from near by.
  const last = createTree({ seed: 77, rgb: BLOSSOMS.moon, wood: [0.4, 0.25, 0.15], sap: [1, 0.5, 0.14] });
  const crest = createCrest(last.look, BLOSSOMS.moon);
  last.group.add(crest.group);
  last.look.uAge.value = 0.25;
  last.pose.sway = 0.25;
  last.group.rotation.order = 'YXZ';
  const names = ['ring', 'sheltered', 'star', 'storm', 'husk', 'mine', 'moon'];
  const colors = Array.from({ length: count }, (_, k) => lightOf(BLOSSOMS[names[k % names.length]]));
  const POINTS = 30;
  const TAILS = 3; // ribbons from the roots of each
  const trails = createTrails({ count: count * TAILS, points: POINTS, wide: 0.3, colors: colors.flatMap((one) => Array(TAILS).fill(one)) });
  const lights = glowPoints({ count, sizeMin: 1.6 });
  for (const mesh of [hulls, roots, leaves]) mesh.frustumCulled = false;
  group.add(hulls, roots, leaves, last.group, trails.mesh, lights.points);
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const own = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const offset = new THREE.Vector3();
  const point = { p: new THREE.Vector3(), light: 0 };
  const Z = new THREE.Vector3(0, 0, 1);
  const SIZE = 1.7;
  const LAST_SIZE = 2.3; // easy to notice
  return {
    group,
    pose(seconds) {
      const time = SHARED.uTime.value;
      rootWood.userData.uniforms.uClock.value = time * 1.6;
      for (let k = 0; k < count; k++) {
        const one = youngAt(k, seconds);
        const size = Math.max(1e-4, (k === LAST ? LAST_SIZE : SIZE) * one.shown);
        const rgb = colors[k];
        turn.setFromEuler(euler.set(one.pitch, one.yaw, 0.12 * Math.sin(time * 1.3 + k)));
        place.set(one.x, one.y, one.z);
        const drawn = k === LAST ? 1e-4 : size;
        hulls.setMatrixAt(k, matrix.compose(place, turn, scale.setScalar(drawn)));
        roots.setMatrixAt(k, matrix);
        for (const side of [0, 1]) {
          offset.set(side ? 0.4 : -0.4, 1, -0.9).multiplyScalar(drawn).applyQuaternion(turn).add(place);
          own.copy(turn).multiply(new THREE.Quaternion().setFromAxisAngle(Z, (side ? -1 : 1) * (0.55 + 0.12 * Math.sin(time * 3 + k))));
          leaves.setMatrixAt(k * 2 + side, matrix.compose(offset, own, scale.setScalar(drawn * 1.9)));
        }
        if (k === LAST) {
          last.group.visible = one.shown > 0.01;
          last.group.position.copy(place);
          last.group.quaternion.copy(turn);
          last.group.scale.setScalar(size);
          last.look.uPower.value = 0.4 * one.light;
          last.look.uFill.value = one.light;
          last.look.uRim.value.setRGB(...rgb).multiplyScalar(0.25 * one.light);
          last.leaves.uniforms.uClock.value = time * 1.5;
          last.leaves.uniforms.uGlow.value.setRGB(0.5, 0.5, 0.35).multiplyScalar(one.light);
          last.hollow.setRGB(1, 0.62, 0.26).multiplyScalar(0.8 * one.light);
          crest.glow(1.5 * one.light);
          last.pose.clock = time * 1.6;
          last.pose.spread = 0.3;
          last.tip.setRGB(...rgb).multiplyScalar(0.5 * one.light);
          last.settle();
        }
        // Ribbons behind it, as long as it is fast. While it hangs in the air there are none.
        const before = youngAt(k, seconds - 0.1);
        const rush = smooth(2, 14, Math.hypot(one.x - before.x, one.y - before.y, one.z - before.z) * 10);
        for (let tail = 0; tail < TAILS; tail++) {
          const a = tail * 2.09 + k;
          trails.lay(k * TAILS + tail, (i) => {
            const past = i ? youngAt(k, seconds - i * 0.032) : one;
            offset.set(Math.cos(a + i * 0.09) * 1.5, Math.sin(a + i * 0.09) * 1.5, 5.4).multiplyScalar(SIZE * one.shown).applyQuaternion(turn);
            point.p.set(past.x, past.y, past.z).add(offset);
            point.light = one.shown * one.light * rush * smooth(0, 1, past.shown);
            return point;
          });
        }
        const power = one.shown * one.light * (0.16 + 0.24 * rush);
        offset.set(0, 0.6, 5).multiplyScalar(size).applyQuaternion(turn).add(place);
        lights.set(k, offset.x, offset.y, offset.z, rgb[0] * power, rgb[1] * power, rgb[2] * power, 10);
      }
      hulls.instanceMatrix.needsUpdate = roots.instanceMatrix.needsUpdate = leaves.instanceMatrix.needsUpdate = true;
      lights.done();
      trails.done();
    },
  };
}

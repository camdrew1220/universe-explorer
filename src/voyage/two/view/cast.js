// Every ship that returns or is met in Chapter 2, once. It stands in its place, plays its part in the
// scenes and comes to the center, always as the same plant in the same color, with its one feature.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { smooth } from '../../rules/math.js';
import { createTresses } from '../../view/grown/tresses.js';
import { createLivingShip } from '../../view/lost.js';
import { glowPoints, glowSprite, lightOf, SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { createEye } from './eye.js';

/**
 * What each looks like. `wood` its bark, `core` the hottest light in it, `throat` the second color of its petals and `form` their
 * shape (width, how pointed, length, curl), `leaf` young and old leaves, `tresses` the threads of light that drift behind it.
 */
export const LOOKS = {
  held: { size: 9, color: 'ring', seed: 21, core: [1, 0.82, 0.5], throat: [1, 0.42, 0.06], form: [1, 0.2, 1, 0], leaf: [[0.3, 0.3, 0.05], [0.1, 0.13, 0.03]], sap: [1, 0.62, 0.16], tresses: { count: 14, long: 3.4 } },
  turned: { size: 9.5, color: 'storm', seed: 33, shield: 3, core: [0.95, 0.8, 1], throat: [0.35, 0.1, 0.95], form: [1.05, 0.35, 1, 0.1], leaf: [[0.16, 0.26, 0.12], [0.05, 0.1, 0.08]], tresses: { count: 14, long: 3.6 } },
  small: { size: 8, color: 'sheltered', seed: 34, shield: 3, core: [1, 0.86, 0.8], throat: [0.95, 0.08, 0.34], form: [1.12, 0.1, 1.04, 0.1], leaf: [[0.24, 0.34, 0.08], [0.06, 0.15, 0.05]], tresses: { count: 16, long: 3.8 } }, // its burned root
  know: { size: 10, color: 'know', seed: 51, eye: true, wood: [0.34, 0.34, 0.36], core: [0.95, 0.97, 1], throat: [0.26, 0.3, 1], form: [0.72, 0.7, 1.12, 0.1], leaf: [[0.2, 0.28, 0.24], [0.08, 0.13, 0.13]], sap: [0.5, 0.66, 1], tresses: { count: 12, long: 3.4 } }, // the great flower on its brow
  blue: { size: 9.5, color: 'blue', seed: 41, wood: [0.17, 0.19, 0.27], core: [0.7, 0.88, 1], throat: [0.42, 0.12, 1], form: [0.66, 0.9, 1.2, 0.05], leaf: [[0.08, 0.22, 0.2], [0.02, 0.08, 0.1]], sap: [0.2, 0.46, 1], tresses: { count: 26, long: 6.2 } },
  green: { size: 9, color: 'green', seed: 42, wood: [0.26, 0.24, 0.13], core: [0.95, 1, 0.6], throat: [1, 0.72, 0.1], form: [1.25, 0, 0.92, 0.35], leaf: [[0.26, 0.42, 0.08], [0.07, 0.2, 0.05]], sap: [0.5, 1, 0.26], tresses: { count: 26, long: 4 } },
  stayed: { size: 26, color: 'moon', seed: 77, crest: true, wood: [0.27, 0.22, 0.18], core: [1, 0.9, 0.66], throat: [0.04, 0.36, 0.5], form: [0.95, 0.5, 1.12, 0.3], leaf: [[0.12, 0.27, 0.16], [0.03, 0.11, 0.09]], sap: [0.25, 0.9, 0.72], tresses: { count: 20, long: 4.4 } }, // its crest
};

/** Where the threads of light begin: at the ends of the boughs, and for the old one also at the lamps of its crest. */
function rooted(ship, { count, long }, crest) {
  const from = ship.tree.plan.blossoms.filter(({ foot }) => !foot);
  const list = Array.from({ length: Math.min(count, from.length) }, (_, i) => {
    const { point, axis, phase } = from[Math.floor((i * from.length) / Math.min(count, from.length))];
    return { point, way: new THREE.Vector3(axis.x, 0.3 * axis.y, axis.z + 0.4).normalize(), long: long * (0.6 + 0.7 * ((i * 0.618) % 1)), phase: phase + i };
  });
  if (crest) for (const [i, { point, axis }] of crest.tips.entries()) for (let k = 0; k < 4; k++) list.push({ point, way: new THREE.Vector3(axis.x + Math.cos(k * 1.7 + i) * 0.8, 0.2, axis.z + Math.sin(k * 1.7 + i) * 0.8).normalize(), long: 1.1 + 1.6 * ((i * 0.41 + k * 0.618) % 1), phase: i * 1.7 + k * 2.1 });
  return list;
}

/** Its light in the air around it: uneven, brightest at its back, and never a plain round disc. */
function createAura(rgb) {
  const uniforms = { uColor: { value: new THREE.Color(...rgb) }, uSize: { value: 1 }, uPower: { value: 1 }, uTime: SHARED.uTime, uNoise: SHARED.uNoise };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `uniform float uSize; varying vec2 vAt; varying float vApart;
      void main() {
        vAt = position.xy;
        vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vApart = 0.2 + 0.8 * smoothstep(0.3, 1.5, length(center.xyz) / uSize);
        gl_Position = projectionMatrix * (center + vec4(position.xy * uSize, -0.35 * uSize, 0.0)); // behind it, so that it stands dark before its own light
      }`,
    fragmentShader: `${GRAIN}
      varying vec2 vAt; varying float vApart; uniform vec3 uColor; uniform float uPower, uTime;
      void main() {
        float d = length(vAt); if (d > 1.0) discard;
        vec2 way = vAt / max(d, 1e-3);
        float smoke = grain(TURN_A * vec3(vAt * 0.42, uTime * 0.012)).r * 0.65 + grain(TURN_B * vec3(vAt * 1.1 + 3.0, uTime * 0.02)).r * 0.35;
        float rays = grain(TURN_A * vec3(way * 0.6, uTime * 0.01 + 0.3)).r;
        float k = exp(-d * d * 7.0) * (0.5 + 0.8 * smoke) + 0.5 * exp(-d * 3.4) * (0.15 + 1.3 * smoke * rays);
        k *= smoothstep(1.0, 0.55, d);
        gl_FragColor = vec4(mix(uColor * uColor, uColor, 0.4 + 0.6 * exp(-d * 5.0)) * k * uPower * vApart, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return { mesh, uniforms };
}

const MOTES = 46;

export function createCast() {
  const made = {};
  const get = (who) => (made[who] ??= make(LOOKS[who]));
  function make({ size, color, seed, shield = 0, eye = false, crest = false, wood, core, throat, form, leaf, sap, tresses }) {
    const rgb = lightOf(BLOSSOMS[color]);
    const ship = createLivingShip({ size, blossoms: color, seed, shield, crest, fine: { core, throat, form, leaf, sap: sap ?? rgb }, ...(wood ? { wood } : {}) });
    const halo = createAura(rgb);
    const hair = createTresses(rooted(ship, tresses, ship.crest), rgb, { core, hang: crest ? 0.75 : 0.35, wide: crest ? 0.014 : 0.02 });
    ship.group.add(hair.mesh);
    // Pollen of light that it leaves in the air.
    const motes = glowPoints({ count: MOTES, sizeMin: 1.4 });
    motes.points.renderOrder = 7;
    const group = new THREE.Group();
    group.add(halo.mesh, ship.group, ship.trails, motes.points);
    let flower = null;
    if (eye) { // one great flower where others have only a window: it looks at everything
      flower = createEye(rgb, throat);
      ship.group.add(flower.group);
    }
    const spot = new THREE.Vector3();
    return {
      group, ship, halo, size, rgb, hair,
      /** @param pose as in rules/echoes.js, and `grow`, `eye`, `bow` (of its crest, in radians) @param ghost 0 to 1: it is made of light @param aura how much of its light hangs in the air */
      pose(pose, eyeAt, { ghost = 0, cut = false, aura = 1 } = {}) {
        const { grow = 1, light, lit = 1 } = pose;
        const time = SHARED.uTime.value;
        ship.pose(pose, cut);
        ship.group.scale.setScalar(size * grow);
        ship.group.updateMatrix();
        if (ghost) { ship.look.uLift.value.setRGB(...rgb).multiplyScalar(0.16 * ghost * light); ship.look.uPower.value *= 1 + ghost; ship.look.uRim.value.multiplyScalar(1 + ghost); }
        ship.crest?.bow(pose.bow ?? 0);
        flower?.set(pose.eye ?? 1, light);
        const alive = smooth(0.02, 0.7, light) * (0.25 + 0.75 * lit);
        hair.uniforms.uPower.value = (0.1 + 1.0 * Math.min(1.5, light)) * alive;
        hair.uniforms.uRush.value = ship.rush;
        hair.mesh.visible = alive > 0.005;
        halo.mesh.position.set(pose.x ?? 0, pose.y ?? 0, pose.z ?? 0);
        halo.uniforms.uSize.value = Math.max(size * grow * 15, eyeAt * 0.04);
        halo.uniforms.uPower.value = (rgb[1] > 0.7 && rgb[0] < 0.7 ? 0.085 : 0.12) * aura * light * (0.35 + 0.65 * lit);
        motes.points.visible = alive > 0.02;
        if (!motes.points.visible) return;
        const wide = size * grow;
        for (let i = 0; i < MOTES; i++) {
          const t = (time * (0.05 + 0.04 * ((i * 0.37) % 1)) + i * 0.618) % 1;
          const a = i * 2.39996 + time * 0.12;
          const far = 1.4 + 3.4 * t + 1.3 * ((i * 0.733) % 1);
          spot.set(Math.cos(a) * far, 0.6 + Math.sin(a) * far * 0.6 + 1.2 * t, -3.5 + 9 * ((i * 0.377) % 1) + 4 * t).applyMatrix4(ship.group.matrix);
          const k = alive * smooth(0, 0.15, t) * (1 - t) ** 1.5 * (0.7 + 0.3 * Math.sin(time * 3 + i)) * Math.min(1.3, light);
          motes.set(i, spot.x, spot.y, spot.z, (0.75 * rgb[0] + 0.25 * core[0]) * k, (0.75 * rgb[1] + 0.25 * core[1]) * k, (0.75 * rgb[2] + 0.25 * core[2]) * k, wide * (0.07 + 0.1 * ((i * 0.53) % 1)));
        }
        motes.done();
      },
    };
  }
  return { get, looks: LOOKS };
}

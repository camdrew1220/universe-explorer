// The shell I wake in: close, dark and cracked. It is one shape of wood, ribbed like the seed it was,
// and broken into pieces. The cracks are cut by the shader, which also follows each look through the
// thickness of the wood, so that their walls can be seen, lit red from outside. The same cracks let
// in the shafts of light that stand in the dust.

import * as THREE from 'three';
import { TUNING as T } from '../../tuning.js';
import { HUSK, STAR } from '../../rules/map.js';
import { createRandom, smooth, toward } from '../../rules/math.js';
import { createPod, podWood, POD_HEIGHT } from '../garden.js';
import { hullRadius, TAIL } from '../shapes.js';
import { createLostShip } from '../lost.js';
import { SHARED } from '../materials.js';
import { smoothTube } from './forms.js';
import { barkMaterial, grown, relief } from './grown.js';
import { GRAIN } from './grain.js';

const PIECES = 19;
const FORM = new THREE.Vector3(0.94, 0.94, 1.22); // longer than wide
const R = HUSK.shellRadius;
const WINDOW = new THREE.Vector3(0.24, 0.3, -0.92).normalize();
const HOLE = 0.19;
const THICK = 1.5;
const WAY = new THREE.Vector3(STAR.center.x, STAR.center.y, STAR.center.z).normalize(); // toward the star

/** Which piece each direction belongs to, and how far it is from the next one. Painted once, on two cubes. */
const BREAK = `
  varying vec3 vAt; uniform vec3 uSeeds[${PIECES}]; uniform bool uOwner;${GRAIN}
  void main() {
    vec3 d = normalize(vAt), rough = grain(d * 0.55 + 0.2).rgb;
    d = normalize(d + (rough - 0.45) * 0.24 + (grain(d * 1.9).rgb - 0.5) * 0.055);
    float best = -2.0, next = -2.0, owner = 0.0;
    for (int i = 0; i < ${PIECES}; i++) {
      float k = dot(d, uSeeds[i]);
      if (k > best) { next = best; best = k; owner = float(i); } else if (k > next) next = k;
    }
    gl_FragColor = uOwner ? vec4(owner) : vec4(best - next, rough.b, 0.0, 1.0);
  }`;

/** `gapAt(p)`: above 0 in the wood, below 0 in a crack or in the window. */
const CRACKS = `
  uniform samplerCube uGaps, uOwners; uniform float uWide;
  const vec3 FORM = vec3(${FORM.toArray().map((x) => x.toFixed(3)).join(', ')});
  float gapAt(vec3 p) {
    vec3 d = normalize(p / FORM);
    vec2 gap = textureLod(uGaps, d, 0.0).rg;
    float hole = acos(clamp(dot(d, vec3(${WINDOW.toArray().map((x) => x.toFixed(4)).join(', ')})), -1.0, 1.0)) - ${HOLE.toFixed(3)};
    return min(gap.r - uWide * (0.15 + 2.6 * gap.g * gap.g), hole);
  }
  /** Where a ray from inside meets the shell. */
  vec3 leaveAt(vec3 p, vec3 way) {
    vec3 a = p / FORM, b = way / FORM;
    float k = dot(a, b), q = dot(b, b);
    return p + way * ((-k + sqrt(max(0.0, k * k - q * (dot(a, a) - ${(R * R).toFixed(1)})))) / q);
  }`;

/** @returns {THREE.BufferGeometry[]} the part of the shell that each piece may need; the shader cuts it to size */
function shellParts(seeds) {
  const whole = new THREE.SphereGeometry(1, 160, 110);
  whole.rotateX(Math.PI / 2); // its poles front and back, where the ribs meet
  const { position } = whole.attributes;
  const v = new THREE.Vector3();
  const near = [];
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    const dots = seeds.map((seed) => seed.dot(v));
    const best = Math.max(...dots);
    near.push(dots.map((d) => d > best - 0.24));
    // Nine ribs wind from pole to pole, as in every ship.
    const a = Math.atan2(v.y, v.x) * 9 + v.z * 5;
    const flat = Math.hypot(v.x, v.y);
    const r = R * (1 + (0.03 - 0.12 * (1 - Math.abs(Math.sin(a / 2)) ** 0.8)) * Math.min(1, flat * 1.6) + 0.012 * Math.sin(v.x * 7 + v.z * 5) * Math.sin(v.y * 6));
    v.multiply(FORM).multiplyScalar(r);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  whole.computeVertexNormals();
  const all = whole.index.array;
  return seeds.map((_, s) => {
    const index = [];
    for (let i = 0; i < all.length; i += 3) if (near[all[i]][s] || near[all[i + 1]][s] || near[all[i + 2]][s]) index.push(all[i], all[i + 1], all[i + 2]);
    const part = new THREE.BufferGeometry();
    part.setAttribute('position', position);
    part.setAttribute('normal', whole.attributes.normal);
    part.setIndex(index);
    const box = new THREE.Box3();
    for (const i of index) box.expandByPoint(v.fromBufferAttribute(position, i));
    part.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return part;
  });
}

/** @param plain only how far away it is, for the storm's clouds */
function shellMaterial(piece, shared, plain = false) {
  return grown({
    tint: [0.2, 0.125, 0.08], rough: 0.8, rim: [0.02, 0.008, 0.005], smooth: true, side: THREE.DoubleSide,
    uniforms: { ...shared, uPiece: { value: piece }, uTurn: { value: new THREE.Matrix3() } },
    head: `uniform float uPiece, uRed; uniform mat3 uTurn; uniform vec3 uWay;${CRACKS}`,
    shape: `
      vec3 lookOwn = uTurn * normalize(vWorldAt - cameraPosition);
      vec3 ownNormal = normalize(vOwnAt / (FORM * FORM));
      if (abs(textureLod(uOwners, vOwnAt / FORM, 0.0).r - uPiece) > 0.5) discard;
      float gap = gapAt(vOwnAt), wall = 0.0;
      if (gap < 0.0) { // into the crack: is there wood deeper in?
        float reach = ${THICK.toFixed(2)} / max(0.22, abs(dot(lookOwn, ownNormal)));
        for (int i = 1; i <= 7; i++) {
          float k = (float(i) - 0.5 * weave(gl_FragCoord.xy)) / 7.0;
          if (gapAt(vOwnAt + lookOwn * reach * k) > 0.0) { wall = k; break; }
        }
        if (wall == 0.0) discard;
      }
      // The grain follows the ribs.
      float around = atan(vOwnAt.y, vOwnAt.x);
      vec3 woodAt = vec3(cos(around), 0.0, sin(around)) * 0.45 * sqrt(length(vOwnAt.xy) + 0.05) + vec3(0.0, vOwnAt.z * 0.022, 0.0) + vOwnAt.z * vec3(0.03, 0.0, -0.03);
      ${relief('grain(at).b * 0.7 + grain(at * vec3(3.1, 2.0, 3.1) + 0.3).b * 0.4', 'woodAt', '0.015', '0.8')}
      vec4 wood = grain(woodAt), woodFine = grain(woodAt * vec3(3.1, 2.0, 3.1) + 0.3);`,
    paint: `float furrow = smoothstep(0.25, 0.64, wood.b * 0.6 + woodFine.b * 0.4); 
      // Dark seams between the ribs, and dark toward the back.
      float seam = abs(sin(0.5 * (around * 9.0 + vOwnAt.z * 0.315)));
      diffuseColor.rgb *= (0.12 + 1.2 * furrow) * mix(1.0, 0.06 + 0.94 * smoothstep(0.02, 0.5, seam), smoothstep(1.2, 4.0, length(vOwnAt.xy)));
      roughnessFactor = 0.95 - 0.35 * furrow;`,
    light: plain ? 'outgoingLight = vec3(length(vViewPosition));' : `
      vec3 red = vec3(1.0, 0.2, 0.07) * uRed * 1.35;
      bool within = dot(lookOwn, ownNormal) > 0.0;
      if (wall > 0.0) outgoingLight = diffuseColor.rgb * red * (within ? 0.5 + 6.0 * wall * wall : 1.2) + red * 0.02;
      else if (within) {
        outgoingLight *= 0.17; // the light outside does not reach in here
        // What comes in through the cracks across from here falls on the wood.
        float open = smoothstep(0.012, -0.01, gapAt(leaveAt(vOwnAt * 0.97, uWay))) * max(0.0, dot(uWay, -ownNormal));
        outgoingLight += diffuseColor.rgb * red * (0.022 + 2.6 * open);
        // Light creeps in along the edge of each crack.
        outgoingLight += diffuseColor.rgb * red * (1.5 * exp(-gap * 42.0) + 0.13 * exp(-gap * 9.0));
      }`,
  });
}

/** The shafts of light: a walk through the air inside, asking at each step whether the star can be seen from there. */
function createShafts(shared) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R * 0.98, 48, 32).scale(...FORM.toArray()), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uNoise: SHARED.uNoise, uTime: SHARED.uTime, uPower: { value: 0 } },
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vAt; uniform vec3 uWay; uniform float uPower, uTime;${GRAIN}${CRACKS}
      void main() {
        vec3 eye = (inverse(viewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz, way = vAt - eye;
        float far = length(way), step_ = far / 14.0, t = step_ * weave(gl_FragCoord.xy), sum = 0.0;
        way /= far;
        for (int i = 0; i < 14; i++) {
          vec3 p = eye + way * t;
          vec3 q = p / FORM;
          if (dot(q, q) < ${(R * R * 0.96).toFixed(1)}) {
            vec3 out_ = leaveAt(p, uWay);
            float open = smoothstep(0.004, -0.02, gapAt(out_));
            float dust = 0.35 + 1.3 * grain(p * 0.045 + vec3(0.0, uTime * 0.006, uTime * 0.004)).b;
            sum += open * dust * exp(-length(out_ - p) * 0.045) * step_;
          }
          t += step_;
        }
        float toward = 0.45 + 1.5 * pow(max(0.0, dot(way, uWay)), 6.0);
        gl_FragColor = vec4(vec3(1.0, 0.2, 0.065) * sum * toward * uPower * 0.01, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return mesh;
}

const FOOT = 21;
const TALL = 46 / POD_HEIGHT;
const FAT = 1.2;
/** Roots of the great ship that come down to the foot of my pod and wind around it, as a hand holds an egg. */
function cradle() {
  const wood = barkMaterial({ tint: [0.13, 0.095, 0.08], rim: [0.34, 0.12, 0.07] });
  return [-2.7, -1.7, -0.7, 0.3, 1.3, 2.3].map((side, k) => {
    const long = 0.62 + 0.13 * ((k * 5) % 3); // share of the pod that this one reaches along
    const thick = 1.9 + 0.35 * (k % 3);
    const points = Array.from({ length: 65 }, (_, i) => {
      const t = i / 64;
      const on = Math.max(0, t - 0.36) / 0.64; // how far along the pod
      const a = side + 1.5 * on + 0.18 * Math.sin(on * 9 + k);
      const r = hullRadius(TAIL - POD_HEIGHT * on * long) * TALL * FAT + thick * 0.55 * (1 - on);
      const held = new THREE.Vector3(Math.sin(a) * r, Math.cos(a) * r, FOOT - 46 * on * long);
      const from = new THREE.Vector3(Math.sin(side) * 5, 44 + Math.cos(side) * 4, 47);
      const down = new THREE.Vector3(Math.sin(side) * 7, 14 + Math.cos(side) * 7, 38);
      const u = Math.min(1, t / 0.42);
      const fall = from.multiplyScalar((1 - u) ** 2).addScaledVector(down, 2 * u * (1 - u)).addScaledVector(held, u * u);
      return fall;
    });
    return new THREE.Mesh(smoothTube(points, (t) => thick * (1 - t) ** 0.6 + 0.2, 10), wood);
  });
}

/** The Husk: my shell, cradled between the roots of a far larger ship. */
export function createHusk() {
  const object = new THREE.Group();
  const random = createRandom(3);
  const seeds = Array.from({ length: PIECES }, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize());
  const cube = (filter) => new THREE.WebGLCubeRenderTarget(768, { type: THREE.HalfFloatType, minFilter: filter, magFilter: filter, generateMipmaps: false });
  const gaps = cube(THREE.LinearFilter);
  const owners = cube(THREE.NearestFilter);
  const shared = { uGaps: { value: gaps.texture }, uOwners: { value: owners.texture }, uWide: { value: 0.01 }, uRed: { value: 0 }, uWay: { value: WAY } };
  const shell = new THREE.Group();
  const pieces = shellParts(seeds).map((geometry, s) => {
    const mesh = new THREE.Mesh(geometry, shellMaterial(s, shared));
    const { uTurn } = mesh.material.userData.uniforms;
    mesh.material.userData.far = () => { // cut to size in the shader, so the clouds must see the same holes
      const material = shellMaterial(s, shared, true);
      material.userData.uniforms.uTurn.value = uTurn.value;
      material.allowOverride = false;
      return material;
    };
    shell.add(mesh);
    return { mesh, way: seeds[s].clone(), front: seeds[s].z < 0.25, spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5), turn: mesh.material.userData.uniforms.uTurn.value };
  });
  // The round window, in a ring of grown wood.
  const middle = WINDOW.clone().multiply(FORM).multiplyScalar(R * 0.985);
  const across = new THREE.Vector3(0, 1, 0).cross(WINDOW).normalize();
  const upward = new THREE.Vector3().crossVectors(WINDOW, across);
  const ring = [0, 1, 2].map((k) => new THREE.Mesh(smoothTube(Array.from({ length: 65 }, (_, i) => {
    const a = (i / 64) * Math.PI * 2;
    const r = 2.72 + 0.16 * Math.sin(a * 5 + k * 2.1);
    return middle.clone().addScaledVector(across, Math.cos(a) * r).addScaledVector(upward, Math.sin(a) * r).addScaledVector(WINDOW, 0.18 * Math.cos(a * 5 + k * 2.1));
  }), (t, a) => 0.24 + 0.03 * Math.sin(a * 3), 8, WINDOW), barkMaterial({ tint: [0.4, 0.25, 0.16], rim: [0.3, 0.07, 0.03] })));
  shell.add(...ring);
  const shafts = createShafts(shared);
  shell.add(shafts);
  object.add(shell);

  const great = createLostShip({ size: 62, blossoms: 'husk', tint: [0.13, 0.095, 0.08], rim: [0.34, 0.12, 0.07], open: 0.2, seed: 44 });
  great.group.position.set(HUSK.ship.center.x, HUSK.ship.center.y, HUSK.ship.center.z);
  object.add(great.group);

  // From outside it is a pod like those of the garden, foot to the great ship and tip to the star.
  // From inside only the shell shows, or its strands would stand before the window.
  const skin = podWood();
  const pod = createPod(skin);
  pod.mesh.scale.set(TALL * FAT, TALL, TALL * FAT);
  pod.mesh.rotation.x = -Math.PI / 2;
  pod.mesh.position.z = FOOT;
  object.add(pod.mesh, ...cradle());
  let open = 0;
  let wide = 0;
  const turned = new THREE.Matrix4();
  const out = new THREE.Vector3();
  return {
    object, center: HUSK.center, size: 560, within: 3600,
    /** Breaks the shell, once, as soon as there is noise to break it with. */
    paint(renderer) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), new THREE.ShaderMaterial({
        side: THREE.BackSide, blending: THREE.NoBlending, uniforms: { uNoise: SHARED.uNoise, uSeeds: { value: seeds }, uOwner: { value: false } },
        vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: BREAK,
      }));
      const scene = new THREE.Scene().add(ball);
      for (const target of [gaps, owners]) {
        ball.material.uniforms.uOwner.value = target === owners;
        new THREE.CubeCamera(1, 10, target).update(renderer, scene);
      }
      ball.geometry.dispose();
      ball.material.dispose();
    },
    update({ state, dt, far, camera, outside }) {
      // From inside, its walls are so near that they need not be drawn once more for the storm's clouds.
      const within = out.copy(camera.position).divide(FORM).length() < R * 1.02;
      for (const { mesh } of pieces) for (const twin of mesh.children) twin.visible = !within;
      const free = state.phase !== 'husk';
      shell.visible = far < 1200 && !outside;
      open = free ? Math.min(60, open + dt) : 0;
      pod.mesh.visible = free || outside;
      pod.pose(free ? smooth(0, 2.2, open) : 0);
      // My heart shines through it, and beats.
      const beat = free ? 0 : 0.3 + 0.55 * Math.sin(SHARED.uTime.value * 2.4) ** 8;
      skin.userData.uniforms.uThrough.value.setRGB(1, 0.55, 0.16).multiplyScalar(beat);
      skin.userData.uniforms.uLift.value.setRGB(0.06, 0.028, 0.018);
      const step = Math.floor(state.crack * T.husk.cracks) / T.husk.cracks;
      wide += ((free ? 0.012 : 0.013 + 0.05 * step + 0.008 * state.crack) - wide) * (free ? 1 : toward(dt, 14));
      shared.uWide.value = wide;
      const wake = smooth(0.4, T.husk.wakeSeconds + 1, state.time);
      shared.uRed.value = free ? 0.4 : 0.14 + 0.26 * wake;
      shafts.material.uniforms.uPower.value = (free ? Math.max(0, 1 - open * 1.4) : 0.25 + 0.75 * wake) * 0.4 * (1 + 0.5 * state.crack);
      shafts.visible = shafts.material.uniforms.uPower.value > 0.01;
      pieces.forEach(({ mesh, way, front, spin, turn }) => {
        const loose = free ? 0.4 + (front ? 62 * (1 - Math.exp(-open * 0.75)) + open * 0.6 : 2.6 * (1 - Math.exp(-open * 2))) : 0.35 * step + (front ? 0.25 * state.crack : 0);
        mesh.position.copy(way).multiplyScalar(loose);
        const angle = free && front ? 1 - Math.exp(-open * 0.4) : 0;
        mesh.rotation.set(spin.x * angle * 5, spin.y * angle * 5, spin.z * angle * 5);
        turn.setFromMatrix4(turned.makeRotationFromEuler(mesh.rotation)).transpose();
      });
      const away = free ? 62 * (1 - Math.exp(-open * 0.75)) + open * 0.6 : 0;
      for (const one of ring) one.position.copy(WINDOW).multiplyScalar(away);
      great.glow(0);
    },
  };
}

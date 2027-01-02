// Strangers: whole ships, many at once, that know a few moves. They gather, fly on, come back for a feast
// or turn away, and in the Nursery those who slept fly up among them. Each kind of part is one mesh for all.

import * as THREE from 'three';
import { createRandom, mix, smooth } from '../../rules/math.js';
import { growPlan } from '../../view/grown/plan.js';
import { createLook, grownMaterial } from '../../view/grown/wood.js';
import { glowPoints, SHARED } from '../../view/materials.js';
import { NEST } from '../map.js';

const UP = new THREE.Vector3(0, 1, 0);

/** Colors for those whose names I never learn: none belongs to anyone I meet. */
const STRANGERS = [[1, 0.42, 0.28], [1, 0.86, 0.52], [0.95, 0.3, 0.38], [1, 0.62, 0.42]];
/** All leaves and blossoms of one ship in one piece. `kind` is 0 on a leaf and 1 on a petal; `along` is 0 at the foot of either and 1 at its tip, `side` -1 to 1 across it. */
export function crownGeometry(plan) {
  const random = createRandom(12);
  const points = [];
  const normals = [];
  const more = [];
  const index = [];
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  /** One blade: it rises along `way` and bends over away from `axis`. */
  const blade = (from, way, axis, long, wide, bend, kind) => {
    const rows = kind ? 4 : 3;
    side.crossVectors(way, axis).normalize();
    up.crossVectors(side, way).normalize();
    const first = points.length / 3;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const half = wide * Math.sin(Math.PI * Math.min(0.97, 0.1 + 0.87 * t)) ** 0.8;
      for (const s of [-1, 0, 1]) {
        p.copy(from).addScaledVector(way, long * t).addScaledVector(up, long * (0.1 * s * s * (1 - t) - bend * t * t)).addScaledVector(side, s * half);
        n.copy(up).addScaledVector(side, 0.5 * s).addScaledVector(way, bend * 1.6 * t).normalize();
        points.push(p.x, p.y, p.z);
        normals.push(n.x, n.y, n.z);
        more.push(kind, t, s);
      }
      if (!i) continue;
      const a = first + (i - 1) * 3;
      for (const k of [0, 1]) index.push(a + k, a + k + 1, a + k + 3, a + k + 1, a + k + 4, a + k + 3);
    }
  };
  plan.leaves.forEach((leaf, i) => { if (leaf.size > 0.36 && i % 2 === 0) blade(leaf.point, leaf.axis.clone().normalize(), leaf.face, leaf.size * 1.15, leaf.size * 0.26, 0.22, 0); });
  const x = new THREE.Vector3();
  const y = new THREE.Vector3();
  for (const { point, axis, size } of plan.blossoms) {
    x.crossVectors(axis, Math.abs(axis.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)).normalize();
    y.crossVectors(axis, x);
    const spin = random() * 6.28;
    for (let k = 0; k < 7; k++) {
      const a = spin + (k / 7) * Math.PI * 2;
      blade(point, x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)).addScaledVector(axis, 0.75).normalize(), axis, size * 1.25, size * 0.34, 0.42, 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('more', new THREE.Float32BufferAttribute(more, 3));
  geometry.setIndex(index);
  return geometry;
}

export const crownMaterial = () => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { uTime: SHARED.uTime },
  vertexShader: `
    attribute vec3 more; uniform float uTime; varying vec3 vN, vV, vMore, vTint;
    void main() {
      vMore = more; vTint = instanceColor;
      vec3 p = position + normal * 0.05 * more.y * sin(uTime * 2.1 + position.z * 3.0 + position.x * 5.0);
      vec4 at = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vV = normalize(-at.xyz);
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: `
    varying vec3 vN, vV, vMore, vTint;
    void main() {
      float t = vMore.y, x = min(1.0, abs(vMore.z)), facing = abs(dot(normalize(vN), normalize(vV)));
      float above = 0.5 + 0.5 * normalize(vN).y;
      vec3 leaf = mix(vec3(0.02, 0.07, 0.02), vec3(0.1, 0.19, 0.035), t * 0.6 + 0.4 * above) * (0.5 + 0.6 * facing) + vec3(0.2, 0.24, 0.05) * smoothstep(0.16, 0.0, x) * 0.5 + vTint * 0.12 * exp(-t * 2.0);
      vec3 deep = vTint * vTint;
      vec3 petal = mix(mix(vec3(1.0, 0.85, 0.5), deep * 0.85, smoothstep(0.0, 0.38, t)), mix(deep, vTint, 0.6), smoothstep(0.4, 1.0, t)) * (0.36 + 0.64 * facing) * (0.75 + 0.35 * x) + vTint * 0.3 * smoothstep(0.88, 1.0, max(x, t));
      gl_FragColor = vec4(mix(leaf, petal, vMore.x), 1.0);
    }`,
});

/** @param moves which of the moves below, from which second on @param young if given: as many more, out of the seeds of the Nursery, from this second on. @param path the way to the edge of the black hole, `{ from, edge }` */
export function createFlock({ count: grown, size, rgb, moves, young = null, path = null }) {
  const count = grown + (young === null ? 0 : NEST.length);
  const group = new THREE.Group();
  const plan = growPlan(9, true);
  const look = createLook({ wood: [0.3, 0.19, 0.12], sap: [1, 0.55, 0.22], core: [1, 0.86, 0.6] });
  Object.assign(look.uAge, { value: 0.8 });
  look.uFill.value = 1;
  look.uPower.value = 0.7;
  look.uRim.value.setRGB(...rgb).multiplyScalar(0.4);
  look.uLift.value.setRGB(...rgb).multiplyScalar(0.02);
  const wood = grownMaterial('root', look, { value: 2 });
  const u = wood.userData.uniforms;
  u.uLength.value = 6;
  u.uSway.value = 0.3;
  const bark = grownMaterial('wood', look, { value: 3 });
  const hulls = new THREE.InstancedMesh(plan.hull, bark, count);
  const boughs = new THREE.InstancedMesh(plan.boughs, bark, count);
  const roots = new THREE.InstancedMesh(plan.roots, wood, count);
  const lights = glowPoints({ count: count * 7, sizeMin: 1.8 });
  const crowns = new THREE.InstancedMesh(crownGeometry(plan), crownMaterial(), count);
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) crowns.setColorAt(i, tint.setRGB(...STRANGERS[i % STRANGERS.length]));
  for (const mesh of [hulls, boughs, roots, crowns]) mesh.frustumCulled = false;
  group.add(hulls, boughs, roots, crowns, lights.points);
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  const before = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const face = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const other = new THREE.Vector3();
  /** Where number `i` is in one move, `t` seconds after it began. */
  const go = (kind, i, t, out) => {
    const a = (i / grown) * Math.PI * 2 + 0.5;
    const own = (i * 0.618) % 1;
    if (i >= grown) { // up out of its seed, around it once, and into the light
      const { x, y, z, size: tall } = NEST[i - grown];
      const up = smooth(0, 5, t);
      const b = i * 1.3 + t * 0.9;
      return out.set(mix(x, Math.cos(b) * 92, up) + 9 * Math.sin(t * 2.1 + i) * smooth(0, 1.5, t) * (1 - up), y + tall * 3 + mix(5 * t, 56 + 14 * Math.sin(b * 2), up), mix(z, Math.sin(b) * 92, up));
    }
    if (kind === 'gather') { // from all sides into a wide half ring around it
      const near = 1 - Math.exp(-t * 0.75);
      const r = mix(520, 62 + 26 * own, near);
      return out.set(Math.cos(a + 0.05 * t) * r, 4 + 30 * Math.sin(a * 2) + 40 * own * (1 - near) + 2 * Math.sin(t * 1.4 + i), Math.sin(a + 0.05 * t) * r - 14);
    }
    if (kind === 'on') { // away together, into the distance
      go('gather', i, 7, out);
      const far = 9 * t + 11 * t * t;
      return out.lerp(other.set(-70 + 60 * Math.cos(a), 34 + 26 * Math.sin(a * 3), -150), smooth(0, 3.2, t)).add(other.set(-0.42 * far, 0.12 * far, -0.9 * far));
    }
    if (kind === 'feast') { // around the new star, close and quick, all at once
      const near = 1 - Math.exp(-t * 0.9);
      const r = mix(640, 122 + 34 * own, near);
      const b = a + t * (0.42 + 0.2 * own);
      return out.set(Math.cos(b) * r, 34 * Math.sin(b * 2 + i) + 18 * (own - 0.5), Math.sin(b) * r);
    }
    // 'beside': three to the left of the one who leads, three to the right, up to the edge. There they stop in a line, and shrink back a little.
    if (kind === 'beside') {
      const side = i % 2 ? 1 : -1;
      const row = (i >> 1) + 1; // like geese: the farther to the side, the farther back
      const wide = side * (20 + 26 * row + 9 * own) * mix(0.8, 1, smooth(0, 5, t));
      const back = 15 * row + (side > 0 ? 9 : 0) + 8 * own;
      const lag = smooth(-4 + 0.25 * own, 5.6 + 0.5 * own, t);
      const shy = 12 * smooth(6.4 + own, 8.6 + own, t);
      const { from, edge } = path;
      out.set(mix(from.x, edge.x, lag), mix(from.y, edge.y, lag), mix(from.z, edge.z, lag));
      return out.add(other.set(0.76 * wide + 0.62 * (back + shy), [18, -20, -15, 27, 34, -4][i % 6] + 1.6 * Math.sin(t * 1.3 + i), -0.65 * wide + 0.74 * (back + shy)));
    }
    // 'away': they turn around, each to its own side, and go back the way they came.
    go('beside', i, 9.6, out);
    const far = 3 * t + 9 * t * t;
    const round = 26 * smooth(0, 2.4, t) * (i % 2 ? 1 : -1);
    return out.add(other.set(0.62 * far + 0.76 * round, 0.3 * far, 0.72 * far - 0.65 * round));
  };
  return {
    group,
    pose(seconds) {
      const k = moves.findLastIndex(({ at: from }) => seconds >= from);
      group.visible = k >= 0;
      if (k < 0) return;
      const { at: from, kind } = moves[k];
      const t = seconds - from;
      const time = SHARED.uTime.value;
      u.uClock.value = time * 1.8;
      const still = kind === 'gather' ? smooth(1.5, 4, t) : kind === 'beside' ? smooth(3.6, 5.6, t) : 0;
      u.uSpread.value = 0.12 + 0.3 * still;
      for (let i = 0; i < count; i++) {
        const child = i >= grown;
        const own = child ? seconds - young - 0.45 * (i - grown) : Math.max(0, t - 0.1 * i * (kind === 'feast' ? 1 : 0.4));
        go(kind, i, own, place);
        go(kind, i, own + 0.05, before);
        // Its nose is -Z.
        spot.copy(before).sub(place).normalize();
        // While they gather they turn to the one in the middle, and at the edge to what lies behind it.
        const held = kind === 'away' ? 1 - smooth(0.1 + 0.2 * (i % 3), 2 + 0.2 * (i % 3), t) : still;
        if (held && !child) spot.lerp(other.copy(place).negate().normalize(), held).normalize();
        face.lookAt(other.set(0, 0, 0), spot, UP);
        turn.setFromRotationMatrix(face);
        matrix.compose(place, turn, other.setScalar(child ? Math.max(1e-4, 0.62 * size * smooth(0, 1.4, own)) : size * (0.85 + 0.35 * ((i * 0.38) % 1))));
        hulls.setMatrixAt(i, matrix);
        boughs.setMatrixAt(i, matrix);
        roots.setMatrixAt(i, matrix);
        crowns.setMatrixAt(i, matrix);
        const [r, g, b] = STRANGERS[i % STRANGERS.length];
        const gone = kind === 'on' ? 1 - smooth(3.5, 5.5, t) * 0.55 : 1;
        for (let n = 0; n < 7; n++) { // blossoms, and the light it leaves behind
          spot.set(n < 5 ? Math.cos(n * 1.26) * 1.25 : 0, n < 5 ? 0.7 + 0.5 * Math.sin(n * 1.26) : 0, n < 5 ? -1.6 + n * 0.7 : 4 + 2.4 * (n - 5)).applyMatrix4(matrix);
          const shine = (n < 5 ? 0.5 : 0.5) * gone * (0.8 + 0.2 * Math.sin(time * 3 + n + i)) * (child ? smooth(0, 1, own) : 1);
          lights.set(i * 7 + n, spot.x, spot.y, spot.z, r * shine, g * shine, b * shine, size * (n < 5 ? 0.95 : 1.8));
        }
      }
      hulls.instanceMatrix.needsUpdate = boughs.instanceMatrix.needsUpdate = roots.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true;
      lights.done();
    },
  };
}

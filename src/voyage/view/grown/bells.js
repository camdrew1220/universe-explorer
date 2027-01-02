// The flowers of the great ship that carried me: pale bells that hang from hooked stems, closed to a
// narrow mouth. No other ship has any like them. They are long dead and give no light.

import * as THREE from 'three';
import { createRandom } from '../../rules/math.js';
import { smoothTube } from '../places/forms.js';
import { barkMaterial, grown } from '../places/grown.js';

const LOBES = 6;
/** How wide the bell is from its crown (0) to its lips (1). It swells, and draws together where it is closed. */
const PROFILE = new THREE.CatmullRomCurve3([[0.05, 0], [0.19, 0.05], [0.265, 0.2], [0.285, 0.42], [0.325, 0.64], [0.335, 0.8], [0.22, 0.95], [0.05, 1.02]].map(([r, t]) => new THREE.Vector3(r, t, 0)));

/** One bell, 1 long, hanging from 0 toward -Y. `petal` is where a spot lies: across its lobe (-1 to 1) and along. @param lobes fewer than all of them: one petal that has come loose */
export function bellGeometry(lobes = LOBES) {
  const ROWS = 26;
  const SIDES = Math.round(lobes * 8);
  const position = [];
  const petal = [];
  const index = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= ROWS; i++) {
    PROFILE.getPoint(i / ROWS, p);
    for (let j = 0; j <= SIDES; j++) {
      const a = (j / (LOBES * 8)) * Math.PI * 2;
      const across = 2 * ((j / 8) % 1) - 1;
      const keel = Math.cos(a * LOBES + Math.PI); // 1 in the middle of each lobe
      const r = p.x * (1 + (0.05 + 0.11 * p.y) * keel);
      position.push(Math.cos(a) * r, -p.y - 0.045 * keel * p.y ** 6, Math.sin(a) * r);
      petal.push(j === SIDES ? 1 : across, p.y);
      if (i && j) { const at = i * (SIDES + 1) + j; index.push(at, at - 1, at - SIDES - 1, at - 1, at - SIDES - 2, at - SIDES - 1); }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('fiber', new THREE.Float32BufferAttribute(petal.flatMap((v, i) => (i % 2 ? [v, 0] : [v])), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
const shortStem = () => smoothTube([0.14, 0.09, 0.04, -0.02].map((y) => new THREE.Vector3(0.02 * Math.sin(y * 40), y, 0)), () => 0.03, 6);
/** The stem: up from where it grows, over, and down to the crown. It ends at 0, pointing down. */
const stemGeometry = () => smoothTube(new THREE.CubicBezierCurve3(new THREE.Vector3(-0.62, -0.55, 0), new THREE.Vector3(-0.6, 0.35, 0), new THREE.Vector3(-0.02, 0.62, 0), new THREE.Vector3(0, -0.02, 0)).getPoints(22), (t) => 0.034 - 0.012 * t, 7);

/** What they are made of. @param shade how clearly they show in the dark, in `userData.uniforms.uShade` */
export const bellMaterial = (shade) => grown({
  tint: [0.34, 0.56, 0.68], rough: 0.5, rim: [0.1, 0.15, 0.18], smooth: true, fiber: true, side: THREE.DoubleSide,
  uniforms: { uShade: { value: shade } }, head: 'uniform float uShade;',
  shape: 'float seamAt = abs(vFiber.x), downAt = vFiber.y;',
  paint: 'float seam = smoothstep(0.8, 1.0, seamAt) * smoothstep(0.02, 0.3, downAt); diffuseColor.rgb *= 1.0 - 0.72 * seam;',
  light: `
      // Thin and pale as frost on glass: a little light of the sky goes through it, least where two petals lie on each other.
      float veins = pow(0.5 + 0.5 * cos(vFiber.x * 15.0), 5.0) * smoothstep(0.05, 0.4, downAt);
      float thin = mix(0.5, 1.0, smoothstep(0.0, 0.75, downAt)) * (1.0 - 0.28 * veins) * (1.0 - 0.75 * seam);
      float edgeOn = 1.0 - abs(dot(normalize(vViewPosition), normal));
      outgoingLight += vec3(0.4, 0.8, 1.0) * uShade * thin * (0.45 + 0.35 * normal.y + 0.6 * edgeOn * edgeOn);`,
});

/** @param list where they grow: `{ point, size, phase }`, in the measure of the ship @param shade how clearly they show in the dark @param short hang them straight down, without the hooked stem */
export function createBells(list, { shade = 0.3, short = false } = {}) {
  const group = new THREE.Group();
  const petals = bellMaterial(shade);
  const stems = new THREE.InstancedMesh(short ? shortStem() : stemGeometry(), barkMaterial({ tint: [0.13, 0.105, 0.09], rim: [0.3, 0.15, 0.1] }), list.length);
  const bells = new THREE.InstancedMesh(bellGeometry(), petals, list.length);
  const random = createRandom(23);
  const hook = short ? new THREE.Vector3(0, -0.12, 0) : new THREE.Vector3(0.62, 0.55, 0);
  const at = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  list.forEach((one, i) => {
    const s = one.size;
    turn.setFromEuler(new THREE.Euler(0.16 * (random() - 0.5), one.phase, 0.16 * (random() - 0.5)));
    at.copy(hook).multiplyScalar(s).applyQuaternion(turn).add(one.point);
    bells.setMatrixAt(i, matrix.compose(at, turn, size.setScalar(s)));
    stems.setMatrixAt(i, matrix);
  });
  for (const mesh of [stems, bells]) { mesh.frustumCulled = false; group.add(mesh); }
  return { group, bells, shade: petals.userData.uniforms.uShade };
}

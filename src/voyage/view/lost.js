// The lost ships: still ones of wood, and their echoes made of points of light.
// Every one faces the dark with its roots spread, and has the same small empty window.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { clamp, createRandom } from '../rules/math.js';
import { flowerGeometry, growRootSet, hullGeometry, hullPoint, merge, placeWindow, rootPoint, tubeGeometry, windowGeometry } from './shapes.js';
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

/** A ship made of points of light. `spread` moves its roots between trailing and open. */
export function createGhost({ size, color, density = 1, seed = 9, depthTest = true }) {
  const random = createRandom(seed + 100);
  const near = [];
  const wide = [];
  const kind = [];
  const add = (a, b, k) => { near.push(a.x, a.y, a.z); wide.push(b.x, b.y, b.z); kind.push(k, random()); };
  for (let i = 0; i < 3000 * density; i++) {
    const p = hullPoint(-4.1 + 7.2 * random(), random() * Math.PI * 2, 0.02);
    // Leave the window dark.
    if (p.y > 0 && Math.hypot(p.x, p.z + 2.9) < 0.42) continue;
    add(p, p, 0);
  }
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (const root of growRootSet(ROOTS, seed)) {
    for (let i = 0; i < 230 * density; i++) {
      const t = random();
      const off = 0.16 * (1 - t) * root.thick;
      rootPoint(root, t, { spread: 0.06, length: LENGTH }, a);
      rootPoint(root, t, { spread: 1, length: LENGTH }, b);
      const x = (random() - 0.5) * off * 2;
      const y = (random() - 0.5) * off * 2;
      a.x += x; b.x += x; a.y += y; b.y += y;
      add(a, b, 1);
    }
  }
  for (let i = 0; i < 14; i++) {
    const z = -1.6 + 4 * ((i * 0.618) % 1);
    const p = hullPoint(z, Math.PI / 2 + (((i * 0.381) % 1) - 0.5) * 2.6 - z * 0.42, 0.4);
    for (let k = 0; k < 60 * density; k++) {
      a.copy(p).add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.62));
      add(a, a, 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(near, 3));
  geometry.setAttribute('wide', new THREE.Float32BufferAttribute(wide, 3));
  geometry.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 2));
  const rgb = BLOSSOMS[color];
  const uniforms = {
    uSpread: { value: 0 }, uLight: { value: 0 }, uTime: SHARED.uTime, uPixels: SHARED.uPixels, uSize: { value: size },
    uColor: { value: new THREE.Color(...rgb) }, uLoose: { value: 0 },
  };
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 wide; attribute vec2 kind;
      uniform float uSpread, uTime, uPixels, uSize, uLight, uLoose;
      varying vec3 vColor; uniform vec3 uColor;
      void main() {
        vec3 p = mix(position, wide, uSpread);
        float t = uTime * 0.6 + kind.y * 40.0;
        p += vec3(sin(t), cos(t * 1.3), sin(t * 0.7)) * (0.03 + uLoose * (0.4 + 2.5 * kind.y));
        vec4 at = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * at;
        float wanted = uSize * (kind.x > 1.5 ? 0.085 : 0.05) * uPixels / max(1.0, -at.z);
        gl_PointSize = clamp(wanted, 1.5, 60.0);
        float faint = min(1.0, wanted * wanted / 2.25);
        float twinkle = 0.6 + 0.4 * sin(uTime * 2.0 + kind.y * 60.0);
        vColor = (kind.x > 1.5 ? uColor * 0.95 : mix(uColor, vec3(0.75, 0.85, 1.0), 0.15) * (kind.x > 0.5 ? 0.42 : 0.34)) * twinkle * uLight * faint;
      }`,
    fragmentShader: `
      varying vec3 vColor;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vColor * exp(-d * d * 4.0), 1.0); }`,
  }));
  points.frustumCulled = false;
  points.scale.setScalar(size);
  return { points, uniforms };
}

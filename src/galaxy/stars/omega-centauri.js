// Omega Centauri: the largest globular cluster of the Milky Way, about ten million stars.
//
// 17,557 of its brightest stars are in their measured places on Earth's sky, with their
// measured colors. How deep each lies is filled in from the shape of the cluster, and so are
// the many fainter ones. The rest are a glow, added up exactly along each line of sight.

import * as THREE from 'three';
import { KM_PER_LIGHT_YEAR, directionFromRaDec, displacementKm } from '../../core/frames.js';
import { getQuality } from '../../engine/quality.js';
import { decodeOmega, plummerDepth, plummerRadius } from './clusters.js';
import { absoluteMagnitude, layOut } from './swarm.js';

const FILE = new URL('../../../assets/stars/omega-centauri.bin', import.meta.url);
const SIZE = 27; // light-years: half of the stars lie within this on the sky
const FILLED = { 9000: 26000, 41000: 90000, 118000: 220000 }; // by the quality level's star count
const EDGE = 5; // the glow is drawn out to this many times its size
// Absolute magnitude and B-V along the paths old stars follow: how many, from, to, colors.
const KINDS = [
  [0.80, [4.6, 3.0], [0.46, 0.40]], // stars like the Sun, just running out of fuel
  [0.13, [3.0, 1.6], [0.50, 0.72]], // beginning to swell
  [0.05, [1.6, -0.5], [0.72, 1.00]], // red giants
  [0.02, [0.9, 0.2], [-0.12, 0.25]], // blue stars that burn helium
];

export async function create({ view, settings, work }, place) {
  const response = await fetch(FILE);
  if (!response.ok) throw new Error(`Omega Centauri: HTTP ${response.status}`);
  const measured = decodeOmega(await response.arrayBuffer());
  let state = 5139;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const { ra, dec, ly } = place.at;
  const [east, north, away] = [directionFromRaDec(ra + 90, 0), directionFromRaDec(ra, dec + 90), directionFromRaDec(ra, dec)];
  const filled = FILLED[getQuality(settings).starCount] ?? FILLED[41000];
  function* stars() {
    for (const star of measured) {
      const deep = plummerDepth(0.002 + 0.996 * random(), Math.hypot(star.east, star.north), SIZE);
      const [x, y, z] = ['x', 'y', 'z'].map((axis) => east[axis] * star.east + north[axis] * star.north + away[axis] * deep);
      yield { x, y, z, absolute: absoluteMagnitude(star.magnitude, ly), colorIndex: star.colorIndex };
    }
    for (const [share, [faint, bright], [from, to]] of KINDS) {
      for (let i = 0; i < filled * share; i++) {
        const radius = plummerRadius(0.0005 + 0.985 * random(), SIZE);
        const height = 2 * random() - 1;
        const angle = 2 * Math.PI * random();
        const flat = Math.sqrt(1 - height * height);
        const along = random() ** 1.6;
        yield {
          x: radius * flat * Math.cos(angle), y: radius * flat * Math.sin(angle), z: radius * height,
          absolute: faint + (bright - faint) * along, colorIndex: from + (to - from) * along + (random() - 0.5) * 0.06,
        };
      }
    }
  }
  const count = KINDS.reduce((sum, [share]) => sum + Math.ceil(filled * share), measured.length);
  let swarm;
  await work.add('stars', layOut(stars(), count, (made) => { swarm = made; }));

  const uniforms = { uEye: { value: new THREE.Vector3() }, uShare: { value: 0 }, uDim: { value: 1 } };
  const glow = new THREE.Mesh(new THREE.SphereGeometry(SIZE * EDGE, 48, 24), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `
      varying vec3 vPlace;
      void main() { vPlace = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec3 vPlace;
      uniform vec3 uEye; // from the middle, in light-years
      uniform float uShare, uDim;
      // Starlight between the eye and far away, for a cluster of this size that follows Plummer's law.
      float glow(vec3 o, vec3 d, float size) {
        float middle = -dot(o, d), near2 = dot(o, o) - middle * middle + size * size;
        float u = -middle, w = near2 + u * u;
        float before = u * (2.0 * w + near2) / (w * sqrt(w));
        return size * size * size * size * (2.0 - before) / (3.0 * near2 * near2);
      }
      void main() {
        vec3 d = normalize(vPlace - uEye);
        float old = glow(uEye, d, ${SIZE.toFixed(1)}), heart = glow(uEye, d, ${(SIZE * 0.4).toFixed(1)});
        gl_FragColor = vec4((vec3(1.0, 0.72, 0.44) * old * 0.20 + vec3(1.0, 0.80, 0.54) * heart * 0.16) * uShare * uDim, 0.0);
      }`,
  }));
  glow.frustumCulled = false;
  glow.renderOrder = 1;

  return {
    object: new THREE.Group().add(glow, swarm.points),
    update({ km, nearKm, shownSeconds }) {
      const lightYears = nearKm / KM_PER_LIGHT_YEAR;
      const share = Math.min(1, shownSeconds / 2) * (1 - THREE.MathUtils.smoothstep(lightYears, 2000, 4000));
      const eye = displacementKm(place.position, view.cameraPosition());
      uniforms.uEye.value.copy(eye).divideScalar(KM_PER_LIGHT_YEAR);
      uniforms.uShare.value = share;
      uniforms.uDim.value = 0.22 + 0.78 * THREE.MathUtils.smoothstep(lightYears, 10, 150); // the eye adapts inside
      swarm.set({ share: share * 0.72, pixelRatio: view.size.pixelRatio, power: km / nearKm });
    },
    dispose() {
      swarm.dispose();
      glow.geometry.dispose();
      glow.material.dispose();
    },
  };
}

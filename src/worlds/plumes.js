// Enceladus's water jets: narrow fans of ice above the four long cracks at the
// south pole, inside a wide faint haze. Fine ice throws light forward, so they
// are brightest with the Sun behind them.
//
// Each jet is one soft strip that turns about its own axis to face the camera.

import * as THREE from 'three';
import { NOISE } from './glsl.js';

const JETS_PER_CRACK = 11;
const CRACKS = 4;
const ROWS = 14;

/** Repeatable numbers from 0 to 1, so the jets never move between visits. */
function dice(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** Where each jet starts and points, in moon radii. */
function placeJets() {
  const roll = dice(4111);
  const jets = [];
  for (let crack = 0; crack < CRACKS; crack++) {
    for (let i = 0; i < JETS_PER_CRACK; i++) {
      const x = (crack - 1.5) * 0.14 + (roll() - 0.5) * 0.02; // cracks lie about 35 km apart
      const z = ((i + roll()) / JETS_PER_CRACK - 0.5) * 0.5;
      const base = new THREE.Vector3(x, -Math.sqrt(1 - x * x - z * z), z);
      const lean = new THREE.Vector3((roll() - 0.5) * 0.36, (roll() - 0.5) * 0.1, (roll() - 0.5) * 0.36);
      jets.push({
        base, axis: base.clone().add(lean).normalize(),
        length: 0.35 + 0.85 * roll() ** 2, width: 0.010 + 0.012 * roll(), spread: 0.09 + 0.10 * roll(),
        strength: 0.35 + 0.65 * roll(), seed: roll() * 50,
      });
    }
  }
  // The haze that the jets blend into.
  for (const [x, z, strength] of [[0, 0, 0.42], [-0.12, 0.09, 0.2], [0.13, -0.08, 0.2]]) {
    const base = new THREE.Vector3(x, -Math.sqrt(1 - x * x - z * z) * 0.97, z);
    jets.push({ base, axis: new THREE.Vector3(x, -1, z).normalize(), length: 1.6, width: 0.17, spread: 0.42, strength, seed: 80 + x * 100 });
  }
  return jets;
}

export function createPlumes() {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3() }, uLight: { value: 1 } },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 axis;
      attribute vec4 form;  // length, width at the ground, spread, strength
      attribute vec3 place; // across (-1 to 1), up (0 to 1), seed
      uniform vec3 uEye;
      varying vec3 vPlace, vStrip;
      varying float vStrength;
      void main() {
        vec3 at = position + axis * place.y * form.x;
        vec3 side = cross(axis, uEye - at);
        side /= max(length(side), 1e-4);
        float wide = form.y + form.z * place.y * form.x;
        vPlace = at + side * place.x * wide * 2.2;
        vStrip = place;
        // The same ice spread over a wider fan looks fainter.
        vStrength = form.w * form.y / wide * 2.2;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vPlace, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vPlace, vStrip;
      varying float vStrength;
      uniform vec3 uEye, uSun;
      uniform float uLight;
      ${NOISE}
      void main() {
        #include <logdepthbuf_fragment>
        vec3 D = normalize(vPlace - uEye);
        float ahead = max(dot(D, uSun), 0.0);
        float across = vStrip.x * 2.2;
        float shape = (exp(-across * across) - 0.008) * smoothstep(1.0, 0.25, vStrip.y);
        float wisps = 1.0 + 0.45 * noised(vec3(across * 2.2, vStrip.y * 2.5, vStrip.z)).w;
        // Sunlit only above the moon's own shadow.
        float down = -dot(vPlace, uSun);
        float open = down < 0.0 ? 1.0 : smoothstep(0.98, 1.02, length(vPlace + uSun * down));
        float light = 0.006 + 0.36 * pow(ahead, 7.0);
        gl_FragColor = vec4(vec3(0.86, 0.93, 1.0) * max(shape, 0.0) * wisps * vStrength * open * light * uLight, 0.0);
      }`,
  });

  const position = [];
  const axis = [];
  const form = [];
  const place = [];
  const index = [];
  for (const jet of placeJets()) {
    const first = position.length / 3;
    for (let row = 0; row <= ROWS; row++) {
      for (const across of [-1, 1]) {
        position.push(...jet.base.toArray());
        axis.push(...jet.axis.toArray());
        form.push(jet.length, jet.width, jet.spread, jet.strength);
        place.push(across, row / ROWS, jet.seed);
      }
      if (row < ROWS) {
        const a = first + row * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('axis', new THREE.Float32BufferAttribute(axis, 3));
  geometry.setAttribute('form', new THREE.Float32BufferAttribute(form, 4));
  geometry.setAttribute('place', new THREE.Float32BufferAttribute(place, 3));
  geometry.setIndex(index);
  // The strips open up in the shader, so give the culling test their true reach.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -1.5, 0), 2.2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 15;
  return mesh;
}

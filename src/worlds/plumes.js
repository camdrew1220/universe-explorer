// Enceladus's water jets: thin fans of ice above the south pole, brightest with
// the Sun behind them.

import * as THREE from 'three';
import { NOISE } from './glsl.js';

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
      varying vec3 vPlace;
      varying vec2 vUv;
      void main() {
        vPlace = position; vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vPlace;
      varying vec2 vUv;
      uniform vec3 uEye, uSun;
      uniform float uLight;
      ${NOISE}
      void main() {
        #include <logdepthbuf_fragment>
        vec3 D = normalize(vPlace - uEye);
        float ahead = max(dot(D, uSun), 0.0);
        float jets = 0.35 + 0.9 * max(0.0, noised(vec3(vUv.x * 34.0, vUv.y * 1.2, 2.0)).w + 0.35 * noised(vec3(vUv.x * 90.0, vUv.y * 2.0, 7.0)).w);
        float rise = exp(-vUv.y * 4.2) * smoothstep(1.0, 0.6, vUv.y);
        float ends = smoothstep(0.0, 0.4, vUv.x) * smoothstep(1.0, 0.6, vUv.x);
        // Sunlit only above the moon's own shadow.
        float down = -dot(vPlace, uSun);
        float open = down < 0.0 ? 1.0 : smoothstep(0.98, 1.02, length(vPlace + uSun * down));
        float light = 0.006 + 0.16 * pow(ahead, 10.0);
        gl_FragColor = vec4(vec3(0.86, 0.93, 1.0) * jets * rise * ends * ends * open * light * uLight, 0.0);
      }`,
  });
  // Four parallel cracks, each with a curtain that leans outward and widens.
  const positions = [];
  const uvs = [];
  const index = [];
  const across = 40;
  const up = 12;
  const height = 1.1; // moon radii
  for (let crack = 0; crack < 4; crack++) {
    const x = (crack - 1.5) * 0.14;
    const base = positions.length / 3;
    for (let j = 0; j <= up; j++) {
      for (let i = 0; i <= across; i++) {
        const h = (j / up) * height;
        const z = (i / across - 0.5) * 0.5;
        const y = -Math.sqrt(Math.max(0, 1 - x * x - z * z)) * 0.995;
        positions.push(x + x * h * 1.1 + 0.02 * Math.sin(i * 0.5 + crack), y - h, z * (1 + h * 0.9));
        uvs.push(i / across, j / up);
        if (i < across && j < up) {
          const a = base + j * (across + 1) + i;
          index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 15;
  return mesh;
}

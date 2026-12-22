// The optional belt overlay. With it off, nothing is drawn: a ship crossing
// either belt would almost certainly see no asteroid at all.

import * as THREE from 'three';
import { AU_KM } from '../core/units.js';
import { kuiperBelt, mainBelt, trojans } from './belt-model.js';

const VERTEX = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform float uPixels;
  varying float vFade;
  void main() {
    vec4 seen = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * seen;
    float au = length(seen.xyz) / ${AU_KM.toFixed(1)};
    vFade = smoothstep(0.02, 0.25, au);
    gl_PointSize = uPixels * clamp(3.2 / pow(au + 0.35, 0.35), 1.6, 3.6);
    #include <logdepthbuf_vertex>
  }`;
const FRAGMENT = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  uniform vec3 uColor;
  uniform float uAmount;
  varying float vFade;
  void main() {
    #include <logdepthbuf_fragment>
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(uColor * uAmount * vFade * smoothstep(1.0, 0.1, d), 0.0);
  }`;

export function createBelts(system, quality) {
  const group = new THREE.Group();
  const many = quality.starCount >= 9000 ? 1 : 0.4;
  const add = (points, color, amount) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
    const cloud = new THREE.Points(geometry, new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { uColor: { value: new THREE.Vector3(...color) }, uAmount: { value: amount }, uPixels: { value: 1 } },
      transparent: true, depthWrite: false,
      // The brighter dot wins, so crowded parts keep their color instead of turning white.
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    }));
    cloud.frustumCulled = false;
    cloud.renderOrder = 4;
    group.add(cloud);
  };
  add(mainBelt(Math.round(26000 * many)), [1.0, 0.68, 0.36], 0.34);
  add(trojans(Math.round(4000 * many), system.get('jupiter').position), [0.62, 0.92, 0.52], 0.34);
  add(kuiperBelt(Math.round(24000 * many)), [0.42, 0.68, 1.0], 0.36);
  return {
    group,
    setPixelRatio(ratio) {
      for (const cloud of group.children) cloud.material.uniforms.uPixels.value = ratio;
    },
    dispose() {
      for (const cloud of group.children) {
        cloud.geometry.dispose();
        cloud.material.dispose();
      }
    },
  };
}

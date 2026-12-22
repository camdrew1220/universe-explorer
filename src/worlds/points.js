// Worlds too small to show a disk, drawn as points of light. The points are as
// small as the screen allows; only their brightness changes.

import * as THREE from 'three';

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));

export function createPoint(color) {
  const tint = new THREE.Color(color);
  tint.multiplyScalar(1 / Math.max(tint.r, tint.g, tint.b));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    uniforms: { uColor: { value: tint }, uBrightness: { value: 0 }, uSize: { value: 5 } },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float uSize;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = uSize;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uColor;
      uniform float uBrightness, uSize;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 d = (gl_PointCoord - 0.5) * uSize;
        float core = exp(-dot(d, d) / (2.0 * 0.075 * uSize * uSize / 5.0));
        gl_FragColor = vec4(uColor * uBrightness * core, 0.0);
      }`,
  });
  const point = new THREE.Points(geometry, material);
  point.frustumCulled = false;
  point.renderOrder = 6;
  point.visible = false;
  return point;
}

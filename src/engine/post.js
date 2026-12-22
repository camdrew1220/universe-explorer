// Default final step: filmic tone mapping (ACES fit by Narkowicz) and sRGB.
// The sky system replaces this with bloom and glare through view.setPost.

import * as THREE from 'three';

export function createBasicPost() {
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: { image: { value: null } },
    vertexShader: `
      in vec3 position;
      out vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      precision highp float;
      uniform sampler2D image;
      in vec2 vUv;
      out vec4 outColor;
      void main() {
        vec3 c = max(texture(image, vUv).rgb, 0.0);
        c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        outColor = vec4(c, 1.0);
      }`,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, material);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  return {
    setSize() {},
    render(renderer, hdrTarget) {
      material.uniforms.image.value = hdrTarget.texture;
      renderer.render(scene, camera);
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

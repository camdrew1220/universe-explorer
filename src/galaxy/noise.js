// A small block of 3D noise that repeats, made once on the graphics card and shared by the
// galaxy, nebulae and Imagined regions. Channels: large lumps, fine lumps, cloud, wisps.

import * as THREE from 'three';
import { compile } from '../engine/compile.js';
import { DETAIL, NOISE } from '../title/cathedral/bake.js';

const SIZE = 64;

export function createNoise(renderer) {
  const target = new THREE.WebGL3DRenderTarget(SIZE, SIZE, SIZE, { type: THREE.UnsignedByteType, depthBuffer: false });
  const { texture } = target;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.mipmapsAutoUpdate = false; // only once, when the last slice is done
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uLayer: { value: 0 } },
    vertexShader: `
      in vec3 position;
      out vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      precision highp float;
      precision highp int;
      in vec2 vUv;
      out vec4 outColor;
      uniform float uLayer;
      ${NOISE}${DETAIL}`,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, material);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  let done = 0;

  return {
    texture,
    get ready() { return done >= SIZE; },
    compile: () => compile(renderer, scene, camera, target),
    /** Make up to `slices` more of the 64 slices. */
    step(slices) {
      if (done >= SIZE) return;
      const before = renderer.getRenderTarget();
      for (let n = 0; n < slices && done < SIZE; n++) {
        material.uniforms.uLayer.value = (done + 0.5) / SIZE;
        texture.mipmapsAutoUpdate = done === SIZE - 1;
        renderer.setRenderTarget(target, done);
        renderer.render(scene, camera);
        done += 1;
      }
      renderer.setRenderTarget(before);
      if (done >= SIZE) material.dispose();
    },
  };
}

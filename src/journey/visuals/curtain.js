// Darkness over the whole picture, 0 to 1. What else is drawn in front of the ship is under it.

import * as THREE from 'three';

export function createCurtain(view, ...others) {
  const layer = view.addLayer({ name: 'curtain', order: 100, near: 0.1, far: 10, flat: true });
  const uDark = { value: 0 };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, uniforms: { uDark },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform float uDark; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, uDark); }',
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 1;
  layer.scene.add(...others, mesh);
  return {
    update(dark) {
      uDark.value = dark * dark * (3 - 2 * dark);
      mesh.visible = dark > 0;
    },
  };
}

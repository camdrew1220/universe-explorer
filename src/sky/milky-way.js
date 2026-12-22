// The Milky Way: a map of the whole sky made from Gaia's star measurements,
// in galactic coordinates with the galactic center in the middle.

import * as THREE from 'three';
import { directionFromGalactic } from '../core/frames.js';

const MAP_URL = new URL('../../assets/sky/milky-way.jpg', import.meta.url).href;
const BRIGHTNESS = 0.32;

export function createMilkyWay(renderer) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    uniforms: { map: { value: null }, brightness: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = vec2(1.0 - uv.x, uv.y); // seen from inside, longitude grows to the left
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform float brightness;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(map, vUv).rgb;
        float light = dot(c, vec3(0.2126, 0.7152, 0.0722));
        // The map's bright parts are strongly tinted. Ease that toward what a
        // long exposure shows, and lift the faint outer haze a little.
        c = mix(vec3(light), c, 0.62) * (0.75 + 0.5 / (1.0 + 12.0 * light));
        // Its brightest clouds were clipped to flat white. Give them back some
        // brightness and the warm color of the old stars there.
        c *= mix(vec3(1.0), vec3(1.6, 1.36, 1.06), light * light);
        gl_FragColor = vec4(c * brightness, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 96, 48), material);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(
    new THREE.Vector3().copy(directionFromGalactic(0, 0)),
    new THREE.Vector3().copy(directionFromGalactic(0, 90)),
    new THREE.Vector3().copy(directionFromGalactic(270, 0)),
  ));
  mesh.frustumCulled = false;
  mesh.renderOrder = 0;
  mesh.visible = false;

  const ready = new THREE.TextureLoader().loadAsync(MAP_URL).then((texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    material.uniforms.map.value = texture;
    mesh.visible = true;
  });

  return {
    mesh,
    ready,
    update(dimming) {
      material.uniforms.brightness.value = BRIGHTNESS * dimming;
    },
  };
}

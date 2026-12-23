// The Milky Way: the added light of 1.8 billion stars measured by Gaia, in
// galactic coordinates with the galactic center in the middle. Brightness is a
// sharp one-channel map and color a small one, which keeps memory low.

import * as THREE from 'three';
import { directionFromGalactic } from '../core/frames.js';

const FOLDER = new URL('../../assets/sky/', import.meta.url);
const BRIGHTNESS = 0.19;

export function createMilkyWay(renderer) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    uniforms: { map: { value: null }, tint: { value: null }, brightness: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = 1.0 - uv; // seen from inside, longitude grows to the left; row 0 is north
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map, tint;
      uniform float brightness;
      varying vec2 vUv;
      // A smooth curve through the map's pixels, so they never show as squares.
      float smoothMap(vec2 uv) {
        vec2 size = vec2(textureSize(map, 0));
        vec2 at = uv * size - 0.5, f = fract(at);
        at -= f;
        vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0, w3 = f * f * f / 6.0;
        vec2 w1 = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f);
        vec2 g0 = w0 + w1, g1 = 1.0 - g0;
        vec2 a = (at - 0.5 + w1 / g0) / size, b = (at + 1.5 + w3 / g1) / size;
        return g0.y * (g0.x * textureLod(map, a, 0.0).r + g1.x * textureLod(map, vec2(b.x, a.y), 0.0).r)
          + g1.y * (g0.x * textureLod(map, vec2(a.x, b.y), 0.0).r + g1.x * textureLod(map, b, 0.0).r);
      }
      void main() {
        float zoom = fwidth(vUv.y) * float(textureSize(map, 0).y); // map pixels per screen pixel
        float coded = texture2D(map, vUv).r;
        if (zoom < 1.0) coded = mix(smoothMap(vUv), coded, smoothstep(0.7, 1.0, zoom));
        float light = coded * coded * coded; // stored as a cube root
        // A long exposure: darken the empty sky, hold back the bright center.
        light = max(light - 0.0026, 0.0);
        light = light / (light + 0.14);
        vec3 c = pow(texture2D(tint, vUv).rgb, vec3(1.5));
        gl_FragColor = vec4(c * light * brightness, 1.0);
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
  mesh.name = 'milky-way';

  const load = async (name, format, colorSpace) => {
    const response = await fetch(new URL(name, FOLDER));
    if (!response.ok) throw new Error(`Milky Way map: HTTP ${response.status}`);
    const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
    const texture = new THREE.Texture(bitmap);
    texture.format = format;
    texture.colorSpace = colorSpace;
    texture.flipY = false;
    texture.wrapS = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    renderer.initTexture(texture);
    bitmap.close();
    return texture;
  };

  let shown = 0; // width of the map in use, in thousands of pixels
  async function show(textureSize) {
    const wanted = textureSize >= 2048 && renderer.capabilities.maxTextureSize >= 8192 ? 8 : 4;
    if (wanted <= shown) return;
    const [map, tint] = await Promise.all([
      load(`milky-way-light-${wanted}k.jpg`, THREE.RedFormat, THREE.NoColorSpace),
      material.uniforms.tint.value ?? load('milky-way-color-1k.jpg', THREE.RGBAFormat, THREE.NoColorSpace),
    ]);
    material.uniforms.map.value?.dispose();
    material.uniforms.map.value = map;
    material.uniforms.tint.value = tint;
    shown = wanted;
    mesh.visible = true;
  }

  return {
    mesh,
    /** Loads the map that suits a quality level's texture size. */
    show,
    update(dimming) {
      material.uniforms.brightness.value = BRIGHTNESS * dimming;
      mesh.visible = shown > 0 && dimming > 0;
    },
  };
}

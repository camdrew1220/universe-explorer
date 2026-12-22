// Real stars, drawn as soft points at their measured directions. They do not
// twinkle: that comes from Earth's air, and there is none out here.

import * as THREE from 'three';
import { getQuality } from '../engine/quality.js';
import { decodeStars } from './star-catalog.js';

const STARS_URL = new URL('../../assets/sky/stars.bin', import.meta.url);
const SPHERE = 40; // any radius inside the sky layer

export function createStars({ settings, events }) {
  const geometry = new THREE.BufferGeometry();
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: { pixelRatio: { value: 1 }, brightness: { value: 1 } },
    vertexShader: `
      attribute float magnitude;
      uniform float pixelRatio;
      varying vec3 vColor;
      varying float vSharpness;
      varying float vHalo; // brighter stars get a faint wide glow, which shows their color
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        // The real range from Sirius to the faintest star here is over
        // a million to 1. The power squeezes it into what a screen can show.
        float light = pow(10.0, -0.4 * 0.68 * magnitude);
        float bright = smoothstep(3.0, -1.5, magnitude);
        float sigma = pixelRatio * mix(0.6, 1.05, bright);
        vHalo = 0.05 * bright;
        gl_PointSize = ceil(sigma * mix(7.0, 20.0, bright));
        vSharpness = gl_PointSize * gl_PointSize / (2.0 * sigma * sigma);
        vColor = color * min(light * 4.6, 14.0);
      }`,
    fragmentShader: `
      uniform float brightness;
      varying vec3 vColor;
      varying float vSharpness;
      varying float vHalo; // brighter stars get a faint wide glow, which shows their color
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = dot(p, p) * vSharpness;
        float glow = exp(-d) + vHalo * exp(-d * 0.07) * smoothstep(0.25, 0.1, dot(p, p));
        gl_FragColor = vec4(vColor * glow * brightness, 1.0);
      }`,
    vertexColors: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 1;
  points.visible = false;

  const applyQuality = () => geometry.setDrawRange(0, getQuality(settings).starCount);
  applyQuality();
  events.on('settings:changed', ({ key }) => { if (key === 'quality') applyQuality(); });

  const ready = fetch(STARS_URL).then((response) => {
    if (!response.ok) throw new Error(`Star catalog: HTTP ${response.status}`);
    return response.arrayBuffer();
  }).then((buffer) => {
    const { directions, magnitudes, colors } = decodeStars(buffer);
    geometry.setAttribute('position', new THREE.BufferAttribute(directions.map((v) => v * SPHERE), 3));
    geometry.setAttribute('magnitude', new THREE.BufferAttribute(magnitudes, 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    points.visible = true;
  });

  return {
    points,
    ready,
    update(dimming, pixelRatio) {
      material.uniforms.brightness.value = dimming;
      material.uniforms.pixelRatio.value = pixelRatio;
    },
  };
}

// The pattern of the Sun's streamers, kept in a picture. It takes ten layers of noise for nearly
// every pixel on screen, but it only depends on where the Sun is seen from, not on where the
// camera looks. So while the ship is not hurrying past, a few rows are renewed each frame, which
// also lets the pattern drift, and the corona (sun.js) reads the rest.
//
// Across, the picture goes around the Sun. Up, it goes away from its middle, by the angle seen
// from the ship: 0 at the bottom, and the edge of the corona at the top.

import * as THREE from 'three';
import { NOISE, SMOOTH_NOISE } from './glsl.js';
import { createSweep } from './sweep.js';

const WIDTH = 6144; // about five for each of the finest hairs
const HEIGHT = 1536;

/** GLSL for the pattern itself: `streamers(n, r, time)`, `n` from the Sun's middle and `r` how far out, in radii. */
export const STREAMERS = /* glsl */`
  float streamers(vec3 n, float r, float time) {
    float wide = fbm(n * 2.4 + 4.0, 3);
    vec3 lean = n + sin(n.yzx * 5.0 + n.zxy * 3.0) * 0.012 * (r - 1.0); // streamers bend slightly as they rise
    float fine = fbm(lean * 11.0 + vec3(0.0, time * 0.004, 0.0), 4);
    float hair = fbm(lean * 48.0 + vec3(0.0, time * 0.01, 0.0), 3);
    return 0.45 + 0.8 * wide + 1.35 * fine + 0.75 * hair;
  }`;

/** @param reach how far out the corona is drawn, in radii */
export function createStreamers(renderer, reach) {
  const uniforms = { uPlane: { value: new THREE.Matrix3() }, uAway: { value: 5 }, uTime: { value: 0 }, uWidest: { value: 1 } };
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  target.scissorTest = true;
  const material = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms,
    vertexShader: `in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `precision highp float;
      in vec2 vUv;
      out vec4 outColor;
      uniform mat3 uPlane;
      uniform float uAway, uTime, uWidest;
      ${NOISE}
      ${SMOOTH_NOISE}
      ${STREAMERS}
      void main() {
        float around = vUv.x * 6.283185307, off = vUv.y * uWidest;
        vec3 n = uPlane * vec3(cos(around) * cos(off), sin(around) * cos(off), sin(off));
        outColor = vec4(streamers(n, uAway * sin(off), uTime));
      }`,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, material);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  const sweep = createSweep(HEIGHT);

  return {
    texture: target.texture,
    /** The angle from the Sun's middle to the top of the picture. */
    get widest() { return uniforms.uWidest.value; },
    /**
     * Call once a frame while the Sun is large. @returns {boolean} true if the picture may be used
     * @param plane axes: two across the view and one toward the ship, @param away the ship's distance in radii
     */
    update(plane, away, time) {
      const widest = Math.asin(Math.min(1, reach / away));
      const { from, to, usable } = sweep.next([...plane.elements, widest]);
      if (to === from) return usable;
      uniforms.uPlane.value.copy(plane);
      uniforms.uAway.value = away;
      uniforms.uTime.value = time;
      uniforms.uWidest.value = widest;
      if (target.width !== WIDTH) target.setSize(WIDTH, HEIGHT);
      target.scissor.set(0, from, WIDTH, to - from);
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
      return usable;
    },
    dispose() { for (const item of [target, material, geometry]) item.dispose(); },
  };
}

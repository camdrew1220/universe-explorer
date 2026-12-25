// Home, from beyond the wall: one warm point of light. It reddens and dims as the wall's cloud closes over it,
// and in the stillness it comes back. Whoever looks elsewhere then sees soft waves of its light come
// from its side of the sky, one with every breath of the ship, until they turn around.

import * as THREE from 'three';
import { displacementKm } from '../../core/frames.js';
import { BREATH_SECONDS } from '../timeline.js';

const GOLD = new THREE.Vector3(1, 0.78, 0.50);
const ORANGE = new THREE.Vector3(1, 0.42, 0.13);
const RED = new THREE.Vector3(0.85, 0.09, 0.03);
/** Its color, from 0 as it is to 1 as the last of its light. */
export function homeTint(red, tint) {
  return red < 0.5 ? tint.lerpVectors(GOLD, ORANGE, red * 2) : tint.lerpVectors(ORANGE, RED, red * 2 - 1);
}

export function createHome(ctx) {
  const { view, atlas } = ctx;
  const sun = atlas.get('sun').position;
  const tint = new THREE.Vector3();
  const uniforms = {
    uNoise: { value: ctx.noise }, uFromView: { value: new THREE.Matrix3() }, uLens: { value: new THREE.Vector2() }, uHome: { value: new THREE.Vector3() }, uTint: { value: tint },
    uPoint: { value: 0 }, uSunk: { value: 0 }, uRed: { value: 0 }, uWave: { value: -9 }, uWaves: { value: 0 },
  };
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const object = new THREE.Mesh(triangle, new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D uNoise;
      uniform mat3 uFromView;
      uniform vec2 uLens; // tangents of half the view
      uniform vec3 uHome, uTint; // the way to it, its color
      uniform float uPoint, uSunk, uRed, uWave, uWaves; // how far a wave has come, in radians
      varying vec2 vAt;
      void main() {
        vec3 ray = normalize(uFromView * vec3(vAt * uLens, -1.0)), gap = ray - uHome;
        float off = 2.0 * asin(min(0.5 * length(gap), 1.0)); // radians from home, exact beside it
        // As it sinks it is spread out by what comes to hang in front of it.
        float s = mix(0.0031, 0.0085, uSunk), core = exp(-off * off / (s * s));
        float glow = 0.060 / (1.0 + pow(off / 0.010, 2.0)) + 0.040 * exp(-off / 0.045) + 0.006 * exp(-off / 0.2);
        vec3 light = (mix(uTint, vec3(1.0), 0.45 * (1.0 - uRed) * (1.0 - uSunk)) * core * mix(mix(11.0, 2.4, uRed), 1.0, uSunk) + uTint * mix(vec3(1.0), vec3(1.0, 0.72, 0.52), smoothstep(0.004, 0.06, off)) * glow * mix(3.2, 2.0, uSunk)) * uPoint;
        if (uWaves > 0.0) {
          float behind = uWave - off, wave = behind < 0.0 ? exp(-behind * behind / 0.05) : exp(-behind / 0.42);
          float ripple = 0.55 + 1.5 * (textureLod(uNoise, ray * 0.45 + 0.3, 1.0).b - 0.5) + 0.8 * (textureLod(uNoise, ray.zxy * 1.3, 0.0).b - 0.5);
          light += uTint * uWaves * (wave * max(ripple, 0.0) * 0.15 * exp(-uWave * 0.40) + 0.055 * exp(-off / 0.8)) * smoothstep(0.25, 1.2, off);
        }
        gl_FragColor = vec4(light, 1.0);
      }`,
  }));
  object.frustumCulled = false;
  object.renderOrder = 400; // over everything else
  object.visible = false;

  return {
    object, tint,
    update({ lights, phase, seconds, breath }) {
      homeTint(lights.red, tint);
      object.visible = lights.home > 0;
      if (!object.visible) return;
      const { width, height } = view.size;
      const tall = Math.tan((view.camera.fov * Math.PI) / 360);
      uniforms.uLens.value.set((tall * width) / height, tall);
      const q = view.camera.orientation;
      uniforms.uFromView.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)));
      const { x, y, z } = displacementKm(view.cameraPosition(), sun);
      uniforms.uHome.value.set(x, y, z).normalize();
      uniforms.uSunk.value = lights.sunk;
      uniforms.uRed.value = lights.red;
      const isStill = phase === 'still';
      uniforms.uPoint.value = lights.home * (isStill ? 0.75 + 0.6 * breath : 1);
      uniforms.uWaves.value = isStill ? lights.home : 0;
      uniforms.uWave.value = ((seconds % BREATH_SECONDS) / BREATH_SECONDS) * 5.4 - 0.4;
    },
  };
}

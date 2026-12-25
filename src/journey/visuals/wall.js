// The oldest light there is, drawn as what it is from Earth: a sphere around home. The ship nears it
// from inside, so it brightens ahead long before it fills the view; passes through, when it is all
// there is; and looks back at it from beyond, where home sinks behind it. A simple first version.

import * as THREE from 'three';
import { KM_PER_LIGHT_YEAR, displacementKm, distanceKm } from '../../core/frames.js';
import { length } from '../../core/vec3.js';
import { WALL_SHORT_OF_REST_LY } from '../path.js';

const GLY = KM_PER_LIGHT_YEAR * 1e9;

export function createWall(ctx) {
  const { view, atlas } = ctx;
  const home = atlas.get('sun').position;
  const radius = distanceKm(home, atlas.get('edge').position) / GLY - WALL_SHORT_OF_REST_LY / 1e9;
  const uniforms = {
    uNoise: { value: ctx.noise }, uFromView: { value: new THREE.Matrix3() }, uLens: { value: new THREE.Vector2() }, uHome: { value: new THREE.Vector3() },
    uFar: { value: 0 }, uWall: { value: 0 }, uMist: { value: 0 }, uBank: { value: 0 }, uSunk: { value: 0 }, uPoint: { value: 0 }, uRed: { value: 0 }, uPulse: { value: 1 }, uTime: { value: 0 },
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
      uniform vec3 uHome; // the way to it
      uniform float uFar; // the ship's distance from home, in billions of light-years
      uniform float uWall, uMist, uBank, uSunk, uPoint, uRed, uPulse, uTime;
      varying vec2 vAt;
      const mat3 TURN = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.00, 0.48, 0.64, 0.60);
      float grain(vec3 p) { return textureLod(uNoise, p, 0.0).r - 0.5; }
      float ripples(vec3 p) { return grain(TURN * p * 0.9) * 0.8 + grain(p.zxy * 2.3 + 0.61) * 0.5 + grain(TURN * p.yzx * 5.1 + 0.17) * 0.3; }
      void main() {
        vec3 ray = normalize(uFromView * vec3(vAt * uLens, -1.0));
        float toHome = dot(ray, uHome);
        vec3 deep = vec3(0.62, 0.17, 0.07), warm = vec3(1.0, 0.50, 0.20), pale = vec3(1.0, 0.76, 0.48);
        vec3 light = vec3(0.0);
        if (uWall > 0.0) {
          // How far it is this way, to a sphere around home.
          float along = uFar * toHome, far = along + sqrt(max(along * along + ${(radius ** 2).toFixed(4)} - uFar * uFar, 0.0));
          float near = exp(-far / 5.5), r = ripples(-uHome * uFar * 0.05 + ray * far * 0.05 + 0.3);
          // From far away it is a small glow straight ahead, which widens until it is all around.
          float spread = 0.17 + 2.4 * pow(uFar / ${radius.toFixed(4)}, 8.0), aside = acos(clamp(-toHome, -1.0, 1.0)) / spread;
          light += mix(deep, warm, near) * uWall * (0.3 + 0.7 * near) * exp(-aside * aside) * (0.75 + 0.5 * r) * 0.95;
        }
        if (uMist > 0.0) {
          float r = ripples(ray * 0.33 + vec3(0.0, 0.0, uTime * 0.004));
          float thin = smoothstep(0.0, 0.55, uMist * 1.15 + r * 0.6 - 0.12) * uMist;
          light += mix(warm, pale, uMist * 0.7 + r * 0.4) * thin * (0.72 + 0.35 * r);
        }
        float off = acos(clamp(toHome, -1.0, 1.0)); // radians from home
        if (uBank > 0.0) {
          float r = ripples(ray * 0.6 + 0.4), wide = exp(-pow(off / 0.85, 2.0)) * 0.6 + exp(-pow(off / 0.34, 2.0)) * 0.4;
          light += mix(deep, warm, 0.25 + 0.5 * wide + 0.3 * r) * uBank * wide * (0.62 + 0.75 * r) * 0.34;
        }
        if (uPoint > 0.0) {
          // One warm light. As it sinks it is spread out by what comes to hang in front of it.
          vec3 tint = mix(vec3(1.0, 0.80, 0.55), vec3(1.0, 0.20, 0.05), uRed);
          float s = mix(0.0030, 0.010, uSunk), core = exp(-off * off / (s * s)), glow = 0.018 / (1.0 + pow(off / 0.016, 2.0)) + 0.045 * exp(-off / 0.10);
          light += tint * uPoint * uPulse * (core * mix(9.0, 0.8, uSunk) + glow * mix(3.0, 1.6, uSunk));
        }
        gl_FragColor = vec4(light, 1.0);
      }`,
  }));
  object.frustumCulled = false;
  object.renderOrder = 3;
  object.visible = false;

  return {
    object,
    update({ dt }, { lights, phase }) {
      object.visible = lights.wall + lights.mist + lights.bank + lights.home > 0;
      if (!object.visible) return;
      const { width, height } = view.size;
      const tall = Math.tan((view.camera.fov * Math.PI) / 360);
      uniforms.uLens.value.set((tall * width) / height, tall);
      const q = view.camera.orientation;
      uniforms.uFromView.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)));
      const toHome = displacementKm(view.cameraPosition(), home);
      const far = length(toHome);
      uniforms.uHome.value.set(toHome.x, toHome.y, toHome.z).divideScalar(far || 1);
      uniforms.uFar.value = Math.min(far / GLY, radius);
      uniforms.uTime.value += dt;
      uniforms.uPulse.value = phase === 'still' ? 1 + 0.35 * Math.sin(uniforms.uTime.value * 1.3) : 1;
      for (const [name, value] of Object.entries({ uWall: lights.wall, uMist: lights.mist, uBank: lights.bank, uSunk: lights.sunk, uPoint: lights.home, uRed: lights.red })) uniforms[name].value = value;
    },
  };
}

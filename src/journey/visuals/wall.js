// The oldest light there is, as it is from Earth: a sphere around home, seen from inside. It begins as a
// faint warmth far ahead and grows until it is all there is. From close by, mist.js takes over.
//
// Its ripples are drawn at every size at once, each fading in as the ship comes near enough to see it
// and out as it grows too large to matter. So the wall comes nearer for as long as it takes.

import * as THREE from 'three';
import { KM_PER_LIGHT_YEAR, displacementKm, distanceKm } from '../../core/frames.js';
import { length } from '../../core/vec3.js';
import { WALL_SHORT_OF_REST_LY } from '../path.js';
import { HELPERS } from '../../galaxy/nebulae/bake.js';
import { EMBERS } from './embers.js';

const GLY = KM_PER_LIGHT_YEAR * 1e9;

export function createWall(ctx) {
  const { view, atlas } = ctx;
  const home = atlas.get('sun').position;
  const radius = distanceKm(home, atlas.get('edge').position) / GLY - WALL_SHORT_OF_REST_LY / 1e9;
  const uniforms = {
    uNoise: { value: ctx.noise }, uFromView: { value: new THREE.Matrix3() }, uLens: { value: new THREE.Vector2() }, uShip: { value: new THREE.Vector3() },
    uFar: { value: 0 }, uWall: { value: 0 },
  };
  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const object = new THREE.Mesh(triangle, new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      precision highp sampler3D;
      uniform mat3 uFromView;
      uniform vec2 uLens; // tangents of half the view
      uniform vec3 uShip; // from home, in billions of light-years
      uniform float uFar; // how long that is
      uniform float uWall;
      varying vec2 vAt;
      const float RADIUS = ${radius.toFixed(4)};
      ${HELPERS}
      ${EMBERS}
      void main() {
        vec3 ray = normalize(uFromView * vec3(vAt * uLens, -1.0));
        // How far it is this way, to the sphere, and at the nearest.
        float along = -dot(ray, uShip), nearest = max(RADIUS - uFar, 0.02);
        float far = along + sqrt(max(along * along + RADIUS * RADIUS - uFar * uFar, 0.0));
        vec3 at = uShip + ray * far;
        float size = log2(max(far, 0.02)) + 0.4, whole = floor(size), part = size - whole, sum = 0.0;
        for (int i = 0; i < 6; i++) {
          float k = float(i) + part - 1.0, nth = float(i) - whole; // k is 0 for ripples as wide as the view; nth names a size for good
          float weight = pow(0.57, k) * smoothstep(-1.0, 0.8, k) * smoothstep(5.0, 3.0, k);
          vec3 p = at * exp2(nth);
          // Turned another way at every size, and bent, or straight edges of the noise's grid show.
          float turn = mod(nth, 3.0);
          p = turn < 0.5 ? TURN_A * p : turn < 1.5 ? TURN_B * p : TURN_C * p;
          vec3 bend = textureLod(uNoise, p.zxy * 0.12 + nth * 0.29, 0.0).gbr - 0.5;
          vec4 n = textureLod(uNoise, p * 0.31 + bend * 0.32 + nth * 0.17, 0.0);
          sum += ((n.b - 0.5) * 1.3 + (n.r - 0.5) * 0.7) * weight;
        }
        float fade = exp(-(far - nearest) / (0.4 + 7.0 / nearest)), close = exp(-nearest / 7.0);
        float heat = 0.36 + 0.42 * close * (0.3 + 0.7 * fade) + sum * 0.27;
        gl_FragColor = vec4(embers(heat) * uWall * fade * (0.36 + 0.74 * close), 1.0);
      }`,
  }));
  object.frustumCulled = false;
  object.renderOrder = -2; // behind everything
  object.visible = false;

  return {
    object,
    update({ lights }) {
      object.visible = lights.wall > 0;
      if (!object.visible) return;
      const { width, height } = view.size;
      const tall = Math.tan((view.camera.fov * Math.PI) / 360);
      uniforms.uLens.value.set((tall * width) / height, tall);
      const q = view.camera.orientation;
      uniforms.uFromView.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)));
      const ship = displacementKm(home, view.cameraPosition());
      const far = length(ship) / GLY;
      uniforms.uShip.value.set(ship.x, ship.y, ship.z).multiplyScalar(Math.min(1, (radius - 0.02) / far) / GLY);
      uniforms.uFar.value = Math.min(far, radius - 0.02);
      uniforms.uWall.value = lights.wall;
    },
  };
}

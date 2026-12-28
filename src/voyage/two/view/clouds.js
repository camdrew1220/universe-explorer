// Clouds with real depth. Each pixel walks through them, on a smaller picture of its own, before the
// rest is drawn. That picture is then laid over the scene and tells the depth of what it shows, so that
// whatever stands before a cloud hides it, and whatever stands behind is hidden.

import * as THREE from 'three';
import { SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';

const TRIANGLE = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const VERTEX = 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const flat = new THREE.Camera();
const full = (options) => {
  const mesh = new THREE.Mesh(TRIANGLE, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: VERTEX, ...options }));
  mesh.frustumCulled = false;
  return { scene: new THREE.Scene().add(mesh), material: mesh.material };
};

/** A block of space worked out once, as four numbers from 0 to 1 a cell. @param code sets `vec4 value` from `vec3 at`, 0 to 1 in the block */
export function createBlock({ cells: [x, y, z], uniforms, head, code }) {
  const target = new THREE.WebGL3DRenderTarget(x, y, z, { type: THREE.UnsignedByteType, depthBuffer: false });
  target.texture.magFilter = target.texture.minFilter = THREE.LinearFilter;
  const uLayer = { value: 0 };
  const { scene, material } = full({
    uniforms: { uNoise: SHARED.uNoise, ...uniforms, uLayer },
    fragmentShader: `precision highp float; precision highp sampler3D; in vec2 vUv; out vec4 outColor; uniform float uLayer; ${GRAIN}${head} void main() { vec3 at = vec3(vUv, uLayer); vec4 value; ${code} outColor = value; }`,
  });
  return {
    texture: target.texture,
    make(renderer) {
      for (let layer = 0; layer < z; layer++) {
        uLayer.value = (layer + 0.5) / z;
        renderer.setRenderTarget(target, layer);
        renderer.render(scene, flat);
      }
      renderer.setRenderTarget(null);
      material.dispose();
    },
  };
}

/**
 * @param head GLSL with `vec4 walk(vec3 eye, vec3 way, float uneven, out float far)`: the light and the cover (0 to 1) along
 *   one ray, and how far away the cloud is that one sees. `uneven` is from 0 to 1, for steps that never line up.
 * @param share of the picture's width it is drawn with, by quality
 */
export function createClouds({ uniforms, head, share = { low: 0.42, medium: 0.45, high: 0.45 }, order = -2 }) {
  const own = { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uBack: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, ...uniforms };
  const march = full({
    uniforms: own,
    fragmentShader: `precision highp float; precision highp sampler3D; in vec2 vUv; layout(location = 0) out vec4 outColor; layout(location = 1) out vec4 outFar;
      ${GRAIN} uniform mat4 uBack; uniform vec3 uEye; uniform float uTime; ${head}
      void main() {
        vec4 a = uBack * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
        // Nine different first steps, over and over, which the nine reads below take out again.
        int cell = (int(gl_FragCoord.x) % 3) + 3 * (int(gl_FragCoord.y) % 3);
        float far = 1e5;
        outColor = walk(uEye, normalize(a.xyz / a.w), (float(int[9](1, 6, 4, 8, 3, 0, 5, 2, 7)[cell]) + 0.5) / 9.0, far);
        outFar = vec4(far);
      }`,
  });
  const picture = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, depthBuffer: false });
  picture.textures[1].type = THREE.FloatType;
  picture.textures[1].format = THREE.RedFormat;
  picture.textures[1].minFilter = picture.textures[1].magFilter = THREE.NearestFilter;
  const look = { uPicture: { value: picture.textures[0] }, uFar: { value: picture.textures[1] }, uTexel: { value: new THREE.Vector2() }, uBack2: own.uBack, uAhead: { value: new THREE.Vector3() }, uDepth: { value: new THREE.Vector2() } };
  const quad = (material) => { const mesh = new THREE.Mesh(TRIANGLE, material); mesh.frustumCulled = false; return mesh; };
  const vertexShader = 'varying vec2 vUv2; void main() { vUv2 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const depth = `varying vec2 vUv2; uniform sampler2D uPicture, uFar; uniform vec2 uTexel, uDepth; uniform mat4 uBack2; uniform vec3 uAhead;
    void setDepth(float far) {
      vec4 a = uBack2 * vec4(vUv2 * 2.0 - 1.0, 1.0, 1.0);
      float z = max(1.0, far * dot(normalize(a.xyz / a.w), uAhead));
      gl_FragDepth = clamp(((uDepth.x * -z + uDepth.y) / z) * 0.5 + 0.5, 0.0, 0.9999999);
    }`;
  const over = quad(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: look, vertexShader,
    fragmentShader: `${depth} void main() {
      vec4 sum = vec4(0.0); float far = 1e5;
      for (int i = 0; i < 9; i++) {
        vec2 at = vUv2 + uTexel * vec2(float(i % 3) - 1.0, float(i / 3) - 1.0);
        sum += texture2D(uPicture, at); far = min(far, texture2D(uFar, at).r); // the nearest, or edges would come in steps
      }
      if (sum.a + sum.r + sum.g + sum.b < 1e-4) discard;
      gl_FragColor = sum / 9.0;
      setDepth(far);
    }`,
  }));
  // What shines behind a thick cloud must not shine through it.
  const wall = quad(new THREE.ShaderMaterial({
    transparent: true, colorWrite: false, uniforms: look, vertexShader,
    fragmentShader: `${depth} void main() { if (texture2D(uPicture, vUv2).a < 0.55) discard; gl_FragColor = vec4(0.0); setDepth(texture2D(uFar, vUv2).r); }`,
  }));
  over.renderOrder = order;
  wall.renderOrder = order + 0.01;
  const group = new THREE.Group();
  group.add(over, wall);
  return {
    group, uniforms: own,
    /** Before everything else is drawn. @param width of the whole picture, in its own pixels */
    paint({ renderer, camera, width, height, quality }) {
      const k = share[quality] ?? share.medium;
      const w = Math.max(4, Math.round(width * k));
      const h = Math.max(4, Math.round(height * k));
      if (picture.width !== w || picture.height !== h) picture.setSize(w, h);
      own.uBack.value.copy(camera.matrixWorld).setPosition(0, 0, 0).multiply(camera.projectionMatrixInverse); // directions only, for sharpness
      own.uEye.value.copy(camera.position);
      camera.getWorldDirection(look.uAhead.value);
      look.uTexel.value.set(1 / w, 1 / h);
      const p = camera.projectionMatrix.elements;
      look.uDepth.value.set(p[10], p[14]);
      renderer.setRenderTarget(picture);
      renderer.render(march.scene, flat);
      renderer.setRenderTarget(null);
    },
  };
}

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

/** Draws what shines behind clouds or dust before them, or in its own order again, so that they veil it softly. @param order of the clouds @returns `set(on)` */
export function drawnBefore(objects, order) {
  let own = null;
  return (on) => {
    if (on === Boolean(own)) return;
    if (own) for (const [one, was] of own) one.renderOrder = was;
    own = on ? [] : null;
    if (on) for (const object of objects) object.traverse((one) => { if (one.isMesh || one.isPoints) { own.push([one, one.renderOrder]); one.renderOrder = order - 0.5 + one.renderOrder * 0.01; } });
  };
}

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
 *   one ray, and how far away the cloud is that one sees. It may set `inFront`, the share of light from `behind` (see there) that comes through. `uneven` is from 0 to 1, for steps that never line up.
 * @param share of the picture's width it is drawn with, by quality
 */
export function createClouds({ uniforms, head, share = { low: 0.42, medium: 0.45, high: 0.45 }, order = -2 }) {
  const own = { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uBack: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, ...uniforms };
  const march = full({
    uniforms: own,
    fragmentShader: `precision highp float; precision highp sampler3D; in vec2 vUv; layout(location = 0) out vec4 outColor; layout(location = 1) out vec4 outFar; layout(location = 2) out vec4 outFront;
      float inFront = 1.0;
      ${GRAIN} uniform mat4 uBack; uniform vec3 uEye; uniform float uTime; ${head}
      void main() {
        vec4 a = uBack * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
        // Nine different first steps, over and over, which the nine reads below take out again.
        int cell = (int(gl_FragCoord.x) % 3) + 3 * (int(gl_FragCoord.y) % 3);
        float far = 1e5;
        outColor = walk(uEye, normalize(a.xyz / a.w), (float(int[9](1, 6, 4, 8, 3, 0, 5, 2, 7)[cell]) + 0.5) / 9.0, far);
        outFar = vec4(far);
        outFront = vec4(inFront);
      }`,
  });
  const picture = new THREE.WebGLRenderTarget(4, 4, { count: 3, type: THREE.HalfFloatType, depthBuffer: false });
  picture.textures[1].type = THREE.FloatType;
  picture.textures[1].format = THREE.RedFormat;
  picture.textures[1].minFilter = picture.textures[1].magFilter = THREE.NearestFilter;
  picture.textures[2].format = THREE.RedFormat;
  const look = { uPicture: { value: picture.textures[0] }, uFar: { value: picture.textures[1] }, uTexel: { value: new THREE.Vector2() }, uBack2: own.uBack, uAhead: { value: new THREE.Vector3() }, uDepth: { value: new THREE.Vector2() }, uCrisp: { value: 1 } };
  const quad = (material) => { const mesh = new THREE.Mesh(TRIANGLE, material); mesh.frustumCulled = false; return mesh; };
  const vertexShader = 'varying vec2 vUv2; void main() { vUv2 = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const depth = `varying vec2 vUv2; uniform sampler2D uPicture, uFar; uniform vec2 uTexel, uDepth; uniform mat4 uBack2; uniform vec3 uAhead; uniform float uCrisp;
    void setDepth(float far) {
      vec4 a = uBack2 * vec4(vUv2 * 2.0 - 1.0, 1.0, 1.0);
      float z = max(1.0, far * dot(normalize(a.xyz / a.w), uAhead));
      gl_FragDepth = clamp(((uDepth.x * -z + uDepth.y) / z) * 0.5 + 0.5, 0.0, 0.9999999);
    }`;
  const over = quad(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: look, vertexShader,
    fragmentShader: `${depth} void main() {
      vec4 sum = vec4(0.0); float far = 1e5;
      vec2 loose = fract(vec2(52.98, 38.21) * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) - 0.5; // or what stands half in a cloud would end in steps
      for (int i = 0; i < 9; i++) {
        vec2 at = vUv2 + uTexel * vec2(float(i % 3) - 1.0, float(i / 3) - 1.0);
        sum += texture2D(uPicture, at); far = min(far, texture2D(uFar, at + uTexel * loose).r); // the nearest, or edges would come in steps
      }
      if (sum.a + sum.r + sum.g + sum.b < 1e-4) discard;
      sum /= 9.0;
      // Those nine reads soften the picture. What they took from its edges is given back, never past the light around it.
      vec4 wide = vec4(0.0), low = sum, top = sum;
      for (int i = 0; i < 4; i++) {
        vec2 aside = i < 2 ? vec2(float(i) * 2.0 - 1.0, 0.4) : vec2(0.4, float(i) * 2.0 - 5.0);
        vec4 one = texture2D(uPicture, vUv2 + uTexel * aside * 3.0);
        wide += one * 0.25; low = min(low, one); top = max(top, one);
      }
      gl_FragColor = clamp(sum + (sum - wide) * uCrisp, low, top);
      setDepth(far);
    }`,
  }));
  // What shines behind a thick cloud must not shine through it.
  const wall = quad(new THREE.ShaderMaterial({
    transparent: true, colorWrite: false, uniforms: look, vertexShader,
    fragmentShader: `${depth} void main() {
      float hides = 0.0; for (int i = 0; i < 4; i++) hides += texture2D(uPicture, vUv2 + uTexel * (vec2(float(i % 2), float(i / 2)) * 1.6 - 0.8)).a;
      if (hides < 2.4) discard; gl_FragColor = vec4(0.0); setDepth(texture2D(uFar, vUv2).r); }`,
  }));
  over.renderOrder = order;
  wall.renderOrder = order + 0.01;
  const group = new THREE.Group();
  group.add(over, wall);
  const front = { uFront: { value: picture.textures[2] }, uScreen: { value: new THREE.Vector2(1, 1) } };
  return {
    group, uniforms: own,
    /** A star in the midst of the clouds shines through them as much as they let it, not cut off at an edge. Once, before its shaders are made. */
    within(object) {
      let i = 0;
      object.traverse((one) => {
        if (!one.material) return;
        const { material } = one;
        if (!material.transparent) Object.assign(material, { transparent: true, blending: THREE.NormalBlending });
        const added = material.blending === THREE.AdditiveBlending;
        const end = material.fragmentShader.lastIndexOf('}');
        material.fragmentShader = `uniform sampler2D uFront; uniform vec2 uScreen; ${material.fragmentShader.slice(0, end)}
          float comes_ = 0.0; vec2 dot_ = 1.1 / vec2(textureSize(uFront, 0));
          for (int i = 0; i < 9; i++) comes_ += texture2D(uFront, gl_FragCoord.xy / uScreen + dot_ * vec2(float(i % 3) - 1.0, float(i / 3) - 1.0)).r / 9.0;
          gl_FragColor.${added ? 'rgb' : 'a'} *= comes_;
        }`;
        Object.assign(material.uniforms, front);
        one.renderOrder = order + 0.001 + 0.0005 * i++; // over the clouds, before they hide what is behind them
      });
    },
    /** Before everything else is drawn. @param width of the whole picture, in its own pixels */
    paint({ renderer, camera, width, height, quality }) {
      const k = share[quality] ?? share.medium;
      const w = Math.max(4, Math.round(width * k));
      const h = Math.max(4, Math.round(height * k));
      front.uScreen.value.set(width, height);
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

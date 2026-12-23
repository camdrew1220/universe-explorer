// The Pleiades: more than a thousand young stars, each at its measured place (Gaia), and the
// thin dust they happen to be passing through, which shines blue with their light.
//
// The catalog already draws the brightest members (src/sky/stars.js), so only the others are
// here. The dust is Modeled: photographs show its fine straight strands, brightest beside
// Merope, but not its depth.

import * as THREE from 'three';
import { KM_PER_LIGHT_YEAR, displacementKm } from '../../core/frames.js';
import { compile } from '../../engine/compile.js';
import { getQuality } from '../../engine/quality.js';
import { decodePleiades } from './clusters.js';
import { absoluteMagnitude, createSwarm } from './swarm.js';

const FILE = new URL('../../../assets/stars/pleiades.bin', import.meta.url);
const LEVELS = { 9000: { tier: 0, steps: 16, scale: 0.35, most: 0.25e6 }, 41000: { tier: 1, steps: 32, scale: 0.5, most: 0.5e6 }, 118000: { tier: 2, steps: 40, scale: 0.7, most: 1.2e6 } };
const LAMPS = 8; // the brightest stars light the dust
const RADIUS = 13; // of the dust, in light-years
const SHOWN_LY = { far: 230, near: 100 }; // the dust and the faint stars fade in on the way

const VERTEX = `
  in vec3 position;
  out vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const HEADER = `
  precision highp float;
  precision highp sampler3D;
  in vec2 vUv;
  out vec4 outColor;`;
const dust = (steps) => `${HEADER}
  uniform sampler3D uNoise;
  uniform vec3 uEye; // from the middle of the cluster, in light-years
  uniform mat3 uTurn;
  uniform vec2 uSpread;
  uniform vec4 uLamps[${LAMPS}]; // place and brightness
  const float RADIUS = ${RADIUS.toFixed(1)};
  // Strands lie side by side, combed by the stars' light and a magnetic field.
  const mat3 COMB = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
  float density(vec3 p) {
    vec3 broad = texture(uNoise, p * 0.035 + 0.31).rgb;
    vec3 q = COMB * p + (broad - 0.5) * 2.2;
    float veil = texture(uNoise, q * vec3(0.020, 0.13, 0.075) + 0.17).b;
    float strand = texture(uNoise, q * vec3(0.045, 0.62, 0.30) + 0.63).b;
    float fine = texture(uNoise, q * vec3(0.11, 1.9, 0.85) + 0.41).b;
    float hair = texture(uNoise, q * vec3(0.16, 4.6, 2.1) + 0.83).b;
    float body = smoothstep(0.50, 0.78, broad.b * 0.55 + veil * 0.55);
    return body * (0.05 + 1.1 * smoothstep(0.46, 0.74, strand) + 1.5 * smoothstep(0.48, 0.74, fine) * smoothstep(0.36, 0.62, strand) + 0.7 * smoothstep(0.5, 0.75, hair) * smoothstep(0.42, 0.65, fine)) * smoothstep(1.0, 0.45, length(p) / RADIUS);
  }
  void main() {
    vec3 ray = normalize(uTurn * vec3((vUv * 2.0 - 1.0) * uSpread, -1.0));
    float middle = -dot(uEye, ray), miss2 = dot(uEye, uEye) - middle * middle;
    vec3 c = vec3(0.0);
    if (miss2 < RADIUS * RADIUS) {
      float half_ = sqrt(RADIUS * RADIUS - miss2);
      float start = max(middle - half_, 0.0), end = middle + half_;
      if (end > start) {
        float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float stride = (end - start) / ${steps.toFixed(1)};
        float clear = 1.0;
        for (int i = 0; i < ${steps}; i++) {
          vec3 p = uEye + ray * (start + (float(i) + 0.5 + (shake - 0.5) * 0.6) * stride);
          float thick = density(p);
          if (thick <= 0.001) continue;
          float lit = 0.0;
          for (int k = 0; k < ${LAMPS}; k++) {
            vec3 to = uLamps[k].xyz - p;
            float d2 = dot(to, to);
            float forward = 0.5 + 0.5 * dot(to, ray) / sqrt(d2 + 1e-4); // dust throws light mostly onward
            lit += uLamps[k].w / (d2 + 0.22) * (0.6 + 0.8 * forward * forward);
          }
          c += clear * thick * lit * stride * mix(vec3(0.42, 0.62, 1.0), vec3(0.20, 0.40, 1.0), smoothstep(1.2, 0.1, lit));
          clear *= exp(-thick * stride * 0.10);
        }
      }
    }
    outColor = vec4(c / (1.0 + max(c.b, 0.0) * 0.45), 1.0);
  }`;
const OVER = `${HEADER}
  uniform sampler2D image;
  uniform float uShare;
  void main() {
    // The steps are shuffled in a pattern that nine neighbors even out.
    vec2 t = 1.0 / vec2(textureSize(image, 0));
    vec4 sum = vec4(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) sum += texture(image, vUv + t * vec2(x, y));
    outColor = uShare * sum / 9.0;
  }`;

export async function create({ view, settings, noise }, place) {
  const response = await fetch(FILE);
  if (!response.ok) throw new Error(`The Pleiades: HTTP ${response.status}`);
  const members = decodePleiades(await response.arrayBuffer());
  const { ly } = place.at;
  const level = LEVELS[getQuality(settings).starCount] ?? LEVELS[41000];
  const swarm = createSwarm(members.filter(({ tier }) => tier > level.tier).map((star) => ({ ...star, absolute: absoluteMagnitude(star.magnitude, ly) })));

  const { renderer } = view;
  const makeMaterial = (fragmentShader, uniforms, extra) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader, uniforms, ...extra,
  });
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const lamps = members.slice(0, LAMPS).map((star) => new THREE.Vector4(star.x, star.y, star.z, 0.17 * 10 ** (-0.4 * (star.magnitude - 3.6))));
  const walk = makeMaterial(dust(level.steps), {
    uNoise: { value: noise }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() }, uSpread: { value: new THREE.Vector2() }, uLamps: { value: lamps },
  });
  const over = makeMaterial(OVER, { image: { value: target.texture }, uShare: { value: 0 } }, {
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, walk);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  const overlay = new THREE.Mesh(geometry, over);
  overlay.frustumCulled = false;
  overlay.renderOrder = 1;

  return {
    object: new THREE.Group().add(overlay, swarm.points),
    ready: compile(renderer, scene, camera, target),
    update({ km, shownSeconds }) {
      const share = Math.min(1, shownSeconds / 2) * (1 - THREE.MathUtils.smoothstep(km / KM_PER_LIGHT_YEAR, SHOWN_LY.near, SHOWN_LY.far));
      swarm.set({ share, pixelRatio: view.size.pixelRatio });
      overlay.visible = share > 0;
      over.uniforms.uShare.value = share;
      if (!overlay.visible) return;
      const { width, height, pixelRatio } = view.size;
      const sharp = Math.min(pixelRatio * level.scale, Math.sqrt(level.most / (width * height)));
      target.setSize(Math.ceil(width * sharp), Math.ceil(height * sharp));
      const { uEye, uTurn, uSpread } = walk.uniforms;
      uEye.value.copy(displacementKm(place.position, view.cameraPosition())).divideScalar(KM_PER_LIGHT_YEAR);
      const { orientation: q, fov } = view.camera;
      uTurn.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)));
      const high = Math.tan((fov * Math.PI) / 360);
      uSpread.value.set((high * width) / height, high);
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
    },
    dispose() {
      swarm.dispose();
      for (const item of [target, walk, over, geometry]) item.dispose();
    },
  };
}

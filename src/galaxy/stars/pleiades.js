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
import { SHOW, createRefiner, showUniforms, showVertex } from '../../engine/refine.js';
import { decodePleiades } from './clusters.js';
import { absoluteMagnitude, createSwarm } from './swarm.js';

const FILE = new URL('../../../assets/stars/pleiades.bin', import.meta.url);
const LEVELS = { 9000: { tier: 0, steps: 16, rays: 0.15e6 }, 41000: { tier: 1, steps: 28, rays: 0.4e6 }, 118000: { tier: 2, steps: 36, rays: 0.8e6 } };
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
const dust = (steps) => `${HEADER.replace('out vec4', 'layout(location = 0) out vec4')}
  layout(location = 1) out vec4 outDepth;
  uniform vec4 uRect; // the part of the screen that is drawn, -1 to 1
  uniform float uJitter;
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
    vec3 ray = normalize(uTurn * vec3(mix(uRect.xy, uRect.zw, vUv) * uSpread, -1.0));
    float middle = -dot(uEye, ray), miss2 = dot(uEye, uEye) - middle * middle;
    vec3 c = vec3(0.0);
    float sumT = 0.0, sumW = 1e-6;
    if (miss2 < RADIUS * RADIUS) {
      float half_ = sqrt(RADIUS * RADIUS - miss2);
      float start = max(middle - half_, 0.0), end = middle + half_;
      if (end > start) {
        float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + 0.61803399 * uJitter);
        float stride = (end - start) / ${steps.toFixed(1)};
        float clear = 1.0;
        for (int i = 0; i < ${steps}; i++) {
          float t = start + (float(i) + shake) * stride;
          vec3 p = uEye + ray * t;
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
          sumT += thick * lit * t; sumW += thick * lit;
          clear *= exp(-thick * stride * 0.10);
        }
      }
    }
    outColor = vec4(c / (1.0 + max(c.b, 0.0) * 0.45), 1.0);
    outDepth = vec4(sumW > 1e-5 ? sumT / sumW : max(middle, 1.0));
  }`;
const OVER = `${HEADER}
  uniform float uShare;
  ${SHOW}
  void main() { outColor = vec4(uShare * picture(vUv).rgb, uShare); }`;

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
  const refiner = createRefiner(renderer);
  const rect = new THREE.Vector4();
  const lamps = members.slice(0, LAMPS).map((star) => new THREE.Vector4(star.x, star.y, star.z, 0.17 * 10 ** (-0.4 * (star.magnitude - 3.6))));
  const walk = makeMaterial(dust(level.steps), {
    uNoise: { value: noise }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() }, uSpread: { value: new THREE.Vector2() }, uRect: { value: new THREE.Vector4() }, uJitter: { value: 0 }, uLamps: { value: lamps },
  });
  const over = makeMaterial(OVER, { ...showUniforms(), uShare: { value: 0 } }, {
    vertexShader: showVertex, side: THREE.DoubleSide,
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 1, 3, 2]);
  const overlay = new THREE.Mesh(geometry, over);
  overlay.frustumCulled = false;
  overlay.renderOrder = 1;

  async function prepare() {
    refiner.triangle.material = walk;
    await compile(renderer, refiner.scene, refiner.camera, refiner.raysTarget);
    refiner.triangle.material = refiner.settle;
    await compile(renderer, refiner.scene, refiner.camera, refiner.keptTarget);
  }

  return {
    object: new THREE.Group().add(overlay, swarm.points),
    ready: prepare(),
    heavy: () => overlay.visible,
    update({ km, shownSeconds }) {
      const share = Math.min(1, shownSeconds / 2) * (1 - THREE.MathUtils.smoothstep(km / KM_PER_LIGHT_YEAR, SHOWN_LY.near, SHOWN_LY.far));
      swarm.set({ share, pixelRatio: view.size.pixelRatio });
      overlay.visible = share > 0;
      over.uniforms.uShare.value = share;
      if (!overlay.visible) {
        refiner.skip();
        return;
      }
      const { width, height, pixelRatio } = view.size;
      const { uEye, uTurn, uSpread } = walk.uniforms;
      uEye.value.copy(displacementKm(place.position, view.cameraPosition())).divideScalar(KM_PER_LIGHT_YEAR);
      const { orientation: q, fov } = view.camera;
      uTurn.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)));
      const high = Math.tan((fov * Math.PI) / 360);
      uSpread.value.set((high * width) / height, high);
      refiner.draw({
        material: walk, screen: [Math.floor(width * pixelRatio), Math.floor(height * pixelRatio)], rect: rect.set(-1, -1, 1, 1), budget: level.rays,
        eye: uEye.value, turn: uTurn.value, spread: uSpread.value, near: 0.1, show: over.uniforms,
      });
    },
    dispose() {
      swarm.dispose();
      for (const item of [refiner, walk, over, geometry]) item.dispose();
    },
  };
}

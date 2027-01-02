// The moment in which a ship becomes a star. It opens like a blossom: great petals of light unfold around
// it, a breath of light runs out into the dark, and the petals of its own flowers fly off as sparks of fire.

import * as THREE from 'three';
import { SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { createRandom, smooth } from '../../rules/math.js';

const PETALS = [8, 8, 7]; // in three rings, the innermost last
const ROWS = 34;
const COLUMNS = 8;
const EMBERS = 190;

function createBloom(uniforms) {
  const geometry = new THREE.InstancedBufferGeometry();
  const position = [];
  const index = [];
  for (let i = 0; i <= ROWS; i++) {
    for (let j = 0; j <= COLUMNS; j++) {
      position.push((j / COLUMNS) * 2 - 1, i / ROWS, 0);
      if (i && j) { const a = (i - 1) * (COLUMNS + 1) + j - 1; index.push(a, a + 1, a + COLUMNS + 1, a + 1, a + COLUMNS + 2, a + COLUMNS + 1); }
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  const own = PETALS.flatMap((count, ring) => Array.from({ length: count }, (_, k) => [((k + 0.5 * (ring % 2)) / count) * Math.PI * 2 + 0.2 * ring, ring, (k * 0.618 + ring * 0.37) % 1]));
  geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own.flat()), 3));
  geometry.instanceCount = own.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      attribute vec3 own; uniform float uOpen, uLong, uTime; varying vec2 vAt; varying vec3 vN, vV; varying float vRing;
      vec3 spine(float t, float open, vec3 out_) {
        float rise = mix(0.1, 1.06 - 0.26 * own.y, open) + 0.3 * open * t * t;
        float belly = 0.32 * sin(3.1416 * min(1.0, t * 1.1)) * (1.0 - 0.7 * open); // a bud before it opens
        return (vec3(0.0, 0.0, 1.0) * cos(rise) + out_ * sin(rise)) * t + out_ * belly;
      }
      void main() {
        float open = clamp(uOpen * 1.25 - 0.12 * own.y - 0.1 * own.z, 0.0, 1.0); open *= open * (3.0 - 2.0 * open);
        float t = position.y, a = own.x + 0.05 * sin(uTime * 0.5 + own.z * 9.0) * t;
        vec3 out_ = vec3(cos(a), sin(a), 0.0), across = vec3(-sin(a), cos(a), 0.0);
        float lng = uLong * (1.0 - 0.17 * own.y);
        vec3 p = spine(t, open, out_), along = normalize(spine(t + 0.02, open, out_) - spine(t - 0.02, open, out_));
        vec3 up = normalize(cross(along, across));
        float wide = 0.34 * pow(max(0.0, sin(3.1416 * pow(abs(min(1.0, t * 0.985 + 0.015)), 0.95))), 0.85);
        p += across * position.x * wide + up * (0.1 * position.x * position.x + 0.015 * sin(position.x * 3.0 + t * 5.0 + own.z * 20.0) * t * (1.0 - t)) * -1.0;
        vec4 at = modelViewMatrix * vec4(p * lng, 1.0);
        vAt = position.xy; vRing = own.y;
        vN = normalize(mat3(modelViewMatrix) * up); vV = normalize(-at.xyz);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      varying vec2 vAt; varying vec3 vN, vV; varying float vRing; uniform vec3 uColor, uCore; uniform float uPower, uTime;
      void main() {
        float x = min(1.0, abs(vAt.x)), t = vAt.y;
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float fan = vAt.x * (2.4 + 3.4 * t);
        float veins = pow(0.5 + 0.5 * cos(fan * 6.2832), 14.0) * smoothstep(1.0, 0.7, t) * smoothstep(0.02, 0.16, t);
        float rib = exp(-x * x * 420.0);
        float rim = exp(-pow(abs((1.0 - x) * 8.0), 2.0)) * smoothstep(0.03, 0.2, t) ;
        float run = 0.55 + 0.45 * sin(t * 9.0 - uTime * 3.4 + vRing * 2.0); // light runs outward in it
        float k = 0.03 + 0.09 * pow(abs(1.0 - facing), 2.0) + 0.22 * rim + (0.13 * veins + 0.12 * rib) * run + 0.2 * exp(-t * 5.0);
        gl_FragColor = vec4(mix(uColor * uColor * 0.7 + uColor * 0.3, uCore, 0.35 * rim * run + 0.6 * exp(-t * 7.0)) * k * uPower * (1.0 - 0.45 * t) * smoothstep(1.0, 0.8, t), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

/** The first breath of the star: a ring of light that runs out into the dark, torn into fine rays as it grows. */
function createBreath(uniforms) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...uniforms, uPower: { value: 0 }, uAge: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${GRAIN}
      varying vec2 vAt; uniform vec3 uColor, uCore; uniform float uPower, uAge;
      void main() {
        float r = length(vAt); vec2 d = vAt / max(r, 0.001);
        float slow = grain(TURN_A * vec3(d * 0.42, 0.06 * uAge)).r, fine = grain(TURN_B * vec3(d * 2.3, 0.1 * uAge + r * 0.12)).r;
        float front = 0.76 + 0.16 * (slow - 0.5), x = (r - front) / (r > front ? 0.1 : 0.26);
        float rays = 0.25 + 1.5 * smoothstep(0.42, 0.78, fine);
        float k = exp(-x * x) * rays * (0.35 + 1.1 * slow) * smoothstep(1.0, 0.8, r);
        gl_FragColor = vec4(mix(uColor, uCore, 0.5 * exp(-x * x * 5.0)) * k * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

/** Petals that catch fire and sail out into the dark. */
function createEmbers(uniforms, size) {
  const random = createRandom(47);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0.42, -0.1, 0.12, 0, 1, 0.1, -0.42, -0.1, 0.12, 0, -0.1, -0.1], 3));
  geometry.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
  const own = Array.from({ length: EMBERS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / EMBERS;
    const a = i * 2.39996;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r, random()];
  });
  geometry.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(own.flat()), 4));
  geometry.instanceCount = EMBERS;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...uniforms, uAge: { value: 0 }, uPower: { value: 0 }, uRadius: { value: 1 }, uSize: { value: size } },
    vertexShader: `
      attribute vec4 own; uniform float uAge, uRadius, uPower, uSize; varying float vShine, vHot;
      void main() {
        float late = own.w * 1.5, t = max(0.0, uAge - late), life = 5.0 + 3.5 * fract(own.w * 7.0);
        float far = uRadius * (0.55 + (2.2 + 2.6 * fract(own.w * 13.0)) * (1.0 - exp(-t * 0.55)));
        float swirl = 0.5 * (1.0 - exp(-t * 0.4)) * (0.4 + own.w);
        vec3 way = vec3(own.x * cos(swirl) - own.z * sin(swirl), own.y, own.x * sin(swirl) + own.z * cos(swirl));
        vec3 center = way * far + vec3(sin(t * 0.9 + own.w * 40.0), cos(t * 0.7 + own.w * 60.0), sin(t * 0.8 + own.w * 20.0)) * uRadius * 0.06 * t;
        float a = t * (0.8 + 2.4 * own.w) + own.w * 30.0, b = t * 1.3 + own.w * 50.0, size = uSize * uRadius * (0.03 + 0.045 * fract(own.w * 29.0));
        vec3 p = position * size;
        p = vec3(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a), p.z);
        p = vec3(p.x, p.y * cos(b) - p.z * sin(b), p.y * sin(b) + p.z * cos(b));
        vShine = step(late, uAge) * smoothstep(0.0, 0.5, t) * smoothstep(life, life * 0.4, t); vHot = exp(-t * 0.5);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(center + p, 1.0);
      }`,
    fragmentShader: 'uniform vec3 uColor, uCore; uniform float uPower; varying float vShine, vHot; void main() { gl_FragColor = vec4(mix(uColor * 0.9, uCore * 1.5, vHot) * vShine * uPower, 1.0); }',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return mesh;
}

/** @param rgb the color of its blossoms @param core the hottest light in it @param radius of the star it becomes */
export function createBirth({ rgb, core = [1, 0.95, 0.88], radius, petals = true, embers: size = 1 }) {
  const uniforms = { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uColor: { value: new THREE.Color(...rgb) }, uCore: { value: new THREE.Color(...core) }, uOpen: { value: 0 }, uLong: { value: 1 }, uPower: { value: 0 } };
  const group = new THREE.Group();
  const bloom = petals ? createBloom(uniforms) : null;
  const breath = createBreath(uniforms);
  const embers = createEmbers(uniforms, size);
  if (bloom) group.add(bloom);
  group.add(breath, embers);
  const way = new THREE.Vector3();
  const FRONT = new THREE.Vector3(0, 0, 1);
  return {
    group, breath, embers,
    /**
     * @param opens 0 to 1: how far the petals have opened @param shine how bright they are
     * @param age seconds since it caught fire, below 0 before @param eye where the camera is, in the place the group is in
     */
    pose({ center, opens = 0, shine = 0, age = -1, eye }) {
      group.position.copy(center);
      if (bloom) {
        bloom.visible = shine > 0.005;
        uniforms.uOpen.value = opens;
        uniforms.uPower.value = shine;
        uniforms.uLong.value = radius * (1.1 + 1.25 * smooth(0.1, 1, opens));
        // It opens toward whoever watches, but not quite.
        bloom.quaternion.setFromUnitVectors(FRONT, way.copy(eye).sub(center).normalize().add(new THREE.Vector3(0.18, 0.42, 0)).normalize());
      }
      breath.visible = age > 0 && age < 4.6;
      const wide = radius * (1 + 6 * (1 - Math.exp(-Math.max(0, age) * 0.5)));
      breath.scale.setScalar(wide);
      breath.quaternion.setFromUnitVectors(FRONT, way.copy(eye).sub(center).normalize());
      breath.material.uniforms.uAge.value = age;
      breath.material.uniforms.uPower.value = smooth(0, 0.3, age) * (1 - smooth(0.8, 4.2, age)) * 0.36;
      embers.visible = age > 0 && age < 11;
      const u = embers.material.uniforms;
      u.uAge.value = age;
      u.uPower.value = 1.1;
      u.uRadius.value = radius;
    },
  };
}

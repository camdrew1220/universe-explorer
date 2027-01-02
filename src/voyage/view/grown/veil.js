// A shield made of light: petals that overlap like those of a closing flower, with veins that carry
// the light outward and a ring that runs over it from wherever it is struck.

import * as THREE from 'three';
import { NOISE, SHARED } from '../materials.js';

/** A unit ball that closes toward -Z and is open behind. Scale and turn it as needed. */
export function createVeil({ petals = 7, rgb = [0.55, 0.4, 1] } = {}) {
  const uniforms = {
    uTime: SHARED.uTime, uPower: { value: 0 }, uColor: { value: new THREE.Color(...rgb) },
    uShut: { value: 1 }, // how far the petals have unfolded from the front
    uHit: { value: 0 }, uHitAt: { value: new THREE.Vector3(0, 0, -1) }, // 1 when struck, falling to 0
    uFill: { value: 0.05 }, // a breath of light between the lines
  };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: 'varying vec3 vAt, vN, vV; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `${NOISE}
      varying vec3 vAt, vN, vV; uniform float uPower, uTime, uShut, uHit, uFill; uniform vec3 uColor, uHitAt;
      const float COUNT = ${petals.toFixed(1)};
      // One ring of petals: x is the light of its edge, y how far inside a petal this is, z its veins.
      vec3 ring(float around, float down, float reach, float shift, float soft) {
        float a = fract(around * COUNT + shift) * 2.0 - 1.0;
        float u = down / reach; // 0 in front, 1 at a petal's tip
        float wide = 1.02 * pow(max(0.0, 1.0 - pow(u, 2.6)), 0.6);
        float d = wide - abs(a);
        float line = exp(-pow(abs(d / (0.045 + soft)), 2.0)) * step(u, 1.02);
        float inside = smoothstep(0.0, 0.1 + soft, d) * step(u, 1.0);
        float vein = exp(-pow(abs(a / (0.03 + soft)), 2.0)) + 0.5 * exp(-pow(abs((fract(u * 7.0 - abs(a) * 1.6 - uTime * 0.35) - 0.5) / 0.09), 2.0)) * smoothstep(0.02, 0.2, abs(a));
        return vec3(line, inside, vein * inside) * smoothstep(0.06, 0.4, down);
      }
      void main() {
        vec3 d = normalize(vAt);
        float down = acos(clamp(-d.z, -1.0, 1.0)); // 0 straight ahead
        float around = atan(d.y, d.x) / 6.28318 + 0.5;
        float edge = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float open = max(0.02, uShut);
        vec2 turned = fwidth(d.xy);
        float soft = min(0.2, 0.004 + COUNT * 0.3183 * length(turned) / max(0.02, length(d.xy)));
        vec3 a = ring(around + 0.05 * down, down, 1.95 * open, 0.0, soft);
        vec3 b = ring(around - 0.04 * down, down, 1.45 * open, 0.5, soft);
        float shimmer = 0.6 + 0.8 * noise(d * 5.0 + vec3(0.0, 0.0, uTime * 0.9));
        float k = 0.55 * a.x + 0.7 * b.x + (0.14 * a.z + 0.16 * b.z) * shimmer + (a.y + b.y) * (uFill + 0.4 * edge * edge * edge * edge) * shimmer;
        float run = acos(clamp(dot(d, uHitAt), -1.0, 1.0));
        float front = (1.0 - uHit) * 2.4;
        float struck = uHit * (exp(-pow(abs((run - front) / 0.13), 2.0)) * 1.8 + 1.4 * exp(-run * run * 9.0) * uHit);
        k += struck * (0.35 + a.y * 0.5 + a.z + b.z);
        vec3 c = mix(uColor, vec3(1.0, 0.9, 1.0), clamp(0.35 * struck + 0.25 * b.x, 0.0, 0.8));
        gl_FragColor = vec4(c * k * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return { mesh, uniforms };
}

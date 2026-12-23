// The Crab Pulsar: a star heavier than the Sun squeezed into a ball about 24 km across, at
// true size. It really turns 29.6 times a second. Drawn like that its beams would only
// strobe, which is hard to look at, so they are shown as a long exposure: hollow cones.

import * as THREE from 'three';
import { PULSAR_AXIS } from './pulsar-axis.js';

const TILT = (45 * Math.PI) / 180; // between the magnetic poles and the axis of spin
const REACH = 900; // km; the light thins out before this

const VERTEX = `
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vAt, vToEye;
  uniform vec3 uEyeAt; // the camera in this object's axes, km
  void main() {
    vAt = position;
    vToEye = uEyeAt - position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }`;
const HEAD = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vAt, vToEye;
  uniform vec3 uEyeAt;
  uniform float uTime, uShown;
  const float R = 12.0;
  float wave(float x) { return 0.5 + 0.5 * sin(x); }`;

const SURFACE = `${HEAD}
  void main() {
    #include <logdepthbuf_fragment>
    vec3 n = normalize(vAt);
    float facing = max(dot(n, normalize(vToEye)), 0.0);
    // The hot caps over the magnetic poles, blurred into two bright belts by the spin
    float belt = exp(-pow((abs(n.z) - ${Math.cos(TILT).toFixed(4)}) / 0.10, 2.0));
    float cracks = pow(wave(n.z * 41.0 + 2.0 * sin(n.z * 13.0)), 6.0) * 0.25;
    vec3 c = vec3(0.30, 0.50, 1.0) * (0.35 + 0.7 * facing + cracks) + vec3(0.8, 0.9, 1.0) * belt * 3.4;
    gl_FragColor = vec4(c * uShown, 1.0);
  }`;

// Everything around it glows without hiding anything: walk along the ray and add it up.
const GLOW = `${HEAD}
  void main() {
    #include <logdepthbuf_fragment>
    vec3 ray = normalize(vAt - uEyeAt);
    float along = -dot(uEyeAt, ray), miss2 = max(dot(uEyeAt, uEyeAt) - along * along, 0.0);
    float half_ = sqrt(max(${(REACH * REACH).toFixed(1)} - miss2, 0.0));
    float start = max(along - half_, 0.0), end = along + half_;
    if (miss2 < R * R && along > 0.0) end = along - sqrt(R * R - miss2);
    vec3 c = vec3(0.0);
    float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    // Even steps in angle around the star, so the middle gets the most care
    float near = sqrt(miss2) + 2.0;
    float a = atan((start - along) / near), b = atan((end - along) / near);
    float before = start;
    for (int i = 0; i < 48; i++) {
      float t = along + near * tan(mix(a, b, (float(i) + shake) / 48.0));
      float stride = near * (b - a) / 48.0 * (1.0 + pow((t - along) / near, 2.0));
      vec3 p = uEyeAt + ray * t;
      float r = length(p), z = p.z / r, s = sqrt(max(1.0 - z * z, 1e-4));
      if (r < R) continue;
      float thin = smoothstep(${REACH.toFixed(1)}, ${(REACH * 0.35).toFixed(1)}, r);
      // Beams from the two tilted poles, swept into hollow cones
      float cone = (abs(z) - ${Math.cos(TILT).toFixed(4)}) / (0.045 + 0.5 / r);
      float rings = 0.75 + 0.25 * sin(r * 0.055 - uTime * 0.9);
      c += vec3(0.45, 0.68, 1.0) * exp(-cone * cone) * 1.5 / (r + 12.0) * rings * thin * stride * 0.20;
      // Lines of the magnetic field, blurred by the spin into nested shells: r = L s^2
      float shell = log2(r / (s * s) / R);
      float line = pow(wave(shell * 6.2832 * 1.5 - 1.2), 10.0) * smoothstep(0.3, 0.9, shell) * smoothstep(5.2, 2.5, shell);
      c += mix(vec3(0.50, 0.36, 1.0), vec3(0.28, 0.62, 1.0), wave(shell * 2.0)) * line * 0.35 / (r + 8.0) * stride * 0.17;
      // Wind flung out along the equator
      c += vec3(0.42, 0.62, 1.0) * exp(-z * z * 260.0) * 0.5 / (r + 30.0) * thin * stride * 0.16 * (0.7 + 0.3 * sin(r * 0.04 - uTime * 1.3));
      c += vec3(0.40, 0.60, 1.0) * exp(-(r - R) / 3.0) * stride * 0.035;
    }
    gl_FragColor = vec4(c * uShown, 1.0);
  }`;

export function create({ view }, place) {
  const uniforms = { uTime: { value: 0 }, uShown: { value: 0 }, uEyeAt: { value: new THREE.Vector3() } };
  const ball = new THREE.SphereGeometry(place.radiusKm, 96, 64);
  const shell = new THREE.SphereGeometry(REACH, 48, 32);
  const surface = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SURFACE, uniforms });
  const glow = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: GLOW, uniforms, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
  });
  const object = new THREE.Group().add(new THREE.Mesh(ball, surface), new THREE.Mesh(shell, glow));
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(PULSAR_AXIS.x, PULSAR_AXIS.y, PULSAR_AXIS.z));
  const back = object.quaternion.clone().invert();

  return {
    object,
    layer: 'space',
    accuracy: null,
    update({ frame, shownSeconds }) {
      const { x, y, z } = view.relativeKm(place.position);
      uniforms.uEyeAt.value.set(-x, -y, -z).applyQuaternion(back);
      uniforms.uTime.value = frame.time;
      uniforms.uShown.value = THREE.MathUtils.smoothstep(shownSeconds, 0, 1);
    },
    dispose() { for (const item of [ball, shell, surface, glow]) item.dispose(); },
  };
}

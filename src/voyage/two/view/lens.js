// How the black hole bends whatever is seen past it: stars, the dust of the sky, and what flies around
// it. One set of numbers and one piece of shader code, so that all of it bends alike. What is seen
// shifts away from the hole, the more the nearer it passes, and is swept along in the sense in which
// the hole turns, so that everything winds into a whirl.

import * as THREE from 'three';
import { SLOW } from '../map.js';

/** Where nothing comes back from, in meters. The dark looks 2.6 times larger, because light around it is bent. */
export const R = SLOW.edge / 2.6;
/** The axis it turns around. It leans toward the way in, so that whoever comes looks down on the whirl. */
export const AXIS = Object.freeze(new THREE.Vector3(-0.21, 0.95, 0.27).normalize());

const uniforms = {
  uHole: { value: new THREE.Vector3(SLOW.center.x, SLOW.center.y, SLOW.center.z) },
  uLens: { value: new THREE.Vector2(0, 0) }, // how strongly it bends, and how far it sweeps along
};
export const LENS_UNIFORMS = uniforms;

export const LENS = `
  uniform vec3 uHole; uniform vec2 uLens;
  vec3 lensTurn(vec3 v, vec3 k, float a) { float c = cos(a); return v * c + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - c); }
  // How far it sweeps along what is seen at the angle t from it; e2 is the square of the angle at which a star right behind it is a ring.
  float lensSweep(float t, float e2) { return uLens.y * e2 / (t * t + 0.35 * e2); }
  // Where the light of something in the direction d seems to come from. other: 1 for the usual picture of it, -1 for the second one, on the other side.
  vec3 lensSeen(vec3 d, float other, out float t, out float stretch) {
    vec3 to = uHole - cameraPosition; float far = length(to); vec3 c = to / far;
    float along = clamp(dot(d, c), -1.0, 1.0), b = acos(along);
    float e2 = uLens.x / far * smoothstep(-1.0, 0.4, along);
    t = 0.5 * (b + other * sqrt(b * b + 4.0 * e2));
    stretch = abs(t) / max(b, 0.02);
    vec3 side = normalize(d - c * along + vec3(1e-6));
    return normalize(c * cos(t) + lensTurn(side, c, lensSweep(t, e2)) * sin(t));
  }
  // The other way around: from which direction the light came that is seen at d.
  vec3 lensCame(vec3 d) {
    vec3 to = uHole - cameraPosition; float far = length(to); vec3 c = to / far;
    float along = clamp(dot(d, c), -1.0, 1.0), t = max(1e-3, acos(along));
    float e2 = uLens.x / far * smoothstep(-1.0, 0.4, along), b = max(t - e2 / t, -2.6);
    vec3 side = normalize(d - c * along + vec3(1e-6));
    return normalize(c * cos(b) + lensTurn(side, c, -lensSweep(t, e2)) * sin(b));
  }
  // Something near the hole: only what stands behind it is bent.
  vec3 lensAt(vec3 p) {
    vec3 to = uHole - cameraPosition, v = p - cameraPosition; float far = length(to), away = length(v); vec3 c = to / far;
    float deep = dot(v, c) - far;
    if (deep <= 0.0 || uLens.x <= 0.0) return p;
    float along = clamp(dot(v / away, c), -1.0, 1.0), b = acos(along), e2 = uLens.x * deep / (far * (deep + far));
    float t = 0.5 * (b + sqrt(b * b + 4.0 * e2));
    return cameraPosition + (c * cos(t) + normalize(v / away - c * along + vec3(1e-6)) * sin(t)) * away;
  }
  // 1 where the dark of the hole hides what is behind it.
  float lensHides(vec3 p) {
    vec3 to = uHole - cameraPosition, v = normalize(p - cameraPosition); float far = length(to);
    float past = length(cross(v, to));
    return smoothstep(${(2.66 * R).toFixed(1)}, ${(2.56 * R).toFixed(1)}, past) * step(far, length(p - cameraPosition)) * step(0.0, dot(v, to));
  }`;

const from = new THREE.Vector3();
/** @param shown 0 to 1: a memory of another place knows nothing of it */
export function setLens(camera, shown) {
  from.copy(camera.position).sub(uniforms.uHole.value);
  const far = Math.max(1, from.length());
  const near = Math.min(1, Math.max(0, (5200 - far) / 3000));
  const over = from.dot(AXIS) / far; // from below it turns the other way, and from the side neither
  uniforms.uLens.value.set(2 * R * shown * (0.25 + 0.75 * near), 1.15 * shown * near * Math.max(-1, Math.min(1, over * 3)));
}

const way = new THREE.Vector3();
/** Where something behind the hole is seen, for whole things such as stars: moves `position` there. */
export function seenAround(position, camera) {
  const { x: strong } = uniforms.uLens.value;
  way.copy(uniforms.uHole.value).sub(camera.position);
  const far = way.length();
  way.divideScalar(far);
  from.copy(position).sub(camera.position);
  const away = from.length();
  const deep = from.dot(way) - far;
  if (deep <= 0 || strong <= 0) return position;
  const b = from.divideScalar(away).angleTo(way);
  const t = (b + Math.sqrt(b * b + (4 * strong * deep) / (far * (deep + far)))) / 2;
  from.addScaledVector(way, -Math.cos(b)).normalize();
  return position.copy(way).multiplyScalar(Math.cos(t)).addScaledVector(from, Math.sin(t)).multiplyScalar(away).add(camera.position);
}

/** For the dust of the sky (view/sky.js). */
export const BENT = { uniforms, head: LENS, came: 'lensCame(d)' };

// Light for the living ship. Everything is worked out in ship axes, in meters.
//
// The Sun is the only light in the scene, and near the ship a sunlit white
// surface is always SUNLIT_WHITE, so these materials can do their own lighting:
// sunlight with shade from the hull and the leaves, light bounced from the
// nearest world, starlight, and the ship's own glow. None of it reaches planets.

import * as THREE from 'three';
import { SUNLIT_WHITE } from '../../engine/sunlight.js';
import { EYE, OPENING } from './cabin.js';
import { STIR_M } from './waking.js';

export const MAX_SHADES = 6;

export function createSharedUniforms() {
  const color = (r, g, b) => ({ value: new THREE.Color(r, g, b) });
  return {
    uTime: { value: 0 },
    uEye: { value: new THREE.Vector3(0, 0, 40) },
    uSun: { value: new THREE.Vector3(0, 1, 0) },
    uSunlit: { value: 1 },
    uSunColor: color(1, 1, 1), // white beside the Sun, tinted beside other stars
    uBounce: { value: new THREE.Vector3(0, -1, 0) },
    uBounceColor: color(0, 0, 0),
    uInside: { value: 0 }, // 1 in the cockpit view
    uPower: { value: 0 },
    uReverse: { value: 0 },
    uFlow: { value: 0 }, // how far the light in the sap has traveled
    uBreeze: { value: 0 }, // clock for leaves
    uGust: { value: 0 }, // 0 calm, 1 full speed
    uPulse: { value: 0 }, // clock for blossoms
    // The title sequence wakes the ship from the dark, blossom by blossom.
    uWakeAt: { value: new THREE.Vector3() }, // the first blossom
    uWake: { value: 1e3 }, // how far the light has spread from it, in meters
    uSpark: { value: 1 }, // the first blossom's own light
    uStarlight: { value: 1 },
    // On The Last Journey they fall asleep, breathing, and wake again near home.
    uStirAt: { value: new THREE.Vector3() }, // the first to wake
    uStir: { value: 1e3 }, // how far the waking has spread from it, in meters
    uAsleep: { value: new THREE.Vector2(1, 1) }, // a sleeping blossom's light, and how far it is open
    uSap: color(0.1, 0.9, 0.7),
    uBloom: color(0.95, 0.34, 0.62),
    uShadeCenter: { value: Array.from({ length: MAX_SHADES }, () => new THREE.Vector3(0, 99, 0)) },
    uShadeRadii: { value: Array.from({ length: MAX_SHADES }, () => new THREE.Vector3(0.01, 0.01, 0.01)) },
  };
}

export const COMMON = `
  #include <common>
  uniform float uTime;
  uniform vec3 uEye;
  uniform vec3 uSun;
  uniform float uSunlit;
  uniform vec3 uSunColor;
  uniform vec3 uBounce;
  uniform vec3 uBounceColor;
  uniform float uInside;
  uniform float uPower;
  uniform float uReverse;
  uniform float uFlow;
  uniform float uBreeze;
  uniform float uGust;
  uniform float uPulse;
  uniform vec3 uSap;
  uniform vec3 uBloom;
  uniform vec3 uWakeAt;
  uniform float uWake;
  uniform float uSpark;
  uniform float uStarlight;
  uniform vec3 uStirAt;
  uniform float uStir;
  uniform vec2 uAsleep;
  /** Is a blossom here stirring from its sleep? 0 to 1. And how brightly does it shine? It flares a little as it wakes. */
  float stirred(vec3 p) { float away = distance(p, uStirAt); return smoothstep(away, away + ${STIR_M.toFixed(2)}, uStir); }
  float shine(vec3 p) { float s = stirred(p); return mix(uAsleep.x, 1.0, s) + 2.4 * s * (1.0 - s); }
  /** Is a blossom here awake yet? 0 to 1. */
  float awake(vec3 p) {
    float away = distance(p, uWakeAt);
    return max(smoothstep(away, away + 1.5 + 0.15 * uWake, uWake), uSpark * smoothstep(0.6, 0.1, away));
  }`;

export const LIGHT = `
  uniform vec3 uShadeCenter[${MAX_SHADES}];
  uniform vec3 uShadeRadii[${MAX_SHADES}];

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }

  /** Shade cast by the hull, treated as a smooth seed. */
  float hullShade(vec3 p) {
    const vec3 center = vec3(0.0, 0.05, -1.2);
    const vec3 size = vec3(1.86, 1.86, 6.6);
    vec3 q = (p - center) / size, d = uSun / size;
    float t = -dot(q, d) / dot(d, d);
    float nearest = length(q + d * max(t, 0.0));
    return mix(1.0, smoothstep(0.84, 1.06, nearest), smoothstep(0.1, 1.4, t));
  }

  /** Sunlight that gets through the leaves: thinner paths let more in. */
  float leafShade(vec3 p, float density) {
    float path = 0.0;
    for (int i = 0; i < ${MAX_SHADES}; i++) {
      vec3 q = (p - uShadeCenter[i]) / uShadeRadii[i], d = uSun / uShadeRadii[i];
      float a = dot(d, d), b = dot(q, d), c = dot(q, q) - 1.0;
      float inside = b * b - a * c;
      if (inside <= 0.0) continue;
      float root = sqrt(inside);
      path += max(0.0, (root - b) / a) - max(0.0, (-root - b) / a);
    }
    return exp(-path * density);
  }

  /** In the cabin, sunlight only comes in through the window. */
  float windowSun(vec3 p) {
    vec3 q = p - vec3(${EYE.map((x) => x.toFixed(3)).join(', ')});
    if (uSun.z > -0.02) return 0.0;
    float t = (-1.0 - q.z) / uSun.z;
    if (t < 0.0) return 1.0;
    vec2 at = q.xy + uSun.xy * t;
    vec2 size = vec2(${OPENING.side.toFixed(3)}, at.y > 0.0 ? ${OPENING.top.toFixed(3)} : ${OPENING.bottom.toFixed(3)});
    return smoothstep(1.12, 0.92, length(at / size));
  }

  float sunAt(vec3 p) {
    if (uInside > 0.5) return uSunlit * windowSun(p);
    vec3 across = p - uSun * dot(p, uSun);
    float dapple = 0.35 + 1.3 * smoothstep(0.25, 0.75, noise(across * 2.3 + vec3(0.0, uBreeze * 0.15, 0.0)));
    return uSunlit * hullShade(p) * leafShade(p, 0.75 * dapple);
  }

  #define STARLIGHT (vec3(0.075, 0.092, 0.135) * uStarlight)

  vec3 light(vec3 albedo, vec3 n, vec3 v, vec3 p, float sun, float ao, float gloss) {
    float facing = max(dot(n, uSun), 0.0);
    vec3 c = albedo * uSunColor * facing * sun * ${SUNLIT_WHITE.toFixed(2)};
    vec3 h = normalize(uSun + v);
    c += pow(max(dot(n, h), 0.0), mix(10.0, 70.0, gloss)) * gloss * 0.35 * facing * sun * uSunColor;
    float toWorld = dot(n, uBounce) * 0.5 + 0.5;
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    c += ao * (albedo * (uBounceColor * toWorld * toWorld + STARLIGHT * (1.6 + 0.8 * n.y)) + STARLIGHT * rim * (0.5 - 0.4 * uInside));
    // The roots light the tail of the ship.
    float tail = smoothstep(1.0, 9.0, p.z) * (0.25 + 1.6 * uPower);
    c += albedo * uSap * tail * ao * (0.6 + 0.4 * n.z);
    c += uInside * albedo * vec3(0.17, 0.115, 0.062) * uStarlight * ao; // amber light in the cabin
    return c;
  }`;

/** A shader material that shares the ship's uniforms and depth handling. */
export function createMaterial(shared, { vertex, fragment, uniforms = {}, ...options }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...uniforms },
    vertexShader: `${COMMON}
      #include <logdepthbuf_pars_vertex>
      ${vertex.replace('//PROJECT', `
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>`)}`,
    fragmentShader: `${COMMON}
      #include <logdepthbuf_pars_fragment>
      ${LIGHT}
      ${fragment.replace('//DEPTH', '#include <logdepthbuf_fragment>')}`,
    ...options,
  });
}

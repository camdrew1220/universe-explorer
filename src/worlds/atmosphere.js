// Air around a world: sunlight scattered along each line of sight. Heights are
// true, so from afar Earth's air is only a thin blue line.

import * as THREE from 'three';
import { VERTEX } from './glsl.js';

const FRAGMENT = /* glsl */`
  #include <common>
  #if defined(USE_LOGDEPTHBUF)
    uniform float logDepthBufFC;
    varying float vFragDepth;
    varying float vIsPerspective;
  #endif
  varying vec3 vPoint;
  uniform vec3 uEye;       // camera, in ground radii, squashed so the ground is a sphere
  uniform vec3 uSun;
  uniform float uLight;
  uniform float uTop;      // top of the air
  uniform float uScale;    // height over which the gas thins by e
  uniform float uHazeScale;
  uniform vec3 uScatter;   // optical depths straight up
  uniform vec3 uHaze;
  uniform float uHazeDepth;
  uniform vec3 uAbsorb;
  uniform float uForward;
  uniform float uInside;
  uniform float uGlow;     // extra light from repeated scattering
  uniform float uShell;    // radius of the drawn shell, which also holds the veil
  uniform vec3 uVeil;      // faint wide glow around the edge, as a lens or an eye adds
  uniform float uVeilScale;

  // Air passed between a point and the Sun, relative to straight up from the
  // ground (after Schuler's approximation to the Chapman function).
  float sunPath(float r, float mu, float scale) {
    float c = sqrt(1.5707963 * r / scale);
    float here = exp(-(r - 1.0) / scale);
    if (mu >= 0.0) return here * c / ((c - 1.0) * mu + 1.0);
    float low = r * sqrt(max(0.0, 1.0 - mu * mu));
    if (low < 1.0) return 1e4;
    float c0 = sqrt(1.5707963 * low / scale);
    return 2.0 * c0 * exp(-(low - 1.0) / scale) - here * c / ((c - 1.0) * -mu + 1.0);
  }

  void main() {
    vec3 D = normalize(vPoint * uShell - uEye);
    float nearest = -dot(uEye, D);
    vec3 closest = uEye + D * nearest;
    float low2 = dot(closest, closest);
    vec3 veil = vec3(0.0);
    if (uVeilScale > 0.0 && nearest > 0.0) {
      float low = sqrt(low2);
      float away = low > 1.0 ? (low - 1.0) / uVeilScale : (1.0 - low) / (uVeilScale * 1.6);
      float lit = smoothstep(-0.35, 0.65, dot(closest, uSun) / low);
      veil = uVeil * exp(-away) * lit * lit * smoothstep(uShell, mix(1.0, uShell, 0.5), low);
      veil *= smoothstep(0.0, 0.25, length(uEye) - 1.0) * uLight;
    }
    if (low2 > uTop * uTop) {
      if (veil.b <= 0.0) discard;
      gl_FragColor = vec4(veil, 0.0);
      #if defined(USE_LOGDEPTHBUF)
        gl_FragDepth = log2(uInside > 0.5 ? 2.0 : vFragDepth) * logDepthBufFC * 0.5;
      #endif
      return;
    }
    float half1 = sqrt(uTop * uTop - low2);
    float start = max(nearest - half1, 0.0);
    float end = nearest + half1;
    bool ground = low2 < 1.0 && nearest > 0.0;
    if (ground) end = nearest - sqrt(1.0 - low2);
    if (end <= start) discard;

    float cosine = dot(D, uSun);
    float gasPhase = 0.75 * (1.0 + cosine * cosine);
    float g = uForward;
    float hazePhase = mix((1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * cosine, 1.5), 1.0, 0.25);

    vec3 light = vec3(0.0), passed = vec3(0.0);
    float span = end - start;
    for (int i = 0; i < STEPS; i++) {
      // Steps crowd toward the thick air: the ground, or the middle of a grazing line.
      float s0 = float(i) / float(STEPS), s1 = float(i + 1) / float(STEPS);
      float a = ground ? 1.0 - pow2(1.0 - s0) : s0 + 0.9 * sin(6.2831853 * s0) / 6.2831853;
      float b = ground ? 1.0 - pow2(1.0 - s1) : s1 + 0.9 * sin(6.2831853 * s1) / 6.2831853;
      float at = start + span * 0.5 * (a + b);
      float dt = span * (b - a);
      vec3 q = uEye + D * at;
      float r = max(length(q), 1.0);
      float h = r - 1.0;
      float gas = exp(-h / uScale) * dt / uScale;
      float dust = exp(-h / uHazeScale) * dt / uHazeScale;
      vec3 stepDepth = (uScatter + uAbsorb) * gas + uHazeDepth * dust;
      vec3 mid = passed + stepDepth * 0.5;
      float mu = dot(q, uSun) / r;
      vec3 sunDepth = (uScatter + uAbsorb) * sunPath(r, mu, uScale) + uHazeDepth * sunPath(r, mu, uHazeScale);
      vec3 arriving = exp(-min(sunDepth, 60.0)) + uGlow * exp(-min(sunDepth, 60.0) * 0.22) * smoothstep(-0.25, 0.25, mu);
      light += (uScatter * gas * gasPhase + uHaze * uHazeDepth * dust * hazePhase) * arriving * exp(-mid);
      passed += stepDepth;
    }
    vec3 through = exp(-passed);
    // uLight is sunlight / pi; scattering spreads light over 4 pi.
    vec3 color = light * uLight * 0.25;
    gl_FragColor = vec4(min(color, 60.0) + veil, 1.0 - dot(through, vec3(0.30, 0.45, 0.25)));

    #if defined(USE_LOGDEPTHBUF)
      // From inside, draw just past the ship so the air covers everything beyond it.
      float w = uInside > 0.5 ? 2.0 : vFragDepth;
      gl_FragDepth = log2(w) * logDepthBufFC * 0.5;
    #endif
  }`;

export function createAtmosphere(body, look, quality) {
  const { air } = look;
  const groundKm = body.radiusKm + (body.cloudTopKm ?? 0);
  const top = 1 + air.topKm / groundKm;
  const shell = air.veil ? Math.max(top, 1 + (air.veilKm * 6) / groundKm) : top;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines: { STEPS: quality.atmosphereSteps },
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      uEye: { value: new THREE.Vector3(5, 0, 0) },
      uSun: { value: new THREE.Vector3(1, 0, 0) },
      uLight: { value: 1 },
      uTop: { value: top },
      uScale: { value: air.scaleKm / groundKm },
      uHazeScale: { value: air.hazeKm / groundKm },
      uScatter: { value: new THREE.Vector3(...air.scatter) },
      uHaze: { value: new THREE.Vector3(...air.hazeColor) },
      uHazeDepth: { value: air.haze },
      uAbsorb: { value: new THREE.Vector3(...air.absorb) },
      uForward: { value: air.forward },
      uGlow: { value: air.glow ?? 0.25 },
      uInside: { value: 0 },
      uShell: { value: shell },
      uVeil: { value: new THREE.Vector3(...(air.veil ?? [0, 0, 0])) },
      uVeilScale: { value: air.veil ? air.veilKm / groundKm : 0 },
    },
  });
  const mesh = new THREE.Mesh(undefined, material);
  mesh.renderOrder = 20;
  // Slightly large, so the flat facets never cut into the round top.
  const topScale = shell * 1.002;
  mesh.userData = { groundKm, topScale, shell };
  return mesh;
}

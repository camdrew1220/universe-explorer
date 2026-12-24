// The Sun: churning surface, spots, bright patches, loops at the edge, and the
// corona. Real sunlight would drown every detail, so the disk dims as it grows
// on screen, like the view through a solar telescope.

import * as THREE from 'three';
import { NOISE, SMOOTH_NOISE, VERTEX } from './glsl.js';
import { STREAMERS, createStreamers } from './streamers.js';

// These shaders run on nearly every pixel when the Sun fills the screen. So one cheap
// noise bends the patterns, each layer has only as many octaves as show, and anything
// that would not show is skipped.
const STIR = /* glsl */`
  ${NOISE}
  ${SMOOTH_NOISE}
  vec3 stir(vec3 p) { return noised(p).yzx * 0.4; }`;

const FRAGMENT = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vPoint;
  uniform vec3 uEye;
  uniform float uTime, uNear, uBlaze;
  ${STIR}
  void main() {
    #include <logdepthbuf_fragment>
    vec3 p = normalize(vPoint);
    vec3 V = normalize(uEye - vPoint);
    float mu = max(dot(p, V), 0.0);
    float limb = 0.36 + 0.84 * mu - 0.20 * mu * mu;
    vec3 white = vec3(1.0, 0.975, 0.94) * pow(vec3(limb), vec3(0.85, 1.0, 1.25)) * uBlaze;
    if (uNear <= 0.0) { gl_FragColor = vec4(white, 1.0); return; }

    float footprint = length(fwidth(vPoint));
    float t = uTime;
    // Active regions sit in two belts either side of the equator.
    float belts = exp(-pow2((abs(p.y) - 0.27) / 0.15));
    vec3 warp = stir(p * 4.0) * 0.10;
    float active0 = 0.0;
    if (belts > 0.004) active0 = smoothstep(0.02, 0.30, fbm((p + warp) * 2.6 + vec3(0.0, 0.0, t * 0.002), 3)) * belts;
    float shade = 0.0, core = 0.0, bright = 0.0;
    if (active0 > 0.0) {
      float spotNoise = fbm((p + warp * 0.5) * 9.0 + 9.0, OCTAVES) + 0.42 * (active0 - 0.80);
      spotNoise += 0.05 * smoothNoise(p * 60.0 + stir(p * 30.0) * 0.6);
      shade = smoothstep(0.09, 0.17, spotNoise) * active0;
      core = smoothstep(0.18, 0.24, spotNoise) * active0;
      bright = active0 * smoothstep(-0.05, 0.30, fbm((p + warp * 0.6) * 15.0 + vec3(t * 0.012), OCTAVES - 1)) * (1.0 - shade);
    }

    // Broad churning, then cells about 30,000 km across, then grains about 1,000 km across.
    vec3 drift = vec3(t * 0.010, 0.0, -t * 0.008);
    vec3 curl = stir(p * 14.0 + drift) * 0.030;
    float churn = fbm((p + warp) * 6.0 + drift, OCTAVES - 1);
    float net = 1.0 - abs(fbm((p + curl) * 26.0 - drift, 3)) * 4.0;       // bright seams between cells
    float mottled = smoothstep(0.016, 0.004, footprint);
    if (mottled > 0.0) mottled *= fbm((p + curl * 0.5) * 95.0 + drift * 3.0, 3);
    float grains = 0.0;
    if (footprint < 0.0012) grains = smoothNoise(p * 700.0 + vec3(0.0, t * 0.18, 0.0)) * smoothstep(0.0012, 0.0004, footprint);
    // Dark threads of cooler gas hanging above the surface.
    float thread = smoothstep(0.0, 0.16, fbm(p * 2.3 + 50.0, 2)) * 0.9;
    if (thread > 0.0) thread *= smoothstep(0.15, 0.9, 1.0 - abs(fbm((p + warp) * vec3(3.4, 5.5, 3.4) + 31.0, OCTAVES - 1)) * 26.0);

    float heat = 0.42 + 0.42 * churn + 0.15 * net + 0.30 * mottled + 0.10 * grains - 0.26 * thread + 0.80 * bright;
    heat *= mix(1.0, 0.50, shade); heat *= mix(1.0, 0.35, core);
    heat *= mix(0.66, 1.06, pow(mu, 0.6));
    heat = max(heat, 0.03);
    vec3 gold = mix(vec3(0.075, 0.010, 0.002), vec3(0.95, 0.21, 0.018), smoothstep(0.08, 0.48, heat));
    gold = mix(gold, vec3(1.0, 0.52, 0.12), smoothstep(0.42, 0.85, heat));
    gold = mix(gold, vec3(1.0, 0.86, 0.60), smoothstep(0.85, 1.35, heat));
    gold *= 0.55 + 2.3 * heat * heat;
    gold += vec3(1.0, 0.30, 0.04) * pow(1.0 - mu, 4.0) * 0.55;
    gl_FragColor = vec4(mix(white, gold, uNear), 1.0);
  }`;

const CORONA_VERTEX = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform mat3 uPlane; // turns the plane toward the camera, inside the Sun's own axes
  varying vec3 vPlace;
  void main() {
    vPlace = uPlane * position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPlace, 1.0);
    #include <logdepthbuf_vertex>
  }`;

const CORONA_FRAGMENT = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vPlace;    // body axes, Sun radii
  uniform vec3 uEye;
  uniform mat3 uPlane;
  uniform sampler2D uPattern; // the streamers, kept by streamers.js
  uniform float uTime, uNear, uFar, uWidest, uKept; // the last is 1 while that picture may be used
  ${STIR}
  ${STREAMERS}
  void main() {
    #include <logdepthbuf_fragment>
    vec3 D = normalize(vPlace - uEye);
    vec3 closest = uEye - D * dot(uEye, D);
    float r = length(closest);
    if (r < 0.985 || r > REACH) discard;
    vec3 n = closest / r;
    float fade = smoothstep(REACH, REACH * 0.45, r);

    // Long streamers over the active belts, short plumes over the poles.
    float belts = exp(-pow2(n.y / 0.62));
    float pattern;
    if (uKept > 0.5) {
      vec3 seen = n * uPlane;
      pattern = textureLod(uPattern, vec2(atan(seen.y, seen.x) / PI2, asin(clamp(seen.z, 0.0, 1.0)) / uWidest), 0.0).r;
    } else pattern = streamers(n, r, uTime);
    float streamer = max(0.0, pattern) * mix(0.35, 1.2, belts);
    float x = max(r, 1.0);
    // Measured fall-off of the corona with distance (Baumbach), softened.
    float inner = 1.9 * pow(x, -11.0) + 0.62 * pow(x, -5.0);
    float outer = 0.11 * pow(x, -2.4);
    float glow = inner * (0.65 + 0.5 * streamer) + outer * streamer * 1.6;

    // Loops and flames of glowing gas at the edge.
    float flame = 0.0;
    if (r >= 1.0 && r < 1.11) { // the tallest reach
      float site = smoothstep(0.06, 0.34, fbm(n * 4.6 + 21.0, 3));
      float tall = 1.0 + 0.11 * site;
      if (r < tall) {
        vec3 lift = n * 17.0 + stir(n * 9.0 + (r - 1.0) * 14.0) * 0.9;
        float arch = 1.0 - abs(fbm(lift + vec3(0.0, uTime * 0.02, (r - 1.0) * 9.0), 4)) * 7.0;
        flame = site * smoothstep(tall, 1.0, r) * smoothstep(0.1, 1.0, arch);
      }
    }
    float rim = exp(-(x - 1.0) * 190.0) * 0.8;

    vec3 warm = mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.83, 0.62), smoothstep(1.0, 2.1, r));
    vec3 nearLook = warm * glow * 0.30 + vec3(1.0, 0.24, 0.045) * (flame * 2.6 + rim);
    vec3 farLook = vec3(1.0, 0.97, 0.93) * glow * 0.10;
    gl_FragColor = vec4((nearLook * uNear + farLook * uFar) * fade * smoothstep(0.985, 1.0, r), 0.0);
  }`;

const REACH = 7;
const KEEP_WITHIN = 25; // radii: from farther away the corona is too small to be worth a picture of its streamers

export function createSun(renderer, quality) {
  const streamers = createStreamers(renderer, REACH);
  const uniforms = {
    uEye: { value: new THREE.Vector3(5, 0, 0) },
    uTime: { value: 0 },
    uNear: { value: 0 },
    uFar: { value: 1 },
    uBlaze: { value: 400 },
    uPlane: { value: new THREE.Matrix3() },
    uPattern: { value: streamers.texture },
    uWidest: { value: 1 },
    uKept: { value: 0 },
  };
  const surface = new THREE.Mesh(undefined, new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: { OCTAVES: quality.noiseOctaves },
  }));
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(REACH * 2, REACH * 2), new THREE.ShaderMaterial({
    vertexShader: CORONA_VERTEX, fragmentShader: CORONA_FRAGMENT, uniforms, defines: { REACH: REACH.toFixed(1) },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  }));
  corona.frustumCulled = false;
  corona.renderOrder = 5;
  const x = new THREE.Vector3();
  const y = new THREE.Vector3();
  const z = new THREE.Vector3();
  const basis = new THREE.Matrix4();

  return {
    surface,
    corona,
    /** @param {THREE.Vector3} eye camera in body axes, in Sun radii */
    update(eye, time) {
      const d = eye.length();
      const near = THREE.MathUtils.smoothstep(1 / d, 0.018, 0.075);
      uniforms.uEye.value.copy(eye);
      uniforms.uTime.value = time;
      uniforms.uNear.value = near;
      uniforms.uFar.value = 1 - near;
      // True brightness in this exposure is 1.6 d^2, far beyond what the image can hold.
      uniforms.uBlaze.value = Math.min(400, 1.6 * d * d);
      z.copy(eye).normalize();
      x.set(z.z, 0, -z.x);
      if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
      x.normalize();
      y.crossVectors(z, x);
      uniforms.uPlane.value.setFromMatrix4(basis.makeBasis(x, y, z));
      uniforms.uKept.value = d < KEEP_WITHIN && streamers.update(uniforms.uPlane.value, d, time) ? 1 : 0;
      uniforms.uWidest.value = streamers.widest;
    },
    dispose() {
      streamers.dispose();
      surface.material.dispose();
      corona.geometry.dispose();
      corona.material.dispose();
    },
  };
}

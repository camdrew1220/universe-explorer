// Rings: thin sheets of ice and dust lit from one side, seen from either.

import * as THREE from 'three';
import { NOISE } from './glsl.js';
import { RING_SYSTEMS, bakeRing } from './ring-profile.js';

const VERTEX = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vPlace;
  void main() {
    vPlace = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }`;

const FRAGMENT = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vPlace;       // in planet radii
  uniform sampler2D uRing;   // opacity, albedo, dustiness
  uniform vec2 uSpan;
  uniform vec3 uColor, uEye, uSun, uAxes;
  uniform float uTrace, uLight, uStrength, uSunSize, uRadiusKm, uFine, uShown;
  uniform vec3 uPlanetShine;
  ${NOISE}

  void main() {
    #include <logdepthbuf_fragment>
    float r = length(vPlace.xz);
    float s = (r - uSpan.x) / (uSpan.y - uSpan.x);
    if (s <= 0.0 || s >= 1.0) discard;
    vec4 ring = texture2D(uRing, vec2(s, 0.5));
    if (ring.r < 0.002) discard;
    vec3 V = uEye - vPlace;
    float far = length(V);
    V /= far;

    float depth = -log(1.0 - min(ring.r, 0.996));
    float albedo = ring.g;
    // Ringlets finer than the baked profile, filled in as the ship gets close.
    float km = r * uRadiusKm;
    float grain = fwidth(km);
    if (uFine > 0.0 && grain < 8.0) {
      float f = 0.07;
      for (int i = 0; i < 5; i++) {
        float seen = smoothstep(0.9, 0.3, grain * f) * uFine;
        float n = noised(vec3(km * f, float(i) * 9.7, 3.3)).w;
        depth *= 1.0 + 0.38 * n * seen; albedo *= 1.0 + 0.07 * n * seen;
        f *= 2.9;
      }
    }

    float mu = max(abs(V.y), 0.004), mu0 = max(abs(uSun.y), 0.004);
    bool litSide = V.y * uSun.y > 0.0;
    float cosine = dot(V, uSun);             // 1 with the Sun behind the camera
    float angle = acos(clamp(cosine, -1.0, 1.0));
    // Lumps of ice reflect back toward the Sun; fine dust throws light forward.
    float lumps = 0.8488264 * (sin(angle) + (PI - angle) * cosine) * 2.0 * (1.0 + 0.25 * exp(-angle * 9.0));
    float dust = 0.22 + 7.0 * pow(max(-cosine * 0.5 + 0.5, 0.0), 14.0);
    float phase = mix(lumps, dust, ring.b);

    float share;
    if (litSide) share = mu0 / (mu + mu0) * (1.0 - exp(-depth * (1.0 / mu + 1.0 / mu0)));
    else {
      float gap = mu - mu0;
      share = abs(gap) < 0.002 ? depth / mu * exp(-depth / mu) : mu0 / gap * (exp(-depth / mu) - exp(-depth / mu0));
      share += 0.035 * (1.0 - exp(-depth / mu)) * exp(-depth * 0.35); // light passed along between lumps
    }

    // The planet's shadow, with the soft edge set by the Sun's true size.
    vec3 P = vPlace / uAxes, S = uSun / uAxes;
    float along = -dot(P, S) / dot(S, S);
    float open = 1.0;
    if (along > 0.0) {
      float miss = length(P + S * along) - 1.0;
      float soft = max(along * uSunSize, 1e-5);
      open = smoothstep(-soft, soft, miss);
    }

    vec3 color = uColor * albedo * (phase * 0.25 * share * open * uStrength);
    // Sunlight bounced off the planet's day side.
    float facing = 0.5 + 0.5 * dot(normalize(vPlace), uSun);
    color += uColor * albedo * uPlanetShine * (1.0 - exp(-depth / mu)) * facing * facing / (r * r);
    // A trace of light in the planet's shadow, so it reads as a shadow and not as a missing piece.
    color += uColor * albedo * vec3(0.82, 0.93, 1.12) * uTrace * (1.0 - exp(-depth / mu)) * (1.0 - open);
    gl_FragColor = vec4(min(color * uLight, 40.0), 1.0 - exp(-depth / mu)) * uShown;
  }`;

export function createRing(body, quality, maxTextureSize) {
  const system = RING_SYSTEMS[body.id];
  if (!system) return null;
  const samples = Math.min(system.samples, quality.textureSize * 2, maxTextureSize);
  const texture = new THREE.DataTexture(bakeRing(system, samples), samples, 1);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  const planetKm = body.radiusKm;
  const span = [system.innerKm / planetKm, system.outerKm / planetKm];
  const segments = quality.sphereSegments * 2;
  // The shader trims the edges into true circles, so the mesh is a bit wider.
  const slack = 1 / Math.cos(Math.PI / segments);
  const geometry = new THREE.RingGeometry(span[0] / slack, span[1] * slack, segments, 12).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: {
      uRing: { value: texture },
      uSpan: { value: new THREE.Vector2(...span) },
      uColor: { value: new THREE.Vector3(...system.color) },
      uEye: { value: new THREE.Vector3() },
      uSun: { value: new THREE.Vector3() },
      uAxes: { value: new THREE.Vector3(body.radiiKm[0], body.radiiKm[2], body.radiiKm[1]).divideScalar(planetKm) },
      uLight: { value: 1 },
      uStrength: { value: system.light ?? 1 },
      uTrace: { value: system.trace ?? 0 },
      uSunSize: { value: 0.001 },
      uRadiusKm: { value: planetKm },
      uShown: { value: 1 },
      uFine: { value: body.id === 'saturn' ? 1 : 0 },
      uPlanetShine: { value: new THREE.Vector3(1, 0.86, 0.66).multiplyScalar(body.id === 'saturn' ? 0.03 : 0) },
    },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.setScalar(planetKm);
  mesh.renderOrder = 10;
  return {
    mesh, texture, system,
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}

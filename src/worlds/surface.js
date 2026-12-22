// The ground or cloud tops of a world: maps, relief, sunlight, shadows from
// rings and other worlds, light from a nearby planet, and Earth's sea, clouds
// and city lights.

import * as THREE from 'three';
import { NOISE, VERTEX, AIR_PATH } from './glsl.js';
import { shownAlbedo } from './looks.js';

const FRAGMENT = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vPoint;
  uniform vec3 uAxes;       // radii along body axes, largest = 1
  uniform vec3 uEye;        // camera in body axes, largest radius = 1
  uniform vec3 uSun;        // direction to the Sun
  uniform float uLight;     // sunlight times 1/pi, with exposure
  uniform float uSunSize;   // apparent radius of the Sun, radians
  uniform vec3 uShineFrom;  // direction to the parent planet
  uniform vec3 uShine;      // its reflected light, relative to sunlight
  uniform sampler2D uMap;
  uniform vec3 uTint;
  uniform float uVivid, uRelief;
  uniform float uAlbedo, uMean, uContrast; // measured albedo; the map's average; how much of its contrast is real
  ${NOISE}
  ${AIR_PATH}
  #ifdef SLOPES
    uniform sampler2D uSlopes;
    uniform float uHasSlopes;
  #endif
  #ifdef SHAPED
    varying vec3 vShapeNormal;
  #endif
  #ifdef EARTH
    uniform sampler2D uMasks; // clouds, city lights, open water
    uniform float uHasMasks;
  #endif
  #ifdef AIR
    uniform vec3 uAirDepth;
  #endif
  #ifdef CLOUD
    uniform vec3 uEdge;
    uniform float uHazy;
  #endif
  #ifdef RINGS
    uniform sampler2D uRing;
    uniform vec2 uRingSpan;
  #endif
  #if OCCLUDERS > 0
    uniform vec4 uOccluders[OCCLUDERS];
  #endif

  vec2 mapUv(vec3 p) {
    return vec2(atan(-p.z, p.x) * 0.15915494 + 0.5, 0.5 - asin(clamp(p.y, -1.0, 1.0)) * 0.31830989);
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec3 p = normalize(vPoint);
    vec3 X = vPoint * uAxes;
    vec3 V = normalize(uEye - X);
    #ifdef SHAPED
      vec3 up = normalize(vShapeNormal);
    #else
      vec3 up = normalize(p / uAxes);
    #endif

    // Longitude wraps at 180 degrees; take whichever derivative does not see the jump.
    vec2 uv = mapUv(p);
    float u2 = fract(uv.x + 0.5);
    vec2 gx = dFdx(uv), gy = dFdy(uv);
    if (fwidth(u2) < fwidth(uv.x)) { gx.x = dFdx(u2); gy.x = dFdy(u2); }
    float footprint = length(fwidth(vPoint));

    vec3 albedo = textureGrad(uMap, uv, gx, gy).rgb / uMean;
    albedo = max(mix(vec3(dot(albedo, vec3(0.2126, 0.7152, 0.0722))), albedo, uVivid), 0.0) * uTint;
    albedo *= uAlbedo * pow(max(dot(albedo, vec3(0.2126, 0.7152, 0.0722)), 0.004), uContrast - 1.0);
    #ifndef CLOUD
      // Ease the brightest ice and salt off plain white, so its texture still shows.
      float bare = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
      if (bare > 0.20) albedo *= (0.20 + 0.25 * (1.0 - exp(-(bare - 0.20) / 0.36))) / bare;
    #endif
    vec3 east = normalize(vec3(p.z, 0.0, -p.x) + vec3(1e-6, 0.0, 0.0));
    vec3 north = normalize(cross(up, east));
    vec3 N = up;
    float cloud = 0.0, water = 0.0, lamps = 0.0, billow = 0.0;

    #ifdef EARTH
      // Up close, stir the lookup so cloud edges curl and never show the map's square pixels.
      vec2 maskSize = vec2(textureSize(uMasks, 0));
      vec2 stir = vec2(0.0);
      float wide = maskSize.x * 0.15915494; // map pixels per radius at the equator
      if (footprint * wide < 0.6) {
        vec4 a = noised(p * wide * 0.55), b = noised(p * wide * 1.6 + 9.1);
        stir = (vec2(a.w, noised(p * wide * 0.55 + 31.7).w) * 1.1 + b.xy * 0.28) * smoothstep(0.6, 0.25, footprint * wide) / maskSize;
      }
      vec3 masks = textureGrad(uMasks, uv + stir, gx, gy).rgb * uHasMasks;
      cloud = masks.r; water = smoothstep(0.35, 0.65, masks.b);
      lamps = max(masks.g - 0.05, 0.0) * 1.05 * (1.0 - 0.7 * water); // under that it is only picture noise
    #endif
    #ifdef SLOPES
      vec2 slope = (textureGrad(uSlopes, uv, gx, gy).rg - 0.50196) * 1.6 * uHasSlopes * uRelief;
      N = normalize(N - (east * slope.x + north * slope.y) * (1.0 - water));
    #endif

    // Ground detail finer than the map, only where the map runs out.
    #if DETAIL > 0
      if (footprint * DETAIL_START < 0.4) {
        float f = DETAIL_START, relief = 0.045 * DETAIL_AMOUNT;
        vec3 bend = vec3(0.0); float tone = 0.0;
        for (int i = 0; i < DETAIL; i++) {
          float seen = smoothstep(0.4, 0.14, footprint * f);
          if (seen <= 0.0) break;
          #ifdef CLOUD
            // Clouds are drawn out along the winds, and curl a little.
            vec4 n = noised(vec3(p.x, p.y * 2.6, p.z) * f + bend * 0.9 + float(i) * 7.3);
          #else
            vec4 n = noised(p * f + float(i) * 7.3);
          #endif
          bend += n.xyz * seen * relief; tone += n.w * seen;
          f *= 2.7; relief *= 0.9;
        }
        bend -= up * dot(bend, up);
        #ifdef CLOUD
          albedo *= 1.0 + tone * 0.085 * DETAIL_AMOUNT;
        #else
          #ifdef EARTH
            // Break the smooth cloud map into billows, lit from the Sun's side.
            cloud = clamp(cloud + tone * 0.42 * smoothstep(0.02, 0.3, cloud) * (1.15 - cloud), 0.0, 1.0);
            billow = clamp(-dot(bend, uSun) * 3.0 + tone * 0.10, -0.45, 0.45);
            lamps *= clamp(1.0 + tone * 1.5, 0.05, 2.2);
          #endif
          N = normalize(N - bend * (1.0 - water) * (1.0 - cloud));
          albedo *= 1.0 + tone * 0.045 * (1.0 - water);
        #endif
      }
    #endif

    // How much of the Sun is visible from here.
    float open = 1.0;
    #if OCCLUDERS > 0
      for (int i = 0; i < OCCLUDERS; i++) {
        vec3 to = uOccluders[i].xyz - X;
        float along = dot(to, uSun);
        if (along <= 0.0) continue;
        float size = uOccluders[i].w / along;
        float apart = length(to - uSun * along) / along;
        float cover = clamp((size + uSunSize - apart) / (2.0 * min(size, uSunSize)), 0.0, 1.0);
        open *= 1.0 - smoothstep(0.0, 1.0, cover) * min(1.0, pow2(size / uSunSize));
      }
    #endif
    #ifdef RINGS
      float t = -X.y / uSun.y;
      float r = length(X + uSun * t);
      float s = (r - uRingSpan.x) / (uRingSpan.y - uRingSpan.x);
      // Blur by the Sun's true width, or by the pixel if that is coarser.
      float blur = log2(max(fwidth(s), 0.0008) * float(textureSize(uRing, 0).x) + 1.0);
      if (t > 0.0) {
        if (s > 0.0 && s < 1.0) {
          float covered = min(textureLod(uRing, vec2(s, 0.5), blur).r, 0.995);
          open *= pow(1.0 - covered, 1.0 / max(abs(uSun.y), 0.02));
        }
      }
    #endif

    float upSun = dot(up, uSun);
    float mu0 = dot(N, uSun);
    float mu = max(dot(N, V), 0.02);
    float day = smoothstep(-uSunSize - 0.0015, uSunSize + 0.0015, upSun);
    vec3 sunlight = vec3(open * day);
    #ifdef AIR
      sunlight *= exp(-uAirDepth * min(airMass(upSun), 38.0));
    #endif

    vec3 color;
    #if defined(CLOUD)
      // Thick gas: darker toward the edge, more so in blue light, and a soft day-night line.
      // Hazier worlds pass light further past the day-night line.
      float lit = smoothstep(-0.03, 0.10, upSun) * max(upSun, 0.0) + 0.012 * smoothstep(-0.10, 0.06, upSun);
      float past = max((upSun + uHazy) / (1.0 + uHazy), 0.0);
      lit = mix(lit, past * past * (1.4 - 0.4 * past), step(0.001, uHazy));
      vec3 edge = pow(vec3(max(dot(up, V), 0.03)), uEdge);
      color = albedo * edge * lit * open * 1.02;
    #elif defined(EARTH)
      vec3 H = normalize(uSun + V);
      // Low sun lights cloud tops from the side: compare with the cloud cover toward the Sun.
      vec2 toSun = vec2(dot(uSun, east) / max(length(p.xz), 0.1), -dot(uSun, north)) * vec2(0.159, 0.318);
      float behind = textureGrad(uMasks, uv + stir + toSun * 0.0019 / max(upSun, 0.18), gx, gy).r * uHasMasks;
      float thick = smoothstep(0.02, 0.85, cloud);
      float ground0 = max(mu0, 0.0) * (1.0 - 0.55 * smoothstep(0.05, 0.7, behind) * (1.0 - thick));
      // The twilight sky keeps lighting the ground after sunset, fading over about 12 degrees.
      vec3 dusk = vec3(0.030, 0.043, 0.075) * smoothstep(-0.21, 0.12, upSun) * smoothstep(0.55, 0.0, upSun);
      color = albedo * ground0 * sunlight;
      // The Sun's reflection: a small bright path in a faint wide sheen, on open water only.
      float mirror = max(dot(up, H), 0.0);
      float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0);
      float shiny = pow(mirror, 420.0) * 0.30 + pow(mirror, 70.0) * 0.075;
      shiny *= 1.0 + 5.0 * fresnel;
      color += vec3(1.0, 0.94, 0.84) * min(shiny, 0.5) * water * (1.0 - smoothstep(0.0, 0.35, cloud)) * smoothstep(0.0, 0.25, upSun) * sunlight;
      color += albedo * dusk * 2.0;
      float puff = clamp(1.0 + (cloud - behind) * 1.5, 0.45, 1.5) * (1.0 + billow);
      vec3 top = vec3(0.60, 0.62, 0.65) * puff * (max(upSun, 0.0) * 0.92 + 0.05 * smoothstep(-0.02, 0.2, upSun)) * sunlight;
      color = mix(color, top + dusk * puff * 0.55, thick * 0.93);
      // City lights come on through dusk. Clouds soften and dim them.
      float night = smoothstep(0.10, -0.10, upSun);
      vec3 city = pow(lamps, 1.15) * vec3(1.0, 0.56, 0.22) * 1.5 + pow(lamps, 3.0) * vec3(2.6, 2.0, 1.3);
      color += city * night * (1.0 - 0.75 * thick) * LAMP_LIGHT / max(uLight, 1e-3);
      // Airglow and starlight, so the night side is dark but not a hole.
      color += (albedo * vec3(0.014, 0.020, 0.032) + thick * vec3(0.0012, 0.0018, 0.0028)) * smoothstep(0.1, -0.2, upSun);
    #else
      // Dusty airless ground is nearly as bright at the edge as in the middle.
      float m0 = max(mu0, 0.0);
      float rough = mix(m0, 2.0 * m0 / (m0 + mu), DUSTY);
      color = albedo * rough * sunlight;
    #endif

    color += albedo * uShine * max(dot(N, uShineFrom), 0.0);
    #if OCCLUDERS > 0
      // In a deep eclipse only light bent and scattered around the edges is left.
      color += albedo * vec3(0.20, 0.13, 0.095) * (1.0 - open) * day * max(upSun, 0.0);
    #endif
    gl_FragColor = vec4(min(color * uLight, 60.0), 1.0);
  }`;

/** Stands in for a map that has not arrived. */
export const BLANK = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
BLANK.needsUpdate = true;

/** A flat-color stand-in, shown until the map arrives. */
function plainTexture(hex, mean) {
  const color = new THREE.Color(hex);
  const brightness = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
  color.multiplyScalar(mean / brightness);
  const bytes = color.convertLinearToSRGB().toArray().map((v) => Math.min(255, Math.round(v * 255)));
  const texture = new THREE.DataTexture(new Uint8Array([...bytes, 255]), 1, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createSurfaceMaterial(body, look, { quality, occluders, ring, sunSize }) {
  const largest = body.radiusKm;
  const air = look.air;
  const defines = {
    OCCLUDERS: occluders.length,
    DETAIL: look.detail ? Math.max(2, quality.noiseOctaves - 1) : 0,
    DETAIL_AMOUNT: (look.detail ?? 0).toFixed(2),
    DETAIL_START: (look.map / (look.surface === 'cloud' ? 13 : 8)).toFixed(1),
    DUSTY: (look.albedo < 0.3 ? 0.62 : 0.3).toFixed(2),
    LAMP_LIGHT: '2.6',
  };
  if (look.slopes) defines.SLOPES = '';
  if (look.shape) defines.SHAPED = '';
  if (look.surface === 'cloud') defines.CLOUD = '';
  if (look.surface === 'earth') defines.EARTH = '';
  if (air && look.surface !== 'cloud') defines.AIR = '';
  if (ring) defines.RINGS = '';
  const plain = plainTexture(body.color, look.mean);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    defines,
    uniforms: {
      uAxes: { value: new THREE.Vector3(body.radiiKm[0], body.radiiKm[2], body.radiiKm[1]).divideScalar(largest) },
      uEye: { value: new THREE.Vector3(5, 0, 0) },
      uSun: { value: new THREE.Vector3(1, 0, 0) },
      uLight: { value: 1 },
      uSunSize: { value: sunSize },
      uShineFrom: { value: new THREE.Vector3(1, 0, 0) },
      uShine: { value: new THREE.Vector3() },
      uMap: { value: plain },
      uAlbedo: { value: shownAlbedo(look.albedo) },
      uTint: { value: new THREE.Vector3(...(look.tint ?? [1, 1, 1])) },
      uMean: { value: look.mean },
      uVivid: { value: look.vivid ?? 1 },
      uRelief: { value: look.relief ?? 1 },
      uContrast: { value: look.contrast ?? 1 },
      uSlopes: { value: BLANK },
      uHasSlopes: { value: 0 },
      uMasks: { value: BLANK },
      uHasMasks: { value: 0 },
      uAirDepth: { value: new THREE.Vector3(...(air ? air.scatter.map((s, i) => s * 0.6 + air.haze * 0.3 + air.absorb[i]) : [0, 0, 0])) },
      uEdge: { value: new THREE.Vector3(...(look.edge ?? [0, 0, 0])) },
      uHazy: { value: look.hazy ?? 0 },
      uRing: { value: ring?.texture ?? null },
      uRingSpan: { value: new THREE.Vector2(...(ring ? [ring.system.innerKm / largest, ring.system.outerKm / largest] : [0, 1])) },
      uOccluders: { value: occluders.map(() => new THREE.Vector4()) },
    },
  });
  material.userData = { plain };
  material.addEventListener('dispose', () => plain.dispose());
  return material;
}

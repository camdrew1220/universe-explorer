// The scene for one planet of another star: a point of light from afar, then a world with
// ground, sea, ice, clouds and air. Looks are in planet-looks.js, and all are Imagined.
//
// Body axes: +X points at the star, always, and +Y is north of the orbit.

import * as THREE from 'three';
import { displacementKm } from '../../core/frames.js';
import { cross, dot, length, normalize, quatFromBasis, rotate, scale } from '../../core/vec3.js';
import { getQuality } from '../../engine/quality.js';
import { blackbodyColor } from '../../sky/star-catalog.js';
import { createAtmosphere } from '../../worlds/atmosphere.js';
import { apparentMagnitude, pointBrightness } from '../../worlds/brightness.js';
import { NOISE, SMOOTH_NOISE, VERTEX } from '../../worlds/glsl.js';
import { createPoint } from '../../worlds/points.js';
import { createSpheres } from '../../worlds/shape.js';
import { PLANET_LOOKS } from './planet-looks.js';

const FRAGMENT = `
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 vPoint;
  uniform vec3 uEye, uTint, uSeaColor, uIceColor, uGround[3];
  uniform float uLight, uSunSize, uSeed, uTime;
  uniform float uRugged, uCraters, uCracks, uLava, uPolygons, uSea, uIce, uClouds, uHaze, uAurora, uAir;
  ${NOISE}
  ${SMOOTH_NOISE}

  // Slopes of rough ground, finer the closer you are. xyz is the slope, w the height.
  vec4 relief(vec3 p, float f, float footprint) {
    vec4 sum = vec4(0.0);
    float tall = 1.0;
    for (int i = 0; i < OCTAVES + 5; i++) {
      float seen = smoothstep(0.7, 0.25, footprint * f);
      if (seen <= 0.0) break;
      vec4 n = noised(p * f + sum.xyz * 0.12 + float(i) * 7.3);
      float r = 1.0 - abs(n.w);
      vec3 slope = mix(n.xyz, -sign(n.w) * n.xyz * r * 1.3, 0.55);
      sum += vec4(slope * 0.11, mix(n.w, r * r - 0.4, 0.55) * 0.5) * tall * seen;
      f *= 2.13; tall *= 0.62;
    }
    return sum;
  }
  // Bowls with raised rims and bright rays of thrown-out dust.
  vec4 craters(vec3 p, float f) {
    vec3 q = p * f, cell = floor(q);
    vec4 sum = vec4(0.0);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 o = cell + vec3(x, y, z);
      vec3 jitter = hash33(o + uSeed) * 0.5 + 0.5;
      vec3 d = q - o - jitter;
      float size = 0.12 + 0.34 * pow(fract(jitter.x * 17.3 + jitter.y * 9.1), 3.0);
      float r = length(d) / size;
      if (r > 2.0) continue;
      float bowl = smoothstep(1.0, 0.75, r) * r * 1.5 - smoothstep(0.8, 1.0, r) * smoothstep(1.7, 1.0, r) * 1.1;
      sum.xyz += d / (size * max(r, 0.05)) * bowl;
      sum.w += (smoothstep(1.0, 0.6, r) * -0.5 + exp(-pow2((r - 1.05) / 0.18)) * 0.6 + smoothstep(2.0, 1.0, r) * 0.14);
    }
    return sum;
  }

  void main() {
    #include <logdepthbuf_fragment>
    vec3 p = normalize(vPoint);
    vec3 V = normalize(uEye - vPoint);
    const vec3 SUN = vec3(1.0, 0.0, 0.0);
    float footprint = length(fwidth(vPoint));
    vec3 q = p + uSeed;
    float sun = p.x; // 1 right under the star, 0 where it touches the horizon
    float wander = fbm(q * 3.0, 4);

    // The lie of the land.
    vec3 bent = q + vec3(fbm(q * 1.6 + 9.0, 3), fbm(q * 1.6 + 27.0, 3), fbm(q * 1.6 + 51.0, 3)) * 0.35;
    float height = fbm(bent * 1.9, 5) * 1.5;
    vec4 rough = relief(q, 9.0, footprint);
    float ice = smoothstep(-0.10, 0.10, uIce - sun + wander * 0.55 + rough.w * 0.05);
    // Coasts are ragged, and the water over them is pale.
    float above = height + rough.w * 0.16 + 0.10 * fbm(bent * 9.0, 4) - uSea;
    float sea = uSea > -5.0 ? smoothstep(0.010, -0.010, above) * (1.0 - ice) : 0.0;
    vec3 slope = rough.xyz * uRugged * (1.0 - 0.75 * ice);
    float tone = height * 0.55 + rough.w * 0.30;
    if (uSea > -5.0) tone = min(above * 1.5 - 0.42 + rough.w * 0.42, 0.5);
    if (uCraters > 0.0) {
      vec4 bowls = craters(p, 5.0) + craters(p.yzx + 3.0, 13.0).zxyw * 0.8;
      if (footprint * 34.0 < 0.8) bowls += craters(p.zxy + 7.0, 34.0).yzxw * 0.6;
      slope += bowls.xyz * 0.42 * uCraters * (1.0 - 0.6 * ice);
      tone += bowls.w * 0.35 * uCraters;
    }
    vec3 ground = mix(uGround[0], uGround[1], smoothstep(-0.42, 0.05, tone));
    ground = mix(ground, uGround[2], smoothstep(0.08, 0.62, tone));
    ground *= 1.0 + 0.35 * wander;

    // Ice: old and blue in its cracks, stained where the crust has been torn open.
    vec3 frost = uIceColor * (0.86 + 0.30 * wander + 0.16 * rough.w);
    if (uCracks > 0.0) {
      vec3 w = bent * 2.6;
      float wide = 0.006 + footprint * 1.6;
      float a = abs(smoothNoise(w * 1.3)), b = abs(smoothNoise(w * 2.9 + 11.0)), c = abs(smoothNoise(w * 6.7 + 23.0));
      float lines = exp(-a / (0.018 + wide)) + 0.7 * exp(-b / (0.016 + wide)) + 0.5 * exp(-c / (0.020 + wide * 2.0));
      frost = mix(frost, vec3(0.20, 0.15, 0.115), clamp(lines * 0.5 * uCracks * (0.55 + 0.9 * wander + 0.3 * rough.w), 0.0, 0.7));
      frost = mix(frost, frost * vec3(0.55, 0.80, 0.95), smoothstep(0.0, 0.5, fbm(bent * 4.0 + 5.0, 3)) * 0.6);
    }
    ground = mix(ground, frost, ice);
    if (uPolygons > 0.0) {
      // Plains of soft ice that slowly turns over, in cells, as on Pluto.
      float plain = smoothstep(0.02, 0.16, -height - 0.02);
      if (plain > 0.0) {
        vec3 c = q * 26.0 + wander, i = floor(c), f = c - i;
        float n1 = 9.0, n2 = 9.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
          vec3 o = vec3(x, y, z);
          float d = length(o + hash33(i + o) * 0.35 + 0.5 - f);
          if (d < n1) { n2 = n1; n1 = d; } else n2 = min(n2, d);
        }
        float seam = smoothstep(0.14, 0.02, n2 - n1);
        ground = mix(ground, vec3(0.72, 0.68, 0.62) * (1.0 - 0.34 * seam), plain * uPolygons);
        slope *= 1.0 - 0.85 * plain;
        tone = 0.0;
      }
    }

    // Weather: a deck of storm clouds piles up under the star and winds around it.
    float cloud = 0.0, puff = 0.0;
    if (uClouds > 0.0) {
      float away = acos(clamp(sun, -1.0, 1.0));
      float turn = 2.6 * exp(-away * 1.5) + uTime * 0.0006;
      vec3 s = vec3(p.x, p.y * cos(turn) - p.z * sin(turn), p.y * sin(turn) + p.z * cos(turn));
      vec3 flow = s * 2.2 + uSeed + vec3(fbm(s * 2.4 + 3.0, 3), fbm(s * 2.4 + 17.0, 3), fbm(s * 2.4 + 31.0, 3)) * 0.9;
      float broad = fbm(flow * vec3(1.0, 1.0, 1.0), 4);
      float fine = fbm(flow * 5.5 + broad * 2.0, OCTAVES);
      float bands = 0.5 + 0.5 * sin(p.y * 13.0 + broad * 5.0);
      float cover = 0.62 * exp(-pow2(away / 0.62)) + 0.24 * bands * smoothstep(-0.5, 0.4, sun) + 0.95 * broad + 0.55 * fine - 0.46 + 0.42 * uClouds;
      cloud = smoothstep(0.0, 0.42, cover) * smoothstep(-0.9, -0.1, sun);
      puff = fine;
    }

    slope -= p * dot(slope, p);
    vec3 N = normalize(p - slope * (1.0 - sea));
    float mu0 = max(dot(N, SUN), 0.0);
    // The star is so large in this sky that sunset is a wide, soft band.
    float day = smoothstep(-uSunSize, uSunSize, sun);
    vec3 dusk = mix(vec3(1.0), vec3(1.0, 0.52, 0.26), uAir * exp(-max(sun, 0.0) * 6.0)); // low sunlight is red
    vec3 sunlight = uTint * dusk * day;
    vec3 color = ground * mu0 * sunlight;
    if (sea > 0.0) {
      vec3 H = normalize(SUN + V);
      float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(V, p), 0.0), 5.0);
      float mirror = max(dot(p, H), 0.0);
      vec3 water = (uSeaColor + vec3(0.03, 0.12, 0.115) * exp(min(above, 0.0) * 16.0)) * max(sun, 0.0) + (pow(mirror, 260.0) * 0.55 + pow(mirror, 34.0) * 0.11) * (1.0 + 4.0 * fresnel) * vec3(1.0, 0.88, 0.74);
      color = mix(color, water * sunlight, sea);
    }
    color += ground * vec3(0.05, 0.05, 0.065) * uAir * smoothstep(-0.25, 0.1, sun);
    if (cloud > 0.0) {
      vec3 top = vec3(0.66, 0.67, 0.68) * (0.75 + 0.8 * puff) * (max(sun, 0.0) * 0.95 + 0.06 * smoothstep(-0.12, 0.2, sun)) * mix(vec3(1.0), dusk, 0.8) * uTint;
      color = mix(color * (1.0 - 0.35 * cloud), top, cloud * 0.94);
    }
    if (uHaze > 0.0) {
      // A deep, bright sky over everything, streaked by a wind that blows around the world.
      vec3 w = vec3(p.x * 0.7, p.y * 4.2, p.z * 0.7) + uSeed;
      float swirl = fbm(w * 1.3 + fbm(w * 1.1, 3) * 1.4, 5);
      float streak = fbm(vec3(p.x, p.y * 9.0, p.z) * 3.1 + swirl * 1.6, OCTAVES);
      vec3 sky = mix(uGround[0], uGround[1], smoothstep(-0.35, 0.25, swirl + 0.35 * sin(p.y * 9.0)));
      sky = mix(sky, uGround[2], smoothstep(0.05, 0.5, streak + swirl * 0.5));
      float lit = max((sun + 0.16) / 1.16, 0.0);
      sky *= lit * lit * (1.4 - 0.4 * lit) * pow(max(dot(p, V), 0.03), 0.22);
      color = mix(color, sky * mix(uTint, vec3(1.0), 0.3), uHaze);
    }
    color *= uLight;

    // What shines by itself does not depend on the star.
    float night = smoothstep(0.12, -0.12, sun);
    if (uLava > 0.0) {
      float hot = smoothstep(0.02, 0.42, fbm(q * 1.7 + 60.0, 3) + 0.10);
      if (hot > 0.0) {
        float w = 0.010 + footprint * 0.8;
        float vein = exp(-abs(smoothNoise(bent * 6.0)) / (0.022 + w)) + 0.8 * exp(-abs(smoothNoise(bent * 14.0 + 4.0)) / (0.03 + w * 2.0));
        float pool = smoothstep(0.30, 0.50, fbm(bent * 3.4 + 77.0, 4));
        float glow = clamp(vein * 0.8 * hot + pool * hot * 1.1, 0.0, 1.6) * uLava * (0.75 + 0.5 * rough.w);
        color += (vec3(1.0, 0.16, 0.015) * glow + vec3(1.0, 0.55, 0.12) * pow2(glow) * 0.8) * 0.75;
      }
    }
    if (uAurora > 0.0 && night > 0.0) {
      // Flares from the star light up the air around both magnetic poles.
      vec3 pole = normalize(vec3(-0.62, 0.76, 0.18));
      float high = abs(dot(p, pole));
      float ring = high + 0.09 * fbm(p * 4.0 + uTime * 0.01, 4) - 0.02;
      float curtain = exp(-pow2((ring - 0.86) / 0.022)) + 0.6 * exp(-pow2((ring - 0.80) / 0.035));
      curtain *= 0.35 + 0.9 * max(0.0, 0.35 + fbm(p * 16.0 + vec3(uTime * 0.02, 0.0, 0.0), 4) * 1.6);
      color += (vec3(0.10, 0.85, 0.38) * curtain + vec3(0.75, 0.12, 0.55) * exp(-pow2((ring - 0.905) / 0.03)) * 0.5) * night * uAurora * 0.55;
    }
    color += ground * vec3(0.010, 0.013, 0.020); // starlight, so the night side is dark but not a hole
    gl_FragColor = vec4(min(color, 60.0), 1.0);
  }`;

const START_PX = 0.6; // radius in pixels where a disk takes over from a point

export async function create(ctx, place) {
  const { view, atlas, settings, sunlight } = ctx;
  const quality = getQuality(settings);
  const look = { rugged: 1, craters: 0, cracks: 0, lava: 0, polygons: 0, clouds: 0, haze: 0, aurora: 0, ...PLANET_LOOKS[place.id] };
  const star = atlas.get(place.parent);
  const toStar = displacementKm(place.position, star.position);
  const starKm = length(toStar);

  // North of the orbit: from the way this planet and the star's other planets lie, or straight up.
  const x = normalize(toStar);
  const others = atlas.around(star.id).filter((other) => other !== place && other.kind === 'planet');
  let north = { x: 0, y: 0, z: 1 };
  for (const other of others) {
    const normal = cross(x, normalize(displacementKm(other.position, star.position)));
    if (length(normal) > 0.3) { north = scale(normal, Math.sign(normal.z) || 1); break; }
  }
  const y = normalize({ x: north.x - x.x * dot(north, x), y: north.y - x.y * dot(north, x), z: north.z - x.z * dot(north, x) });
  const orientation = quatFromBasis(x, y, cross(x, y));
  const inBodyAxes = (v) => rotate({ x: -orientation.x, y: -orientation.y, z: -orientation.z, w: orientation.w }, v);

  // Your eyes adapt to the star's light, so most of its color goes away.
  const tint = blackbodyColor(star.star.kelvin).map((channel) => 0.62 + 0.38 * channel);
  const uniforms = {
    uEye: { value: new THREE.Vector3(5, 0, 0) }, uTint: { value: new THREE.Vector3(...tint) },
    uGround: { value: look.ground.map((color) => new THREE.Vector3(...color)) },
    uSeaColor: { value: new THREE.Vector3(...(look.sea?.color ?? [0, 0, 0])) }, uIceColor: { value: new THREE.Vector3(...(look.ice?.color ?? [0, 0, 0])) },
    uLight: { value: 1 }, uSunSize: { value: Math.max(star.radiusKm / starKm, 0.01) }, uSeed: { value: look.seed ?? 3.1 * (place.id.charCodeAt(place.id.length - 1) % 23) }, uTime: { value: 0 },
    uRugged: { value: look.rugged }, uCraters: { value: look.craters }, uCracks: { value: look.cracks }, uLava: { value: look.lava }, uPolygons: { value: look.polygons },
    uSea: { value: look.sea?.level ?? -9 }, uIce: { value: look.ice?.from ?? -9 }, uClouds: { value: look.clouds }, uHaze: { value: look.haze }, uAurora: { value: look.aurora },
    uAir: { value: look.air ? 1 : 0 },
  };
  const spheres = createSpheres(quality.sphereSegments);
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: { OCTAVES: quality.noiseOctaves } });
  const surface = new THREE.Mesh(spheres.pick(9, 500), material);
  surface.scale.setScalar(place.radiusKm);
  const mean = look.ice && look.ice.from > -0.2 ? look.ice.color : look.ground[1];
  const point = createPoint(new THREE.Color(...mean));
  const root = new THREE.Group().add(surface, point);
  root.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w);
  let air = null;
  if (look.air) {
    air = createAtmosphere(place, look, quality);
    air.geometry = spheres.pick(9, 500);
    air.scale.setScalar(air.userData.groundKm * air.userData.topScale);
    root.add(air);
  }
  const albedo = 0.3 * mean[0] + 0.5 * mean[1] + 0.2 * mean[2];
  // Seen by the light of its own star, a planet looks this much fainter than it would by the Sun's.
  const starFaintness = -2.5 * Math.log10(star.star.luminosity);

  return {
    object: root,
    layer: 'space',
    update({ km, shownSeconds }) {
      uniforms.uTime.value = shownSeconds;
      const radiusPx = (place.radiusKm / km) * view.focalPx();
      const shown = Math.min(1, shownSeconds);
      const toEye = displacementKm(place.position, view.cameraPosition());
      surface.visible = radiusPx > START_PX;
      const phaseAngle = Math.acos(Math.max(-1, Math.min(1, dot(normalize(toEye), x))));
      const magnitude = apparentMagnitude({ albedo, radiusKm: place.radiusKm, sunKm: starKm, viewerKm: km, phaseAngle }) + starFaintness;
      const brightness = pointBrightness(magnitude) * shown * (1 - THREE.MathUtils.smoothstep(radiusPx, START_PX, START_PX * 2.5));
      point.visible = brightness > 0.001;
      point.material.uniforms.uBrightness.value = brightness;
      point.material.uniforms.uSize.value = 5 * view.size.pixelRatio;
      if (air) air.visible = radiusPx > 3;
      if (!surface.visible) return;

      const light = sunlight.source.star === star ? sunlight.irradianceAt(place.position) / Math.PI : 0;
      const local = inBodyAxes(toEye);
      surface.geometry = spheres.pick(km / place.radiusKm, view.focalPx());
      uniforms.uEye.value.set(local.x, local.y, local.z).divideScalar(place.radiusKm);
      uniforms.uLight.value = light;
      if (!air?.visible) return;
      const { groundKm, shell } = air.userData;
      const sky = air.material.uniforms;
      sky.uEye.value.set(local.x, local.y, local.z).divideScalar(groundKm);
      sky.uLight.value = light;
      const inside = sky.uEye.value.length() < shell * 1.01;
      sky.uInside.value = inside ? 1 : 0;
      const side = inside ? THREE.BackSide : THREE.FrontSide;
      if (air.material.side !== side) { air.material.side = side; air.material.needsUpdate = true; }
      air.geometry = spheres.pick(km / place.radiusKm, view.focalPx());
    },
    dispose() {
      for (const item of [material, point.material, spheres]) item.dispose();
      air?.material.dispose();
    },
  };
}

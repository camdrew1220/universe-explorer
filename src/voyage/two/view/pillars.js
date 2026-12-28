// The Nursery: colossal pillars of dust that rise out of a sea of cloud. They are real clouds
// (clouds.js). Their shape and the light of the pink star on them are worked out once, as two blocks of
// numbers; finer folds are added on the way. Between them hangs thin haze, in which their shadows stand.

import * as THREE from 'three';
import { NURSERY, PILLARS } from '../map.js';
import { createBlock, createClouds } from './clouds.js';

const HALF = [1320, 800, 1320];
const DEEP = 200; // meters into a cloud that the block can tell apart
const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);

const BLOCK = `
  uniform vec3 uCenter;
  const vec3 HALF = vec3(${HALF.map((n) => n.toFixed(1)).join(', ')});
  const float DEEP = ${DEEP.toFixed(1)};
  vec3 cellOf(vec3 p) { return (p - uCenter) / HALF * 0.5 + 0.5; }`;

/** How many meters deep in the cloud a spot is. The rules know plain leaning columns: folds may only grow about a third out of them. */
const SHAPE = `${BLOCK}
  uniform vec4 uFoot[${PILLARS.length}]; uniform vec3 uTip[${PILLARS.length}];
  float deepAt(vec3 p) {
    vec3 q = p - uCenter;
    vec3 broad = grain(TURN_A * q * 0.0011).rgb, mid = grain(TURN_B * q * 0.0031 + 0.3).rgb;
    float grooves = grain(vec3(q.x * 0.0052, q.y * 0.0009, q.z * 0.0052) + mid * 0.05).r; // rain of light has worn them from top to bottom
    float deep = -1e4;
    for (int i = 0; i < ${PILLARS.length}; i++) {
      vec3 way = uTip[i] - uFoot[i].xyz;
      float t = dot(p - uFoot[i].xyz, way) / dot(way, way), up = clamp(t, 0.0, 1.0), wide = uFoot[i].w;
      vec3 off = p - uFoot[i].xyz - way * up;
      // Thick at the foot, worn thin below its head, and ragged at the top.
      float r = wide * (1.12 - 0.42 * up + 0.24 * exp(-pow((up - 0.86) / 0.07, 2.0)) - 0.2 * exp(-pow((up - 0.7) / 0.08, 2.0)));
      float far = length(off) - max(0.0, t - 1.0) * 0.35 * wide;
      float d = r - far + wide * (0.85 * (broad.r - 0.46) + 0.7 * (mid.r - 0.46) + 1.35 * (grooves - 0.46));
      deep = max(deep, d) + 9.0 * exp(-abs(deep - d) / 18.0) * step(-300.0, deep);
    }
    // The sea of cloud they stand in, heaped up around them.
    // It is a bank of its own, that thins out in all directions and comes apart in tatters at its rim and below.
    float out_ = length(q.xz) + 420.0 * (broad.b - 0.42) + 170.0 * (mid.b - 0.42), rim = smoothstep(560.0, 1230.0, out_);
    float sea = -(q.y + 430.0) + 330.0 * (broad.g - 0.5) + 150.0 * (mid.g - 0.5) - 120.0 * rim;
    float heap = max(0.0, 60.0 + 0.5 * deep);
    float below = q.y + 640.0 - 190.0 * rim + 260.0 * (broad.r - 0.45) + 210.0 * (mid.r - 0.45) - 60.0 * grooves;
    sea = min(sea + min(heap, 90.0), below) - 160.0 * smoothstep(0.7, 1.0, rim);
    return max(deep - 260.0 * smoothstep(-520.0, -640.0, q.y + 120.0 * (mid.g - 0.5)), sea);
  }`;

const WALK = `${BLOCK}
  // Folds hang down like cloth: they are three times as tall as they are wide.
  vec3 foldAt(vec3 p) { return TURN_A * (p * vec3(1.0, 0.34, 1.0) * 0.0074) + vec3(0.0, -uTime * 0.0004, 0.0); }
  uniform sampler3D uShape, uLight; uniform vec3 uStar, uStarRgb, uShip, uShipRgb; uniform float uShown; uniform int uSteps;
  vec4 walk(vec3 eye, vec3 way, float uneven, out float far) {
    vec3 inv = 1.0 / (way + vec3(1e-6)), a = (uCenter - HALF * 0.985 - eye) * inv, b = (uCenter + HALF * 0.985 - eye) * inv;
    vec3 lo = min(a, b), hi = max(a, b);
    float from = max(max(lo.x, lo.y), max(lo.z, 6.0)), until = min(hi.x, min(hi.y, hi.z));
    far = 1e5;
    if (until <= from || uShown < 0.004) return vec4(0.0);
    float t = from + uneven * 12.0, left = 1.0, wobble = 0.86 + 0.28 * uneven, seen = 0.0;
    vec3 sum = vec3(0.0);
    // From outside its shade is that of the night around it, and more of the star's light hangs between the pillars.
    float off = smoothstep(1250.0, 2300.0, length(eye - uCenter));
    vec3 shade = mix(vec3(0.010, 0.085, 0.110), vec3(0.040, 0.026, 0.075), off);
    for (int i = 0; i < 112; i++) {
      if (i >= uSteps || t > until || left < 0.025) break;
      vec3 p = eye + way * t, cell = cellOf(p);
      float deep = (textureLod(uShape, cell, 0.0).r * 2.0 - 1.0) * DEEP;
      vec4 lit = textureLod(uLight, cell, 0.0);
      vec3 toStar = uStar - p; float away = length(toStar); toStar /= away;
      float inside = smoothstep(1300.0, 1040.0, length(p.xz - uCenter.xz)) * smoothstep(0.0, 90.0, min(cell.y, 1.0 - cell.y) * HALF.y * 2.0); // the block itself never shows
      deep -= (1.0 - inside) * 260.0;
      float strong = 90000.0 / (away * away + 52000.0);
      float mist = 0.00011 * inside * (0.35 + 1.3 * lit.b);
      if (deep < -46.0) {
        // Open air: long steps, and thin haze that shows where the light falls and where the shadows of the pillars stand.
        float stride = clamp(-deep * 0.7 - 12.0, 13.0, 74.0) * wobble;
        float k = 1.0 - exp(-mist * stride);
        sum += left * k * (uStarRgb * lit.r * strong * (0.22 + 1.9 * pow(max(0.0, dot(way, toStar)), 9.0)) * (1.3 + 3.2 * off) * vec3(1.0, 0.8, 0.72) + vec3(0.012, 0.040, 0.055) * (1.0 - 0.7 * off));
        left *= 1.0 - k;
        t += stride;
        continue;
      }
      vec4 mid = textureLod(uNoise, foldAt(p), clamp(t * 0.0009 - 0.5, 0.0, 3.0));
      float folds = (mid.r - 0.44) * 74.0 - mid.b * 14.0 + 5.0; // wall_ below has the same
      deep += folds;
      if (t < 1100.0) deep -= (1.0 - textureLod(uNoise, TURN_B * (p * vec3(1.0, 0.5, 1.0) * 0.023), clamp(t * 0.0034 - 0.6, 0.0, 4.0)).g) * 17.0 * smoothstep(1100.0, 400.0, t) - 5.0;
      if (t < 300.0) deep -= (1.0 - textureLod(uNoise, TURN_A * p * 0.093, clamp(t * 0.011 - 0.6, 0.0, 3.0)).g) * 8.0 * smoothstep(300.0, 90.0, t) - 2.0;
      float thread = textureLod(uNoise, vec3(p.x, p.y * 0.16, p.z) * 0.021 + 0.4, clamp(t * 0.003 - 0.5, 0.0, 4.0)).b; // fine streaks, worn by the light
      thread = smoothstep(0.28, 0.72, thread);
      float stride = (5.0 + t * 0.011) * wobble * (deep < -14.0 ? 2.0 : 1.0);
      float thick = smoothstep(-2.0, 9.0, deep) * 0.12 * (0.1 + 0.9 * smoothstep(20.0, 120.0, t));
      if (thick > 0.0004) {
        float k = 1.0 - exp(-(thick + mist) * stride);
        // How much lies between this spot and the star: near by from its own folds, farther off from the block.
        float open = 0.0;
        if (deep < 36.0) {
          vec3 q = p + toStar * 22.0;
          float wall_ = (textureLod(uShape, cellOf(q), 0.0).r * 2.0 - 1.0) * DEEP + (textureLod(uNoise, foldAt(q), 0.0).r - 0.44) * 74.0 - mid.b * 14.0 + 5.0;
          float ridge = (textureLod(uShape, cellOf(p + toStar * 70.0), 0.0).r * 2.0 - 1.0) * DEEP;
          open = exp(-max(0.0, wall_ + 9.0) * 0.12 - max(0.0, ridge + 40.0) * 0.024) * textureLod(uLight, cellOf(p + toStar * 40.0), 0.0).r;
        }
        float skin = exp(-max(0.0, deep) * 0.12);
        float light = open * strong, hot = smoothstep(0.10, 0.55, light);
        // Night blue in the shade, rose and ocher where light falls, and white gold where it eats the dust away.
        vec3 c = vec3(0.0020, 0.0070, 0.0110) * (0.2 + 1.5 * lit.b);
        c += shade * lit.b * lit.b * (0.25 + 0.75 * skin) * (0.16 + 0.5 * thread) * (0.5 + mid.r); // the cold glow of the sky
        vec3 star = mix(uStarRgb, vec3(dot(uStarRgb, vec3(0.45))), 0.55);
        vec3 dust = mix(vec3(0.34, 0.07, 0.17), vec3(0.72, 0.30, 0.13), smoothstep(0.38, 0.62, textureLod(uNoise, p * 0.0019 + 0.6, 0.0).b));
        c += star * light * dust * (0.18 + 0.85 * thread);
        c += star * light * skin * mix(vec3(1.0, 0.42, 0.34), vec3(4.4, 3.0, 1.7), hot) * (0.12 + 1.0 * thread * thread);
        c += star * vec3(1.6, 1.0, 0.7) * light * skin * 2.0 * pow(max(0.0, dot(way, toStar)), 5.0); // edges burn before the star
        vec3 toShip = p - uShip; float beside = dot(toShip, toShip);
        c += uShipRgb * vec3(1.0, 0.72, 0.62) * (0.12 * skin + 0.02) * 4200.0 / (beside + 2600.0) * (0.15 + 1.5 * mid.r * mid.r);
        sum += left * k * c;
        left *= 1.0 - k;
        if (seen < 0.5) { seen += left > 0.62 ? 0.0 : 1.0; if (seen > 0.5) far = t; }
      }
      t += stride;
    }
    if (far > 9e4) far = left < 0.9 ? max(from, t * 0.9) : 2.4e4;
    return vec4(sum, smoothstep(0.0, 0.95, 1.0 - left)) * uShown;
  }`;

export function createPillars(star) {
  const uCenter = { value: new THREE.Vector3(NURSERY.center.x, NURSERY.center.y - 60, NURSERY.center.z) };
  const uStar = { value: three(star) };
  const shape = createBlock({
    cells: [200, 128, 200], head: SHAPE, code: 'value = vec4(deepAt(uCenter + (at * 2.0 - 1.0) * HALF) / DEEP * 0.5 + 0.5);',
    uniforms: { uCenter, uFoot: { value: PILLARS.map(({ foot, radius }) => new THREE.Vector4(foot.x, foot.y, foot.z, radius)) }, uTip: { value: PILLARS.map(({ tip }) => three(tip)) } },
  });
  const light = createBlock({
    cells: [132, 84, 132], uniforms: { uCenter, uStar, uShape: { value: shape.texture } },
    head: `${BLOCK} uniform sampler3D uShape; uniform vec3 uStar; float deepIn(vec3 p) { return (texture(uShape, cellOf(p)).r * 2.0 - 1.0) * DEEP; }`,
    code: `
      vec3 p = uCenter + (at * 2.0 - 1.0) * HALF, way = uStar - p; float far = length(way), dark = 0.0, high = 0.0;
      for (int i = 0; i < 40; i++) { float t = (float(i) + 0.5) / 40.0; dark += smoothstep(-16.0, 30.0, deepIn(p + way * t)) * far / 40.0 * smoothstep(20.0, 90.0, far * (1.0 - t)) * smoothstep(0.0, 26.0, far * t); }
      // And how open it is to the sky.
      for (int i = 0; i < 14; i++) { float a = float(i) * 2.4, y = 1.0 - (float(i) + 0.5) / 9.0, r = sqrt(max(0.0, 1.0 - y * y)); vec3 d = vec3(cos(a) * r, y, sin(a) * r); high += (1.0 - smoothstep(-30.0, 40.0, deepIn(p + d * 90.0))) * (1.0 - smoothstep(-30.0, 40.0, deepIn(p + d * 210.0))); }
      value = vec4(exp(-dark * 0.03), 0.0, high / 14.0, 1.0);`,
  });
  const clouds = createClouds({
    head: WALK,
    uniforms: { uCenter, uStar, uShape: { value: shape.texture }, uLight: { value: light.texture }, uStarRgb: { value: new THREE.Color(1, 0.42, 0.62) }, uShip: { value: new THREE.Vector3() }, uShipRgb: { value: new THREE.Color(1, 0.62, 0.3) }, uShown: { value: 1 }, uSteps: { value: 88 } },
  });
  return { ...clouds, make(renderer) { shape.make(renderer); light.make(renderer); } };
}

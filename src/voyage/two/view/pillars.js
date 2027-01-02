// The Nursery: a whole nebula with the pink star in its heart. Pillars of dust rise out of a bank of cloud
// and lean toward the light that carved them, and all of it floats in glowing gas, in which their shadows
// stand. They are real clouds (clouds.js): shape, light and gas are worked out once, as two blocks of
// numbers, and finer folds are added on the way.

import * as THREE from 'three';
import { NURSERY, PILLARS } from '../map.js';
import { createBlock, createClouds } from './clouds.js';

const HALF = [1320, 860, 1320];
const DEEP = 220; // meters into a cloud that the block can tell apart
const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);

const BLOCK = `
  uniform vec3 uCenter;
  const vec3 HALF = vec3(${HALF.map((n) => n.toFixed(1)).join(', ')});
  const float DEEP = ${DEEP.toFixed(1)};
  vec3 cellOf(vec3 p) { return (p - uCenter) / HALF * 0.5 + 0.5; }`;

/** How many meters deep in the dust a spot is. The rules know plain leaning columns: folds may only grow about a third out of them. */
const SHAPE = `${BLOCK}
  uniform vec4 uFoot[${PILLARS.length}]; uniform vec3 uTip[${PILLARS.length}];
  float column; // the same for the pillars alone, which stay dense where the bank of cloud frays
  float melt(float a, float b, float k) { float h = max(0.0, k - abs(a - b)) / k; return max(a, b) + h * h * k * 0.25; }
  float deepAt(vec3 p) {
    vec3 q = p - uCenter;
    vec4 broad = grain(TURN_A * q * 0.00062), mid = grain(TURN_B * q * 0.0015 + 0.3), fine = grain(TURN_A * q * 0.0037 + 0.6);
    float lumps = 0.7 * (mid.r - 0.46) + 0.3 * (fine.r - 0.46);
    float deep = -1e4;
    for (int i = 0; i < ${PILLARS.length}; i++) {
      vec3 way = uTip[i] - uFoot[i].xyz;
      float t = dot(p - uFoot[i].xyz, way) / dot(way, way), up = clamp(t, 0.0, 1.0), wide = uFoot[i].w, below = (1.0 - up) * length(way);
      vec3 off = p - uFoot[i].xyz - way * up;
      // A broad foot that runs out into the sea of cloud, a waist, and a round head that has shaded what is below it.
      float r = wide * (0.74 + 0.16 * exp(-pow(abs((below - 70.0) / 75.0), 2.0)) - 0.1 * exp(-pow(abs((below - 230.0) / 90.0), 2.0)) + 0.3 * smoothstep(250.0, 750.0, below) + 0.55 * smoothstep(230.0, 60.0, p.y + 760.0));
      float d = r - length(off) + wide * (0.7 * (broad.r - 0.46) + 2.1 * lumps);
      // Fingers of dust reach out of its head toward the light.
      d = max(d, wide * 0.2 - length(off - way / length(way) * 60.0 - vec3(sin(float(i) * 2.4), 0.0, cos(float(i) * 2.4)) * wide * 0.34) * 0.62 + wide * 0.8 * lumps);
      deep = melt(deep, d, 46.0);
    }
    column = deep;
    // The bank of cloud they stand in: heaped up around them, higher toward its rim, and in tatters below.
    float out_ = length(q.xz) + 380.0 * (broad.b - 0.42) + 150.0 * (mid.b - 0.42), rim = smoothstep(620.0, 1220.0, out_);
    float top = -470.0 + 300.0 * smoothstep(560.0, 1080.0, out_) + 520.0 * (broad.g - 0.5) + 360.0 * (mid.r - 0.46) + 110.0 * (fine.r - 0.46);
    float floor_ = -640.0 + 330.0 * rim + 420.0 * (broad.r - 0.46) + 380.0 * (mid.r - 0.46) + 130.0 * (fine.r - 0.46);
    float bank = 0.5 * min(top - q.y, q.y - floor_) - 190.0 * smoothstep(0.75, 1.0, rim);
    return melt(deep - 420.0 * smoothstep(floor_ + 60.0, floor_ - 60.0, q.y), bank, 120.0);
  }`;

/** The glowing gas that all of it floats in: 0 to 1. It fills the whole place, thicker toward its rim, and ends in billows. */
const GAS = `
  float gasAt(vec3 p, float deep) {
    vec3 q = p - uCenter;
    vec4 broad = grain(TURN_B * q * 0.00036 + 0.15), mid = grain(TURN_A * q * 0.0009 + broad.rgb * 0.07), fine = grain(TURN_B * q * 0.0024 + mid.rgb * 0.05);
    float billow = 0.5 * broad.r + 0.32 * mid.r + 0.18 * fine.r;
    float e = length(q / vec3(1230.0, 830.0, 1230.0)) + 1.5 * (0.47 - billow);
    float shell = smoothstep(1.02, 0.66, e);
    float body = smoothstep(0.34, 0.62, 0.5 * billow + 0.3 * broad.b + 0.2 * mid.b);
    return shell * clamp((0.12 + 0.88 * body) * (0.45 + 0.75 * smoothstep(0.35, 0.8, e)) + 0.45 * smoothstep(-60.0, -8.0, deep), 0.0, 1.0);
  }`;

const WALK = `${BLOCK}
  uniform sampler3D uShape, uLight; uniform vec3 uStar, uStarRgb, uShip, uShipRgb; uniform float uShown; uniform int uSteps;
  float shapeAt(vec3 p) { return (textureLod(uShape, cellOf(p), 0.0).r * 2.0 - 1.0) * DEEP; }
  vec3 foldAt(vec3 p) { return TURN_A * (p * vec3(1.0, 0.72, 1.0) * 0.0052) + vec3(0.0, -uTime * 0.0005, 0.0); }
  // In the midst of a thick cloud one would see only fog. So the cloud opens around the eye into caves and arches, one behind the other, with
  // bright edges: above 0 is wall, below 0 is open, in meters. It is there only while the eye is in the cloud, always with a clearing around it, and closes again farther off.
  float caveAt(vec3 p, float lod) {
    vec4 broad = textureLod(uNoise, TURN_B * p * 0.00125 + vec3(0.0, uTime * 0.0004, 0.2), 0.0), mid = textureLod(uNoise, TURN_A * (p * 0.0034 + (broad.rgb - 0.45) * 0.16), lod);
    return (broad.r - 0.47) * 430.0 + (mid.r - 0.46) * 190.0;
  }
  // The color of the gas: rose around the star, then amber, sea green, and night blue at the rim.
  vec3 gasRgb(float away, float hue) {
    away += 330.0 * (hue - 0.45);
    vec3 c = mix(vec3(1.0, 0.40, 0.50), vec3(0.50, 0.17, 0.42), smoothstep(120.0, 420.0, away));
    c = mix(c, vec3(0.05, 0.40, 0.46), smoothstep(330.0, 760.0, away));
    return mix(c, vec3(0.24, 0.19, 0.62), smoothstep(840.0, 1360.0, away));
  }
  vec4 walk(vec3 eye, vec3 way, float uneven, out float far) {
    vec3 inv = 1.0 / (way + vec3(1e-6)), a = (uCenter - HALF * 0.985 - eye) * inv, b = (uCenter + HALF * 0.985 - eye) * inv;
    vec3 lo = min(a, b), hi = max(a, b);
    float from = max(max(lo.x, lo.y), max(lo.z, 6.0)), until = min(hi.x, min(hi.y, hi.z));
    far = 1e5;
    if (until <= from || uShown < 0.004) return vec4(0.0);
    float t = from + uneven * 16.0, left = 1.0, toMiddle = dot(uStar - eye, way), passed = 0.0;
    float  wobble = 0.86 + 0.28 * uneven, seen = 0.0;
    vec3 sum = vec3(0.0);
    vec2 here = (textureLod(uShape, cellOf(eye), 0.0).rg * 2.0 - 1.0) * DEEP;
    float within = all(lessThan(abs(eye - uCenter), HALF)) ? smoothstep(-75.0, 55.0, here.x) : 0.0, inPillar = smoothstep(-60.0, 20.0, here.y);
    for (int i = 0; i < 128; i++) {
      if (i >= uSteps || t > until || left < 0.02) break;
      if (passed < 0.5) { inFront = pow(max(0.0, left - 0.05) / 0.95, 1.4); passed = step(toMiddle, t); }
      vec3 p = eye + way * t, cell = cellOf(p);
      vec2 shape = (textureLod(uShape, cell, 0.0).rg * 2.0 - 1.0) * DEEP;
      float deep = shape.x;
      vec4 lit = textureLod(uLight, cell, 0.0);
      vec3 toStar = uStar - p; float away = length(toStar); toStar /= away;
      float strong = 90000.0 / (away * away + 52000.0), ahead = max(0.0, dot(way, toStar));
      // The gas glows by itself, and more where the star shines on it: so the pillars cast shafts of shadow through it.
      float gas = lit.g * smoothstep(20.0, 260.0, t) * (0.35 + 0.65 * smoothstep(200.0, 760.0, away));
      vec3 shine = gasRgb(away, lit.b) * (0.30 + 0.70 * lit.r + 1.5 * lit.r * strong * (0.35 + 1.4 * pow(ahead, 7.0)));
      if (deep < -52.0) {
        float stride = clamp((-deep - 30.0) * 0.62, 15.0, 66.0) * wobble, k = 1.0 - exp(-gas * 0.00075 * stride);
        sum += left * k * shine * 0.62;
        left *= 1.0 - k * 0.8;
        t += stride;
        continue;
      }
      // Soft folds, and finer ones only near by.
      vec4 mid = textureLod(uNoise, foldAt(p), clamp(t * 0.0011 - 0.5, 0.0, 3.0));
      float calm = 0.45 + 0.55 * smoothstep(-420.0, -180.0, p.y); // the bank below is smoother
      float folds = ((mid.r - 0.46) * 84.0 - mid.b * 10.0 + 4.0) * calm; // wall_ below has the same
      deep += folds;
      float caves = within * smoothstep(900.0, 420.0, t), cave = 0.0, clearing = 0.0;
      if (caves > 0.004) {
        float solid = (1.0 - inPillar) * smoothstep(-70.0, 10.0, shape.y); // the pillars stay nearly whole: my ship can't fly through them
        clearing = (230.0 - 90.0 * solid) * exp(-t * t / 40000.0) - 110.0 * solid;
        cave = caveAt(p, clamp(t * 0.003 - 0.4, 0.0, 3.0)) + folds * 0.5 - clearing;
        deep = mix(deep, min(deep, cave), caves);
      }
      float fine = 0.46;
      if (t < 1150.0 && deep > -34.0) { // ragged edges and small heads, down to what one pixel can show; farther out they could not reach the cloud
        fine = textureLod(uNoise, TURN_B * p * 0.0145, clamp(t * 0.0032 - 0.6, 0.0, 3.0)).r;
        deep += (fine - 0.46) * mix(30.0, 44.0, smoothstep(160.0, 420.0, t)) * smoothstep(1150.0, 700.0, t) * max(calm, 1.35 * caves);
      }
      if (t < 190.0 && deep > -18.0) deep += (textureLod(uNoise, TURN_A * p * 0.043, clamp(t * 0.011 - 0.6, 0.0, 3.0)).b - 0.4) * 9.0 * smoothstep(190.0, 60.0, t);
      float stride = (6.0 + t * 0.011) * wobble * (deep < -22.0 ? 1.8 : 1.0);
      // A cloud and not a rock: thin as breath at its edge, and only slowly dense.
      // Toward the outside the bank frays into thin veils, so that from the other places the nebula has no cut-out edge.
      // The pillars only do from afar: they are solid for my ship, so near by they have to look it.
      vec3 q_ = p - uCenter;
      float fray = smoothstep(560.0, 1120.0, length(q_ * vec3(1.0, 1.55, 1.0)) + 420.0 * (mid.b - 0.42)) * (1.0 - 0.9 * smoothstep(-60.0, -5.0, shape.y) * smoothstep(1900.0, 800.0, t));
      float soft = smoothstep(-10.0, 34.0 + 110.0 * fray, deep), thick = soft * soft * 0.085 * (1.0 - 0.93 * fray) * (0.06 + 0.94 * smoothstep(20.0, 170.0, t));
      if (thick > 0.0003) {
        float open = 0.0;
        if (deep < 90.0) { // how much lies between this spot and the star: near by from its own folds, farther off from the block
          vec3 q = p + toStar * 26.0;
          float wall_ = shapeAt(q) + ((textureLod(uNoise, foldAt(q), 0.0).r - 0.46) * 84.0 - mid.b * 10.0 + 4.0) * calm, ridge = shapeAt(p + toStar * 76.0);
          open = exp(-max(0.0, wall_ + 8.0) * 0.07 - max(0.0, ridge + 30.0) * 0.014) * textureLod(uLight, cellOf(p + toStar * 46.0), 0.0).r;
        }
        float k = 1.0 - exp(-thick * stride), skin = exp(-max(0.0, deep) * 0.045), light = open * strong;
        // Plum and umber in the shade, lit softly by the gas around it. Gold where light falls, and white where it eats the dust away.
        vec3 around = gasRgb(away, lit.b);
        vec3 c = (vec3(0.016, 0.010, 0.020) + around * vec3(0.17, 0.13, 0.15) * (0.5 + 0.5 * lit.b) * (0.3 + 0.7 * skin)) * (0.55 + 0.9 * mid.r);
        vec3 star = mix(uStarRgb, vec3(dot(uStarRgb, vec3(0.45))), 0.65);
        vec4 kind = textureLod(uNoise, p * 0.0011 + 0.6, 0.0);
        vec3 dust = mix(vec3(0.50, 0.13, 0.20), vec3(1.0, 0.48, 0.17), smoothstep(0.36, 0.60, kind.b)) * (0.28 + 0.9 * smoothstep(0.30, 0.66, kind.r)); // with dark lanes
        c += star * light * dust * (0.3 + 1.0 * mid.r) * (0.25 + 0.75 * lit.b) * 1.05;
        c += star * light * skin * skin * mix(vec3(1.5, 0.66, 0.30), vec3(3.0, 2.0, 1.15), smoothstep(0.15, 0.8, light)) * (0.5 + 1.0 * mid.r) * (0.42 + 1.7 * fine);
        c += star * vec3(1.6, 1.0, 0.7) * light * skin * 2.0 * pow(ahead, 5.0); // edges burn before the star
        vec3 toShip = p - uShip;
        c += uShipRgb * vec3(1.0, 0.72, 0.62) * (0.10 * skin + 0.02) * 4200.0 / (dot(toShip, toShip) + 2600.0) * (0.3 + 1.2 * mid.r * mid.r);
        if (caves > 0.004) { // the star is somewhere behind all this: what faces it catches its light, and thin edges glow through
          float faces = clamp(0.5 + (cave + clearing - caveAt(p + toStar * 34.0, 0.0) - folds * 0.5) / 76.0, 0.0, 1.0), thin = exp(-max(0.0, deep) * 0.055);
          vec3 glow = mix(around * vec3(0.5, 0.75, 0.8), star * vec3(1.35, 0.72, 0.42) + around * 0.25, faces * faces);
          c += caves * glow * (0.05 + 0.5 * faces * thin + 0.42 * thin * thin * (0.35 + ahead)) * (0.35 + 1.15 * mid.r) * (0.4 + 1.3 * fine) * (0.5 + 0.5 * smoothstep(1300.0, 300.0, away));
        }
        sum += left * k * c;
        left *= 1.0 - k;
        if (seen < 0.5 && left < 0.62) { seen = 1.0; far = t; }
      }
      float k = 1.0 - exp(-gas * 0.00075 * stride);
      sum += left * k * shine * 0.62;
      left *= 1.0 - k * 0.8;
      t += stride;
    }
    if (far > 9e4) far = 2.4e4;
    return vec4(sum, smoothstep(0.0, 0.97, 1.0 - left)) * uShown;
  }`;

export function createPillars(star) {
  const uCenter = { value: new THREE.Vector3(NURSERY.center.x, NURSERY.center.y - 60, NURSERY.center.z) };
  const uStar = { value: three(star) };
  const shape = createBlock({
    cells: [200, 128, 200], head: SHAPE, code: 'value = vec4(deepAt(uCenter + (at * 2.0 - 1.0) * HALF) / DEEP * 0.5 + 0.5); value.g = column / DEEP * 0.5 + 0.5;',
    uniforms: { uCenter, uFoot: { value: PILLARS.map(({ foot, radius }) => new THREE.Vector4(foot.x, foot.y, foot.z, radius)) }, uTip: { value: PILLARS.map(({ tip }) => three(tip)) } },
  });
  const light = createBlock({
    cells: [132, 88, 132], uniforms: { uCenter, uStar, uShape: { value: shape.texture } },
    head: `${BLOCK} uniform sampler3D uShape; uniform vec3 uStar; ${GAS} float deepIn(vec3 p) { return (texture(uShape, cellOf(p)).r * 2.0 - 1.0) * DEEP; }`,
    code: `
      vec3 p = uCenter + (at * 2.0 - 1.0) * HALF, way = uStar - p; float far = length(way), dark = 0.0, high = 0.0;
      for (int i = 0; i < 40; i++) { float t = (float(i) + 0.5) / 40.0; dark += smoothstep(-16.0, 30.0, deepIn(p + way * t)) * far / 40.0 * smoothstep(20.0, 90.0, far * (1.0 - t)) * smoothstep(0.0, 26.0, far * t); }
      // And how open it is to the sky.
      for (int i = 0; i < 14; i++) { float a = float(i) * 2.4, y = 1.0 - (float(i) + 0.5) / 9.0, r = sqrt(max(0.0, 1.0 - y * y)); vec3 d = vec3(cos(a) * r, y, sin(a) * r); high += (1.0 - smoothstep(-30.0, 40.0, deepIn(p + d * 90.0))) * (1.0 - smoothstep(-30.0, 40.0, deepIn(p + d * 210.0))); }
      value = vec4(exp(-dark * 0.022), gasAt(p, deepIn(p)), high / 14.0, 1.0);`,
  });
  const clouds = createClouds({
    head: WALK,
    uniforms: { uCenter, uStar, uShape: { value: shape.texture }, uLight: { value: light.texture }, uStarRgb: { value: new THREE.Color(1, 0.42, 0.62) }, uShip: { value: new THREE.Vector3() }, uShipRgb: { value: new THREE.Color(1, 0.62, 0.3) }, uShown: { value: 1 }, uSteps: { value: 104 } },
  });
  return { ...clouds, make(renderer) { shape.make(renderer); light.make(renderer); } };
}

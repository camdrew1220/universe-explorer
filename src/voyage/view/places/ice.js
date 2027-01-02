// Ice: bergs cut into clean faces, clear and dark in some places and white with frost in others,
// with old cracks deep inside. In the rings it also stands in the gold dust, which is what gives
// them their depth.

import * as THREE from 'three';
import { createRandom } from '../../rules/math.js';
import { RING, STAR } from '../../rules/map.js';
import { color } from '../materials.js';
import { grown } from './grown.js';

/** A block of ice about 1 in radius, broken along flat faces. @param cuts fewer make a longer, sharper splinter */
export function iceGeometry(seed = 1, detail = 4, cuts = 13) {
  const random = createRandom(seed * 131 + 7);
  const planes = Array.from({ length: cuts }, () => {
    const n = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize();
    return { n, d: 0.5 + 0.46 * random() };
  });
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const { position } = geometry.attributes;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    let r = 1.08;
    for (const { n, d } of planes) {
      const along = n.dot(v);
      if (along > 0.05) r = Math.min(r, d / along);
    }
    r *= 1 + 0.018 * Math.sin(v.x * 9 + seed) * Math.sin(v.y * 11 + seed * 2) * Math.sin(v.z * 8);
    position.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** What hangs between the rings: its color, and 0 to 1 how much of it there is. Set by the ring world. */
export const DUST = {
  uDust: { value: new THREE.Color(0.6, 0.46, 0.22) }, uDustPower: { value: 0 }, uRingUp: { value: new THREE.Vector3(0, 1, 0) },
  uRingAt: { value: new THREE.Vector3(RING.center.x, RING.center.y, RING.center.z) }, uStarAt: { value: new THREE.Vector3(STAR.center.x, STAR.center.y, STAR.center.z) },
  uShine: { value: new THREE.Color(0.4, 0.6, 0.9) }, // the planet's own light
};
/** `dustOver(eye, at)` is the light of the dust in front of a spot, and in `w` how much it hides. */
export const DUST_OVER = `
  uniform vec3 uDust, uRingUp, uRingAt, uStarAt, uShine; uniform float uDustPower;
  float under(float h) { return sign(h) * 34.0 * (1.0 - exp(-abs(h) / 34.0)); }
  vec3 dustLight(vec3 way, vec3 at) {
    float star = max(0.0, dot(way, normalize(uStarAt - at)));
    return uDust * (0.32 + 0.5 * star * star + 2.4 * pow(star, 14.0));
  }
  vec4 dustOver(vec3 eye, vec3 at) {
    vec3 to = at - eye;
    float far = length(to), a = dot(eye - uRingAt, uRingUp), b = dot(at - uRingAt, uRingUp);
    float mean = abs(b - a) < 0.5 ? exp(-abs(a) / 34.0) : (under(b) - under(a)) / (b - a);
    float r = length((eye + at) * 0.5 - uRingAt);
    float k = 1.0 - exp(-far * max(mean, 0.0) * 0.0017 * uDustPower * smoothstep(1240.0, 960.0, r) * smoothstep(380.0, 560.0, r));
    return vec4(dustLight(to / max(far, 0.01), at) * k, k);
  }`;

/**
 * @param clear 0 to 1, how much of it is clear and dark instead of frosted
 * @param glow a light of its own from inside, as a color
 * @param transparent see through it, for what is frozen inside
 */
export function iceMaterial({ tint = [0.6, 0.72, 0.86], clear = 0.66, glow = [0, 0, 0], scale = 0.045, transparent = false } = {}) {
  const material = grown({
    tint, rough: 0.34,
    uniforms: { uInner: { value: color(glow) }, uClear: { value: clear }, uFine: { value: scale }, uThick: { value: 1 }, ...DUST },
    head: `uniform vec3 uInner; uniform float uClear, uFine, uThick;${DUST_OVER}`,
    shape: `
      vec3 iceAt = vWorldAt * uFine;
      vec4 iceBroad = grain(TURN_A * iceAt * 0.5), iceFine = grain(TURN_B * iceAt * 2.6);
      // Snow lies on the faces that look up out of the rings. The rest is clear and dark, where it broke.
      float lies = dot(inverseTransformDirection(normal, viewMatrix), uRingUp);
      float frost = smoothstep(uClear - 0.2, uClear + 0.2, 0.24 * lies + iceBroad.b * 0.62 + iceFine.b * 0.38);
      normal = normalize(normal + (vec3(iceFine.rgb) - 0.5) * mix(0.08, 0.3, frost));`,
    paint: `
      roughnessFactor = mix(0.13, 0.82, frost);
      diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.17, 0.29, 0.38), vec3(0.88, 0.95, 1.0), frost);`,
    light: `
      // A lamp right beside it would burn its faces out to plain white.
      outgoingLight /= 1.0 + 0.9 * max(0.0, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) - 0.45);
      vec3 iceEye = normalize(cameraPosition - vWorldAt);
      vec3 iceUp = inverseTransformDirection(normal, viewMatrix);
      float iceEdge = 1.0 - clamp(dot(iceUp, iceEye), 0.0, 1.0);
      vec3 toPlanet = normalize(uRingAt - vWorldAt), toStar = normalize(uStarAt - vWorldAt);
      // What its faces mirror: the pale world on one side, the last fire on the other.
      vec3 mirrored = reflect(-iceEye, iceUp);
      float ringNear = smoothstep(1500.0, 1000.0, distance(vWorldAt, uRingAt));
      vec3 around = uShine * (0.12 + 1.5 * smoothstep(0.55, 0.96, dot(mirrored, toPlanet))) * ringNear + uDust * 2.2 * pow(max(0.0, dot(mirrored, toStar)), 24.0);
      outgoingLight += around * (0.05 + 0.95 * pow(iceEdge, 4.0)) * (1.0 - 0.75 * frost);
      // Cracks inside: they slide past each other as the eye moves.
      vec3 into = refract(-iceEye, iceUp, 0.76);
      float crackA = grain(TURN_A * (iceAt + into * 0.16) * 0.5 + (iceFine.rgb - 0.5) * 0.02).a, crackB = grain(TURN_B * (iceAt + into * 0.36) * 0.8).a;
      float cracks = (pow(smoothstep(0.93, 1.0, crackA), 2.0) + 0.6 * pow(smoothstep(0.92, 1.0, crackB), 2.0)) * smoothstep(0.42, 0.62, iceBroad.r);
      float thin = pow(iceEdge, 1.5); // the edges of a block are thin, and light comes through
      vec3 lit = uShine * ringNear * (0.25 + 0.75 * max(0.0, dot(iceUp, toPlanet) * 0.5 + 0.5)) * vec3(0.45, 0.8, 1.0) + uDust * 1.6 * pow(max(0.0, dot(-iceEye, toStar)), 3.0) + 0.06 * diffuseColor.rgb;
      // Deep inside it is blue; toward its edges the light of the world behind comes through.
      float cloudy = iceBroad.r * 0.7 + iceFine.b * 0.3;
      outgoingLight += lit * vec3(0.8, 1.0, 1.06) * (0.05 + 0.62 * thin + 0.2 * cloudy * cloudy + 0.75 * cracks) * (1.0 - 0.75 * frost);
      outgoingLight += uInner * (0.35 + 0.65 * (1.0 - iceEdge) + 1.4 * cracks) * (1.0 - 0.55 * frost);
      // Glints that come and go as the ship passes.
      float glint = grain(vWorldAt * 0.31).g * grain(TURN_A * vWorldAt * 0.47 + iceEye * 0.6).g;
      outgoingLight += (uShine * ringNear + uDust) * smoothstep(0.6, 0.72, glint) * smoothstep(320.0, 60.0, length(vViewPosition)) * 2.4 * frost;
      vec4 hidden = dustOver(cameraPosition, vWorldAt);
      outgoingLight = outgoingLight * (1.0 - hidden.w) + hidden.rgb;
      ${transparent ? 'diffuseColor.a = clamp((0.16 + 0.75 * pow(iceEdge, 1.6) + 0.55 * frost + 0.7 * cracks) * uThick, 0.0, 1.0);' : ''}`,
  });
  if (transparent) Object.assign(material, { transparent: true, depthWrite: false });
  return material;
}

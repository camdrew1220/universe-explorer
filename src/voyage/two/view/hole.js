// The black hole and all that winds down into it. Each pixel follows its light back along the bent way
// it came: past the dark, and through the whirl, often twice, so that the far side of the whirl stands
// up around the dark like a crown. `lens.js` bends the sky behind it in the same way.

import * as THREE from 'three';
import { createRandom } from '../../rules/math.js';
import { SHARED } from '../../view/materials.js';
import { cragGeometry } from '../../view/places/forms.js';
import { GRAIN } from '../../view/places/grain.js';
import { SLOW } from '../map.js';
import { AXIS, LENS, LENS_UNIFORMS, R } from './lens.js';

const OUT = 25; // how far the whirl reaches, in R
const ACROSS = new THREE.Vector3().crossVectors(AXIS, new THREE.Vector3(0.3, 0.1, 1)).normalize();
const OVER = new THREE.Vector3().crossVectors(AXIS, ACROSS);
const vec = ({ x, y, z }) => `vec3(${x.toFixed(5)}, ${y.toFixed(5)}, ${z.toFixed(5)})`;

/** The whirl: a flat stream of torn light in three thin sheets, one above the other, each with threads of its own. */
const WHIRL = `
  // How threads lie at d from the middle and q around it, wound up by the flow. Two of them take turns, or they would wind up for ever.
  vec2 threads(float d, float q, float sheet, float foot) {
    float deep = log(d), turn = 4.4 / pow(d, 1.5);
    float lod = clamp(log2(64.0 * 5.2 / d * foot + 1.0) - 0.6, 0.0, 5.0);
    vec2 sum = vec2(0.0);
    for (int i = 0; i < 2; i++) {
      float t = fract(uTime / 26.0 + 0.5 * float(i)), own = 1.0 - abs(2.0 * t - 1.0);
      float a = q - (t - 0.5) * 26.0 * turn + float(i) * 2.4 + sheet * 1.7;
      vec2 ring = vec2(cos(a), sin(a));
      vec4 wide = textureLod(uNoise, vec3(ring * 0.17, deep * 1.3 + sheet * 0.37), lod * 0.5);
      vec4 fine = textureLod(uNoise, vec3(ring.yx * 0.31, deep * 5.2 + sheet * 0.21), lod);
      sum += own * vec2(wide.r * 0.5 + wide.b * 0.5, fine.r * 0.62 + fine.b * 0.38);
    }
    return sum;
  }
  // Light and dust at one spot of a sheet. v: the way the light is followed; foot: how large a pixel is there.
  vec4 whirl(vec3 at, float d, vec3 v, float sheet, float foot) {
    float q = atan(dot(at, OVER), dot(at, ACROSS));
    float wound = q + 2.6 * log(d);
    vec2 thread = threads(d, wound, sheet, foot);
    float arm = 0.5 + 0.5 * cos(2.0 * wound - uTime * 0.035 + 2.2 * (thread.x - 0.5));
    float inner = smoothstep(2.35, 3.1, d), outer = smoothstep(${OUT.toFixed(1)}, 13.0, d), hot = smoothstep(9.0, 3.4, d);
    float gather = mix(arm * arm, 0.8, smoothstep(8.5, 4.0, d));
    float line = smoothstep(0.34, 0.72, thread.y), body = smoothstep(0.3, 0.68, thread.x);
    float k = inner * outer * mix(gather * (0.10 + 0.9 * body), 0.16 + 0.84 * body, hot);
    // White at the brink, then gold, embers, rose, and violet where it begins to fall.
    vec3 c = mix(vec3(0.13, 0.16, 0.52), vec3(0.52, 0.17, 0.36), smoothstep(21.0, 12.0, d));
    c = mix(c, vec3(1.25, 0.36, 0.13), smoothstep(13.0, 7.5, d));
    c = mix(c, vec3(1.9, 0.86, 0.3), smoothstep(8.0, 4.8, d));
    c = mix(c, vec3(3.1, 2.15, 1.35), smoothstep(4.5, 2.75, d));
    // What comes toward me is brighter and bluer, and what flees is dim and red.
    float beam = 1.0 / (1.0 + 0.5 * sqrt(3.0 / d) * dot(normalize(cross(AXIS, at)), v));
    c *= pow(beam, 3.2) * mix(vec3(1.0, 0.72, 0.5), vec3(0.86, 0.98, 1.2), smoothstep(0.72, 1.32, beam));
    float shine = 0.12 + 1.6 * line * line + 0.25 * body * hot;
    float dust = k * mix(0.36 + 0.3 * (1.0 - line), 0.5, hot);
    return vec4(c * k * shine * mix(0.5, 1.0, hot), clamp(dust, 0.0, 0.85));
  }`;

export function createHole() {
  const uniforms = { uTime: SHARED.uTime, uNoise: SHARED.uNoise, uPixels: SHARED.uPixels, uHole: LENS_UNIFORMS.uHole, uPower: { value: 1 } };
  // A ball of directions around the eye that stands as far away as the hole: what is nearer hides it, and what is farther is behind it.
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms,
    vertexShader: `uniform vec3 uHole; varying vec3 vWay;
      void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * max(3.0, length(uHole - cameraPosition)), 1.0); }`,
    fragmentShader: `${GRAIN}
      varying vec3 vWay; uniform float uTime, uPower, uPixels; uniform vec3 uHole;
      const vec3 AXIS = ${vec(AXIS)}, ACROSS = ${vec(ACROSS)}, OVER = ${vec(OVER)};
      ${WHIRL}
      void main() {
        const float R = ${R.toFixed(3)}, OUT = ${OUT.toFixed(1)};
        vec3 p = (cameraPosition - uHole) / R, v = normalize(vWay);
        float b = dot(p, v), h = b * b - dot(p, p) + OUT * OUT;
        if (h < 0.0 || (b > 0.0 && dot(p, p) > OUT * OUT)) discard;
        float all = smoothstep(2900.0, 2000.0, length(uHole - cameraPosition)); // from far off one sheet is enough
        float gone = max(0.0, -b - sqrt(h)); // jump to where the whirl begins
        p += v * gone;
        vec3 turning = cross(p, v); float h2 = dot(turning, turning);
        vec3 light = vec3(0.0); float left = 1.0, dark = 0.0, near = 100.0;
        float up = dot(p, AXIS), flat_ = length(p - AXIS * up);
        vec3 side = vec3(up - 0.035 * flat_, up, up + 0.035 * flat_);
        for (int i = 0; i < 96; i++) {
          float r = length(p); near = min(near, r);
          if (r < 1.02) { dark = 1.0; break; }
          if ((r > OUT && dot(p, v) > 0.0) || left < 0.01) break;
          float s = clamp(mix(0.27, 0.19, all) * (r - 0.72), 0.06, 3.4);
          vec3 q = p + v * s;
          float r2 = max(1.0, dot(q, q));
          v = normalize(v - 1.5 * h2 * q / (r2 * r2 * sqrt(r2)) * s);
          up = dot(q, AXIS); flat_ = length(q - AXIS * up);
          vec3 now = vec3(up - 0.035 * flat_, up, up + 0.035 * flat_);
          bvec3 through = lessThan(now * side, vec3(0.0));
          if (any(through)) {
            // From above the upper sheet comes first, from below the lower one.
            for (int j = 0; j < 3; j++) {
              int k = side.y > 0.0 ? j : 2 - j;
              if (!through[k] || (k != 1 && all < 0.01)) continue;
              float part = side[k] / (side[k] - now[k]);
              vec3 at = mix(p, q, part);
              float d = length(at);
              if (d < 2.3 || d > OUT) continue;
              float foot = (gone + s * part) / uPixels / max(0.12, abs(dot(v, AXIS)));
              vec4 one = whirl(at, d, v, float(k), foot);
              one *= k == 1 ? 0.9 + 0.2 * (1.0 - all) : 0.55 * all;
              one *= smoothstep(0.15, 1.6, gone + s * part); // never a wall right before the eye
              light += one.rgb * left; left *= 1.0 - one.a;
            }
          }
          gone += s; side = now; p = q;
        }
        // The thin ring of light that went around it, more than once.
        light += vec3(1.0, 0.84, 0.66) * left * (1.0 - dark) * (1.5 * exp(-pow(abs((near - 1.52) / 0.045), 2.0)) + 0.16 * exp(-pow(abs((near - 1.6) / 0.3), 2.0)));
        gl_FragColor = vec4(light * uPower, 1.0 - left * (1.0 - dark));
      }`,
  }));
  mesh.renderOrder = -3; // over the stars, behind all else that shines
  // The dark itself: a disc without color, so that nothing behind it shines through.
  const dark = new THREE.Mesh(new THREE.CircleGeometry(1, 72), new THREE.ShaderMaterial({
    colorWrite: false, uniforms: LENS_UNIFORMS,
    vertexShader: `uniform vec3 uHole;
      void main() {
        vec4 center = viewMatrix * vec4(uHole, 1.0);
        vec3 c = normalize(center.xyz), a = normalize(cross(c, vec3(0.0, 1.0, 0.0))), b = cross(a, c);
        float share = min(0.95, ${(2.52 * R).toFixed(1)} / length(center.xyz));
        gl_Position = projectionMatrix * vec4(center.xyz + (a * position.x + b * position.y) * ${(2.52 * R).toFixed(1)} / sqrt(1.0 - share * share), 1.0);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
  }));
  const group = new THREE.Group();
  for (const one of [mesh, dark]) { one.frustumCulled = false; group.add(one); }
  return { group, uniforms };
}

/** Sparks of torn light that wind down into the hole. Those behind it are seen around it. */
export function createFalling() {
  const COUNT = 1100;
  const STEPS = 40; // near the dark one bends a third of the way around, and fewer show as corners
  const geometry = new THREE.InstancedBufferGeometry();
  const at = [];
  const index = [];
  for (let i = 0; i <= STEPS; i++) {
    at.push(i / STEPS, -1, 0, i / STEPS, 1, 0);
    if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(index);
  const random = createRandom(311);
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: COUNT * 4 }, () => random()), 4));
  geometry.instanceCount = COUNT;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { ...LENS_UNIFORMS, uTime: SHARED.uTime, uPixels: SHARED.uPixels, uPower: { value: 1 } },
    vertexShader: `${LENS}
      attribute vec4 seed; uniform float uTime, uPixels; varying vec3 vC; varying vec2 vAt;
      const vec3 AXIS = ${vec(AXIS)}, ACROSS = ${vec(ACROSS)}, OVER = ${vec(OVER)};
      // It falls as slowly as it must to go around many times: d to the power 1.5 shrinks evenly.
      vec3 fall(float t, out float d) {
        const float FROM = ${(24 ** 1.5).toFixed(2)}, TO = ${(2.7 ** 1.5).toFixed(2)};
        d = pow(abs(mix(FROM, TO, t)), 0.66667);
        float a = seed.y * 6.28318 - 8.0 * log(d);
        float high = (seed.z - 0.5) * (seed.w > 0.75 ? 0.42 : 0.12) * d;
        return uHole + (ACROSS * cos(a) + OVER * sin(a)) * d * ${R.toFixed(3)} + AXIS * high * ${R.toFixed(3)};
      }
      void main() {
        float t = fract(seed.x + uTime / 190.0), d, e;
        float tail = 0.006 + 0.012 * seed.w * seed.w;
        vec3 p = lensAt(fall(max(0.0, t - tail * (1.0 - position.x)), e)), q = lensAt(fall(max(0.0, t - tail * (1.0 - position.x) + 0.0004), e));
        fall(t, d);
        // Right behind the hole one would be torn apart into straight lines.
        vec3 head = fall(t, e), end = fall(max(0.0, t - tail), e);
        float kink = max(0.0, length(lensAt(head) - lensAt(end)) / max(0.01, length(head - end)) - 1.25);
        vec3 a = (viewMatrix * vec4(p, 1.0)).xyz, b = (viewMatrix * vec4(q, 1.0)).xyz;
        vec3 across = normalize(cross(b - a, a) + vec3(1e-6));
        float wanted = 0.16 + 0.7 * pow(seed.w, 6.0), wide = max(wanted, -a.z / uPixels * 0.75);
        a += across * position.y * wide;
        vAt = position.xy;
        vec3 c = mix(vec3(0.42, 0.5, 1.25), vec3(1.2, 0.52, 0.5), smoothstep(20.0, 11.0, d));
        c = mix(c, vec3(1.7, 1.0, 0.5), smoothstep(10.0, 4.5, d));
        vC = c * min(1.0, wanted / wide) * smoothstep(0.0, 0.04, t) * smoothstep(1.0, 0.97, t) * smoothstep(20.0, 90.0, -a.z) * (0.5 + 2.4 * pow(seed.w, 5.0)) * (1.0 - lensHides(p)) * exp(-kink * kink * 14.0);
        gl_Position = projectionMatrix * vec4(a, 1.0);
      }`,
    fragmentShader: 'varying vec3 vC; varying vec2 vAt; uniform float uPower; void main() { float k = max(0.0, 1.0 - vAt.y * vAt.y); gl_FragColor = vec4(vC * k * k * vAt.x * vAt.x * 1.5 * uPower, 1.0); }',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return mesh;
}

/** A world that came too near: its pieces go around in one long bow, drawn out toward the dark and glowing where they face it. */
export function createTorn() {
  const COUNT = 230;
  const geometry = cragGeometry(12, 46);
  const instanced = new THREE.InstancedBufferGeometry();
  instanced.index = geometry.index;
  for (const name of ['position', 'normal']) instanced.setAttribute(name, geometry.attributes[name]);
  const random = createRandom(77);
  const place = [];
  const shape = [];
  for (let i = 0; i < COUNT; i++) {
    const t = random() ** 0.8; // along the bow, from its thick end
    const wide = 1 - 0.75 * t;
    const d = 23 - 8.5 * t + (random() - 0.5) * 3.2 * wide;
    const size = (i < 7 ? 26 + 20 * random() : 2 + 15 * random() ** 3.4) * (0.45 + 0.55 * wide);
    place.push(d, 2.05 + t * 2.7 + (random() - 0.5) * 0.4 * wide, -0.5 - 1.5 * random() * wide, size);
    shape.push(random(), random(), random(), t);
  }
  instanced.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  instanced.setAttribute('shape', new THREE.InstancedBufferAttribute(new Float32Array(shape), 4));
  instanced.instanceCount = COUNT;
  const mesh = new THREE.Mesh(instanced, new THREE.ShaderMaterial({
    uniforms: { ...LENS_UNIFORMS, uTime: SHARED.uTime, uNoise: SHARED.uNoise },
    vertexShader: `${LENS}
      attribute vec4 place, shape; uniform float uTime; varying vec3 vWorld, vN, vOwn; varying float vNear;
      const vec3 AXIS = ${vec(AXIS)}, ACROSS = ${vec(ACROSS)}, OVER = ${vec(OVER)};
      void main() {
        float a = place.y + uTime * 0.009;
        vec3 out_ = ACROSS * cos(a) + OVER * sin(a), on = cross(AXIS, out_);
        vec3 center = uHole + (out_ * place.x + AXIS * place.z) * ${R.toFixed(3)};
        float spin = uTime * 0.05 * (shape.x - 0.5) + shape.y * 6.28;
        vec3 p = lensTurn(position, normalize(shape.xyz - 0.45), spin), n = lensTurn(normal, normalize(shape.xyz - 0.45), spin);
        float long_ = 1.0 + 1.6 * shape.w; // the nearer, the more it is drawn out
        vec3 o = out_ * dot(p, out_) * long_ + on * dot(p, on) / sqrt(long_) + AXIS * dot(p, AXIS) / sqrt(long_);
        vN = normalize(out_ * dot(n, out_) / long_ + on * dot(n, on) * sqrt(long_) + AXIS * dot(n, AXIS) * sqrt(long_));
        float here = smoothstep(18.0, 60.0, length(center - cameraPosition) - place.w); // nothing solid may stand in my way
        vWorld = center + o * place.w * here; vOwn = p * place.w * 0.05 + shape.xyz * 7.0; vNear = shape.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(lensAt(vWorld), 1.0);
      }`,
    fragmentShader: `${GRAIN}
      varying vec3 vWorld, vN, vOwn; varying float vNear; uniform vec3 uHole; uniform float uTime;
      void main() {
        vec4 broad = grain(TURN_A * vOwn * 0.5), fine = grain(TURN_B * vOwn * 1.9);
        vec3 n = normalize(normalize(vN) + (broad.rgb - 0.45) * 0.7 + (fine.rgb - 0.5) * 0.6);
        vec3 to = uHole - vWorld; float far = length(to); to /= far;
        vec3 eye = normalize(cameraPosition - vWorld);
        float lit = max(0.0, dot(n, to) * 0.85 + 0.15), edge = pow(abs(1.0 - max(0.0, dot(normalize(vN), eye))), 3.0);
        float near = 520.0 / far;
        vec3 c = vec3(0.10, 0.085, 0.09) * (0.3 + 1.1 * fine.r) * (lit * vec3(1.9, 1.05, 0.55) * near * near + vec3(0.07, 0.08, 0.17));
        c += vec3(1.0, 0.5, 0.22) * edge * max(0.0, dot(normalize(vN), to) + 0.45) * 0.55 * near;
        float seam = pow(smoothstep(0.9, 1.0, broad.a), 2.0);
        c += vec3(2.6, 0.62, 0.12) * seam * (0.05 + 0.95 * vNear * vNear) * max(0.0, dot(vN, to) + 0.5);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

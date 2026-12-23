// The far scenes: stars streaming past, the whole Milky Way, and the web of
// galaxies that closes in on the ship's branches.

import * as THREE from 'three';
import { compile } from '../engine/compile.js';
import { createRandom, starColor } from './cathedral/lights.js';
import { streamClock } from './path.js';

const additive = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending };
const attribute = (array, size) => new THREE.Float32BufferAttribute(array, size);
const DOT = `
  varying vec3 vColor;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d = dot(p, p);
    if (d > 1.0) discard;
    gl_FragColor = vec4(vColor * exp(-d * 4.5) * (1.0 - d), 1.0);
  }`;

const direction = (random) => {
  const z = random() * 2 - 1;
  const a = random() * Math.PI * 2;
  const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(a), r * Math.sin(a), z];
};

// Stars streaming past --------------------------------------------------------

/**
 * The film backs away through more than twenty powers of ten. Real stars would need a
 * new sky at every step, so these repeat: each time the distance grows 60 times, the
 * same stars come around again, one at a time, and are never seen to jump.
 */
export function createStream(count) {
  const random = createRandom(5);
  const position = [];
  const seed = [];
  for (let i = 0; i < count; i++) {
    position.push(...direction(random));
    seed.push(random(), random() ** 5, random());
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute(position, 3));
  geometry.setAttribute('seed', attribute(seed, 3));
  const uniforms = { uClock: { value: 0 }, uShown: { value: 0 }, uHeight: { value: 1080 } };
  const material = new THREE.ShaderMaterial({
    ...additive, uniforms, fragmentShader: DOT,
    vertexShader: `
      attribute vec3 seed;
      uniform float uClock, uShown, uHeight;
      varying vec3 vColor;
      const float TURN = ${Math.log(60).toFixed(5)};
      void main() {
        float s = fract(seed.x - uClock / TURN);
        float r = 0.3 * exp(s * TURN);
        vec3 p = position * r - vec3(0.0, 0.0, 1.0);
        float d = length(p);
        gl_Position = projectionMatrix * vec4(p, 1.0);
        float light = (0.25 + 5.0 * seed.y) / (0.12 + d * d * 0.35);
        float size = clamp(0.9 + 1.6 * sqrt(light), 1.6, 7.0) * uHeight / 1080.0;
        gl_PointSize = max(size * 1.7, 2.5);
        vec3 tint = mix(vec3(1.0, 0.76, 0.55), vec3(0.72, 0.84, 1.0), seed.z);
        vColor = tint * min(light, 3.0) * smoothstep(1.0, 0.85, s) * smoothstep(0.0, 0.12, s) * smoothstep(0.02, 0.25, d) * uShown;
        if (uShown <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return {
    object: points,
    update({ time, shown, height }) {
      uniforms.uClock.value = streamClock(time);
      uniforms.uShown.value = shown;
      uniforms.uHeight.value = height;
      points.visible = shown > 0;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

// The Milky Way ---------------------------------------------------------------

const ARM_PITCH = Math.tan((12.8 * Math.PI) / 180);
const HOME_RADIUS = 27; // thousands of light-years from the center
const ARM_TURN = Math.log(HOME_RADIUS / 9) / ARM_PITCH; // so an arm runs through the nebula at (27, 0)
/** Tilt of the galaxy toward the camera, and a little to one side. */
const GALAXY_TILT = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4()
  .makeRotationFromEuler(new THREE.Euler((-48 * Math.PI) / 180, 0, (-14 * Math.PI) / 180, 'ZXY')));

const GALAXY_GLSL = `
  // How close to a spiral arm, 0 to 1, at a place in the disk.
  float armAt(vec2 p, float sharp) {
    float r = length(p) + 1e-3;
    float a = atan(p.y, p.x) + log(r / 9.0) / ${ARM_PITCH.toFixed(5)} - ${ARM_TURN.toFixed(5)};
    float two = 0.5 + 0.5 * cos(2.0 * a), four = 0.5 + 0.5 * cos(4.0 * a);
    return pow(0.5 * two + 0.5 * four, sharp) * smoothstep(5.0, 11.0, r);
  }`;

export function createGalaxy(renderer, detail, quality) {
  const scale = { low: 0.4, medium: 0.6, high: 0.75 }[quality] ?? 0.6;
  const raw = {
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    vertexShader: `
      in vec3 position;
      out vec2 vUv;
      void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  };
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  const map = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const paint = new THREE.RawShaderMaterial({
    ...raw, uniforms: { uDetail: { value: detail } },
    fragmentShader: `
      precision highp float;
      precision highp sampler3D;
      in vec2 vUv;
      out vec4 outColor;
      uniform sampler3D uDetail;
      ${GALAXY_GLSL}
      vec4 cloud(vec2 p, float z) { return textureLod(uDetail, vec3(p, z), 0.0); }
      void main() {
        vec2 p = (vUv * 2.0 - 1.0) * 60.0; // thousands of light-years
        vec2 bend = (vec2(cloud(p * 0.011, 0.2).b, cloud(p * 0.011, 0.7).b) - 0.5) * 7.0
          + (vec2(cloud(p * 0.04, 0.35).b, cloud(p * 0.04, 0.85).b) - 0.5) * 2.6;
        vec2 q = p + bend * smoothstep(4.0, 16.0, length(p));
        float r = length(q);
        float disk = exp(-r / 11.0) * smoothstep(58.0, 40.0, length(p) + 5.0 * cloud(p * 0.02, 0.5).b);
        float arms = armAt(q, 2.2);
        float behind = armAt(q * mat2(0.990, 0.139, -0.139, 0.990), 5.0); // dust lies along the inner edge
        vec4 fine = cloud(p * 0.055, 0.11), finer = cloud(p * 0.15, 0.44);
        float ragged = fine.b * 0.6 + finer.b * 0.4;
        vec2 b = mat2(0.87, 0.5, -0.5, 0.87) * p;
        float bar = exp(-pow(length(b / vec2(9.5, 3.0)), 2.0));
        float old = disk * (0.55 + 0.45 * arms) + bar * 0.75;
        float young = arms * exp(-r / 17.0) * smoothstep(0.30, 0.72, ragged) * smoothstep(58.0, 42.0, r) * 1.6;
        float knots = arms * smoothstep(0.60, 0.80, finer.r * 0.6 + fine.g * 0.4) * smoothstep(50.0, 30.0, r);
        float dust = (behind * 0.9 + 0.28 * arms) * smoothstep(0.35, 0.75, fine.a * 0.5 + finer.a * 0.5) * smoothstep(48.0, 25.0, r) + 0.3 * bar * finer.a;
        outColor = vec4(old, young, knots, dust);
      }`,
  });
  const draw = new THREE.RawShaderMaterial({
    ...raw, defines: { STEPS: { low: 20, medium: 32, high: 44 }[quality] ?? 32 },
    uniforms: {
      uMap: { value: map.texture }, uDetail: { value: detail }, uEye: { value: new THREE.Vector3() }, uTurn: { value: new THREE.Matrix3() },
      uSpread: { value: new THREE.Vector2() }, uShown: { value: 0 },
    },
    fragmentShader: `
      precision highp float;
      precision highp sampler3D;
      in vec2 vUv;
      out vec4 outColor;
      uniform sampler2D uMap;
      uniform sampler3D uDetail;
      uniform vec3 uEye;
      uniform mat3 uTurn;
      uniform vec2 uSpread;
      uniform float uShown;
      const float HALF = 1.1;
      void main() {
        vec3 ray = normalize(uTurn * vec3((vUv * 2.0 - 1.0) * uSpread, -1.0));
        vec3 c = vec3(0.0);
        float clear = 1.0;
        float rz = abs(ray.z) < 1e-4 ? 1e-4 : ray.z;
        float a = (-HALF - uEye.z) / rz, b = (HALF - uEye.z) / rz;
        float start = max(min(a, b), 0.0), end = min(max(a, b), start + 70.0);
        // The bulge: a round glow of old stars, added up in one go.
        vec3 squash = vec3(1.0, 1.0, 1.7);
        vec3 o = uEye * squash, d = ray * squash;
        float nearest = max(-dot(o, d) / dot(d, d), 0.0);
        float bulge = exp(-pow(length(o + d * nearest) / 2.6, 1.25));
        if (end > start) {
          float shake = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float before = 0.0;
          for (int i = 0; i < STEPS; i++) {
            float next = (float(i) + 1.0) / float(STEPS);
            next = next * (0.15 + 0.85 * next);
            float t = start + (end - start) * mix(before, next, shake);
            float stride = (end - start) * (next - before);
            before = next;
            vec3 p = uEye + ray * t;
            float r = length(p.xy);
            if (r > 58.0) continue;
            vec4 m = textureLod(uMap, p.xy / 120.0 + 0.5, clamp(log2(t / 90.0) + 0.6, 0.0, 6.0));
            float high = abs(p.z);
            vec3 light = m.r * exp(-high / 0.34) * mix(vec3(1.0, 0.74, 0.48), vec3(0.95, 0.80, 0.68), smoothstep(4.0, 22.0, r)) * 0.36;
            light += m.g * exp(-high / 0.16) * vec3(0.40, 0.62, 1.0) * 0.8;
            light += m.b * exp(-high / 0.13) * vec3(1.0, 0.28, 0.42) * 0.8;
            float dust = m.a * exp(-pow(high / 0.15, 2.0)) * 2.6;
            float left = exp(-dust * stride);
            c += clear * light * stride * mix(1.0, left, 0.5);
            clear *= left;
            if (i == STEPS / 2) c += clear * bulge * vec3(1.0, 0.78, 0.52) * 0.85;
          }
        } else c += bulge * vec3(1.0, 0.78, 0.52) * 0.85;
        outColor = vec4(c * uShown, mix(1.0, clear, uShown));
      }`,
  });
  const over = new THREE.RawShaderMaterial({
    ...raw, uniforms: { image: { value: target.texture } },
    fragmentShader: `
      precision highp float;
      in vec2 vUv;
      out vec4 outColor;
      uniform sampler2D image;
      void main() {
        vec2 t = 0.75 / vec2(textureSize(image, 0));
        outColor = 0.25 * (texture(image, vUv + t) + texture(image, vUv - t) + texture(image, vUv + vec2(t.x, -t.y)) + texture(image, vUv + vec2(-t.x, t.y)));
      }`,
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, paint);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  const overlay = new THREE.Mesh(geometry, over);
  overlay.frustumCulled = false;

  // Bright young stars and clusters, sharper than the glow between them
  const random = createRandom(77);
  const count = { low: 9000, medium: 26000, high: 48000 }[quality] ?? 26000;
  const spots = [];
  const tints = [];
  while (spots.length < count * 3) {
    const r = 3 + 46 * random() ** 0.8;
    const branch = Math.floor(random() * 4) * (Math.PI / 2);
    const spread = (random() + random() + random() - 1.5) * 0.55;
    const angle = branch + spread + ARM_TURN - Math.log(r / 9) / ARM_PITCH;
    if (random() > Math.exp(-r / 24)) continue;
    spots.push(r * Math.cos(angle) + (random() - 0.5) * 2.5, r * Math.sin(angle) + (random() - 0.5) * 2.5, (random() + random() - 1) * 0.35);
    const heat = 0.35 + 0.65 * random();
    const light = 0.05 + 0.75 * random() ** 6;
    tints.push(...(random() < 0.06 ? [1, 0.4, 0.5] : starColor(heat)).map((x) => x * light));
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', attribute(spots, 3));
  starGeometry.setAttribute('tint', attribute(tints, 3));
  const starUniforms = { uEye: draw.uniforms.uEye, uTurn: draw.uniforms.uTurn, uShown: { value: 0 }, uHeight: { value: 1080 } };
  const starMaterial = new THREE.ShaderMaterial({
    ...additive, uniforms: starUniforms, fragmentShader: DOT,
    vertexShader: `
      attribute vec3 tint;
      uniform vec3 uEye;
      uniform mat3 uTurn;
      uniform float uShown, uHeight;
      varying vec3 vColor;
      void main() {
        vec3 p = (position - uEye) * uTurn; // galaxy to camera
        gl_Position = projectionMatrix * vec4(p, 1.0);
        gl_PointSize = 2.6 * uHeight / 1080.0 + 0.8;
        vColor = tint * uShown * clamp(60.0 / length(p), 0.3, 3.0) * smoothstep(0.1, 1.5, length(p));
      }`,
  });
  const stars = new THREE.Points(starGeometry, starMaterial);
  stars.frustumCulled = false;

  let painted = false;
  const eye = new THREE.Vector3();
  const middle = new THREE.Vector3();
  const toGalaxy = GALAXY_TILT.clone().transpose();
  const nebula = new THREE.Vector3(HOME_RADIUS, 0, 0);

  return {
    overlay, stars,
    async compile() {
      for (const material of [paint, draw]) {
        triangle.material = material;
        await compile(renderer, scene, camera, target);
      }
    },
    /** @param place { lightYears, shown, centered } from path.js */
    draw({ lightYears, shown, centered }, spread, width, height) {
      overlay.visible = stars.visible = shown > 0;
      if (shown <= 0) return;
      const before = renderer.getRenderTarget();
      if (!painted) {
        triangle.material = paint;
        renderer.setRenderTarget(map);
        renderer.render(scene, camera);
        painted = true;
      }
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      if (target.width !== w || target.height !== h) target.setSize(w, h);
      // Straight back from what is in the middle of the picture.
      middle.copy(nebula).multiplyScalar(1 - centered);
      eye.set(0, 0, lightYears / 1000).applyMatrix3(toGalaxy).add(middle);
      const u = draw.uniforms;
      u.uEye.value.copy(eye);
      u.uTurn.value.copy(toGalaxy);
      u.uSpread.value.copy(spread);
      u.uShown.value = shown;
      starUniforms.uShown.value = shown;
      starUniforms.uHeight.value = height;
      triangle.material = draw;
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(before);
    },
    /** Where the nebula is, seen from the camera, in thousands of light-years. */
    nebulaAt({ lightYears, centered }, out) {
      return out.copy(nebula).multiplyScalar(centered).applyMatrix3(GALAXY_TILT).sub(middle.set(0, 0, lightYears / 1000));
    },
    dispose() {
      for (const item of [target, map, paint, draw, over, geometry, starGeometry, starMaterial]) item.dispose();
    },
  };
}

// The web -------------------------------------------------------------------------

const WEB_SIZE = 520; // millions of light-years across the block that is filled

/** Points gathered on the edges between bubbles of empty space, as real galaxies are. */
function* growWeb(count, random) {
  const voids = [];
  const cells = 230;
  for (let i = 0; i < cells; i++) voids.push([0, 0, 0].map(() => (random() - 0.5) * WEB_SIZE * 1.25));
  // Our own galaxy sits on a strand: three voids at equal distance from the middle.
  const keep = voids.filter((v) => Math.hypot(...v) > 62);
  for (const a of [0.4, 2.5, 4.6]) keep.push([Math.cos(a) * 50, Math.sin(a) * 50, 14]);
  const points = new Float32Array(count * 3);
  const crowd = new Float32Array(count); // how deep in a strand or knot
  for (let i = 0; i < count; i++) {
    if (i % 200 === 0) yield;
    const p = [0, 0, 0].map(() => (random() - 0.5) * WEB_SIZE);
    let tight = 0;
    const pull = random() < 0.2 ? 0.45 + 0.4 * random() : 1; // some stay out on the walls
    for (let pass = 0; pass < 3; pass++) {
      // The four nearest voids, nearest first
      const near = [[1e9], [1e9], [1e9], [1e9]];
      for (const v of keep) {
        const d = (v[0] - p[0]) ** 2 + (v[1] - p[1]) ** 2 + (v[2] - p[2]) ** 2;
        if (d >= near[3][0]) continue;
        let k = 3;
        while (k > 0 && near[k - 1][0] > d) { near[k] = near[k - 1]; k--; }
        near[k] = [d, v];
      }
      const [d1, d2, d3, d4] = near.map(([d]) => Math.sqrt(d));
      // Walk away from the nearest void until three are equally far: that line is a strand.
      const push = (from, amount) => {
        const l = Math.sqrt((p[0] - from[0]) ** 2 + (p[1] - from[1]) ** 2 + (p[2] - from[2]) ** 2) || 1;
        for (let k = 0; k < 3; k++) p[k] += ((p[k] - from[k]) / l) * amount * pull;
      };
      push(near[0][1], (d3 - d1) * 0.62);
      push(near[1][1], (d3 - d2) * 0.62);
      tight = Math.exp(-(d4 - d3) / 9);
    }
    const loose = 1.6 + 2.6 * random() ** 3;
    points.set(p.map((x) => x + (random() + random() - 1) * loose), i * 3);
    crowd[i] = pull === 1 ? 0.25 + 0.75 * tight : 0.1;
  }
  return { points, crowd };
}

/**
 * Grows a little each time `next()` is called, and returns the finished web.
 * @param branches points on the ship's wood near the first blossom, seen from the
 *   camera at the start of the film, in meters
 */
export function* createWeb(branches, quality) {
  const random = createRandom(404);
  const count = { low: 14000, medium: 34000, high: 60000 }[quality] ?? 34000;
  const { points, crowd } = yield* growWeb(count, random);
  const goal = new Float32Array(count * 3);
  const seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const at = Math.floor(random() * (branches.length / 3)) * 3;
    for (let k = 0; k < 3; k++) goal[i * 3 + k] = branches[at + k] + (random() - 0.5) * 0.012;
    seed.set([random(), random()], i * 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  geometry.setAttribute('goal', new THREE.BufferAttribute(goal, 3));
  geometry.setAttribute('crowd', new THREE.BufferAttribute(crowd, 1));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 2));
  const uniforms = {
    uFar: { value: 1 }, uShown: { value: 0 }, uBranches: { value: 0 }, uHeight: { value: 1080 }, uTime: { value: 0 }, uSoft: { value: 0 },
  };
  const make = (soft) => {
    const material = new THREE.ShaderMaterial({
      ...additive, uniforms: { ...uniforms, uSoft: { value: soft } }, fragmentShader: DOT,
      vertexShader: `
        attribute vec3 goal;
        attribute float crowd;
        attribute vec2 seed;
        uniform float uFar, uShown, uBranches, uHeight, uTime, uSoft;
        varying vec3 vColor;
        void main() {
          // From the middle of the web outward, each galaxy finds its place on a branch.
          float late = 0.45 * seed.x + 0.15 * smoothstep(0.0, 200.0, length(position));
          float m = smoothstep(late, late + 0.4, uBranches);
          vec3 web = position / uFar - vec3(0.0, 0.0, 1.0);
          float d = length(web);
          // Meet in the middle: directions blend while distances shrink to arm's length.
          vec3 p = mix(web * 2.2, goal, m);
          p += sin(vec3(1.0, 1.7, 2.3) * (seed.y * 40.0) + m * 3.0) * 0.35 * m * (1.0 - m);
          gl_Position = projectionMatrix * vec4(p, 1.0);
          float near = clamp(1.0 / (0.35 + d * d), 0.0, 1.8);
          float size = mix(1.5 + 2.4 * seed.y * seed.y * near, 1.9, m);
          gl_PointSize = mix(size * 1.5, 90.0 * near, uSoft) * uHeight / 1080.0 + 0.7;
          vec3 strand = mix(vec3(0.34, 0.36, 0.92), vec3(0.80, 0.52, 0.95), smoothstep(0.15, 0.7, crowd));
          vec3 tint = mix(strand, vec3(1.0, 0.82, 0.58), smoothstep(0.7, 1.0, crowd));
          tint = mix(tint, vec3(0.95, 0.50, 0.70), m);
          float light = mix((0.35 + 2.6 * crowd * crowd) * near, 0.5, m) * smoothstep(0.03, 0.3, d);
          light *= mix(1.0, 0.005, uSoft);
          vColor = tint * light * uShown * smoothstep(-0.05, -0.4, p.z);
        }`,
    });
    const object = new THREE.Points(geometry, material);
    object.frustumCulled = false;
    return { object, material };
  };
  const sharp = make(0);
  const soft = make(1);
  const group = new THREE.Group();
  group.add(soft.object, sharp.object);
  return {
    group,
    update({ megaLightYears, shown, branches: gathered }, time, height) {
      group.visible = shown > 0;
      uniforms.uFar.value = megaLightYears;
      uniforms.uShown.value = shown;
      uniforms.uBranches.value = gathered;
      uniforms.uHeight.value = height;
      uniforms.uTime.value = time;
      soft.object.visible = gathered < 0.7;
    },
    dispose() {
      geometry.dispose();
      sharp.material.dispose();
      soft.material.dispose();
    },
  };
}

// Single lights ---------------------------------------------------------------------

/** One soft light, placed by hand: the ship from far away, the nebula in its arm, our galaxy in the web. */
export function createSpark() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const uniforms = {
    uAt: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color() }, uTail: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    ...additive, uniforms,
    vertexShader: `
      uniform vec2 uAt, uSize;
      varying vec2 vAt;
      void main() { vAt = position.xy; gl_Position = vec4(uAt + position.xy * uSize, 0.0, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTail;
      varying vec2 vAt;
      void main() {
        float d = length(vAt);
        float light = exp(-d * d * 420.0) * 5.0 + 0.30 * exp(-d * d * 60.0) + 0.05 * exp(-d * 5.0);
        // A faint wake of light trailing up toward where it came from
        float wake = exp(-abs(vAt.x) * mix(60.0, 26.0, smoothstep(0.0, 0.8, vAt.y))) * smoothstep(0.0, 0.03, vAt.y) * exp(-vAt.y * 4.5);
        gl_FragColor = vec4(uColor * (light + uTail * wake * 0.5) * smoothstep(1.0, 0.7, d), 1.0);
      }`,
  });
  const object = new THREE.Mesh(geometry, material);
  object.frustumCulled = false;
  return {
    object,
    /** @param x,y tangents from the middle of the picture  @param size half its width, as a tangent */
    set({ x, y, size, color, light, tail = 0 }, spread) {
      object.visible = light > 0.001;
      uniforms.uAt.value.set(x / spread.x, y / spread.y);
      uniforms.uSize.value.set(size / spread.x, size / spread.y);
      uniforms.uColor.value.setRGB(...color).multiplyScalar(light);
      uniforms.uTail.value = tail;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

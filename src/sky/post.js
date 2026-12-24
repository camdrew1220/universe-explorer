// The last image step: bloom, Sun glare, filmic tone mapping and sRGB.
//
// Bloom shrinks the bright parts of the image through a chain of ever smaller
// copies, then adds them back up, which gives a wide soft glow for little work.
// Glare is worked out from the Sun's true place on screen, so it stays steady
// at any distance, even where the Sun is smaller than a pixel.

import * as THREE from 'three';

const LEVELS = 6;
const BLOOM_STRENGTH = 0.09;

const VERTEX = `
  in vec3 position;
  out vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const HEADER = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform sampler2D image;
  uniform vec2 texel;`;

// 13 samples (after Jimenez, "Next Generation Post Processing in Call of Duty").
const SHRINK = `${HEADER}
  uniform bool first;
  vec3 bright(vec3 c) {
    // Limited by how bright it looks, not channel by channel, or every color would turn white.
    c = clamp(c, 0.0, 65000.0);
    c *= min(1.0, 60.0 / max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 1e-4));
    float peak = max(c.r, max(c.g, c.b));
    float knee = clamp(peak - 1.6, 0.0, 0.8);
    float kept = max(peak - 2.0, knee * knee / 1.6);
    return c * kept / max(peak, 1e-4);
  }
  vec3 tap(float x, float y) {
    vec3 c = texture(image, vUv + vec2(x, y) * texel).rgb;
    return first ? bright(c) : c;
  }
  // Weighing by brightness stops single hot pixels from flickering.
  vec4 box(vec3 a, vec3 b, vec3 c, vec3 d, float share) {
    vec3 mean = (a + b + c + d) * 0.25;
    float w = first ? share / (1.0 + max(mean.r, max(mean.g, mean.b)) * 0.05) : share;
    return vec4(mean * w, w);
  }
  void main() {
    vec3 a = tap(-2.0, 2.0), b = tap(0.0, 2.0), c = tap(2.0, 2.0);
    vec3 d = tap(-2.0, 0.0), e = tap(0.0, 0.0), f = tap(2.0, 0.0);
    vec3 g = tap(-2.0, -2.0), h = tap(0.0, -2.0), i = tap(2.0, -2.0);
    vec3 j = tap(-1.0, 1.0), k = tap(1.0, 1.0), l = tap(-1.0, -1.0), m = tap(1.0, -1.0);
    vec4 sum = box(j, k, l, m, 0.5) + box(a, b, d, e, 0.125) + box(b, c, e, f, 0.125)
      + box(d, e, g, h, 0.125) + box(e, f, h, i, 0.125);
    outColor = vec4(sum.rgb / sum.a, 1.0);
  }`;

const GROW = `${HEADER}
  void main() {
    vec3 c = texture(image, vUv).rgb * 4.0;
    for (int i = -1; i <= 1; i += 2) {
      c += texture(image, vUv + vec2(i, 0) * texel).rgb * 2.0;
      c += texture(image, vUv + vec2(0, i) * texel).rgb * 2.0;
      c += texture(image, vUv + vec2(i, i) * texel).rgb;
      c += texture(image, vUv + vec2(i, -i) * texel).rgb;
    }
    outColor = vec4(c / 16.0, 1.0);
  }`;

// The finishing step's corners. Whether the Sun is hidden is the same for the whole
// image, so it is worked out here and not in every pixel.
const FINISH_VERTEX = `
  in vec3 position;
  out vec2 vUv;
  flat out float sunSeen;
  uniform sampler2D image;
  uniform vec2 texel;
  uniform vec2 sun;
  uniform float sunRadius, aspect, glare;

  // Is the Sun hidden by something that is not a planet, such as the ship?
  // Only answerable while the disk is at least a few pixels wide.
  float sunInImage() {
    float pixels = sunRadius / texel.y;
    if (glare <= 0.0 || pixels < 1.5 || any(lessThan(sun, vec2(0.0))) || any(greaterThan(sun, vec2(1.0)))) return 1.0;
    float seen = 0.0;
    for (int i = 0; i < 9; i++) {
      float turn = float(i) * 2.4;
      vec2 p = vec2(cos(turn) / aspect, sin(turn)) * sunRadius * 0.85 * sqrt(float(i) / 8.0);
      vec3 c = textureLod(image, sun + p, 0.0).rgb;
      seen += smoothstep(1.0, 3.0, max(c.r, max(c.g, c.b)));
    }
    return mix(1.0, seen / 9.0, smoothstep(1.5, 3.0, pixels));
  }

  void main() {
    vUv = position.xy * 0.5 + 0.5;
    sunSeen = sunInImage();
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const FINISH = `${HEADER}
  flat in float sunSeen;
  uniform sampler2D bloom;
  uniform float bloomStrength;
  uniform vec2 sun;        // where the Sun is, 0 to 1 across the image
  uniform float sunRadius; // as a share of the image height
  uniform float glare;
  uniform float aspect;
  uniform vec3 sunTint;

  vec3 sunGlare() {
    vec2 p = (vUv - sun) * vec2(aspect, 1.0);
    float d = max(length(p) - sunRadius, 0.0);
    float angle = atan(p.y, p.x);
    // Fine streaks of uneven length, like light scattering in a lens or an eye.
    float rays = 0.5 + 0.5 * sin(angle * 7.0 + 1.3) * sin(angle * 11.0 + 0.4);
    rays = pow(rays, 3.0) + 0.5 * pow(0.5 + 0.5 * sin(angle * 23.0) * sin(angle * 17.0 + 2.0), 4.0);
    vec3 c = vec3(1.0, 0.95, 0.88) * 2.6 * exp(-d / 0.010);
    c += vec3(1.0, 0.90, 0.76) * 0.55 / (1.0 + pow(d / 0.028, 2.0));
    c += vec3(1.0, 0.90, 0.78) * 0.17 * rays * exp(-d / 0.06) * smoothstep(0.0, 0.02, d);
    c += vec3(0.80, 0.88, 1.0) * 0.030 * exp(-d / 0.38);
    // Up close, keep the glare off the disk so the Sun's surface shows.
    float onDisk = smoothstep(sunRadius, sunRadius * 0.92, length(p)) * smoothstep(0.02, 0.1, sunRadius);
    return c * sunTint * (1.0 - 0.85 * onDisk);
  }

  // Filmic curve (ACES fit by Narkowicz), the same as engine/post.js.
  vec3 film(vec3 c) {
    c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  void main() {
    vec3 c = clamp(texture(image, vUv).rgb, 0.0, 65000.0);
    if (bloomStrength > 0.0) c += texture(bloom, vUv).rgb * bloomStrength;
    if (glare > 0.0) c += sunGlare() * glare * sunSeen;
    c = film(c);
    // A fixed grain under one brightness step hides bands in dark gradients.
    float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    outColor = vec4(c + (grain - 0.5) / 255.0 * step(0.002, max(c.r, max(c.g, c.b))), 1.0);
  }`;

export function createSkyPost() {
  const makeMaterial = (fragmentShader, uniforms, extra) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader,
    uniforms: { image: { value: null }, texel: { value: new THREE.Vector2() }, ...uniforms }, ...extra,
  });
  const shrink = makeMaterial(SHRINK, { first: { value: true } });
  const grow = makeMaterial(GROW, {}, { blending: THREE.AdditiveBlending, transparent: true });
  const finish = makeMaterial(FINISH, {
    bloom: { value: null }, bloomStrength: { value: 0 },
    sun: { value: new THREE.Vector2(-9, -9) }, sunRadius: { value: 0 },
    glare: { value: 0 }, aspect: { value: 1 }, sunTint: { value: new THREE.Vector3(1, 1, 1) },
  }, { vertexShader: FINISH_VERTEX });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry, finish);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();

  let targets = [];
  let bloomOn = true;
  const size = { width: 1, height: 1 };

  function draw(renderer, material, source, output) {
    material.uniforms.image.value = source.texture;
    material.uniforms.texel.value.set(1 / source.width, 1 / source.height);
    triangle.material = material;
    renderer.setRenderTarget(output);
    renderer.render(scene, camera);
  }
  function rebuild() {
    for (const target of targets) target.dispose();
    targets = [];
    if (!bloomOn) return;
    let { width, height } = size;
    for (let i = 0; i < LEVELS; i++) {
      width = Math.max(1, width >> 1);
      height = Math.max(1, height >> 1);
      targets.push(new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, depthBuffer: false }));
    }
  }

  return {
    setSize(width, height) {
      Object.assign(size, { width, height });
      rebuild();
    },
    setBloom(on) {
      if (on === bloomOn) return;
      bloomOn = on;
      rebuild();
    },
    /** x and y run from 0 to 1, from the bottom left. `strength` 0 turns it off. `tint` is white for our Sun. */
    setSun({ x, y, radius, strength, tint = [1, 1, 1] }) {
      finish.uniforms.sunTint.value.set(...tint);
      finish.uniforms.sun.value.set(x, y);
      finish.uniforms.sunRadius.value = radius;
      finish.uniforms.glare.value = strength;
    },
    render(renderer, hdrTarget) {
      if (targets.length) {
        targets.forEach((target, i) => {
          shrink.uniforms.first.value = i === 0;
          draw(renderer, shrink, targets[i - 1] ?? hdrTarget, target);
        });
        for (let i = targets.length - 1; i > 0; i--) draw(renderer, grow, targets[i], targets[i - 1]);
        finish.uniforms.bloom.value = targets[0].texture;
      }
      finish.uniforms.bloomStrength.value = targets.length ? BLOOM_STRENGTH : 0;
      finish.uniforms.aspect.value = hdrTarget.width / hdrTarget.height;
      draw(renderer, finish, hdrTarget, null);
    },
    dispose() {
      for (const target of targets) target.dispose();
      for (const material of [shrink, grow, finish]) material.dispose();
      geometry.dispose();
    },
  };
}

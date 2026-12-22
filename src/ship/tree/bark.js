// Bark, drawn once on the GPU at startup and reused everywhere. Two repeating
// textures: one holds height, cracks, tone and moss; the other holds the relief.

import * as THREE from 'three';

const NOISE = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  vec2 hash2(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.xx + q.yz) * q.zy);
  }
  // Both repeat every "wrap" cells, so the texture tiles.
  float noise(vec2 p, vec2 wrap) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    #define corner(o) hash2(mod(i + o, wrap)).x
    return mix(mix(corner(vec2(0, 0)), corner(vec2(1, 0)), f.x), mix(corner(vec2(0, 1)), corner(vec2(1, 1)), f.x), f.y);
  }
  float layers(vec2 p, vec2 wrap) {
    float sum = 0.0, size = 0.5;
    for (int i = 0; i < 5; i++) { sum += size * noise(p, wrap); p *= 2.0; wrap *= 2.0; size *= 0.5; }
    return sum;
  }
  /** Distance to the nearest crack between plates, and a number for each plate. */
  vec2 plates(vec2 p, vec2 wrap) {
    vec2 cell = floor(p), f = fract(p);
    float first = 9.0, second = 9.0, id = 0.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = vec2(x, y);
      vec2 h = hash2(mod(cell + o, wrap) + 7.0);
      vec2 d = o + 0.15 + 0.7 * h - f;
      float l = dot(d, d);
      if (l < first) { second = first; first = l; id = h.x; } else if (l < second) second = l;
    }
    return vec2(sqrt(second) - sqrt(first), id);
  }`;

const HEIGHT = `${NOISE}
  void main() {
    vec2 bend = vec2(layers(vUv * vec2(6, 4), vec2(6, 4)), layers(vUv * vec2(5, 3) + 0.0, vec2(5, 3))) - 0.5;
    vec2 p = vUv + bend * vec2(0.13, 0.05);
    vec2 big = plates(p * vec2(15, 3), vec2(15, 3));
    vec2 small = plates(p * vec2(34, 13), vec2(34, 13));
    float crack = smoothstep(0.0, 0.26, big.x + 0.12 * (layers(vUv * vec2(48, 24), vec2(48, 24)) - 0.5));
    float fine = smoothstep(0.0, 0.3, small.x);
    float fiber = layers((vUv + bend * vec2(0.05, 0.0)) * vec2(64, 5), vec2(64, 5));
    float rough = layers(vUv * vec2(24, 16), vec2(24, 16));
    float height = crack * (0.30 + 0.14 * big.y) + fine * crack * 0.16 + fiber * 0.55 + rough * 0.16 - 0.14;
    float moss = layers(vUv * vec2(5, 5) + 3.0, vec2(5, 5)) + 0.25 * (layers(vUv * vec2(40, 40), vec2(40, 40)) - 0.5);
    outColor = clamp(vec4(height, crack, 0.55 * big.y + 0.45 * fiber, moss), 0.0, 1.0);
  }`;

const RELIEF = `
  precision highp float;
  in vec2 vUv;
  out vec4 outColor;
  uniform sampler2D source;
  uniform float texel;
  void main() {
    float x = texture(source, vUv + vec2(texel, 0)).r - texture(source, vUv - vec2(texel, 0)).r;
    float y = texture(source, vUv + vec2(0, texel)).r - texture(source, vUv - vec2(0, texel)).r;
    outColor = vec4(normalize(vec3(-x * 5.0, -y * 5.0, 1.0)) * 0.5 + 0.5, 1.0);
  }`;

export function createBark(renderer, size = 1024) {
  const target = () => new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8,
  });
  const material = (fragmentShader, uniforms = {}) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms, fragmentShader,
    vertexShader: 'in vec3 position; out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const triangle = new THREE.Mesh(geometry);
  triangle.frustumCulled = false;
  const scene = new THREE.Scene().add(triangle);
  const camera = new THREE.Camera();
  const draw = (paint, output) => {
    triangle.material = paint;
    renderer.setRenderTarget(output);
    renderer.render(scene, camera);
    paint.dispose();
  };
  const before = renderer.getRenderTarget();
  const surface = target();
  const relief = target();
  draw(material(HEIGHT), surface);
  draw(material(RELIEF, { source: { value: surface.texture }, texel: { value: 1 / size } }), relief);
  renderer.setRenderTarget(before);
  geometry.dispose();
  return { surface: surface.texture, relief: relief.texture };
}

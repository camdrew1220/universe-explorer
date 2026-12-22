// Shader pieces shared by the world materials.
//
// All shading happens in body axes, scaled so the largest radius is 1. That
// keeps numbers near 1 everywhere, so nothing loses precision at Pluto.

export const NOISE = /* glsl */`
  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  // Value noise with its slope: xyz = slope, w = value, about -1 to 1.
  vec4 noised(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec3 du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
    float a = hash13(i), b = hash13(i + vec3(1, 0, 0)), c = hash13(i + vec3(0, 1, 0)), d = hash13(i + vec3(1, 1, 0));
    float e = hash13(i + vec3(0, 0, 1)), g = hash13(i + vec3(1, 0, 1)), h = hash13(i + vec3(0, 1, 1)), k = hash13(i + vec3(1, 1, 1));
    float k0 = a, k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + h, k6 = a - b - e + g;
    float k7 = -a + b + c - d + e - g - h + k;
    float v = k0 + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z;
    vec3 dv = du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y);
    return vec4(2.0 * dv, 2.0 * v - 1.0);
  }`;

export const VERTEX = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 vPoint;
  #ifdef SHAPED
    varying vec3 vShapeNormal;
  #endif
  void main() {
    vPoint = position;
    #ifdef SHAPED
      vShapeNormal = normal;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }`;

// Sunlight dimmed by the air above a point whose sine of sun height is mu.
export const AIR_PATH = /* glsl */`
  float airMass(float mu) { return 1.0 / (max(mu, 0.0) + 0.15 * pow(max(mu, 0.0) * 57.3 + 3.885, -1.253) + 0.005); }`;

// Gradient noise: softer and less blocky than value noise. About -1 to 1.
export const SMOOTH_NOISE = /* glsl */`
  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx) * 2.0 - 1.0;
  }
  float smoothNoise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float n = mix(
      mix(mix(dot(hash33(i), f), dot(hash33(i + vec3(1, 0, 0)), f - vec3(1, 0, 0)), u.x),
          mix(dot(hash33(i + vec3(0, 1, 0)), f - vec3(0, 1, 0)), dot(hash33(i + vec3(1, 1, 0)), f - vec3(1, 1, 0)), u.x), u.y),
      mix(mix(dot(hash33(i + vec3(0, 0, 1)), f - vec3(0, 0, 1)), dot(hash33(i + vec3(1, 0, 1)), f - vec3(1, 0, 1)), u.x),
          mix(dot(hash33(i + vec3(0, 1, 1)), f - vec3(0, 1, 1)), dot(hash33(i + vec3(1, 1, 1)), f - vec3(1, 1, 1)), u.x), u.y), u.z);
    return n * 1.4;
  }
  float fbm(vec3 p, int octaves) {
    float sum = 0.0, amp = 0.5;
    for (int i = 0; i < octaves; i++) { sum += amp * smoothNoise(p); p = p.yzx * 2.03 + 17.1; amp *= 0.5; }
    return sum;
  }
  vec3 swirl(vec3 p) { return vec3(smoothNoise(p), smoothNoise(p + 41.7), smoothNoise(p - 23.9)); }`;

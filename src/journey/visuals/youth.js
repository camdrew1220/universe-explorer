// How galaxies looked when the universe was young, and the first stars. Hubble and Webb see no grand
// spirals there, but knots of new stars strung out in chains, tadpoles with a bright head, pairs
// that tear at each other, and small red dots that nobody can quite explain yet.

/**
 * `youngLook(p, n, seed, px)`: p is the place on the sky from its center in radii, n the axis of its disk turned to
 * the eye, seed 0 to 1, px how many pixels its radius covers. `redDot(p)` and `firstStars(p, seed, px, time)` are the same
 * for what came before. Needs `grain` from portrait.js.
 */
export const YOUTH = `
  vec2 chance(float a) { return fract(sin(vec2(a * 127.1 + 3.7, a * 311.7 + 9.2)) * 4375.545) - 0.5; }
  vec3 youngLook(vec2 p, vec3 n, float seed, float px) {
    float kind = fract(seed * 13.7), hand = seed < 0.5 ? 1.0 : -1.0;
    vec2 lean = normalize(n.xy + vec2(1e-3, 2e-3));
    vec2 q = vec2(dot(p, vec2(lean.y, -lean.x)), dot(p, lean));
    float slim = mix(0.34, 0.85, abs(n.z)), fine = smoothstep(4.0, 14.0, px);
    vec4 slow = grain(q + 5.0, 0.32, seed, px), mid = grain(q, 0.95, seed + 0.3, px), small = grain(q, 2.7, seed + 0.7, px);
    vec2 w = q + (slow.rb * 0.42 + mid.gb * 0.10) * fine;
    // A bent band of gas that its knots lie along.
    float bend = hand * mix(0.10, 0.55, fract(seed * 31.0));
    vec2 b = vec2(w.x, w.y - bend * (w.x * w.x - 0.12));
    float gas = exp(-2.8 * length(vec2(b.x * 0.9, b.y / slim)));
    float torn = clamp(0.55 + 1.5 * mid.b + 1.0 * small.b, 0.0, 1.7);
    vec3 light = mix(vec3(0.42, 0.58, 1.0), vec3(0.75, 0.80, 1.0), gas) * gas * mix(0.7, torn, fine) * 0.52;
    for (int i = 0; i < 7; i++) {
      float f = float(i);
      vec2 h = chance(f + seed * 57.0), at = vec2(h.x * 1.15, 0.0);
      at.y = bend * (at.x * at.x - 0.12) + h.y * slim * 0.42;
      if (kind > 0.62 && i == 0) at = vec2(-0.42, bend * 0.06); // a tadpole's head
      vec2 d = w * 0.35 + q * 0.65 - at;
      float bright = (0.35 + 1.3 * fract(h.x * 91.0) * fract(h.y * 53.0 + 0.3)) * (kind > 0.62 ? (i == 0 ? 2.6 : 0.5) : 1.0);
      float size = 0.045 + 0.06 * fract(h.y * 17.0), r2 = dot(d, d);
      light += mix(vec3(0.55, 0.72, 1.0), vec3(1.0, 0.92, 0.82), step(0.75, fract(h.x * 23.0))) * bright * (0.9 * exp(-r2 / (size * size)) + 0.16 * exp(-r2 / (size * size * 9.0)));
      // Each lights up the hydrogen around it.
      light += vec3(1.0, 0.24, 0.44) * bright * 0.30 * fine * smoothstep(0.02, 0.24, small.g + 0.6 * mid.r) * exp(-r2 / (size * size * 14.0));
    }
    if (kind < 0.36) {
      // Two of them, each drawing a long tail out of the other.
      float r = length(q), turn = atan(q.y, q.x) * hand;
      for (int i = 0; i < 2; i++) {
        float a = mod(turn - 1.5 * r - float(i) * 3.14159 - seed * 30.0 + 0.5 * slow.g, 6.28318) - 3.14159;
        light += vec3(0.50, 0.62, 1.0) * 0.30 * exp(-a * a * 9.0 * r) * smoothstep(0.18, 0.42, r) * smoothstep(1.15, 0.5, r) * mix(0.8, torn, fine);
      }
    }
    // Dust in front of parts of it.
    light *= exp(-vec3(0.5, 0.85, 1.25) * 1.5 * fine * smoothstep(0.08, 0.34, mid.a + 0.5 * slow.b) * gas);
    return light * smoothstep(1.25, 0.75, length(p));
  }
  vec3 redDot(vec2 p) {
    float r = length(p);
    return vec3(1.0, 0.36, 0.13) * (1.5 * exp(-r * r * 60.0) + 0.22 * exp(-r * 6.5)) * smoothstep(1.2, 0.6, r);
  }
  /** A few huge blue suns, and the clear bubble they burn into the gas around them. */
  vec3 firstStars(vec2 p, float seed, float px, float time) {
    float r = length(p), fine = smoothstep(6.0, 22.0, px);
    vec4 g = grain(p + 2.0, 0.55, seed, px);
    vec3 light = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float f = float(i);
      vec2 d = p - chance(f + seed * 71.0) * (i == 0 ? 0.1 : 0.62);
      float r2 = dot(d, d), core = max(0.016, 1.1 / px), bright = i == 0 ? 1.0 : 0.45 * step(0.35 + 0.15 * f, fract(seed * 9.0 + f * 0.37));
      bright *= 0.88 + 0.12 * sin(time * (0.7 + 0.3 * f) + seed * 60.0 + f * 2.0);
      light += vec3(0.68, 0.82, 1.0) * bright * (3.2 * exp(-r2 / (core * core)) + 0.030 / (1.0 + r2 * 420.0) * smoothstep(1.0, 0.2, r));
    }
    float rim = r + 0.30 * g.r + 0.14 * g.b;
    light += vec3(0.62, 0.22, 0.40) * 0.055 * fine * exp(-pow((rim - 0.62) / 0.13, 2.0)) * (0.5 + 1.6 * max(g.b + 0.2, 0.0));
    light += vec3(0.20, 0.30, 0.62) * 0.045 * exp(-3.4 * r * r) * smoothstep(1.0, 0.5, r);
    return light;
  }`;

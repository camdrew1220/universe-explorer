// How one of the galaxies around the resting place is drawn: finer than the field's look.js, because
// some of these stay in view, large and still, for as long as anyone cares to watch.

/**
 * `portrait(p, n, kind, red, seed, px)`: its light. p is the place on the sky from its center, in radii; n the axis of its
 * disk, turned to the eye; kind as in neighbors.js; px how many pixels its radius covers. Needs `uNoise`.
 */
export const PORTRAIT = `
  uniform highp sampler3D uNoise;
  const vec3 EMBER = vec3(1.0, 0.72, 0.44), CREAM = vec3(1.0, 0.88, 0.70), BLUE = vec3(0.46, 0.64, 1.0), ROSE = vec3(1.0, 0.30, 0.42);
  vec4 grain(vec2 p, float scale, float seed, float px) {
    return textureLod(uNoise, vec3(p * scale, seed * 7.3 + scale * 0.13), max(0.0, log2(scale * 64.0 / px) - 0.2)) - 0.5;
  }
  /** The glow of old stars: bright in the middle and fading for a long way. */
  float glowOf(float e, float core) { return pow(1.0 + e * e / (core * core), -1.15) * smoothstep(1.3, 0.55, e); }

  vec3 portrait(vec2 p, vec3 n, int kind, float red, float seed, float px) {
    float open = max(abs(n.z), 0.03), aside = length(n.xy);
    vec2 across = aside > 1e-3 ? n.xy / aside : vec2(0.0, 1.0);
    vec2 q = vec2(dot(p, vec2(across.y, -across.x)), dot(p, across));
    float fine = smoothstep(5.0, 16.0, px);

    if (kind == 2) {
      float e = length(vec2(q.x, q.y / mix(1.0, 0.62 + 0.3 * seed, aside)));
      vec3 light = mix(CREAM, EMBER, smoothstep(0.0, 0.5, e) * 0.8 + 0.2 * red) * (glowOf(e, 0.055) * 0.95 + 0.028 * exp(-2.2 * e) * smoothstep(1.3, 0.6, e));
      return light;
    }
    if (kind == 3) {
      // A small one with no order: patches of young stars in a dim cloud.
      vec2 d = vec2(q.x, q.y / mix(1.0, 0.55, aside));
      vec4 g = grain(d + 3.0, 0.55, seed, px), h = grain(d, 1.7, seed + 0.4, px);
      float e = length(d + g.xz * 0.5), patchy = smoothstep(-0.12, 0.30, h.b + g.r * 0.5);
      return (mix(CREAM, BLUE, 0.75) * exp(-3.8 * e) * (0.30 + 1.1 * patchy * fine) + ROSE * 0.35 * fine * smoothstep(0.12, 0.3, h.g + g.b * 0.6) * exp(-4.5 * e)) * smoothstep(1.2, 0.7, e);
    }

    // A disk. Its near and far sides are seen through a little thickness.
    float thin = 0.055, width = sqrt(open * open + thin * thin);
    vec2 d = vec2(q.x, q.y / width);
    float hand = n.z > 0.0 ? 1.0 : -1.0;
    d.x *= hand;
    vec4 slow = grain(d + 1.7, 0.42, seed, px);
    float r = length(d) * (1.0 + 0.10 * slow.r), angle = atan(d.y, d.x) + 0.7 * slow.b * smoothstep(0.05, 0.5, r);
    float arms = seed < 0.72 ? 2.0 : 3.0, pitch = mix(3.0, 4.9, fract(seed * 5.7));
    float start = kind == 1 ? 0.24 : 0.06;
    float phase = arms * angle - arms * pitch * log(max(r, 0.02)) * 0.92 + seed * 40.0;
    float wave = 0.5 + 0.5 * cos(phase), arm = pow(wave, 2.6);
    // Every arm comes with a paler branch, or the pattern looks stamped.
    float branch = pow(0.5 + 0.5 * cos(phase * 1.5 + 2.0 + 5.0 * slow.g), 5.0) * smoothstep(0.35, 0.65, r);
    float on = smoothstep(start, start + 0.13, r) * smoothstep(0.10, 0.34, open) * fine;
    float old = smoothstep(0.1, 0.7, red);

    vec4 mid = grain(d, 1.5, seed + 0.2, px), small = grain(d, 4.3, seed + 0.6, px), dots = grain(d, 9.5, seed + 0.9, px);
    float torn = clamp(0.5 + 1.1 * mid.b + 0.9 * small.b, 0.0, 1.6);
    float edge = smoothstep(1.08, 0.62, r + 0.22 * slow.b);
    float beam = min(0.55 / width, 2.6);
    float smooth_ = exp(-4.6 * r) * edge * beam;
    vec3 light = mix(CREAM, EMBER, 0.25 + 0.5 * old) * smooth_ * mix(0.62, 0.42, on);
    float young = exp(-2.5 * r) * edge * beam * (1.0 - 0.55 * old);
    float lit = mix(0.42, arm * (0.35 + 1.0 * torn) + 0.42 * branch * torn + 0.055, on);
    light += mix(CREAM, BLUE, smoothstep(0.08, 0.5, r) * (1.0 - 0.4 * old)) * young * lit * 0.62;
    // Clusters of new stars, and the red clouds they light up, sit along the arms.
    float knots = smoothstep(0.13, 0.30, dots.g + 0.5 * small.r) * (arm + 0.3 * branch) * on;
    light += BLUE * 1.5 * young * knots * smoothstep(20.0, 60.0, px);
    light += ROSE * 0.85 * young * smoothstep(0.10, 0.26, small.g + 0.55 * dots.r) * pow(wave, 5.0) * on * (1.0 - old);
    if (kind == 1) {
      float turned = pitch * log(start + 0.04) * 0.92 - seed * 40.0 / arms;
      vec2 b = vec2(dot(d, vec2(cos(turned), sin(turned))), dot(d, vec2(-sin(turned), cos(turned))));
      light += mix(CREAM, EMBER, 0.4) * 0.55 * exp(-pow(abs(b.x) / 0.21, 3.0) - pow(abs(b.y) / 0.050, 1.6)) * beam;
    }
    // Dust, darkest along the inner edge of each arm.
    float lane = pow(0.5 + 0.5 * cos(phase - 0.95), 7.0) * on * smoothstep(0.9, 0.3, r);
    // Between the arms it hangs in long feathers that follow them.
    float along = log(max(r, 0.02)), across_ = angle - pitch * 0.92 * along;
    vec2 ring = vec2(cos(across_), sin(across_));
    float wide_ = textureLod(uNoise, vec3(ring * 0.62, along * 0.34 + seed * 3.1), max(0.0, log2(40.0 / (max(r, 0.05) * px)))).a;
    float thin_ = textureLod(uNoise, vec3(ring * 1.7, along * 0.8 + seed * 5.7), max(0.0, log2(109.0 / (max(r, 0.05) * px)))).a;
    float feathers = smoothstep(0.42, 0.95, wide_ + 0.25 * mid.r) * 0.75 + smoothstep(0.42, 0.95, thin_ + 0.25 * mid.b) * 0.6;
    float soot = lane * (0.55 + 0.8 * torn + 0.5 * feathers) + 0.62 * on * feathers * exp(-1.6 * r);
    light *= exp(-soot * vec3(0.75, 1.15, 1.6) * (0.75 + 0.45 / max(open, 0.35)));
    // The bulge, round, and in front of the disk's far side.
    float bulge = mix(0.028, 0.075, old), e = length(vec2(q.x, q.y / mix(1.0, 0.72, aside)));
    light += mix(CREAM, EMBER, 0.35 + 0.4 * old) * glowOf(e, bulge) * (0.75 + 0.35 * old);
    light += mix(BLUE, EMBER, 0.6) * 0.012 * exp(-2.6 * length(p)) * smoothstep(1.35, 0.6, length(p));
    // Seen from the side, the dust is a dark line across the middle.
    float side = smoothstep(0.30, 0.13, open);
    vec2 s = vec2(q.x, q.y + 0.012 * slow.b);
    float line = exp(-pow(abs(s.y + open * 0.09 * sign(n.z)) / (0.016 + 0.045 * open), 1.7)) * smoothstep(0.86, 0.35, abs(q.x));
    light *= exp(-side * line * vec3(1.5, 2.2, 3.0) * (0.75 + 1.3 * clamp(0.5 + grain(q * vec2(1.0, 3.0), 2.4, seed, px).b * 1.6, 0.0, 1.2)) * smoothstep(5.0, 14.0, px));
    return light;
  }`;

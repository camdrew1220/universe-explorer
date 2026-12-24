// The common shape of a great star-forming nebula: hot young stars hollow out a dark cloud.
// The hollow's wall glows where their light strikes it. GLSL, used by several recipes.

/** `hollow(p, center, radii, open, seed)` gives (dust, wall glow, inner mist, distance from the wall / radius). */
export const HOLLOW = `
  vec4 hollow(vec3 p, vec3 center, vec3 radii, vec3 open, float seed) {
    float size = min(radii.x, min(radii.y, radii.z));
    vec3 s = p / size;
    vec3 q = p + size * (stir(s * 0.21 + seed) * 0.95 + stir(s * 0.62 + seed * 1.7) * 0.42);
    vec4 big = noise(s * 0.33 + seed), mid = noise(s * 0.85 + seed * 2.3);
    vec3 e = (q - center) / radii;
    float r = length(e);
    float facing = dot(normalize(p - center), normalize(open));
    // Lumps of the wall lean inward; between them the light has worn deep bays.
    float d = r - 1.0 + (big.r - 0.45) * 0.42 + (mid.r - 0.45) * 0.24 + (mid.a - 0.6) * 0.10;
    // On the open side the gas has burst out and no wall is left.
    float gone = smoothstep(-0.30, 0.45, facing + 0.9 * (big.b - 0.5) + 0.5 * (mid.b - 0.5));
    float thick = 0.10 + 0.9 * max(big.b - 0.38, 0.0);
    float dust = smoothstep(0.0, 0.11, d) * smoothstep(thick + 0.42, thick, d + 0.25 * (mid.r - 0.4)) * (1.0 - gone);
    dust *= 0.30 + 0.70 * smoothstep(0.34, 0.62, mid.b * 0.55 + big.r * 0.55);
    float wall = bump(d + 0.05, 0.10) * (1.0 - 0.8 * gone);
    // The gas is not a fog. It hangs in threads and torn sheets, and thin dark dust drifts before it.
    float threads = strands(s * 0.85 + seed);
    wall *= mix(1.0, threads, 0.85);
    float shade = smoothstep(0.66, 0.92, noise(TURN_C * (s * 0.95 + stir(s * 0.7) * 0.3) + seed).a) * smoothstep(-0.55, -0.15, d) * smoothstep(0.10, -0.05, d);
    dust = max(dust, 0.30 * shade * (1.0 - 0.7 * gone));
    float mist = mix(1.0, threads * threads * 0.55, 0.92) * smoothstep(0.42, -0.30, d) * (0.25 + 0.75 * smoothstep(0.38, 0.72, mid.b * 0.5 + big.a * 0.45)) * (1.0 - 0.5 * gone);
    return vec4(dust, wall, mist, d);
  }`;

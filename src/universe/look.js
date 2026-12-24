// How a galaxy looks from far away: one small recipe in GLSL, from which every galaxy in the
// field is drawn, and also our own and the famous ones once they are too small for their full
// picture. Sizes, tilts and colors come from the catalogs; arms and dust are filled in.

/**
 * `galaxyLook(p, n, thin, red, luck, px)`: its light, where the middle of a bright one is about 1.
 * p: place on the sky from its center, in radii. n: the axis of its disk, turned to the camera.
 * thin: thickness of the disk, as a share of its radius. red: 0 a young spiral to 1 an old round galaxy.
 * luck: 0 to 1, for the turn and number of its arms, or -1 for one that is no disk and has none. px: how many pixels its radius covers.
 */
export const GALAXY_LOOK = `
  const vec3 OLD_LIGHT = vec3(1.0, 0.76, 0.50), YOUNG_LIGHT = vec3(0.56, 0.74, 1.0);
  vec3 galaxyLook(vec2 p, vec3 n, float thin, float red, float luck, float px) {
    float shapeless = step(luck, -0.5);
    float open = mix(abs(n.z), 1.0, shapeless), aside = length(n.xy) * (1.0 - shapeless);
    vec2 across = aside > 1e-3 ? n.xy / aside : vec2(0.0, 1.0); // the short side of the disk
    vec2 q = vec2(dot(p, vec2(across.y, -across.x)), dot(p, across));
    float round_ = smoothstep(0.62, 0.74, red); // no disk at all
    float old = smoothstep(0.1, 0.62, red);
    float sharp = smoothstep(3.0, 12.0, px);

    // An old round galaxy: a bright heart in a wide glow.
    float flat_ = mix(1.0, 0.62 + 0.38 * luck, aside);
    float e = length(vec2(q.x, q.y / flat_));
    float ball = 0.055 / (0.045 + e * e) * exp(-2.6 * e) * 0.9;
    if (round_ > 0.99) return OLD_LIGHT * ball * vec3(1.0, 0.98, 1.0) * smoothstep(1.25, 0.8, e);

    // A disk. Seen from the side it is a thin line, and brighter, because more stars are in line.
    float width = sqrt(open * open + thin * thin * aside);
    vec2 d = vec2(q.x, q.y / width);
    float r = length(d);
    float angle = atan(d.y, d.x * (n.z > 0.0 ? 1.0 : -1.0));
    float arms = luck > 0.55 ? 2.0 : luck > 0.25 ? 3.0 : 4.0;
    float wound = log(r + 0.03) * (2.6 + 3.4 * fract(luck * 7.0)) + luck * 40.0;
    float arm = pow(0.5 + 0.5 * cos(arms * (angle - wound / arms * 2.0)), 2.2);
    float patchy = 0.72 + 0.28 * sin(angle * 5.0 + r * 21.0 + luck * 90.0) * sin(r * 34.0 - angle * 3.0 + luck * 50.0);
    float strength = sharp * smoothstep(0.10, 0.30, r) * smoothstep(0.12, 0.45, open) * (1.0 - 0.7 * old) * (1.0 - shapeless);
    float disk = exp(-3.4 * r) * smoothstep(1.15, 0.7, r) * mix(1.0, 0.42 + 1.75 * arm * mix(1.0, patchy, smoothstep(10.0, 30.0, px)), strength) * min(0.62 / width, 2.2);
    vec3 light = disk * mix(YOUNG_LIGHT, OLD_LIGHT, clamp(old * 0.8 + 0.55 * exp(-6.0 * r) - 0.12 * arm * strength, 0.0, 1.0)) * 0.85;
    // Its bulge of old stars, larger in redder ones.
    float size = mix(0.045, 0.13, old), b = length(vec2(q.x, q.y / mix(1.0, 0.7, aside)));
    light += OLD_LIGHT * (0.45 + 0.55 * old) * size * size / (size * size + b * b) * exp(-3.0 * b);
    // Dust along the middle of those we see from the side, in front of the bulge.
    float lane = exp(-pow((q.y * sign(n.z + 1e-4) + open * 0.10) / (0.035 + 0.05 * open), 2.0)) * smoothstep(0.42, 0.16, open) * smoothstep(0.85, 0.5, abs(q.x)) * sharp;
    light *= 1.0 - vec3(0.55, 0.70, 0.82) * lane;
    return mix(light, OLD_LIGHT * ball * smoothstep(1.25, 0.8, e), round_);
  }`;

/** The light of the whole picture above, as if it were one soft spot: how wide the spot is, in radii. */
export const SPOT = 0.26;

// Comet-shaped knots around a dying star: dense beads of gas, each with a tail that points
// straight away from the star. The Helix has some 40,000 and the Ring 20,000. GLSL, used by
// both; how many there are and how large they are follows Hubble, where each one is is Modeled.

/**
 * `knots(p, many, first, spread)` gives (bright front, tail, dark body), each 0 to 1. `p` is measured
 * from the star, `many` is how many fit along one radius of a sphere around it, and their
 * heads lie `first` to `first + spread` from the star.
 */
export const KNOTS = `
  vec3 knots(vec3 p, float many, float first, float spread) {
    float r = length(p);
    vec3 s = p / r * many, cell = floor(s);
    vec3 h = fract(sin(vec3(dot(cell, vec3(127.1, 311.7, 74.7)), dot(cell, vec3(269.5, 183.3, 246.1)), dot(cell, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
    vec3 c = cell + 0.3 + 0.4 * h;
    float high = length(c);
    if (abs(high - many) > 0.22) return vec3(0.0);
    vec3 more = fract(h.zxy * vec3(17.31, 31.17, 23.73));
    float size = mix(0.045, 0.11, more.y * more.y); // radius of the head, in cells
    float off = length(s - c / high * many) / size;
    float behind = (r - first - spread * more.x) * many / (size * r); // both in radii of the head
    if (behind < -1.5 || off > 4.0) return vec3(0.0);
    float body = smoothstep(1.1, 0.5, length(vec2(off, behind)));
    float front = smoothstep(1.35, 0.8, length(vec2(off, behind + 0.35))) * smoothstep(0.4, -0.6, behind) * (1.0 - 0.6 * body); // a crescent
    float wide = 0.80 + (0.012 + 0.030 * h.y) * max(behind, 0.0);
    // The tail is a shadow with lit edges, and fades with distance.
    float edge = off / wide;
    float tail = smoothstep(1.25, 0.8, edge) * (0.35 + 0.65 * smoothstep(0.2, 0.9, edge)) * smoothstep(-0.2, 0.8, behind) * exp(-max(behind, 0.0) / (10.0 + 26.0 * more.z)) / wide;
    return vec3(front, tail, body);
  }`;

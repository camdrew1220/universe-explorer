// The colors of the oldest light, the same wherever it is drawn, so that it is known again.

/** `embers(heat)`: from 0, almost out, through red and amber to 1, the pale gold inside the wall. */
export const EMBERS = `
  vec3 embers(float heat) {
    vec3 c = mix(vec3(0.050, 0.006, 0.010), vec3(0.36, 0.044, 0.034), smoothstep(0.0, 0.32, heat));
    c = mix(c, vec3(1.02, 0.27, 0.070), smoothstep(0.26, 0.58, heat));
    c = mix(c, vec3(1.40, 0.68, 0.24), smoothstep(0.52, 0.80, heat));
    return mix(c, vec3(1.42, 1.03, 0.62), smoothstep(0.76, 1.05, heat));
  }`;

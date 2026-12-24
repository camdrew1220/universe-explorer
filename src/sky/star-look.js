// How a star looks at a distance, shared by every star the app draws: catalog stars,
// modeled ones, and suns before they grow into disks (src/galaxy/stars/).

import * as THREE from 'three';

/** Light-years at which a star's magnitude is its absolute one: 10 parsecs. */
export const ABSOLUTE_LY = 32.6156;

/**
 * For the vertex shader. `showStar(viewPosition, magnitude, tint)` sets the place, size and
 * color. Stars have no depth: they are all behind everything with a surface.
 */
export const STAR_VERTEX = `
  uniform float pixelRatio;
  uniform float gathered; // magnitudes by which a telescope makes stars brighter
  varying vec3 vColor;
  varying float vSharpness;
  varying float vHalo; // brighter stars get a faint wide glow, which shows their color
  float magnitudeAt(float absolute, float lightYears) {
    return absolute + 2.171472 * log(max(lightYears, 1e-9) / ${ABSOLUTE_LY.toFixed(4)}) - gathered;
  }
  // Brightness of the middle of a star. Only a star close enough to be a sun passes 14.
  float starLight(float magnitude) {
    // The real range from Sirius to the faintest star here is over
    // a million to 1. The power squeezes it into what a screen can show.
    float light = min(pow(10.0, -0.4 * 0.68 * magnitude) * 4.6, 14.0);
    light *= smoothstep(15.0, 12.0, magnitude); // or crowds of stars too faint to see would add up to a glow
    return mix(light, 60.0 * pow(10.0, -0.02 * (magnitude + 26.74)), smoothstep(8.0, 16.7, -magnitude));
  }
  void showStar(vec3 seen, float magnitude, vec3 tint) {
    gl_Position = projectionMatrix * vec4(normalize(seen) * 40.0, 1.0);
    float bright = smoothstep(3.0, -1.5, magnitude);
    float sigma = pixelRatio * mix(0.6, 1.05, bright);
    vHalo = 0.05 * bright;
    gl_PointSize = ceil(sigma * mix(7.0, 20.0, bright));
    vSharpness = gl_PointSize * gl_PointSize / (2.0 * sigma * sigma);
    vColor = tint * starLight(magnitude);
  }`;

const FRAGMENT = `
  uniform float brightness;
  varying vec3 vColor;
  varying float vSharpness;
  varying float vHalo;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = dot(p, p) * vSharpness;
    float glow = exp(-d) + vHalo * exp(-d * 0.07) * smoothstep(0.25, 0.1, dot(p, p));
    gl_FragColor = vec4(vColor * glow * brightness, 1.0);
  }`;

/** A material for star points in the 'sky' layer. `vertexShader` goes after STAR_VERTEX. */
export const createStarMaterial = (vertexShader, uniforms = {}) => new THREE.ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  transparent: true,
  blending: THREE.AdditiveBlending,
  uniforms: { pixelRatio: { value: 1 }, brightness: { value: 1 }, gathered: { value: 0 }, ...uniforms },
  vertexShader: STAR_VERTEX + vertexShader,
  fragmentShader: FRAGMENT,
});

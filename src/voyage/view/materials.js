// Materials and small shaders that many things share. Light is linear HDR, as in the rest of the app.

import * as THREE from 'three';

export const color = (rgb, k = 1) => new THREE.Color(rgb[0] * k, rgb[1] * k, rgb[2] * k);

// My ship's own lamp sits inside its hull. Without this it would blind the leaves right beside it.
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getPointLightInfo( pointLight, geometryPosition, directLight );',
  `getPointLightInfo( pointLight, geometryPosition, directLight );
   directLight.color *= smoothstep( 2.0, 9.0, distance( pointLight.position, geometryPosition ) );`,
);

/** Wood, stone and ice: lit by the scene, with a faint rim of its own so that shapes show in the dark. */
export function solid({ tint, rough = 0.8, rim = [0, 0, 0], side = THREE.FrontSide, flat = false, metal = 0 }) {
  const material = new THREE.MeshStandardMaterial({ color: color(tint), roughness: rough, metalness: metal, side, flatShading: flat });
  const uniforms = { uRim: { value: color(rim) }, uLift: { value: new THREE.Color(0, 0, 0) } };
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRim, uLift;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = 1.0 - abs(dot(normalize(vViewPosition), normal));
        totalEmissiveRadiance += uRim * edge * edge * edge + uLift;`)
      .replace('#include <lights_fragment_begin>', LIGHTS);
  };
  return material;
}

/** Soft round lights that add up. Give each point a size in meters and a color. */
export function glowPoints({ count, soft = 1, sizeMin = 1.3, depthTest = true }) {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const tint = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const size = new THREE.BufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('tint', tint);
  geometry.setAttribute('size', size);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending,
    uniforms: { uPixels: SHARED.uPixels, uSoft: { value: soft }, uLeast: { value: sizeMin }, uFade: { value: 1 } },
    vertexShader: `
      attribute vec3 tint; attribute float size;
      uniform float uPixels, uLeast;
      varying vec3 vTint;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * at;
        float wanted = size * uPixels / max(0.1, -at.z);
        float shown = clamp(wanted, uLeast, 220.0);
        // Smaller than a point can be: fainter instead, so nothing twinkles as it moves.
        vTint = tint * min(1.0, wanted * wanted / (shown * shown));
        gl_PointSize = size > 0.0 ? shown : 0.0;
        if (size <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `
      uniform float uSoft, uFade;
      varying vec3 vTint;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 9.0) + 0.16 * uSoft * (1.0 - d) * (1.0 - d);
        gl_FragColor = vec4(vTint * core * uFade, 1.0);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return {
    points, material,
    set(i, x, y, z, r, g, b, s) {
      position.setXYZ(i, x, y, z);
      tint.setXYZ(i, r, g, b);
      size.setX(i, s);
    },
    hide(i) { size.setX(i, 0); },
    done() { position.needsUpdate = tint.needsUpdate = size.needsUpdate = true; },
  };
}

/** Set each frame by the view: pixels for one meter at a distance of one meter, and seconds. `uNoise` is made once (places/grain.js). */
export const SHARED = { uPixels: { value: 800 }, uTime: { value: 0 }, uNoise: { value: null } };

/** The light of a color, in the air and on things: gold would turn to lime there, so it is pulled toward amber. */
export const lightOf = ([r, g, b]) => (r > g && g > b ? [r, g * 0.78, b * 0.8] : [r, g, b]);

/** A soft disc of light that always faces the camera. */
export function glowSprite(rgb, size, { depthTest = true, ring = 0, thin = 0.12 } = {}) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: color(rgb) }, uSize: { value: size }, uPower: { value: 1 }, uRing: { value: ring }, uThin: { value: thin } },
    vertexShader: `
      uniform float uSize;
      varying vec2 vAt; varying float vApart;
      void main() {
        vAt = position.xy * 2.0;
        vec4 center = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vApart = 0.25 + 0.75 * smoothstep(0.3, 1.5, length(center.xyz) / uSize); // from inside, it would only gray the whole view
        gl_Position = projectionMatrix * (center + vec4(position.xy * uSize * 2.0, 0.0, 0.0));
        // Judged as if it were nearer, or the ground it stands on would cut it off in a straight line.
        vec4 nearer = projectionMatrix * vec4(center.xy, center.z + min(uSize * 0.6, -center.z * 0.6), 1.0);
        if (center.z < 0.0) gl_Position.z = nearer.z / nearer.w * gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uPower, uRing, uThin;
      varying vec2 vAt; varying float vApart;
      void main() {
        float d = length(vAt);
        float k = max(0.0, 1.0 - d);
        float glow = k * k * (0.35 + 0.65 * k * k * k);
        glow = mix(glow, smoothstep(uThin, 0.0, abs(d - 0.86)) * 0.6, uRing);
        gl_FragColor = vec4(uColor * glow * uPower * vApart, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(PLANE, material);
  mesh.frustumCulled = false;
  return mesh;
}
const PLANE = new THREE.PlaneGeometry(1, 1);

/** Flowers that open and close, many at a time. Instance colors carry their light. */
export function petalMaterial() {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: SHARED.uTime },
    vertexShader: `
      attribute float petal, spin;
      attribute vec4 bloom; // rgb of its light, and how far it is open
      varying float vPetal, vOpen, vAcross;
      varying vec3 vLight, vNormalAt, vViewAt;
      void main() {
        vAcross = position.y; vPetal = petal; vLight = bloom.rgb; vOpen = bloom.a;
        // Fold each petal up around the heart as it closes, more toward the tip.
        float fold = mix(1.45, 0.28, bloom.a) + petal * mix(0.35, -0.25, bloom.a);
        vec3 p = vec3(cos(fold) * position.x, position.y * mix(0.8, 1.0, bloom.a), sin(fold) * position.x + position.z * bloom.a);
        vec3 n = vec3(-sin(fold), 0.0, cos(fold));
        float c = cos(spin), s = sin(spin);
        p.xy = mat2(c, s, -s, c) * p.xy;
        n.xy = mat2(c, s, -s, c) * n.xy;
        #ifdef USE_INSTANCING
          vec4 at = modelViewMatrix * instanceMatrix * vec4(p, 1.0);
          n = mat3(modelViewMatrix) * mat3(instanceMatrix) * n;
        #else
          vec4 at = modelViewMatrix * vec4(p, 1.0);
          n = mat3(modelViewMatrix) * n;
        #endif
        vNormalAt = normalize(n); vViewAt = -at.xyz;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `
      varying float vPetal, vOpen, vAcross;
      varying vec3 vLight, vNormalAt, vViewAt;
      void main() {
        float heart = exp(-vPetal * vPetal * 14.0);
        float vein = 0.8 + 0.2 * cos(vPetal * 24.0);
        float edge = 1.0 - abs(dot(normalize(vNormalAt), normalize(vViewAt)));
        vec3 c = vLight * (0.34 + 0.5 * vPetal * vein + 0.7 * edge * edge) + vLight * heart * 2.6;
        // From near by it is a flower and no longer a lamp: fine veins, folds in shade, light only where it is thin.
        float near = smoothstep(150.0, 25.0, length(vViewAt));
        float ribs = 0.5 + 0.5 * cos(vAcross * 90.0 / (0.35 + vPetal)), fold = 0.5 + 0.5 * cos(vAcross * 14.0);
        c *= mix(1.0, (0.1 + 0.34 * vPetal * vPetal + 0.2 * edge) * (0.55 + 0.45 * ribs) * (0.6 + 0.4 * fold) + 0.3 * heart, near);
        c += vec3(0.012, 0.014, 0.02);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  material.userData.far = () => farMaterial(material.vertexShader.replace('gl_Position =', 'vFar = length(at.xyz); gl_Position ='), material.uniforms);
  return material;
}

/** Smooth repeating noise for shaders. */
export const NOISE = `
  float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float layers(vec3 p) { return noise(p) * 0.5 + noise(p * 2.03 + 7.1) * 0.26 + noise(p * 4.1 + 3.3) * 0.15 + noise(p * 8.3) * 0.09; }`;

/** A tall thin ray of light through a spot, seen from far off. It always stands upright and faces the camera. */
export function glowRay(rgb, height, width) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: color(rgb) }, uPower: { value: 0 }, uSize: { value: new THREE.Vector2(width, height) } },
    vertexShader: `
      uniform vec2 uSize; varying vec2 vAt;
      void main() {
        vAt = position.xy * 2.0;
        vec4 center = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 away = center.xyz - cameraPosition;
        vec3 across = normalize(cross(away, vec3(0.0, 1.0, 0.0)));
        // Never thinner than a line on the screen.
        float wide = max(uSize.x, length(away) * 0.008);
        gl_Position = projectionMatrix * viewMatrix * vec4(center.xyz + across * position.x * wide + vec3(0.0, position.y * uSize.y, 0.0), 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uPower; varying vec2 vAt;
      void main() {
        float up = max(0.0, 1.0 - abs(vAt.y));
        float k = exp(-vAt.x * vAt.x * 7.0) * max(0.0, 1.0 - abs(vAt.x)) * up * up;
        gl_FragColor = vec4(uColor * k * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * How far away something is, for a shape that is made on the graphics card: the storm's clouds end where it stands.
 * Put it into the `userData.far` of its material. @param vertexShader sets `vFar`, the distance to the eye in meters
 */
export function farMaterial(vertexShader, uniforms) {
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms, vertexShader: `varying float vFar;\n${vertexShader}`, fragmentShader: 'varying float vFar; void main() { gl_FragColor = vec4(vFar); }',
  });
  material.allowOverride = false;
  return material;
}

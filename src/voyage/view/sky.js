// The sky: few stars, none toward the dark, a breath of dust, and the gleam that is always farther off.

import * as THREE from 'three';
import { BLOSSOMS } from '../story.js';
import { createRandom } from '../rules/math.js';
import { glowPoints, NOISE, SHARED } from './materials.js';

const FAR = 20000;

/**
 * The sky is painted once onto the six sides of a cube, so it can be as rich as it likes. The four
 * channels are the river of old dust, the thin threads in it, glowing gas and dark lanes; each place
 * gives them its own colors.
 */
const PAINT = `${NOISE}
  varying vec3 vAt;
  float deep(vec3 p) { float s = 0.0, k = 0.5; for (int i = 0; i < 7; i++) { s += k * noise(p); p = p * 2.03 + vec3(7.1, 3.3, 5.7); k *= 0.5; } return s; }
  float threads(vec3 p) { float s = 0.0, k = 0.5; for (int i = 0; i < 6; i++) { s += k * (1.0 - abs(2.0 * noise(p) - 1.0)); p = p * 2.07 + vec3(2.7, 9.1, 4.3); k *= 0.5; } return s; }
  void main() {
    vec3 d = normalize(vAt);
    vec3 bend = vec3(deep(d * 1.7 + 11.0), deep(d * 1.7 + 23.0), deep(d * 1.7 + 37.0)) - 0.5;
    vec3 q = d + bend * 0.9;
    // A river of dust across the sky, bent and torn, that thins out toward the dark.
    vec3 across = normalize(vec3(-0.34, 0.9, 0.28));
    float off = dot(q, across) + 0.09;
    float river = exp(-off * off * 11.0);
    float body = deep(q * 2.6 + 3.0);
    float cloud = smoothstep(0.34, 0.78, body * 0.62 + 0.42 * river);
    float fine = threads(q * 4.2 + bend * 2.0);
    float thread = pow(smoothstep(0.52, 0.95, fine), 2.0) * smoothstep(0.1, 0.7, cloud);
    float gas = smoothstep(0.5, 0.82, deep(q * 1.9 + 41.0) + 0.22 * river) * (0.45 + 0.9 * deep(q * 7.0 + 5.0));
    float lane = smoothstep(0.5, 0.72, threads(q * 2.2 + 17.0) * 0.7 + 0.25 * river) * smoothstep(0.0, 0.5, river);
    gl_FragColor = vec4(cloud * (0.55 + 0.75 * deep(q * 9.0)), thread, gas, lane);
  }`;

/** @param bent how something heavy bends the sky, as in two/view/lens.js: `{ uniforms, head, came }` */
/** Where the stars of those who finished the game stand, as a share of the way to the sky, in the dark: [across, up]. The first one is the brightest. */
const KEPT = [[0.16, 0.2], [-0.2, 0.1], [0.3, -0.05], [-0.07, 0.32], [-0.34, 0.24], [0.06, -0.16], [0.4, 0.26], [-0.27, -0.14], [0.24, 0.4], [-0.45, 0.04]];

/** @param kept how many orange stars stand where there are no others */
export function createSky(bent = { uniforms: {}, head: '', came: 'd' }, kept = 0) {
  const group = new THREE.Group();
  const painted = new THREE.WebGLCubeRenderTarget(16, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(FAR, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: {
      uSky: { value: painted.texture }, uTint: { value: new THREE.Color(0.02, 0.01, 0.012) }, uGas: { value: new THREE.Color(0.02, 0.01, 0.012) },
      uWarm: { value: new THREE.Color(0.05, 0.015, 0.008) }, uDim: { value: 1 }, uSide: { value: 1 }, ...bent.uniforms,
    },
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); }',
    fragmentShader: `
      varying vec3 vAt; uniform samplerCube uSky; uniform vec3 uTint, uGas, uWarm; uniform float uDim, uSide;${bent.head}
      void main() {
        vec3 d = normalize(vAt);
        d = ${bent.came};
        float away = smoothstep(0.72, -0.55, d.z * uSide); // nothing at all toward the dark
        vec4 sky = textureCube(uSky, vec3(-d.x, d.y, d.z));
        vec3 c = uTint * (0.12 + 1.5 * sky.r + 2.2 * sky.g) + uGas * (1.5 * sky.b + 1.6 * sky.g * sky.b);
        c *= away * (1.0 - 0.8 * sky.a);
        // The star's own light on the dust around it.
        float near = max(0.0, dot(d, normalize(vec3(0.0, 0.07, -1.0))));
        c += max(0.0, uSide) * uWarm * (pow(near, 5.0) * (0.25 + 1.5 * sky.r + 1.8 * sky.g) * (1.0 - 0.65 * sky.a) + 0.9 * pow(near, 40.0));
        gl_FragColor = vec4(c * uDim, 1.0);
      }`,
  }));
  dome.frustumCulled = false;
  dome.renderOrder = -10;

  const random = createRandom(4);
  const COUNT = 2600;
  const stars = glowPoints({ count: COUNT, sizeMin: 1.6 });
  stars.points.renderOrder = -9;
  const tints = [[1, 0.9, 0.75], [0.7, 0.82, 1], BLOSSOMS.ring, BLOSSOMS.storm, BLOSSOMS.husk, BLOSSOMS.moon, BLOSSOMS.sheltered];
  for (let i = 0; i < COUNT; i++) {
    const z = random() * 2 - 1;
    const a = random() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    // The dark has been spreading: ever fewer stars toward it.
    if (z > -0.1 && random() < (z + 0.1) * 1.9) { stars.hide(i); continue; }
    const tint = tints[Math.floor(random() ** 2.4 * tints.length)];
    const k = 0.18 + 1.5 * random() ** 7;
    stars.set(i, Math.cos(a) * r * FAR * 0.9, Math.sin(a) * r * FAR * 0.9, z * FAR * 0.9, tint[0] * k, tint[1] * k, tint[2] * k, 26 + 70 * random() ** 5);
  }
  stars.done();
  const mine = glowPoints({ count: Math.max(1, kept), sizeMin: 2.4 });
  mine.points.renderOrder = -9;
  mine.points.visible = false;
  for (let i = 0; i < kept; i++) {
    const [x, y] = KEPT[i] ?? [(random() - 0.5) * 1.1, (random() - 0.4) * 0.9];
    const far = Math.hypot(x, y, 1) / (FAR * 0.9);
    const k = i ? 1.5 : 2.4;
    mine.set(i, x / far, y / far, 1 / far, BLOSSOMS.mine[0] * k, BLOSSOMS.mine[1] * k, BLOSSOMS.mine[2] * k, i ? 130 : 170);
  }
  mine.done();

  // The gleam: a small cross of light, hidden only by what is close.
  const gleam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uPower: { value: 0 }, uTime: SHARED.uTime, uColor: { value: new THREE.Color(1, 0.86, 0.6) } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 2.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); gl_Position = projectionMatrix * (c + vec4(position.xy * 17.0, 0.0, 0.0)); }',
    fragmentShader: `
      varying vec2 vAt; uniform float uPower, uTime; uniform vec3 uColor;
      void main() {
        float d = length(vAt); if (d > 1.0) discard;
        float twinkle = 0.82 + 0.18 * sin(uTime * 2.3) * sin(uTime * 1.7 + 1.0);
        float core = exp(-d * d * 900.0) * 7.0 + exp(-d * 22.0) * 0.8;
        float rays = exp(-abs(vAt.x) * 90.0) * exp(-abs(vAt.y) * 5.5) + exp(-abs(vAt.y) * 90.0) * exp(-abs(vAt.x) * 5.5);
        gl_FragColor = vec4(uColor * (core + rays * 0.85) * (1.0 - d) * uPower * twinkle, 1.0);
      }`,
  }));
  gleam.frustumCulled = false;
  gleam.renderOrder = 8;

  const galaxy = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, // worlds in front hide it
    blending: THREE.AdditiveBlending,
    uniforms: { uDawn: { value: 0 }, uStrong: { value: 1 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${NOISE}
      varying vec2 vAt; uniform float uDawn, uStrong;
      void main() {
        float d = length(vAt); if (d > 1.0) discard;
        float a = atan(vAt.y, vAt.x);
        float arms = 0.5 + 0.5 * cos(2.0 * a + 9.0 * log(d + 0.05));
        float dust = layers(vec3(vAt * 9.0, 3.0));
        float disk = exp(-d * 4.2) * (0.35 + 1.3 * arms * arms * dust) * (1.0 - d);
        vec3 c = mix(vec3(0.42, 0.62, 1.0), vec3(1.0, 0.7, 0.36), exp(-d * d * 14.0)) * disk * 1.5 + vec3(1.0, 0.78, 0.48) * exp(-d * d * 260.0) * 2.6;
        c += vec3(1.0, 0.7, 0.85) * smoothstep(0.86, 0.97, noise(vec3(vAt * 60.0, 1.0))) * disk * 3.0;
        // As for eyes in the night: the bright middle first, then ever fainter parts, gray before they have color.
        float light = max(c.r, max(c.g, c.b));
        float seen = uDawn * light / (light + 0.6 * (1.0 - uDawn) * (1.0 - uDawn) + 1e-4);
        c = mix(vec3(light) * vec3(0.8, 0.88, 1.0), c, smoothstep(0.2, 0.9, uDawn)) * seen;
        gl_FragColor = vec4(c * uStrong, 1.0);
      }`,
  }));
  galaxy.scale.setScalar(5200);
  galaxy.frustumCulled = false;
  group.add(dome, stars.points, mine.points, galaxy);

  return {
    group,
    gleam,
    /** Paint the dust, once. @param size pixels along one side of the cube */
    paint(renderer, size) {
      painted.setSize(size, size);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.ShaderMaterial({
        side: THREE.BackSide, blending: THREE.NoBlending, vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PAINT,
      }));
      new THREE.CubeCamera(1, 10, painted).update(renderer, new THREE.Scene().add(ball));
      ball.geometry.dispose();
      ball.material.dispose();
    },
    dome: dome.material.uniforms,
    /** @param dim 0 to 1 @param galaxy in Chapter 2: `{ share, size, power, way }` of the far galaxy, or null; the stars are drawn elsewhere then @param dark 1 when no star is toward +Z, -1 when that is so toward -Z */
    update({ camera, dim, state, galaxy: other, dark = 1 }) {
      group.position.copy(camera.position);
      dome.material.uniforms.uDim.value = dim;
      dome.material.uniforms.uSide.value = dark;
      stars.material.uniforms.uFade.value = dim;
      stars.points.visible = dim > 0.01 && other === undefined;
      // They stand in the dark, wherever that is, and fade while it changes sides.
      mine.points.visible = kept > 0 && Math.abs(dark) > 0.05;
      mine.points.rotation.y = dark < 0 ? Math.PI : 0;
      mine.material.uniforms.uFade.value = Math.abs(dark) * (0.55 + 0.45 * Math.min(1, dim * 1.6));
      stars.points.rotation.y = dark < 0 ? Math.PI : 0; // Chapter 3 sails the other way
      galaxy.scale.setScalar(5200 * (other?.size ?? 1));
      galaxy.material.uniforms.uStrong.value = other?.power ?? 1;
      const dawn = other === undefined ? state.dawn : other?.share ?? 0;
      const far = other?.way ?? state.far;
      galaxy.visible = dawn > 0;
      if (galaxy.visible) {
        galaxy.position.set(far.x, far.y, far.z).multiplyScalar(FAR * 0.8);
        galaxy.lookAt(group.position);
        galaxy.rotateX(1.02);
        galaxy.rotateY(0.35);
      }
      galaxy.material.uniforms.uDawn.value = dawn;
      const { direction, strength } = state.gleam;
      gleam.position.set(direction.x, direction.y, direction.z).multiplyScalar(120).add(camera.position);
      gleam.visible = strength > 0.01;
      gleam.material.uniforms.uPower.value = strength;
    },
  };
}

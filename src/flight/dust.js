// Drifting dust: a visual effect that shows motion. Space has nothing like it,
// and the info screen says so. Specks live in a box around the ship that wraps
// around, and drift past at a gentle speed set by the logarithm of the real one.

import * as THREE from 'three';

const COUNT = 520;
const BOX_M = 170;
const TOP_DRIFT_M_S = 330; // what "as fast as it gets" looks like, not a real speed
const STREAK_SECONDS = 0.035; // a speck smears over this much of its path

const SHADER = {
  vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    attribute float end;
    attribute float seed;
    uniform vec3 uOffset;
    uniform vec3 uStreak;
    uniform vec3 uCamera;
    uniform vec3 uAhead;
    uniform vec2 uHull;
    varying float vGlow;
    void main() {
      const float BOX = ${BOX_M.toFixed(1)};
      vec3 p = (fract(position + uOffset / BOX) - 0.5) * BOX;
      // Fade at the edge of the box, close to the camera and inside the ship.
      float edge = 1.0 - smoothstep(0.32 * BOX, 0.5 * BOX, length(p));
      float near = smoothstep(3.0, 14.0, distance(p, uCamera));
      float along = dot(p, uAhead);
      float across = length(p - uAhead * along);
      float outside = smoothstep(1.0, 1.35, length(vec2(across / uHull.x, along / uHull.y)));
      vGlow = edge * near * outside * (0.35 + 0.65 * seed) * (1.0 - 0.85 * end);
      vec4 mvPosition = modelViewMatrix * vec4(p + uStreak * end, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform vec3 uColor;
    varying float vGlow;
    void main() {
      #include <logdepthbuf_fragment>
      gl_FragColor = vec4(uColor * vGlow, 1.0);
    }`,
};

/** How fast the dust seems to pass, in meters per second. */
export const dustDrift = (effort) => TOP_DRIFT_M_S * effort ** 1.8;

export function createDust() {
  const position = [];
  const end = [];
  const seed = [];
  let state = 20261222; // a fixed seed, so every visit and test looks the same
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  for (let i = 0; i < COUNT; i++) {
    const p = [random(), random(), random()];
    const brightness = random() ** 2;
    for (const tip of [0, 1]) {
      position.push(...p);
      end.push(tip);
      seed.push(brightness);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
  const uniforms = {
    uOffset: { value: new THREE.Vector3() }, uStreak: { value: new THREE.Vector3() }, uCamera: { value: new THREE.Vector3() },
    uAhead: { value: new THREE.Vector3(0, 0, -1) }, uHull: { value: new THREE.Vector2(1, 1) }, uColor: { value: new THREE.Color() },
  };
  const material = new THREE.ShaderMaterial({
    ...SHADER, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.scale.setScalar(0.001); // modeled in meters
  lines.renderOrder = 5;
  const object = new THREE.Group(); // stays level with the ecliptic, so turning the ship swings past it
  object.name = 'dust';
  object.add(lines);
  let shown = 0;

  return {
    object,
    /**
     * @param heading unit vector the nose points along, @param along 1 when flying that way, -1 backward, between while turning
     * @param share how much of it to show, 0 to 1
     * @param cameraOffset from the ship in km, @param hull { radius, halfLength } in meters
     */
    update({ dt, effort, heading, along, share, cameraOffset, hull, sunlit, enabled }) {
      const wanted = enabled ? Math.min(1, effort * 6) * share : 0;
      shown += (wanted - shown) * (1 - Math.exp(-dt / 0.5));
      object.visible = shown > 0.004;
      if (!object.visible) return;
      const speed = dustDrift(effort) * -along; // specks move opposite to the ship
      const { uOffset, uStreak, uCamera, uAhead, uHull, uColor } = uniforms;
      uAhead.value.copy(heading);
      uOffset.value.addScaledVector(uAhead.value, speed * Math.min(dt, 0.1));
      for (const axis of ['x', 'y', 'z']) uOffset.value[axis] -= Math.floor(uOffset.value[axis] / BOX_M) * BOX_M;
      const streak = Math.max(0.05, Math.abs(speed) * STREAK_SECONDS);
      uStreak.value.copy(uAhead.value).multiplyScalar(-Math.sign(speed || -1) * streak);
      uCamera.value.copy(cameraOffset).multiplyScalar(1000);
      uHull.value.set(hull.radius, hull.halfLength);
      uColor.value.setRGB(0.62, 0.68, 0.78).multiplyScalar(shown * (0.3 + 0.7 * sunlit) * 0.45);
    },
  };
}

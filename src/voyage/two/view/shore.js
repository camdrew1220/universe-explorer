// The Dead Shore: burned-out stars, countless and dark, over a sea of dust. They are husks of ash with
// a last ember in their cracks, and many have broken open. All of it is lit only by the star that still
// burns, by those that I wake, and by me, so the shore lights up as I go on.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { lightOf, SHARED } from '../../view/materials.js';
import { GRAIN } from '../../view/places/grain.js';
import { createRandom, smooth } from '../../rules/math.js';
import { BEAMS, powerOf } from '../beams.js';
import { DEAD, GIANTS, PORT, SHORE, THINGS } from '../map.js';
import { WERE } from './colors.js';
import { flareAt } from '../sail.js';

export const SEA = -325; // meters: how high it stands
const REACH = 3500;
const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const WAKERS = THINGS.filter(({ kind }) => kind === 'dead');
/** How brightly one that I woke shines on the others: its flare, then as long as its beam stands, and a last glow. */
const wokenOf = (state, { id }) => {
  const { awake, since } = state.things[id];
  if (!awake) return 0;
  return Math.max(flareAt(since), 0.7 * Math.max(0, ...BEAMS.filter(({ lit }) => lit === id).map((beam) => powerOf(state, beam))), 0.16 * smooth(0, 3, since));
};
const uniforms = {
  uTime: SHARED.uTime, uNoise: SHARED.uNoise, uPort: { value: three(PORT.center) }, uPortRgb: { value: new THREE.Color(1, 0.62, 0.3) },
  uWoken: { value: WAKERS.map(({ position }) => new THREE.Vector4(position.x, position.y, position.z, 0)) },
  uWokenRgb: { value: WAKERS.map((one) => new THREE.Color(...lightOf(BLOSSOMS[WERE[Number(one.id.split('-')[1]) - 1][0]]))) },
  uShip: { value: new THREE.Vector4() },
};
const LIGHTS = `${GRAIN}
  uniform vec3 uPort, uPortRgb, uWokenRgb[${WAKERS.length}]; uniform vec4 uWoken[${WAKERS.length}], uShip; uniform float uTime;
  // The light that falls on a spot. wrap: how far it reaches around.
  vec3 lightAt(vec3 p, vec3 n, float wrap) {
    vec3 to = uPort - p; float far = length(to);
    vec3 sum = uPortRgb * max(0.0, (dot(n, to / far) + wrap) / (1.0 + wrap)) * 5.0 / (1.0 + far * far / 420000.0);
    for (int i = 0; i < ${WAKERS.length}; i++) {
      if (uWoken[i].w < 0.004) continue;
      to = uWoken[i].xyz - p; far = length(to);
      if (far < 1.0) continue;
      sum += uWokenRgb[i] * uWoken[i].w * max(0.0, (dot(n, to / far) + wrap) / (1.0 + wrap)) * 3.4 / (1.0 + far * far / 90000.0);
    }
    to = uShip.xyz - p; far = length(to);
    sum += vec3(1.0, 0.62, 0.3) * uShip.w * max(0.0, (dot(n, to / max(1.0, far)) + wrap) / (1.0 + wrap)) * 0.9 / (1.0 + far * far / 1600.0);
    return sum;
  }`;

const VARY = 'varying vec3 vWorld, vN, vOwn, vMiddle; varying float vWide, vLuck;';
const HOLE = 'vec3 holeOf(float luck) { return normalize(vec3(sin(luck * 40.0), cos(luck * 70.0), sin(luck * 90.0))); }';
const holeOf = (luck) => new THREE.Vector3(Math.sin(luck * 40), Math.cos(luck * 70), Math.sin(luck * 90)).normalize();
const HUSK = `${HOLE}
  // How deep the crust is torn at a spot d of a star of its own: 0 whole, 1 open.
  float tornAt(vec3 d, float luck, out vec4 broad) {
    broad = grain(TURN_A * d * 0.23 + luck * 3.1);
    vec4 fine = grain(TURN_B * d * 0.8 + luck * 5.3), chips = grain(TURN_A * d * 3.1);
    // Broken plates, not melted holes: each piece of the crust goes or stays as a whole.
    float plate = floor(fine.r * 7.0) / 7.0;
    return broad.r * 0.55 + plate * 0.28 + 0.07 * chips.r + 0.3 * dot(d, holeOf(luck)) + 0.05;
  }`;
/** Ash and slag. @param instanced the many that only stand there; some of them are broken */
const huskMaterial = (instanced) => new THREE.ShaderMaterial({
  side: instanced ? THREE.DoubleSide : THREE.FrontSide, uniforms: { ...uniforms, uLuck: { value: 0 }, uOwnWarm: { value: 0 } },
  vertexShader: `${GRAIN} ${VARY} uniform float uLuck;
    #ifdef USE_INSTANCING
      attribute float luck;
    #endif
    void main() {
      vec4 w = vec4(position, 1.0), m = vec4(0.0, 0.0, 0.0, 1.0); vec3 n = normal;
      vLuck = uLuck;
      #ifdef USE_INSTANCING
        w = instanceMatrix * w; m = instanceMatrix * m; n = mat3(instanceMatrix) * n; vLuck = luck;
      #endif
      w = modelMatrix * w; m = modelMatrix * m;
      vN = normalize(mat3(modelMatrix) * n); vMiddle = m.xyz; vWide = length(w.xyz - m.xyz); vOwn = normalize(position);
      // Plates of crust that have sunk and shifted.
      float plate = textureLod(uNoise, TURN_A * vOwn * 0.31 + vLuck * 3.1, 0.0).r, lump = textureLod(uNoise, TURN_B * vOwn * 0.8 + vLuck, 0.0).g;
      w.xyz += vN * vWide * (0.10 * (floor(plate * 9.0) / 9.0 - 0.45) + 0.05 * (lump - 0.5));
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `${LIGHTS} ${VARY} ${HUSK} uniform float uOwnWarm;
    void main() {
      vec3 d = normalize(vOwn); vec4 broad;
      float torn = tornAt(d, vLuck, broad), open = ${instanced ? 'step(0.42, vLuck) * smoothstep(0.52, 0.56, torn)' : '0.0'};
      if (open > 0.5) discard;
      vec3 eye = normalize(cameraPosition - vWorld);
      bool inside = ${instanced ? '!gl_FrontFacing' : 'false'};
      float big = clamp(vWide / 90.0, 1.0, 3.5); // a giant has more of everything, not everything larger
      vec4 mid = grain(TURN_B * d * 1.3 * sqrt(big) + vLuck), fine = grain(TURN_A * d * 4.1 * big), dust = grain(TURN_B * d * 11.0 * big);
      vec3 bump = (mid.rgb - 0.47) * 0.75 + (fine.rgb - 0.5) * 0.55 + (dust.rgb - 0.5) * 0.35;
      vec3 n = normalize(vN * (inside ? -1.0 : 1.0) + bump);
      float ash = smoothstep(0.3, 0.7, mid.b * 0.6 + fine.b * 0.4);
      vec3 c = mix(vec3(0.030, 0.028, 0.032), vec3(0.17, 0.15, 0.145), ash) * (0.55 + 0.7 * dust.r);
      vec3 light = lightAt(vWorld, n, 0.04);
      if (inside) light *= 0.35;
      c *= light + vec3(0.040, 0.044, 0.075);
      // Embers: thin cracks, and the heat that is left inside. They breathe very slowly, each at its own pace.
      float breath = 0.55 + 0.45 * sin(uTime * (0.25 + 0.2 * vLuck) + vLuck * 50.0 + broad.b * 6.0);
      float crack = pow(smoothstep(0.86, 1.0, mid.a), 2.0) + 0.5 * pow(smoothstep(0.90, 1.0, fine.a), 2.0);
      float still = smoothstep(0.45, 1.0, fract(vLuck * 7.7)); // some have gone cold for good
      c += vec3(0.95, 0.16, 0.035) * crack * (0.05 + 0.6 * still) * (0.3 + 0.7 * breath) * smoothstep(0.35, 0.7, broad.g + 0.1);
      float lip = ${instanced ? 'step(0.42, vLuck) * smoothstep(0.49, 0.535, torn)' : '0.0'};
      // Inside it is a hollow with ribs, darker toward the opening, where the last heat has gathered at the bottom.
      float bottom = smoothstep(0.35, -0.9, dot(d, holeOf(vLuck)));
      if (inside) c = c * (0.3 + 0.7 * bottom) + vec3(0.80, 0.115, 0.022) * bottom * bottom * (0.05 + 0.75 * still * breath) * (0.15 + 1.6 * mid.r * fine.r + 1.4 * pow(smoothstep(0.7, 1.0, mid.a), 2.0));
      else c += (light * vec3(0.10, 0.09, 0.085) + vec3(0.5, 0.09, 0.02) * still * breath) * lip * lip * (0.4 + fine.r);
      // A breath of dust around each, that shows only against its light.
      vec3 toPort = normalize(uPort - vWorld);
      float edge = pow(1.0 - abs(dot(vN, eye)), 4.0);
      c += uPortRgb * edge * max(0.0, dot(vN, toPort) + 0.25) * 0.75 / (1.0 + dot(uPort - vWorld, uPort - vWorld) / 700000.0);
      c += vec3(1.0, 0.5, 0.2) * uOwnWarm * (0.03 + 0.4 * edge + 1.6 * pow(smoothstep(0.66, 1.0, mid.a), 2.0) + 0.7 * pow(smoothstep(0.72, 1.0, fine.a), 2.0)); // it takes my light in through its cracks
      // Those that stand in the sea sink into its mist.
      float mist = smoothstep(${(SEA + 46).toFixed(1)}, ${(SEA + 2).toFixed(1)}, vWorld.y + 30.0 * (broad.r - 0.45));
      c = mix(c, (vec3(0.012, 0.013, 0.022) + 0.020 * lightAt(vWorld, vec3(0.0, 1.0, 0.0), 0.6)), mist);
      gl_FragColor = vec4(c, 1.0);
    }`,
});

/** One of those that can be given light. `warm`, 0 to 1: how much it glows by itself. */
export function createHusk(luck, radius) {
  const material = huskMaterial(false);
  material.uniforms.uLuck.value = luck;
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 26), material);
  mesh.scale.setScalar(radius);
  return { mesh, set warm(k) { material.uniforms.uOwnWarm.value = k; } };
}

/** The sea: dust that has settled for ages and still rolls, very slowly. It only shines where light meets it. */
function createSea() {
  const geometry = new THREE.PlaneGeometry(2, 2, 180, 180);
  geometry.rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) { // finer in the middle
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setXYZ(i, x * (0.45 + 0.55 * Math.abs(x)) * REACH, 0, z * (0.45 + 0.55 * Math.abs(z)) * REACH);
  }
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { ...uniforms, uShown: { value: 1 } }, depthWrite: false,
    vertexShader: `${GRAIN} varying vec3 vWorld; varying vec2 vFlat; uniform float uTime;
      float swell(vec2 p) { return 74.0 * (textureLod(uNoise, vec3(p * 0.00062, uTime * 0.0011), 0.0).r - 0.45) + 30.0 * (textureLod(uNoise, vec3(p.yx * 0.0019, 0.4 + uTime * 0.0016), 0.0).r - 0.45); }
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vFlat = position.xz; w.y += swell(w.xz); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${LIGHTS} varying vec3 vWorld; varying vec2 vFlat; uniform float uShown;
      // Long ripples, combed by a wind that blew from the last star.
      float high(vec2 p) {
        vec4 a = grain(vec3(p * vec2(0.0016, 0.0031), uTime * 0.0014)), b = grain(vec3(p.yx * vec2(0.0095, 0.0042) + a.rg * 0.16, 0.3 + uTime * 0.0022));
        return a.r * 60.0 + b.r * 17.0 + grain(vec3(p * vec2(0.012, 0.031) + a.gb * 0.3, 0.6)).b * 5.0;
      }
      void main() {
        vec3 to = cameraPosition - vWorld; float far = length(to); vec3 eye = to / far;
        float above = smoothstep(-12.0, 45.0, to.y);
        vec2 p = vWorld.xz; float e = 1.5 + far * 0.004;
        float h = high(p); vec3 n = normalize(vec3(h - high(p + vec2(e, 0.0)), e * 1.15, h - high(p + vec2(0.0, e))));
        vec4 broad = grain(vec3(p * 0.0011, 0.2 + uTime * 0.001));
        vec3 c = vec3(0.0065, 0.0075, 0.0155) * (0.5 + 1.1 * broad.r);
        c += lightAt(vWorld, n, 0.12) * vec3(0.105, 0.088, 0.092) * (0.35 + broad.b);
        // The road of light toward the last star, and one toward each that I woke.
        vec3 sum = vec3(0.0);
        for (int i = -1; i < ${WAKERS.length}; i++) {
          vec3 at = i < 0 ? uPort : uWoken[i].xyz; float strong = i < 0 ? 1.0 : uWoken[i].w;
          if (strong < 0.004) continue;
          vec3 way = at - vWorld; float off = length(way); way /= off;
          float shine = pow(max(0.0, dot(n, normalize(way + eye))), 90.0) + 0.16 * pow(max(0.0, dot(n, normalize(way + eye))), 14.0);
          sum += (i < 0 ? uPortRgb : uWokenRgb[i]) * strong * shine * 2.6 / (1.0 + off * off / (i < 0 ? 900000.0 : 160000.0));
        }
        float grazing = pow(1.0 - max(0.0, eye.y), 3.0);
        c += sum * (0.35 + 0.9 * grazing);
        // It thins out toward its rim, and right below me one looks into it.
        float rim = 1.0 - smoothstep(0.52, 1.0, length(vFlat) / ${REACH.toFixed(1)} + 0.22 * (broad.r - 0.45));
        float cover = rim * mix(0.80, 1.0, smoothstep(0.06, 0.5, 1.0 - eye.y)) * above * smoothstep(8.0, 150.0, far);
        gl_FragColor = vec4(c, cover * uShown);
      }`,
  }));
  mesh.position.set(SHORE.center.x, SEA, SHORE.center.z + 300);
  mesh.renderOrder = -2;
  mesh.frustumCulled = false;
  return mesh;
}

export function createShore() {
  const group = new THREE.Group();
  // Those that can be seen above the dust, and beside the broken ones the pieces that came off.
  const random = createRandom(29);
  const list = [];
  const pieces = [];
  [...GIANTS, ...DEAD.filter(({ position, radius }) => position.y + radius > SEA + 14)].forEach(({ position, radius, turn }, i) => {
    const luck = i < GIANTS.length ? [0.86, 0.57, 0.64, 0.95][i] : (i * 0.61803) % 1;
    const stands = new THREE.Quaternion().setFromEuler(new THREE.Euler(turn, turn * 2, 0));
    list.push({ at: three(position), stands, size: new THREE.Vector3().setScalar(radius), luck });
    if (luck < 0.42) return;
    const hole = holeOf(luck).applyQuaternion(stands);
    for (let k = 0; k < (i < GIANTS.length ? 16 : 7); k++) {
      const off = hole.clone().add(new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(1.5)).normalize();
      const wide = radius * (0.05 + 0.2 * random() ** 2);
      const at = three(position).addScaledVector(off, radius * (1.08 + 0.75 * random()));
      if (at.y > SEA) pieces.push({ at, stands: new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6, random() * 6, random() * 6)), size: new THREE.Vector3(wide, wide * (0.5 + 0.5 * random()), wide * 0.14), luck: 0.4 * random() });
    }
  });
  const make = (all, detail) => {
    const geometry = new THREE.IcosahedronGeometry(1, detail);
    geometry.setAttribute('luck', new THREE.InstancedBufferAttribute(new Float32Array(all.map(({ luck }) => luck)), 1));
    const mesh = new THREE.InstancedMesh(geometry, huskMaterial(true), all.length);
    const matrix = new THREE.Matrix4();
    all.forEach(({ at, stands, size }, i) => mesh.setMatrixAt(i, matrix.compose(at, stands, size)));
    mesh.frustumCulled = false;
    return mesh;
  };
  const large = ({ size }) => size.x > 62;
  const dead = [make(list.filter(large), 16), make(list.filter((one) => !large(one)), 8), make(pieces, 2)];
  const sea = createSea();
  group.add(...dead, sea);
  return {
    group,
    /** @param light how brightly I shine @param shown 0 to 1 */
    update({ state, ship, light, shown }) {
      group.visible = shown > 0.004;
      WAKERS.forEach((one, i) => { uniforms.uWoken.value[i].w = wokenOf(state, one); });
      uniforms.uShip.value.set(ship.x, ship.y, ship.z, light);
      sea.material.uniforms.uShown.value = shown;
    },
  };
}

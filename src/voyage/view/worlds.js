// The five places themselves. Simple shapes for now: each world is a function that returns
// `{ object, center, within, update(frame) }`, and is hidden while the ship is farther than `within`.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { HUSK, ICE, MOON, RING, RING_AXES, ringSpot, SPIRES, STAR, STORM, stormSpot } from '../rules/map.js';
import { clamp, createRandom, smooth, toward } from '../rules/math.js';
import { rockGeometry } from './shapes.js';
import { glowPoints, glowSprite, NOISE, SHARED, solid } from './materials.js';
import { createGhost, createLostShip } from './lost.js';

const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const VARYINGS = 'varying vec3 vAt, vNormalAt, vViewAt;';
const BALL_VERTEX = `${VARYINGS}
  void main() {
    vAt = position; vNormalAt = normalize(normalMatrix * normal);
    vec4 at = modelViewMatrix * vec4(position, 1.0); vViewAt = normalize(-at.xyz);
    gl_Position = projectionMatrix * at;
  }`;

/** The Husk: my shell in cracked pieces, cradled between the roots of a far larger ship. */
function husk() {
  const object = new THREE.Group();
  const random = createRandom(3);
  const shell = solid({ tint: [0.17, 0.11, 0.08], rough: 0.95, rim: [0.5, 0.14, 0.06], side: THREE.DoubleSide, flat: true });
  const seeds = Array.from({ length: 19 }, () => new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize());
  const lists = seeds.map(() => []);
  const ball = new THREE.IcosahedronGeometry(1, 26);
  const p = ball.attributes.position;
  const mid = new THREE.Vector3();
  const corner = new THREE.Vector3();
  const window = new THREE.Vector3(0.24, 0.3, -0.92).normalize();
  for (let i = 0; i < p.count; i += 3) {
    mid.set(0, 0, 0);
    for (let k = 0; k < 3; k++) mid.add(corner.fromBufferAttribute(p, i + k));
    mid.normalize();
    if (mid.angleTo(window) < 0.19) continue; // the small round window
    // Torn borders between the pieces.
    let best = 0;
    let near = -2;
    let second = -2;
    seeds.forEach((seed, s) => {
      const d = mid.dot(seed) + 0.05 * Math.sin(mid.x * 19 + s) * Math.sin(mid.y * 17) + 0.03 * Math.sin(mid.z * 31);
      if (d > near) { second = near; near = d; best = s; } else if (d > second) second = d;
    });
    if (near - second < 0.01 + 0.012 * Math.sin(mid.x * 7 + mid.y * 5)) continue; // light comes in between them
    for (let k = 0; k < 3; k++) {
      corner.fromBufferAttribute(p, i + k);
      const r = HUSK.shellRadius * (1 + 0.03 * Math.sin(corner.x * 14 + corner.z * 6) + 0.025 * Math.sin(corner.y * 23));
      lists[best].push(corner.x * r * 0.92, corner.y * r * 0.92, corner.z * r * 1.2);
    }
  }
  const pieces = lists.map((list, s) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(list, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, shell);
    object.add(mesh);
    const front = seeds[s].z < 0.25;
    return { mesh, way: seeds[s].clone(), front, spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5) };
  });
  const frame = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.34, 6, 30), shell);
  frame.position.copy(window).multiply(new THREE.Vector3(12, 12, 15.6));
  frame.lookAt(0, 0, 0);
  object.add(frame);
  const beam = glowSprite([1, 0.2, 0.08], 26);
  beam.position.copy(frame.position).multiplyScalar(1.5);
  object.add(beam);

  const great = createLostShip({ size: 62, blossoms: 'husk', tint: [0.13, 0.095, 0.08], rim: [0.34, 0.12, 0.07], open: 0.2, seed: 44 });
  great.group.position.copy(three(HUSK.ship.center));
  object.add(great.group);
  let open = 0;
  return {
    object, center: HUSK.center, within: 3600,
    update({ state, dt }) {
      const free = state.phase !== 'husk';
      open = free ? Math.min(60, open + dt) : 0;
      const loose = state.crack;
      pieces.forEach(({ mesh, way, front, spin }) => {
        const step = Math.floor(loose * T.husk.cracks) / T.husk.cracks;
        let out = 0.15 + 0.9 * step + (front ? 0.5 * loose : 0);
        if (free) out = 1 + (front ? 62 * (1 - Math.exp(-open * 0.75)) + open * 0.6 : 3);
        mesh.position.copy(way).multiplyScalar(out);
        const turn = free && front ? 1 - Math.exp(-open * 0.4) : 0;
        mesh.rotation.set(spin.x * turn * 5, spin.y * turn * 5, spin.z * turn * 5);
      });
      beam.material.uniforms.uPower.value = free ? 0 : 0.12 + 0.6 * smooth(0, T.husk.wakeSeconds + 2, state.time) + 0.4 * loose;
      great.glow(0);
    },
  };
}

function ringed() {
  const object = new THREE.Group();
  const planet = new THREE.Mesh(new THREE.SphereGeometry(RING.radius, 64, 40), new THREE.ShaderMaterial({
    uniforms: { uTime: SHARED.uTime },
    vertexShader: BALL_VERTEX,
    fragmentShader: `${NOISE}${VARYINGS}
      void main() {
        vec3 d = normalize(vAt);
        float bands = layers(vec3(d.x * 1.2, d.y * 9.0, d.z * 1.2) + layers(d * 4.0) * 1.4);
        vec3 c = mix(vec3(0.16, 0.24, 0.36), vec3(0.62, 0.72, 0.8), smoothstep(0.3, 0.72, bands));
        c = mix(c, vec3(0.85, 0.68, 0.42), 0.35 * smoothstep(0.55, 0.8, layers(d * vec3(2.0, 13.0, 2.0) + 9.0)));
        float facing = max(0.0, dot(normalize(vNormalAt), normalize(vViewAt)));
        // Lit as if its own ice held the last of an old light.
        float sun = 0.32 + 0.5 * smoothstep(-0.4, 0.9, dot(d, normalize(vec3(0.75, 0.42, 0.35))));
        c = c * sun * (0.35 + 0.65 * facing) + vec3(0.42, 0.62, 0.95) * pow(1.0 - facing, 3.0) * 0.6;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  const tilt = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), three(RING_AXES.n));
  const flat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), three(RING_AXES.n));
  planet.quaternion.copy(tilt);
  const disk = new THREE.Mesh(new THREE.RingGeometry(RING.inner, RING.outer, 160, 1), new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uNear: { value: 1 } },
    vertexShader: 'varying vec3 vAt; varying float vFar; void main() { vAt = position; vec4 at = modelViewMatrix * vec4(position, 1.0); vFar = -at.z; gl_Position = projectionMatrix * at; }',
    fragmentShader: `${NOISE}
      varying vec3 vAt; varying float vFar;
      void main() {
        float r = length(vAt.xy), t = (r - ${RING.inner.toFixed(1)}) / ${(RING.outer - RING.inner).toFixed(1)};
        float lanes = noise(vec3(r * 0.045, 1.0, 1.0)) * 0.55 + noise(vec3(r * 0.17, 5.0, 1.0)) * 0.3 + noise(vec3(r * 0.6, 9.0, 2.0)) * 0.15;
        float a = smoothstep(0.0, 0.1, t) * smoothstep(1.0, 0.82, t) * smoothstep(0.2, 0.75, lanes);
        a *= 0.62 + 0.38 * noise(vec3(vAt.xy * 0.03, 2.0));
        a *= mix(0.16, 0.75, smoothstep(90.0, 700.0, length(vec2(vFar, 0.0)))); // thin when you are in it
        vec3 c = mix(vec3(0.5, 0.62, 0.78), vec3(1.0, 0.74, 0.38), smoothstep(0.25, 0.85, noise(vec3(r * 0.03, 3.0, 7.0))));
        gl_FragColor = vec4(c * a * 0.75, a * 0.8);
      }`,
  }));
  disk.quaternion.copy(flat);
  object.add(planet, disk);
  object.position.copy(three(RING.center));

  const ice = solid({ tint: [0.56, 0.68, 0.82], rough: 0.22, rim: [0.16, 0.24, 0.36], flat: true });
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const random = createRandom(8);
  const spin = () => quaternion.setFromEuler(new THREE.Euler(random() * 6, random() * 6, random() * 6));
  const big = new THREE.InstancedMesh(rockGeometry(11, 1, 0.42), ice, ICE.length);
  ICE.forEach(({ position, radius }, i) => {
    big.setMatrixAt(i, matrix.compose(three(position).sub(object.position), spin(), new THREE.Vector3(radius, radius * (0.75 + 0.3 * random()), radius)));
  });
  big.frustumCulled = false;
  const SMALL = 2200;
  const small = new THREE.InstancedMesh(rockGeometry(17, 0, 0.5), ice, SMALL);
  small.frustumCulled = false;
  for (let i = 0; i < SMALL; i++) {
    const at = ringSpot(random() * 360, 540 + 450 * Math.sqrt(random()), (random() - 0.5) * 70 * (random() + 0.3));
    small.setMatrixAt(i, matrix.compose(three(at).sub(object.position), spin(), new THREE.Vector3().setScalar(0.6 + 3.4 * random() ** 3)));
  }
  const GOLD = 3400;
  const gold = glowPoints({ count: GOLD, sizeMin: 1.3 });
  for (let i = 0; i < GOLD; i++) {
    const at = ringSpot(random() * 360, 530 + 470 * random() ** 0.7, (random() - 0.5) * 120 * random());
    const k = 0.25 + 0.9 * random() ** 4;
    gold.set(i, at.x - RING.center.x, at.y - RING.center.y, at.z - RING.center.z, k, 0.66 * k, 0.24 * k, 0.55 + 1.5 * random() ** 5);
  }
  gold.done();
  object.add(big, small, gold.points);
  return {
    object, center: RING.center, within: 9000,
    update({ far }) { big.visible = small.visible = gold.points.visible = far < 2600; },
  };
}

function storm() {
  const object = new THREE.Group();
  object.position.copy(three(STORM.center));
  const flash = { uFlash: { value: new THREE.Vector4(0, 0, 0, 0) }, uCalm: { value: 0 } };
  const planet = new THREE.Mesh(new THREE.SphereGeometry(STORM.radius, 96, 64), new THREE.ShaderMaterial({
    uniforms: { uTime: SHARED.uTime, ...flash },
    vertexShader: BALL_VERTEX,
    fragmentShader: `${NOISE}${VARYINGS}
      uniform float uTime, uCalm; uniform vec4 uFlash;
      void main() {
        vec3 d = normalize(vAt);
        vec3 q = d * vec3(3.0, 7.0, 3.0) + vec3(uTime * 0.012, 0.0, 0.0);
        float swirl = layers(q + layers(q * 1.7 + 3.0) * 1.8);
        float fine = layers(d * 26.0 + swirl * 4.0 + uTime * 0.02);
        vec3 c = mix(vec3(0.014, 0.008, 0.045), vec3(0.17, 0.085, 0.33), smoothstep(0.25, 0.8, swirl * 0.7 + fine * 0.35));
        c = mix(c, vec3(0.5, 0.28, 0.46), 0.5 * smoothstep(0.66, 0.9, swirl + 0.2 * fine));
        float facing = max(0.0, dot(normalize(vNormalAt), normalize(vViewAt)));
        c *= 0.35 + 0.65 * facing;
        c += vec3(0.4, 0.24, 0.85) * pow(1.0 - facing, 2.6) * 0.55;
        // Far lightning, deep in the clouds.
        float cell = noise(d * 4.5 + floor(uTime * 2.6) * 17.3);
        c += vec3(0.7, 0.62, 1.0) * smoothstep(0.86, 0.97, cell) * exp(-fract(uTime * 2.6) * 5.0) * smoothstep(0.35, 0.8, fine) * 1.6 * (1.0 - 0.8 * uCalm);
        c += vec3(0.8, 0.7, 1.0) * uFlash.w * exp(-length(vAt - uFlash.xyz) / 130.0) * 1.2;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  object.add(planet);

  // Clouds: soft cards that stand over the top of the world. They thin out right in front of the eye.
  const COUNT = 420;
  const random = createRandom(29);
  const geometry = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(1, 1);
  geometry.index = card.index;
  geometry.setAttribute('position', card.attributes.position);
  const place = new Float32Array(COUNT * 4);
  const kind = new Float32Array(COUNT * 3);
  const calm = ['storm-1', 'storm-2', 'storm-3'];
  void calm;
  for (let i = 0; i < COUNT; i++) {
    const high = random();
    const at = three(stormSpot(-46 + 100 * random(), (random() - 0.5) * 1100, 6 + 330 * high * high)).sub(object.position);
    place.set([at.x, at.y, at.z, 90 + 150 * random()], i * 4);
    kind.set([random() * 40, high, random()], i * 3);
  }
  geometry.setAttribute('place', new THREE.InstancedBufferAttribute(place, 4));
  geometry.setAttribute('kind', new THREE.InstancedBufferAttribute(kind, 3));
  geometry.instanceCount = COUNT;
  const clouds = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uTime: SHARED.uTime, uShip: { value: new THREE.Vector4() }, ...flash },
    vertexShader: `
      attribute vec4 place; attribute vec3 kind;
      uniform float uTime; uniform vec4 uFlash, uShip;
      varying vec2 vAt; varying vec3 vKind; varying float vShow, vFlash, vWarm;
      void main() {
        vAt = position.xy * 2.0; vKind = kind;
        vec4 center = modelViewMatrix * vec4(place.xyz, 1.0);
        float a = kind.x + uTime * 0.02 * (kind.z - 0.5), c = cos(a), s = sin(a);
        vec2 corner = mat2(c, s, -s, c) * position.xy * place.w * vec2(1.5, 1.0);
        float far = -center.z;
        vShow = smoothstep(place.w * 0.25, place.w * 0.95, far) * smoothstep(2600.0, 1500.0, far);
        vFlash = uFlash.w * exp(-distance(place.xyz, uFlash.xyz) / 120.0);
        vWarm = uShip.w * exp(-distance(place.xyz, uShip.xyz) / 60.0);
        gl_Position = projectionMatrix * (center + vec4(corner, 0.0, 0.0));
        if (vShow <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: `${NOISE}
      varying vec2 vAt; varying vec3 vKind; varying float vShow, vFlash, vWarm;
      uniform float uCalm;
      void main() {
        float d = length(vAt); if (d > 1.0) discard;
        float n = noise(vec3(vAt * 1.7, vKind.x)) * 0.6 + noise(vec3(vAt * 4.3, vKind.x + 3.0)) * 0.4;
        float a = smoothstep(0.28, 0.85, n * 0.9 + 0.55 * (1.0 - d)) * (1.0 - d * d);
        a *= vShow * mix(0.7, 0.42, vKind.y) * (1.0 - 0.45 * uCalm);
        vec3 c = mix(vec3(0.055, 0.03, 0.12), vec3(0.42, 0.27, 0.62), vKind.y * 0.8 + 0.25 * n + 0.12 * vAt.y);
        c = mix(c, vec3(0.62, 0.42, 0.66), uCalm * 0.35);
        c += vec3(0.75, 0.66, 1.0) * vFlash * (0.4 + n) + vec3(1.0, 0.62, 0.3) * vWarm * n;
        gl_FragColor = vec4(c * a, a);
      }`,
  }));
  clouds.frustumCulled = false;
  clouds.renderOrder = 4;
  object.add(clouds);
  let calmed = 0;
  let bright = 0;
  return {
    object, center: STORM.center, within: 9000,
    update({ state, dt, far, events, reducedMotion }) {
      calmed += ((state.done.storm ? 1 : 0) - calmed) * toward(dt, 0.35);
      flash.uCalm.value = calmed;
      const { strike } = state;
      if (strike) flash.uFlash.value.set(strike.position.x - STORM.center.x, strike.position.y - STORM.center.y, strike.position.z - STORM.center.z, 0);
      if (events.some(({ type }) => type === 'strike')) bright = reducedMotion ? 1.2 : 5;
      bright *= Math.exp(-dt * (reducedMotion ? 2.5 : 7));
      const warning = strike && !strike.struck ? (strike.seconds / T.storm.warning) ** 2 * 1.5 : 0;
      flash.uFlash.value.w = bright + warning;
      const p = state.ship.position;
      clouds.material.uniforms.uShip.value.set(p.x - STORM.center.x, p.y - STORM.center.y, p.z - STORM.center.z, 0.35 * clamp(state.light / 60) + 0.6 * state.give.flow);
      clouds.visible = far < 4200;
    },
  };
}

function moon() {
  const object = new THREE.Group();
  object.position.copy(three(MOON.center));
  const glass = solid({ tint: [0.1, 0.12, 0.15], rough: 0.3, rim: [0.02, 0.035, 0.04] });
  const ball = new THREE.Mesh(rockGeometry(4, 22, 0.012), glass);
  ball.scale.setScalar(MOON.radius);
  const spires = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5, 1), solid({ tint: [0.12, 0.14, 0.18], rough: 0.22, rim: [0.03, 0.05, 0.06], flat: true }), SPIRES.length);
  spires.frustumCulled = false;
  const matrix = new THREE.Matrix4();
  SPIRES.forEach(({ foot, tip, radius }, i) => {
    const a = three(foot);
    const b = three(tip);
    const along = b.clone().sub(a);
    matrix.compose(a.add(b).multiplyScalar(0.5).sub(object.position), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()),
      new THREE.Vector3(radius * 1.25, along.length() * 1.1, radius * 1.25));
    spires.setMatrixAt(i, matrix);
  });
  // A thin ring of light around its edge, so that a hole in the stars can be found.
  const edge = new THREE.Mesh(new THREE.SphereGeometry(MOON.radius * 1.012, 64, 40), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 1 } },
    vertexShader: BALL_VERTEX,
    fragmentShader: `${VARYINGS} uniform float uPower;
      void main() { float f = 1.0 - max(0.0, dot(normalize(vNormalAt), normalize(vViewAt))); gl_FragColor = vec4(vec3(0.16, 0.3, 0.34) * pow(f, 5.0) * uPower, 1.0); }`,
  }));
  object.add(ball, spires, edge);
  return {
    object, center: MOON.center, within: 9000,
    update({ state, far }) {
      edge.material.uniforms.uPower.value = 1 - 0.75 * state.weather.dark;
      spires.visible = far < 1800;
    },
  };
}

function star() {
  const object = new THREE.Group();
  object.position.copy(three(STAR.center));
  const uniforms = { uTime: SHARED.uTime, uHeat: { value: 0.3 }, uBlaze: { value: 0 }, uOut: { value: 0 }, uColor: { value: new THREE.Color(...BLOSSOMS.star) } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(STAR.radius, 96, 64), new THREE.ShaderMaterial({
    uniforms, vertexShader: BALL_VERTEX,
    fragmentShader: `${NOISE}${VARYINGS}
      uniform float uTime, uHeat, uBlaze, uOut; uniform vec3 uColor;
      void main() {
        vec3 d = normalize(vAt);
        float cells = layers(d * 11.0 + layers(d * 4.0 + uTime * 0.015) * 2.2 + uTime * 0.02);
        cells = mix(cells, layers(d * 34.0 + cells * 3.0), 0.3);
        float crust = smoothstep(0.78, 0.3, cells); // cooling plates with embers between
        float facing = max(0.0, dot(normalize(vNormalAt), normalize(vViewAt)));
        vec3 ember = uColor * (0.16 + 0.85 * pow(1.0 - crust, 1.5));
        vec3 c = ember * (0.18 + 0.82 * uHeat) * (0.16 + 0.84 * sqrt(facing));
        c += uColor * pow(1.0 - facing, 5.0) * 0.3 * uHeat;
        // The blaze is the color of the blossoms it once had, white at its heart.
        vec3 fire = mix(uColor * 2.4, mix(uColor, vec3(1.0, 0.72, 0.4), 0.7) * 2.5, pow(facing, 2.5)) * (0.55 + 0.75 * cells);
        c = mix(c, fire, uBlaze);
        c = mix(c, vec3(0.012, 0.006, 0.005) * (0.4 + (1.0 - crust)), uOut);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  const halo = glowSprite(BLOSSOMS.star, STAR.radius * 2.6);
  const heart = createGhost({ size: 92, color: 'star', density: 3, seed: 58, depthTest: false });
  heart.points.rotation.set(0.35, Math.PI + 0.95, 0, 'YXZ'); // toward the dark, and rising
  heart.points.renderOrder = 6;
  heart.points.position.z = STAR.radius * 0.2;
  object.add(halo, ball, heart.points);
  return {
    object, center: STAR.center, within: Infinity,
    uniforms,
    update({ state, dt }) {
      const now = state.things.star;
      const share = clamp(now.given / T.things.star.needs);
      const time = SHARED.uTime.value;
      const heat = 0.3 + 0.55 * share + 0.05 * Math.sin(time * 0.7) + (state.give.on && state.give.target === 'star' ? 0.12 * state.give.flow : 0);
      uniforms.uHeat.value += (heat - uniforms.uHeat.value) * toward(dt, 1.5);
      let blaze = 0;
      let out = 0;
      if (state.phase === 'blaze') blaze = smooth(0, 1.6, state.since) * (1 - smooth(T.star.blaze - 1.7, T.star.blaze, state.since));
      if (state.phase === 'blaze') out = smooth(T.star.blaze - 1.6, T.star.blaze, state.since);
      if (state.phase === 'dark' || state.phase === 'end') out = 1;
      uniforms.uBlaze.value = blaze;
      uniforms.uOut.value = out;
      halo.material.uniforms.uPower.value = (0.16 + 0.22 * share) * (1 - out) + 0.85 * blaze;
      heart.points.visible = state.phase === 'blaze';
      heart.uniforms.uLight.value = 2.4 * smooth(1.5, 3, state.since) * (1 - smooth(T.star.blaze - 1.5, T.star.blaze + 0.2, state.since));
      heart.uniforms.uSpread.value = 1;
      // While the shape shows, the fire around it sinks a little, so that it can be seen.
      if (state.phase === 'blaze') uniforms.uBlaze.value *= 1 - 0.55 * smooth(1.6, 3, state.since);
    },
  };
}

export function createWorlds() {
  const group = new THREE.Group();
  const worlds = { husk: husk(), ring: ringed(), storm: storm(), moon: moon(), star: star() };
  for (const world of Object.values(worlds)) group.add(world.object);
  return {
    group, worlds,
    update(frame) {
      const p = frame.state.ship.position;
      for (const world of Object.values(worlds)) {
        const far = Math.hypot(p.x - world.center.x, p.y - world.center.y, p.z - world.center.z);
        world.object.visible = far < world.within;
        if (world.object.visible) world.update({ ...frame, far });
      }
    },
  };
}

// What bends the light on the Dark Moon: the floating shards of black glass, and the beam of starlight that
// goes from one to the next (rules/glass.js). A shard always stands as a mirror must, halfway between where
// its light comes from and where it goes.

import * as THREE from 'three';
import { MOON, THINGS } from '../../rules/map.js';
import { ECHOES, isStaged, trackAt, vigilAt } from '../../rules/echoes.js';
import { FROM_STAR, GARDEN, SHARDS } from '../../rules/glass.js';
import { createRandom, smooth, toward } from '../../rules/math.js';
import { glowSprite, SHARED } from '../materials.js';
import { glassMaterial } from './glass.js';

const three = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const AT = Object.fromEntries(THINGS.filter(({ kind, id }) => kind === 'shard' || id === GARDEN).map(({ id, position }) => [id, three(position)]));
const CENTER = three(MOON.center);
/** The light of the dying star: gold with a little of its red. */
const LIGHT = [1, 0.66, 0.32];
const STAR_WAY = three(FROM_STAR);
const FAR = 1500; // meters of the star's own light that are seen before the first shard

/** The light of the whole moon goes down once, for the two seeds. The beam steps back as soon as I look at them. */
const hushed = ({ echo }) => { const t = echo?.id === 'moon-seed-1' ? vigilAt(echo) : -1; return t < 0 ? 0 : Math.max(0.82 * smooth(0, 1.4, t) * smooth(16.6, 14, t), trackAt(ECHOES['moon-seed-1'].hush, t)); };
/** Does the star still shine? */
const starOf = ({ phase }) => (phase === 'dark' || phase === 'end' ? 0 : 1);

/** Where a shard's light goes now, or null: `{ way, far, at }`. */
function lightOf({ glass }, id) {
  if (glass.turning?.id === id) { const { direction, far, at } = glass.turning; return { way: three(direction), far, at }; }
  const i = glass.way.indexOf(id);
  const next = i < 0 ? null : glass.way[i + 1];
  return next ? { way: AT[next].clone().sub(AT[id]).normalize(), far: AT[next].distanceTo(AT[id]), at: next } : null;
}
/** Is it still in the light while an earlier shard is being turned? */
const isLit = ({ glass }, id) => { const i = glass.way.indexOf(id); return i >= 0 && (!glass.turning || i <= glass.way.indexOf(glass.turning.id)); };

/** A tall blade, broken out of the ground: thin, uneven, with a cut edge all around. `rim` is 1 at the edge. */
function bladeGeometry(seed) {
  const random = createRandom(seed * 31 + 7);
  const outline = [[-0.18, -1], [0.3, -0.84], [0.62, -0.42], [0.86, 0.12], [0.6, 0.56], [0.24, 1], [-0.22, 0.72], [-0.7, 0.4], [-0.92, -0.1], [-0.58, -0.6]]
    .map(([x, y]) => [(x + (random() - 0.5) * 0.26) * 15, (y + (random() - 0.5) * 0.12) * 37]);
  const place = [];
  const rim = [];
  const add = (points) => { for (const [x, y, z, r] of points) { place.push(x, y, z); rim.push(r); } };
  outline.forEach(([x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length];
    for (const side of [1, -1]) {
      const inner = ([px, py]) => [px * 0.8, py * 0.88, 2.1 * side, 0.55];
      const a = [x, y, 0, 1], b = [u, v, 0, 1], c = inner([u, v]), d = inner([x, y]), middle = [0, 0, 2.6 * side, 0];
      add(side > 0 ? [a, b, c, a, c, d, d, c, middle] : [b, a, d, b, d, c, c, d, middle]);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute('rim', new THREE.Float32BufferAttribute(rim, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/** What shines inside a blade: its edges, and cracks like roots of light. */
const innerLight = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  uniforms: { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uLit: { value: 0 }, uFaint: { value: 0 }, uColor: { value: new THREE.Color(...LIGHT) } },
  vertexShader: 'attribute float rim; varying float vRim; varying vec3 vAt; void main() { vRim = rim; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `precision highp sampler3D; uniform sampler3D uNoise; uniform float uTime, uLit, uFaint; uniform vec3 uColor; varying float vRim; varying vec3 vAt;
    void main() {
      vec4 broad = texture(uNoise, vAt * 0.011 + 0.3), fine = texture(uNoise, vAt * 0.031 + 0.7);
      float edge = pow(smoothstep(0.55, 1.0, vRim), 3.0) + 0.16 * smoothstep(0.5, 0.56, vRim) * smoothstep(0.62, 0.56, vRim);
      float crack = smoothstep(0.035, 0.0, abs(broad.r + 0.3 * fine.r - 0.58)) * (0.4 + 0.6 * fine.g);
      float heart = exp(-dot(vAt.xy, vAt.xy) / 90.0);
      vec3 lit = uColor * (1.1 * edge + 0.5 * crack + 1.0 * heart + 0.05) * uLit * (0.93 + 0.07 * sin(uTime * 2.1));
      gl_FragColor = vec4(lit + vec3(0.2, 0.44, 0.46) * (0.55 * edge + 0.2 * crack) * uFaint, 1.0);
    }`,
});

/** One shard, as a maker for things.js. */
export function shard(entry, i) {
  const object = new THREE.Group();
  const blade = new THREE.Group();
  const geometry = bladeGeometry(i + 1);
  const stone = new THREE.Mesh(geometry, glassMaterial({ scale: 0.05, waves: 0.03, tint: [0.035, 0.042, 0.055], rim: [0.03, 0.055, 0.062], flat: true }));
  const inner = new THREE.Mesh(geometry, innerLight());
  const spark = glowSprite(LIGHT, 30);
  blade.add(stone, inner);
  object.add(blade, spark);
  const at = AT[entry.id];
  const up = at.clone().sub(CENTER).normalize();
  const come = new THREE.Vector3(); // which way the light comes in
  const normal = new THREE.Vector3();
  const side = new THREE.Vector3();
  const tall = new THREE.Vector3();
  const turn = new THREE.Matrix4();
  const wanted = new THREE.Quaternion();
  let lit = 0;
  let meets = 0;
  let next = 0; // the light has to come here now
  let started = false;
  return {
    object, rgb: LIGHT,
    get light() { return lit; },
    lampAt: at.clone().addScaledVector(up, 6),
    update({ state, dt, answer }) {
      object.visible = !isStaged(state.echo);
      const shines = isLit(state, entry.id);
      const power = starOf(state) * (1 - hushed(state));
      lit += ((shines ? power : 0) - lit) * toward(dt, shines ? 4 : 2.5);
      meets += ((state.glass.turning?.at === entry.id ? 1 : 0) - meets) * toward(dt, 7);
      next += ((!shines && state.gleam.goal === entry.id ? 1 : 0) - next) * toward(dt, 2);
      const beat = 0.6 + 0.4 * Math.sin(SHARED.uTime.value * 2.4);
      const goes = shines ? lightOf(state, entry.id) : null;
      const k = state.glass.way.indexOf(entry.id);
      if (k > 0) come.copy(at).sub(AT[state.glass.way[k - 1]]).normalize(); else come.copy(STAR_WAY).negate();
      if (goes) normal.copy(goes.way).sub(come); else if (shines) normal.copy(come).negate(); else normal.copy(three(state.ship.position)).sub(at); // a dark one turns its face to me, or it would be a thin line
      normal.normalize();
      side.crossVectors(up, normal).normalize();
      tall.crossVectors(normal, side);
      wanted.setFromRotationMatrix(turn.makeBasis(side, tall, normal));
      if (started) blade.quaternion.slerp(wanted, toward(dt, state.glass.turning?.id === entry.id ? 14 : 1.6)); else blade.quaternion.copy(wanted);
      started = true;
      const float = Math.sin(SHARED.uTime.value * 0.5 + i * 1.7);
      blade.position.copy(up).multiplyScalar(0.9 * float);
      inner.material.uniforms.uLit.value = lit + 0.5 * meets;
      inner.material.uniforms.uFaint.value = (state.things[GARDEN].awake ? 0.25 : 0.8 + 0.8 * answer + 2.4 * next * beat) * (1 - hushed(state));
      spark.material.uniforms.uPower.value = 0.5 * lit + 1.1 * meets + 0.55 * next * beat;
      spark.visible = lit + meets + next > 0.01;
    },
  };
}

/** One stretch of the beam: a strip that always faces the eye, brightest in its middle, with dust that glitters in it. */
function stretch() {
  const geometry = new THREE.PlaneGeometry(1, 2, 24, 1);
  const uniforms = { uNoise: SHARED.uNoise, uTime: SHARED.uTime, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color(...LIGHT) }, uPower: { value: 0 }, uHead: { value: 1 }, uFades: { value: 0 } };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms,
    vertexShader: `uniform vec3 uFrom, uTo; varying float vAlong, vSide, vFar, vWide; varying vec3 vAt;
      void main() {
        vAlong = position.x + 0.5; vSide = position.y;
        vec4 a = modelViewMatrix * vec4(uFrom, 1.0), b = modelViewMatrix * vec4(uTo, 1.0);
        vec3 p = mix(a.xyz, b.xyz, vAlong);
        vec3 across = normalize(cross(b.xyz - a.xyz, p) + vec3(1e-5));
        vFar = -p.z; vWide = 9.0 + max(0.0, -p.z) * 0.004;
        p += across * vSide * vWide;
        vAt = mix(uFrom, uTo, vAlong) + vec3(0.0, vSide * vWide, 0.0);
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `precision highp sampler3D; uniform sampler3D uNoise; uniform float uTime, uPower, uHead, uFades; uniform vec3 uColor; uniform vec3 uFrom, uTo;
      varying float vAlong, vSide, vFar, vWide; varying vec3 vAt;
      void main() {
        float s = clamp(abs(vSide), 0.0, 1.0), thin = clamp((0.9 + vFar * 0.0012) / vWide, 0.02, 1.0);
        float core = exp(-pow(abs(s / thin), 2.0)), body = exp(-pow(abs(s / 0.3), 2.0)), haze = pow(abs(1.0 - s), 3.0);
        vec3 way = normalize(uTo - uFrom);
        float dust = texture(uNoise, vAt * 0.006 - way * uTime * 0.012).r, glitter = texture(uNoise, vAt * 0.05 - way * uTime * 0.05).g;
        float k = 1.5 * core + 0.42 * body * (0.35 + 1.1 * dust) + 0.2 * haze * (0.3 + dust) + 0.7 * body * smoothstep(0.68, 0.86, glitter);
        k *= smoothstep(uHead, uHead - 0.03, vAlong) * mix(1.0, smoothstep(0.0, 0.8, vAlong), uFades);
        k *= smoothstep(4.0, 40.0, vFar); // beside me it is only air
        gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.8, 0.5), core * 0.6) * k * uPower * 0.62, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 2;
  return { mesh, uniforms, key: null, head: 0 };
}

/** The beam from the star over every shard, and where it falls. Child of the moon, whose middle is its zero. */
export function createBeam() {
  const group = new THREE.Group();
  const stretches = Array.from({ length: SHARDS.length + 1 }, stretch);
  const splash = glowSprite(LIGHT, 26);
  const splashWide = glowSprite(LIGHT, 90);
  group.add(...stretches.map(({ mesh }) => mesh), splash, splashWide);
  const fall = { position: new THREE.Vector3(), power: 0 }; // where the light falls on black glass while I turn it
  const spot = new THREE.Vector3();
  return {
    group, fall,
    update({ state, dt }) {
      const { glass } = state;
      const staged = isStaged(state.echo);
      const power = starOf(state) * (1 - hushed(state));
      group.visible = !staged && power > 0.01;
      fall.power += (((group.visible && glass.turning?.hits) ? 1 : 0) - fall.power) * toward(dt, 8);
      splash.visible = splashWide.visible = fall.power > 0.01;
      if (!group.visible) return;
      const lit = glass.way.filter((id) => id !== GARDEN && isLit(state, id));
      stretches.forEach((one, i) => {
        const id = i ? lit[i - 1] : null;
        const goes = i ? id && lightOf(state, id) : { way: STAR_WAY.clone().negate(), far: FAR, at: SHARDS[0] };
        one.mesh.visible = Boolean(goes);
        if (!goes) { one.key = null; return; }
        const { uFrom, uTo, uHead, uPower, uFades } = one.uniforms;
        if (i) { uFrom.value.copy(AT[id]).sub(CENTER); uTo.value.copy(uFrom.value).addScaledVector(goes.way, goes.far); } else { uTo.value.copy(AT[SHARDS[0]]).sub(CENTER); uFrom.value.copy(uTo.value).addScaledVector(STAR_WAY, FAR); }
        if (one.key !== id) { one.key = id; one.head = i ? 0 : 1.1; } // it shoots out along its way
        one.head = Math.min(1.1, one.head + dt * 2.4);
        uHead.value = one.head;
        uFades.value = i ? 0 : 1;
        const open = glass.turning?.id === id && !goes.at && !glass.turning.hits;
        uPower.value = power * (open ? 0.75 : 1);
      });
      const { turning } = glass;
      if (turning?.hits) {
        spot.copy(three(turning.direction)).multiplyScalar(turning.far - 3).add(AT[turning.id]);
        fall.position.copy(spot);
        splash.position.copy(spot).sub(CENTER);
        splashWide.position.copy(splash.position);
      }
      splash.material.uniforms.uPower.value = 2.4 * fall.power;
      splashWide.material.uniforms.uPower.value = 0.35 * fall.power;
    },
  };
}

// The surroundings of Chapter 2, put together: the shore, the pillars, the living stars, the black hole,
// the raked dust and the harp of light, each in a file of its own, and what moves through them.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { TUNING as T } from '../../tuning.js';
import { createRandom, smooth, toward } from '../../rules/math.js';
import { createDust } from '../../view/air.js';
import { createPod, podWood } from '../../view/garden.js';
import { createVeil } from '../../view/grown/veil.js';
import { glowSprite, lightOf, NOISE, SHARED } from '../../view/materials.js';
import { cragGeometry, smoothTube } from '../../view/places/forms.js';
import { GRAIN } from '../../view/places/grain.js';
import { stoneMaterial } from '../../view/places/grown.js';
import { at, CENTER, NEST, PORT, SLOW, standsAt, THINGS, twinAt, TWINS } from '../map.js';
import { starsOf } from '../sail.js';
import { createPair } from './pair.js';
import { createAurora } from './aurora.js';
import { createHarp } from './harp.js';
import { createBeams } from './beams.js';
import { createPool } from './circle.js';
import { drawnBefore } from './clouds.js';
import { createPillars } from './pillars.js';
import { createDustPlace, createGates } from './play.js';
import { createThread } from './thread.js';
import { createFalling, createHole, createTorn } from './hole.js';
import { seenAround, setLens } from './lens.js';
import { createShore, SEA } from './shore.js';
import { createSun } from './suns.js';

const place = (object, { x, y, z }) => { object.position.set(x, y, z); return object; };
export const STAR = at('nursery-star');
export const PINK = 60; // its radius

/** Charcoal with fire still in its cracks, as in view/grown/wood.js. */
const charred = () => new THREE.ShaderMaterial({
  uniforms: { uTime: SHARED.uTime, uNoise: SHARED.uNoise },
  vertexShader: 'varying vec3 vAt, vN; void main() { vAt = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `${NOISE} varying vec3 vAt, vN; uniform float uTime;
    void main() {
      float a = layers(vAt * vec3(0.16, 0.1, 0.16)), b = layers(vAt * 0.4 + 5.0);
      float crack = smoothstep(0.05, 0.0, abs(a - 0.47)) * (0.5 + b);
      vec3 c = vec3(0.02, 0.014, 0.014) * (0.4 + 1.6 * b) + vec3(2.6, 0.62, 0.12) * crack * (0.8 + 0.2 * sin(uTime * 1.3 + vAt.x * 0.1));
      gl_FragColor = vec4(c, 1.0);
    }`,
});

/** The pink star: the petals of its shield still stand around it, and one black, crooked root sticks out of its light. */
export function createPink() {
  const group = new THREE.Group();
  const sun = createSun({ rgb: BLOSSOMS.sheltered, radius: PINK });
  const petals = createVeil({ petals: 9, rgb: lightOf(BLOSSOMS.sheltered) });
  petals.mesh.scale.setScalar(PINK * 2.05);
  petals.mesh.rotation.y = Math.PI; // toward the dark
  const points = [[35, -43, 32], [50, -50, 42], [61, -68, 46], [72, -71, 58], [82, -84, 58], [97, -86, 70], [106, -103, 70], [122, -106, 78], [128, -121, 74], [140, -129, 80]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const root = new THREE.Mesh(smoothTube(points, (t) => (3.4 + 3 * Math.min(1, t * 6)) * (1 - 0.88 * t) + 0.3, 14), charred());
  const ends = glowSprite([1, 0.32, 0.1], 7);
  ends.position.copy(points.at(-1));
  group.add(sun.group, petals.mesh, root, ends);
  return {
    group, sun,
    set(share, camera) {
      group.visible = share > 0.005;
      sun.set(share, camera);
      const grown = smooth(0.5, 1, share);
      petals.mesh.visible = grown > 0.01;
      petals.uniforms.uPower.value = 0.62 * grown;
      petals.uniforms.uShut.value = 0.5 + 0.14 * Math.sin(SHARED.uTime.value * 0.5);
      root.visible = ends.visible = grown > 0.2;
      root.scale.setScalar(Math.max(0.01, grown));
      ends.material.uniforms.uPower.value = 0.5 * grown;
    },
  };
}

/** The five seeds behind the pink star. `set(open, cold)`, each 0 to 1. */
export function createNest() {
  const group = new THREE.Group();
  const wood = podWood();
  const pods = NEST.map(({ x, y, z, size, turn, lean }) => {
    const pod = createPod(wood);
    pod.mesh.position.set(x, y, z);
    pod.mesh.scale.setScalar(size);
    pod.mesh.rotation.set(lean, turn, lean);
    const glow = glowSprite([1, 1, 1], size * 9);
    glow.position.set(x, y + size * 4, z);
    group.add(pod.mesh, glow);
    return { pod, glow };
  });
  // A ledge of dark dust under them, so that they lie somewhere.
  const ground = new THREE.Mesh(cragGeometry(4), stoneMaterial({ tint: [0.07, 0.04, 0.055], pale: [0.16, 0.09, 0.12], rim: [0.1, 0.03, 0.06], scale: 0.05, smooth: true }));
  ground.position.set(-34, -92, -132);
  ground.scale.set(82, 27, 58);
  group.add(ground);
  const warm = lightOf(BLOSSOMS.sheltered);
  return {
    group,
    set(open, cold) {
      pods.forEach(({ pod, glow }, i) => {
        const own = smooth(i * 0.09, 0.55 + i * 0.09, open);
        pod.pose(0.72 * own);
        glow.material.uniforms.uColor.value.setRGB(0.32 * cold + warm[0] * own, 0.55 * cold + warm[1] * own, 1.05 * cold + warm[2] * own);
        glow.material.uniforms.uPower.value = 0.2 * cold + 0.3 * own;
      });
      wood.userData.uniforms.uLift.value.setRGB(0.05 + 0.03 * open, 0.09 - 0.05 * open, 0.16 - 0.1 * open);
      wood.userData.uniforms.uThrough.value.setRGB(...warm).multiplyScalar(0.8 * open);
    },
  };
}

/** A wave of heat that runs out from one of the twins. */
function createHeat() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uPower: { value: 0 }, uColor: { value: new THREE.Color() }, uTime: SHARED.uTime, uNoise: SHARED.uNoise },
    vertexShader: 'varying vec3 vN, vV, vAt; varying float vFar; void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = length(p.xyz); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: `${GRAIN} varying vec3 vN, vV, vAt; varying float vFar; uniform float uPower, uTime; uniform vec3 uColor;
      void main() {
        float e = max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV))));
        // A thin skin of torn light: lace, with holes in it, and bright only where one looks along it.
        vec4 broad = grain(TURN_A * vAt * 0.55 + uTime * 0.004), fine = grain(TURN_B * (vAt + (broad.rgb - 0.5) * 0.25) * 1.7 - uTime * 0.006);
        float lace = pow(smoothstep(0.7, 1.0, fine.a), 2.0) + 0.12 * smoothstep(0.3, 0.75, fine.b);
        float k = (pow(e, 6.0) * smoothstep(1.0, 0.9, e) * 1.6 + 0.035 + 0.10 * e * e) * (0.12 + 1.9 * lace) * smoothstep(0.25, 0.6, broad.r);
        k *= smoothstep(10.0, 160.0, vFar); // it goes past me as a breath, not as a wall
        gl_FragColor = vec4(uColor * k * uPower, 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  return mesh;
}

const placeOf = Object.fromEntries(THINGS.map(({ id, place: where }) => [id, where]));

export function createPlaces() {
  const group = new THREE.Group();
  const port = createSun({ rgb: [1, 0.72, 0.4], radius: PORT.radius });
  place(port.group, PORT.center);
  const pink = createPink();
  place(pink.group, STAR);
  const nest = createNest();
  place(nest.group, STAR);
  const pillars = createPillars(STAR);
  pillars.within(pink.group);
  const twins = ['blue', 'green'].map((who, i) => createSun({ rgb: BLOSSOMS[who], radius: TWINS.radii[i] }));
  const aurora = createAurora();
  const hole = createHole();
  const falling = createFalling();
  const torn = createTorn();
  const shore = createShore();
  const heats = Array.from({ length: 4 }, createHeat);

  const portFirst = drawnBefore([port.group], -2); // from inside the nebula, and from below the sea
  const both = [...twins.map((one) => one.group), aurora.group];
  const twinsFirst = [drawnBefore(both, -2), drawnBefore(both, -3)]; // from this side of the nebula, whose veils lie over them, or from beyond the black hole with its whirl
  const pinkFirst = drawnBefore([pink.group], -2);
  const pair = createPair();
  const gates = createGates();
  const thread = createThread();
  const beams = createBeams();
  const dust = createDustPlace();
  const harp = createHarp();
  let mine = 0;
  let open = null; // the way to the center: the dust before it has cleared

  // Starlight on its way: threads that run past me, away from the star, while my leaves can catch them.
  const wind = createDust();
  const blown = new THREE.Vector3();
  const windRgb = new THREE.Color(1, 0.8, 0.5);
  const heading = new THREE.Vector3(0, 0, -1);
  // The empty place at the center: a ring of light in my own color, as wide as a ship. It beats like a heart.
  const ring = new THREE.Group();
  const circle = createPool([1, 0.56, 0.24], 26, 6);
  circle.mesh.position.y = -9;
  const inside = glowSprite([1, 0.78, 0.45], 40);
  ring.add(circle.mesh, inside);
  place(ring, standsAt(null));

  group.add(port.group, pink.group, nest.group, pillars.group, ...twins.map((one) => one.group), aurora.group, hole.group, falling, torn, shore.group, ...heats, pair.group, gates.group, thread.mesh, beams.group, ...dust.objects, harp.group, wind, ring);
  const near = (p, center, far) => Math.hypot(p.x - center.x, p.y - center.y, p.z - center.z) < far;
  return {
    group,
    /** Once, before the game begins. */
    make(renderer) { pillars.make(renderer); },
    /** Clouds are drawn first, each on a picture of its own. */
    paint(how) { if (pillars.group.visible) pillars.paint(how); },
    twins, pink, nest, port, hole, ring: { set(k) { mine = k; const beat = 0.8 + 0.2 * Math.sin(SHARED.uTime.value * 2.2); ring.visible = k > 0.004; circle.uniforms.uPower.value = 2 * k * beat; circle.uniforms.uHum.value = 0.3 * k; inside.material.uniforms.uPower.value = 0.5 * k * beat; } },
    /** @param stage what is remembered now @param mask which of the real things a scene hides, `{ pink, twins, nest }` */
    update({ state, dt, camera, stage, mask, events, reducedMotion }) {
      const eye = camera.position;
      const time = SHARED.uTime.value;
      const { ship, sail } = state;
      const only = stage.on && stage.id !== 'slow-after' ? placeOf[stage.id] : null; // a scene shows nothing of the other places
      const shown = (id) => !only || only === id;
      setLens(camera, shown('slow') ? 1 : 0);
      if (shown('shore')) port.set(1, camera); else port.group.visible = false;
      shore.update({
        state, ship: ship.position, light: stage.on ? 0 : 0.5 + state.light / 200,
        shown: shown('shore') ? 1 - smooth(1900, 2500, Math.hypot(eye.x, eye.y, eye.z + 900)) : 0,
      });
      const toStar = Math.hypot(eye.x - STAR.x, eye.y - STAR.y, eye.z - STAR.z);
      pillars.group.visible = shown('nursery') && toStar < 4800;
      const toTwins = Math.hypot(eye.x - TWINS.center.x, eye.y - TWINS.center.y, eye.z - TWINS.center.z);
      const under = shore.group.visible && eye.y < SEA;
      portFirst((pillars.group.visible && toStar < 1900) || under);
      const beyond = toTwins > Math.hypot(eye.x - SLOW.center.x, eye.y - SLOW.center.y, eye.z - SLOW.center.z);
      const veiled = !beyond && ((pillars.group.visible && toTwins > toStar) || under);
      twinsFirst[veiled ? 1 : 0](false); // each remembers the order it found, so one lets go before the other takes hold
      twinsFirst[0](veiled);
      twinsFirst[1](beyond);
      pillars.uniforms.uShown.value = 1 - smooth(3600, 4800, toStar);
      pillars.uniforms.uShip.value.copy(stage.on ? stage.light : ship.position);
      pillars.uniforms.uShipRgb.value.setRGB(...(stage.on ? stage.rgb : [1, 0.62, 0.3])).multiplyScalar(stage.on ? 2.4 * stage.power : 0.5 + state.light / 200 + 0.4 * state.flock.filter(({ home }) => home === null).length);
      pillars.uniforms.uStarRgb.value.setRGB(1, 0.42, 0.62).multiplyScalar(mask.pinkShare ?? 1);
      if (!mask.pink && shown('nursery')) pink.set(1, camera); else pink.group.visible = false;
      nest.group.visible = !mask.nest && shown('nursery') && near(eye, STAR, 2600);
      if (nest.group.visible) nest.set(1, 0);
      twins.forEach((one, i) => {
        seenAround(place(one.group, twinAt(i, state.turned)).position, camera);
        if (mask.twins || !shown('twins')) one.group.visible = false; else one.set(1, camera);
      });
      aurora.update(mask.twins || !shown('twins') ? 0 : 1 - smooth(3200, 5200, toTwins), state.turned);
      hole.group.visible = shown('slow');
      falling.visible = torn.visible = shown('slow') && near(eye, SLOW.center, 2600);

      heats.forEach((mesh, i) => {
        const wave = stage.on ? null : state.waves[i];
        mesh.visible = Boolean(wave) && near(eye, TWINS.center, 3200);
        if (!mesh.visible) return;
        place(mesh, twinAt(wave.from, state.turned));
        mesh.scale.setScalar(wave.radius);
        const [r, g, b] = lightOf(BLOSSOMS[wave.from ? 'green' : 'blue']);
        mesh.material.uniforms.uColor.value.setRGB(r + 0.22, g + 0.12, b + 0.1);
        mesh.material.uniforms.uPower.value = 1.5 * (1 - smooth(T.twins.dies * 0.55, T.twins.dies, wave.radius)) * smooth(TWINS.radii[0], TWINS.radii[0] * 1.5, wave.radius);
      });

      gates.update({ state, dt, events, visible: !stage.on });
      thread.update({ state, dt, visible: !stage.on || stage.id === 'slow-after' });
      beams.update({ state, dt, visible: !stage.on });
      dust.update({ state, dt, camera, stage });
      const toCenter = Math.hypot(eye.x - CENTER.center.x, eye.y - CENTER.center.y, eye.z - CENTER.center.z);
      const clear = state.done.stay ? 1 : 0.12;
      open = open === null ? clear : open + (clear - open) * toward(dt, 0.5);
      harp.update({ state, dt, shown: shown('center') ? (stage.on ? 0.7 : 1) * open * (1 - smooth(3000, 5600, toCenter)) : 0, mine: 0.6 * mine, all: stage.on ? 0.12 : state.phase === 'leaving' || state.phase === 'end' ? 0.03 : state.done.center ? 0.2 : 0 }); // as I leave, only a trace: then the ships are what shines
      pair.update({ state, dt, camera, visible: !stage.on && near(eye, TWINS.center, 2600) });

      // Which star the light comes from gives it its color.
      let best = null;
      for (const star of starsOf(state)) {
        const share = star.light * (1 - Math.hypot(star.center.x - ship.position.x, star.center.y - ship.position.y, star.center.z - ship.position.z) / star.reach);
        if (share > 0 && (!best || share > best.share)) best = { share, id: star.id };
      }
      const rgb = { port: [1, 0.74, 0.42], pink: BLOSSOMS.sheltered, blue: BLOSSOMS.blue, green: BLOSSOMS.green, hole: [1, 0.8, 0.6] }[best?.id] ?? (best ? [1, 0.82, 0.55] : null);
      if (rgb) windRgb.lerp(new THREE.Color(...rgb), toward(dt, 1.5));
      heading.lerp(blown.set(sail.way.x, sail.way.y, sail.way.z), toward(dt, 2)).normalize();
      const { uDrift, uEye, uStreak, uColor } = wind.material.uniforms;
      const rush = 34 + 90 * sail.light;
      for (const axis of ['x', 'y', 'z']) uDrift.value[axis] = (uDrift.value[axis] + heading[axis] * rush * dt) % 150;
      uEye.value.copy(eye);
      const long = reducedMotion ? 0.02 : 0.15;
      uStreak.value.copy(heading).multiplyScalar(rush * long).addScaledVector(blown.copy(ship.velocity), -0.05);
      uColor.value.copy(windRgb).multiplyScalar(2.1 * sail.light * (0.35 + 0.65 * sail.power));
      wind.visible = sail.light > 0.01 && !stage.on;
    },
  };
}

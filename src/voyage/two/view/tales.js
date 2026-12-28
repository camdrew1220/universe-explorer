// Draws what the ships of Chapter 2 remember. two/tales.js says who is where at each second, and
// where the camera stands. In `present` the earlier scene has just melted into what stands here.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { TUNING as T } from '../../tuning.js';
import { cameraAt, ECHOES, LAST, shipAt, trackAt, youngAt } from '../../rules/echoes.js';
import { createRandom, mix, smooth } from '../../rules/math.js';
import { createBraid } from '../../view/gift.js';
import { createPod, podWood } from '../../view/garden.js';
import { createVeil } from '../../view/grown/veil.js';
import { createLivingShip } from '../../view/lost.js';
import { glowPoints, glowSprite, lightOf, NOISE, SHARED } from '../../view/materials.js';
import { ARC, at, CROWN, GAP, NEST, TWINS } from '../map.js';
import { COMES, glimpseAt, glimpseMelt, HERE as MINE, namesOf, partOf, pouredAt, presentView, sunAt, TALES, turnsAt } from '../tales.js';
import { createAges } from './ages.js';
import { createNest, createPink } from './places.js';
import { createBirth } from './birth.js';
import { createPool, createThread } from './circle.js';
import { createFlock } from './flock.js';
import { createStrand } from './strand.js';
import { GRAIN } from '../../view/places/grain.js';
import { createSun } from './suns.js';

const GRAINS = 110;
const UP = new THREE.Vector3(0, 1, 0);
const set = (target, { x, y, z }) => target.set(x, y, z);

/** Whose color each has at the center (BLOSSOMS). */
const COLORS = { held: 'ring', turned: 'storm', small: 'sheltered', know: 'know', blue: 'blue', green: 'green', slept: 'seeds', stayed: 'moon' };
/** Light that one gives to another. `pose` as in view/memories.js, one heartbeat after another. */
function createGiving(rgb, goal) {
  const grains = glowPoints({ count: GRAINS, sizeMin: 1.6 });
  grains.points.renderOrder = 8;
  const braid = createBraid();
  braid.uniforms.uStart.value.setRGB(...rgb).multiplyScalar(0.9);
  braid.uniforms.uGoal.value.setRGB(...goal);
  const list = Array.from({ length: GRAINS }, (_, i) => ({ p: (i * 0.618) % 1, a: i * 2.4, wide: (i * 0.377) % 1, size: 0.6 + ((i * 0.733) % 1) }));
  const heading = new THREE.Vector3();
  const spot = new THREE.Vector3();
  return {
    objects: [grains.points, braid.mesh],
    pose(from, to, t, seconds, scale = 1, power = 1, rise = 0.32) {
      grains.points.visible = braid.mesh.visible = t > 0 && t < 1;
      if (t <= 0 || t >= 1) return;
      const u = braid.uniforms;
      const reach = from.distanceTo(to);
      heading.subVectors(to, from).normalize();
      u.uFrom.value.copy(from);
      u.uTo.value.copy(to);
      u.uMiddle.value.copy(from).lerp(to, 0.45).addScaledVector(UP, reach * rise);
      u.uSide.value.crossVectors(heading, UP).normalize();
      u.uUp.value.crossVectors(u.uSide.value, heading);
      u.uHead.value = smooth(0, 0.16, t) * 1.13;
      u.uTail.value = 1.1 * smooth(0.84, 1, t);
      u.uWide.value = 8 * scale;
      u.uThin.value = 1.25 * scale;
      u.uBeats.value = seconds * T.give.beats * 1.1;
      u.uPower.value = 1.3 * power;
      const time = SHARED.uTime.value;
      list.forEach((grain, i) => {
        const e = t * 1.6 - grain.p * 0.6;
        if (e <= 0 || e >= 1) { grains.hide(i); return; }
        spot.copy(from).multiplyScalar((1 - e) ** 2).addScaledVector(u.uMiddle.value, 2 * e * (1 - e)).addScaledVector(to, e * e);
        const wide = 16 * scale * grain.wide * Math.sin(Math.PI * Math.min(1, e + 0.05));
        const around = grain.a + e * 4 + time * 0.7;
        spot.addScaledVector(u.uSide.value, Math.cos(around) * wide).addScaledVector(u.uUp.value, Math.sin(around) * wide);
        const k = smooth(0, 0.1, e) * smooth(1, 0.92, e) * (0.65 + 0.35 * Math.sin(time * 6 + i)) * 1.5 * power;
        grains.set(i, spot.x, spot.y, spot.z, (rgb[0] * 0.8 + 0.25) * k, (rgb[1] * 0.8 + 0.16) * k, (rgb[2] * 0.8 + 0.08) * k, (0.9 + grain.size) * scale);
      });
      grains.done();
    },
  };
}

/** @param cast the ships that return (cast.js) */
export function createTales(cast) {
  const group = new THREE.Group();
  const stands = Object.fromEntries(Object.keys(TALES).map((id) => { const one = new THREE.Group(); one.visible = false; group.add(one); return [id, one]; }));
  const add = (id, ...objects) => stands[id].add(...objects);
  for (const [id, stand] of Object.entries(stands)) if (id !== 'slow-after') set(stand.position, id === 'twins-memory' ? TWINS.center : at(id));

  // The sky of long ago, wherever a tale lies far back.
  const longAgo = createAges();
  group.add(longAgo.group);

  /** Each ship that becomes a star in a tale opens like a flower and catches fire. */
  const births = [];
  const birth = (id, who, from, options) => { const made = createBirth({ rgb: lightOf(from), ...options }); add(id, made.group); births.push({ id, made, sun: TALES[id].suns.find((one) => one.who === who) }); };
  const seen = new THREE.Vector3();
  function bear(id, who, center, seconds) {
    const one = births.find((each) => each.id === id && each.sun.who === who);
    const share = sunAt(id, who, seconds);
    seen.copy(stage.eye).sub(stands[id].position).applyAxisAngle(UP, -stands[id].rotation.y);
    one.made.pose({ center, eye: seen, opens: smooth(0.02, 0.6, share), shine: smooth(0.01, 0.2, share) * (1 - smooth(0.62, 1, share)), age: seconds - one.sun.fire });
  }

  // The Nursery.
  const pink = createPink();
  const nest = createNest();
  const shield = createVeil({ petals: 9, rgb: lightOf(BLOSSOMS.sheltered) });
  shield.mesh.rotation.y = Math.PI;
  shield.mesh.renderOrder = 8;
  const guests = createFlock(TALES['nursery-star'].flock);
  const SPARKS = 220;
  const sparks = ['nursery-star', 'twins-memory'].map((id) => { const made = glowPoints({ count: SPARKS, sizeMin: 1.6 }); made.points.renderOrder = 8; add(id, made.points); return made; });
  add('nursery-star', pink.group, nest.group, shield.mesh, guests.group);
  birth('nursery-star', 'pink', BLOSSOMS.sheltered, { radius: 60, petals: false, core: [1, 0.88, 0.82] });
  // The Twins.
  const twins = TALES['twins-memory'].suns.map(({ who }, i) => createSun({ rgb: BLOSSOMS[who], radius: TWINS.radii[i] }));
  const between = createGiving(lightOf(BLOSSOMS.blue), lightOf(BLOSSOMS.green));
  const strand = createStrand(lightOf(BLOSSOMS.blue), lightOf(BLOSSOMS.green));
  add('twins-memory', ...twins.map((one) => one.group), ...between.objects, strand.mesh);
  TALES['twins-memory'].suns.forEach(({ who }, i) => birth('twins-memory', who, BLOSSOMS[who], { radius: TWINS.radii[i] * 0.62, core: i ? [1, 1, 0.8] : [0.88, 0.95, 1] }));
  // The Slow Place.
  const others = createFlock(TALES['slow-ship'].flock);
  /** My own light, coming from far off. */
  const lamp = glowSprite([1, 0.72, 0.36], 40);
  lamp.renderOrder = 8;
  add('slow-ship', others.group, lamp);
  // The One Who Saved Its Light.
  const tale = TALES['stay-ship'];
  const ages = tale.suns.map((sun) => {
    const made = createSun({ rgb: sun.rgb, radius: sun.size });
    made.group.position.set(...sun.at);
    const ship = createLivingShip({ size: sun.ship.size, blossoms: sun.who === 'ageOne' ? 'ring' : 'storm', seed: sun.who === 'ageOne' ? 61 : 62, fine: { core: [1, 0.9, 0.7], throat: sun.who === 'ageOne' ? [1, 0.42, 0.06] : [0.35, 0.1, 0.95], form: [1, 0.3, 1, 0], sap: lightOf(sun.rgb) } });
    add('stay-ship', made.group, ship.group);
    birth('stay-ship', sun.who, sun.rgb, { radius: sun.size });
    return { sun, made, ship };
  });
  const moon = new THREE.Group();
  moon.position.set(tale.moon.x, tale.moon.y, tale.moon.z);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(tale.moon.size, 72, 48), new THREE.ShaderMaterial({ // lit from one side, so that it is seen to be a world
    uniforms: { uNoise: SHARED.uNoise },
    vertexShader: 'varying vec3 vAt; void main() { vAt = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${NOISE}${GRAIN} varying vec3 vAt;
      float high(vec3 p) { return 0.6 * grain(TURN_A * p * 0.7).r + 0.28 * grain(TURN_B * p * 1.9).r + 0.12 * grain(TURN_A * p * 5.3).r + 0.05 * grain(TURN_B * p * 13.0).r; }
      void main() {
        float land = layers(vAt * 2.6), fine = high(vAt * 1.6), crack = smoothstep(0.02, 0.0, abs(layers(vAt * 1.7 + 7.0) - 0.48));
        // Hills and hollows, by how the light falls on them.
        vec3 slope = vec3(high(vAt + vec3(0.012, 0.0, 0.0)), high(vAt + vec3(0.0, 0.012, 0.0)), high(vAt + vec3(0.0, 0.0, 0.012))) - high(vAt);
        vec3 n = normalize(vAt - 9.0 * (slope - vAt * dot(slope, vAt)));
        float day = smoothstep(-0.25, 1.0, dot(n, normalize(vec3(0.75, 0.6, -0.35))));
        vec3 c = mix(vec3(0.02, 0.028, 0.04), vec3(0.085, 0.1, 0.12), smoothstep(0.35, 0.65, land)) * (0.35 + 1.3 * fine) + vec3(0.1, 0.13, 0.16) * crack;
        // The same black glass as where I found them, with its thin bands of color.
        float level = land * 6.0 + 0.5 * fine, line = abs(fract(level) - 0.5), hue = floor(level);
        vec3 band = 0.5 + 0.5 * cos(vec3(0.0, 2.1, 4.2) + hue * 1.9 + 3.0 * vAt.y);
        band = mix(vec3(dot(band, vec3(0.33))), band, 0.55);
        c += band * (0.17 * smoothstep(0.03, 0.0, line) + 0.045 * smoothstep(0.24, 0.0, line)) * smoothstep(0.2, 0.7, high(vAt * 0.8 + 0.4) * 1.3);
        gl_FragColor = vec4(c * (0.07 + 0.72 * day), 1.0);
      }`,
  }));
  const silk = podWood();
  const sleepers = [-1, 1].map((side) => {
    const pod = createPod(silk);
    // On the side that looks at the ship, on top, where one can see them from afar.
    const spot = new THREE.Vector3(side * 0.12, 0.72, -0.69).normalize();
    pod.mesh.position.copy(spot).multiplyScalar(tale.moon.size - 1);
    pod.mesh.quaternion.setFromUnitVectors(UP, spot);
    pod.mesh.scale.setScalar(4.4);
    const light = glowSprite(BLOSSOMS.seeds, 34);
    light.position.copy(spot).multiplyScalar(tale.moon.size + 14);
    light.renderOrder = 6;
    moon.add(pod.mesh, light);
    return { pod, light };
  });
  moon.add(globe);
  const random = createRandom(29);
  const strewn = Array.from({ length: 90 }, () => [random(), random(), random()]);
  const saved = glowPoints({ count: 90, sizeMin: 1.8 });
  const tries = createGiving(lightOf(BLOSSOMS.moon), [0.5, 0.42, 0.2]);
  const last = createGiving(lightOf(BLOSSOMS.moon), [1, 0.76, 0.42]);
  const PETALS = 150;
  const petals = glowPoints({ count: PETALS, sizeMin: 1.6 });
  petals.points.renderOrder = 8;
  /** What it gave me, once I have it. */
  const full = glowSprite([1, 0.74, 0.42], 40);
  full.renderOrder = 8;
  add('stay-ship', moon, saved.points, petals.points, full, ...last.objects, ...tries.objects);

  // The Center.
  const seeds = new THREE.Group(); // The Two Who Slept, as they always were: side by side, closed
  const pods = [-1, 1].map((side) => { const pod = createPod(silk); pod.mesh.scale.setScalar(4.8); pod.mesh.position.set(side * 13, -19, 0); pod.mesh.rotation.z = -side * 0.14; seeds.add(pod.mesh); return pod; });
  const sleeping = glowSprite(BLOSSOMS.seeds, 44);
  seeds.add(sleeping);
  /** Under each of them a pool of its own light, and the thread that ties them together. One more place is free (places.js). */
  const floor = new THREE.Group();
  const low = (id) => ARC[id].y - (id === 'stayed' ? 16 : id === 'slept' ? 24 : 9);
  const circles = Object.fromEntries(Object.keys(ARC).map((id) => {
    const pool = createPool(lightOf(BLOSSOMS[COLORS[id]]), id === 'stayed' ? 40 : id === 'slept' ? 30 : 26, 5 + (Object.keys(ARC).indexOf(id) * 3) % 5);
    pool.mesh.position.set(ARC[id].x, low(id), ARC[id].z);
    floor.add(pool.mesh);
    return [id, pool];
  }));
  const open = createPool(lightOf(BLOSSOMS.mine), 26, 6); // the free place
  open.mesh.position.set(GAP, -9.4, 0);
  floor.add(open.mesh);
  const free = { at: new THREE.Vector3(GAP, -9, 0), rgb: lightOf(BLOSSOMS.mine) };
  const spotOf = (id) => ({ at: new THREE.Vector3(ARC[id].x, low(id), ARC[id].z), rgb: lightOf(BLOSSOMS[COLORS[id]]) });
  const thread = createThread([[...['held', 'turned', 'small', 'know'].map(spotOf), free], [...['green', 'blue', 'slept', 'stayed'].map(spotOf), free]]);
  floor.add(thread.mesh);
  add('center-heart', floor);
  const poured = createGiving(lightOf(BLOSSOMS.mine), lightOf(BLOSSOMS.mine));
  const mineGlow = glowSprite([1, 0.6, 0.26], 100); // my own light, among theirs
  mineGlow.renderOrder = 6;
  add('center-heart', mineGlow, ...poured.objects);

  // Whoever stands in the world today, between the scenes.
  const real = Object.fromEntries([['stay', 'stay-ship'], ['know', 'slow-ship'], ['center', 'center-heart']].map(([id, thing]) => { const stand = new THREE.Group(); set(stand.position, at(thing)); return [id, { stand }]; }));
  group.add(...Object.values(real).map(({ stand }) => stand));

  const stage = { on: false, mine: false, id: null, part: null, eye: new THREE.Vector3(), look: new THREE.Vector3(), light: new THREE.Vector3(), rgb: [1, 1, 1], power: 0, cold: 0, curtain: 0, sun: { on: false, way: new THREE.Vector3(), power: 0, rgb: [1, 1, 1] }, watch: 0, hush: 0, melt: 0, hides: {}, crown: null, wheel: null, tone: null };
  const names = [];
  const heart = [new THREE.Vector3(), new THREE.Vector3()];
  const spot = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const beside = new THREE.Vector3();
  const pose = (one, seconds) => shipAt(one, seconds);
  const who = { 'nursery-star': ['small'], 'twins-memory': ['blue', 'green'], 'slow-ship': ['know'], 'stay-ship': ['stayed'] };
  let was = null;

  /** Fire that rises and falls all around a new star. */
  function shower(made, center, k, seconds, rgb, reach) {
    made.points.visible = k > 0.01;
    if (!made.points.visible) return;
    for (let i = 0; i < SPARKS; i++) {
      const a = i * 2.39996;
      const y = 1 - (2 * (i + 0.5)) / SPARKS;
      const r = Math.sqrt(1 - y * y);
      const t = (seconds * 0.27 + i * 0.6180) % 1;
      const far = reach * (0.9 + 1.7 * (1 - (1 - t) ** 2.2));
      const own = k * smooth(0, 0.1, t) * (1 - t) ** 1.3 * 1.5;
      made.set(i, center.x + Math.cos(a) * r * far, center.y + y * far - 22 * t * t, center.z + Math.sin(a) * r * far, (rgb[0] + 0.3) * own, (rgb[1] + 0.15) * own, (rgb[2] + 0.1) * own, 2.2 + 2 * ((i * 0.37) % 1));
    }
    made.done();
  }

  const scenes = {
    'nursery-star'(seconds, poses, view) {
      const script = TALES['nursery-star'];
      const share = sunAt('nursery-star', 'pink', seconds);
      pink.set(share, view);
      nest.set(trackAt(script.seeds, seconds), trackAt(script.cold, seconds));
      const k = trackAt(script.shield, seconds);
      shield.mesh.visible = k > 0.01 && share < 0.98;
      shield.mesh.position.copy(heart[0]).z -= 10;
      shield.mesh.scale.setScalar(112);
      shield.uniforms.uPower.value = 0.95 * k * (1 - smooth(0.5, 1, share));
      shield.uniforms.uShut.value = 0.9 * smooth(0, 1, k);
      guests.pose(seconds);
      bear('nursery-star', 'pink', heart[0], seconds);
      shower(sparks[0], heart[0], smooth(30.8, 32.4, seconds) * (1 - 0.4 * smooth(39, 42, seconds)), seconds, lightOf(BLOSSOMS.sheltered), 62);
      stage.power = poses[0].light * (1 + 2.6 * share);
    },
    'twins-memory'(seconds, poses, view) {
      const script = TALES['twins-memory'];
      twins.forEach((one, i) => { one.group.position.copy(heart[i]); one.set(sunAt('twins-memory', i ? 'green' : 'blue', seconds), view); });
      for (const [i, one] of ['blue', 'green'].entries()) bear('twins-memory', one, heart[i], seconds);
      strand.pose(spot.copy(heart[0]), goal.copy(heart[1]), { torn: trackAt(script.strand, seconds), slack: 4 + 0.05 * heart[0].distanceTo(heart[1]), power: 0.85 * (1 - smooth(34.4, 36, seconds)) });
      const [gift] = script.gifts;
      between.pose(heart[0], heart[1], (seconds - gift.start) / (gift.end - gift.start), seconds - gift.start);
      shower(sparks[1], heart[0].clone().lerp(heart[1], 0.5), smooth(33.6, 35, seconds) * (1 - smooth(37.5, 39, seconds)), seconds, [0.6, 0.85, 0.8], 70);
      stage.light.copy(poses[0].light >= poses[1].light ? heart[0] : heart[1]);
      stage.power = Math.max(poses[0].light, poses[1].light) * 1.2;
    },
    'slow-ship'(seconds, _, view, shipView) {
      others.pose(seconds);
      shipView.heart(goal);
      const far = goal.distanceTo(view.position);
      lamp.visible = stage.mine;
      lamp.position.copy(goal).sub(stands['slow-ship'].position);
      lamp.material.uniforms.uSize.value = Math.max(34, 0.11 * far);
      lamp.material.uniforms.uPower.value = 0.25 + 1.1 * smooth(90, 400, far);
    },
    'stay-ship'(seconds, poses, view, shipView) {
      ages.forEach(({ sun, made, ship }) => {
        const share = sunAt('stay-ship', sun.who, seconds);
        const start = sun.moments.find(([, value]) => value > 0)[0];
        made.set(share, view);
        const come = smooth(start - 9, start - 3, seconds);
        bear('stay-ship', sun.who, made.group.position, seconds);
        ship.group.visible = seconds < start + 1.6 && come > 0;
        ship.pose({ x: sun.at[0] * (1.9 - 0.9 * come), y: sun.at[1] + 60 * (1 - come), z: sun.at[2] + 160 * (1 - come), turn: 180 + 180 * smooth(start - 4, start - 2.4, seconds), spread: smooth(start - 3, start - 1, seconds), lit: 1, open: 1, light: 1.3 + smooth(start - 2, start, seconds) });
      });
      moon.visible = seconds < tale.dusk;
      const theirs = trackAt(tale.moon.lights, seconds);
      for (const { pod, light } of sleepers) { pod.pose(0); light.material.uniforms.uPower.value = 0.75 * theirs * (0.85 + 0.15 * Math.sin(SHARED.uTime.value * 1.3)); light.material.uniforms.uSize.value = Math.max(34, 0.045 * light.getWorldPosition(spot).distanceTo(stage.eye)); }
      silk.userData.uniforms.uThrough.value.setRGB(1.05, 0.75, 0.42).multiplyScalar(theirs);
      silk.userData.uniforms.uLift.value.setRGB(0.06, 0.05, 0.035);
      const [gift] = tale.gifts;
      shipView.heart(goal).sub(stands['stay-ship'].position);
      const k = trackAt(tale.motes, seconds);
      saved.points.visible = k > 0.01;
      if (saved.points.visible) {
        for (let i = 0; i < 90; i++) {
          const [when, around, high] = strewn[i];
          const t = (seconds * 0.16 + when) % 1;
          const a = around * Math.PI * 2 + t * 1.4;
          const far = 150 * (1 - t) ** 1.6 + 4;
          const own = k * smooth(0, 0.2, t) * 1.2;
          saved.set(i, heart[0].x + Math.cos(a) * far, heart[0].y + (high - 0.5) * far * 1.2, heart[0].z + Math.sin(a) * far, 1.4 * own, 0.95 * own, 0.4 * own, 3);
        }
        saved.done();
      }
      full.position.copy(goal);
      full.material.uniforms.uPower.value = 0.2 * smooth(gift.start + 2, gift.end - 1, seconds);
      // What it saved for so long comes to me: petals of light that circle my ship and sink into it.
      const comes = seconds - gift.start - 2;
      petals.points.visible = comes > 0 && comes < 13;
      if (petals.points.visible) {
        const { size } = shipView.shown;
        for (let i = 0; i < PETALS; i++) {
          const born = 6.4 * ((i * 0.618) % 1);
          const t = (comes - born) / (4.6 + 1.6 * ((i * 0.377) % 1));
          if (t <= 0 || t >= 1) { petals.hide(i); continue; }
          const a = i * 2.39996 + comes * (0.5 + 1.1 * t);
          const far = size * (8.5 * (1 - t) ** 0.8 + 1.4) * (0.75 + 0.5 * ((i * 0.733) % 1));
          const high = size * 3.4 * (((i * 0.271) % 1) - 0.45) * (1 - 0.7 * t);
          const own = 2 * smooth(0, 0.18, t) * smooth(1, 0.8, t) * (0.75 + 0.25 * Math.sin(comes * 5 + i));
          const warm = smooth(0.1, 0.8, t); // from its color to mine
          petals.set(i, goal.x + Math.cos(a) * far, goal.y + high + 0.2 * far * Math.sin(a + 0.8), goal.z + Math.sin(a) * far, mix(0.3, 1, warm) * own, mix(1, 0.62, warm) * own, mix(0.8, 0.26, warm) * own, 2.2 + 2.6 * ((i * 0.53) % 1));
        }
        petals.done();
      }
      last.pose(spot.copy(heart[0]).setY(heart[0].y + 8), goal, (seconds - gift.start) / (gift.end - gift.start), seconds - gift.start, 2.7);
      const sent = (seconds - tale.tries.start) / (tale.tries.end - tale.tries.start);
      tries.pose(spot.copy(heart[0]).setY(heart[0].y + 8), seen.set(heart[0].x, heart[0].y + 8, heart[0].z).lerp(moon.position, tale.tries.reach), sent, seconds - tale.tries.start, 4, 1.5 * (1 - smooth(0.45, 0.95, sent)), 0.07);
      stage.power = Math.max(0.5 * poses[0].light, 0.06);
      // At the end the light it gave me shines back on it.
      const back = smooth(gift.start + 4, gift.end + 0.6, seconds);
      if (back > 0) {
        stage.light.lerp(shipView.heart(goal).sub(stands['stay-ship'].position).add(spot.set(-10, 8, -34)), back);
        stage.rgb = [0, 1, 2].map((i) => mix(cast.get('stayed').rgb[i], [1, 0.66, 0.34][i], back));
        stage.power = mix(stage.power, 3.4, back);
      }
    },
  };

  let kin = null; // the flowers of those I have met, on my own ship (kin.js)
  /** Everyone at the center, at a moment of that scene. Also used when it is over. @param fade 1, and 0 when they are gone */
  let gathered = -9; // when they were last drawn
  function gather(seconds, stand, view, shipView, fade = 1) {
    const { looks } = TALES['center-heart'];
    const back = trackAt(looks, seconds);
    const cut = SHARED.uTime.value - gathered > 0.3;
    gathered = SHARED.uTime.value;
    if (floor.parent !== stand) stand.add(floor);
    const chain = smooth(...TALES['center-heart'].ties, seconds);
    thread.uniforms.uHead.value = chain * 1.03;
    thread.uniforms.uPower.value = (chain > 0 ? 0.8 : 0) * fade;
    stage.comes = {};
    open.uniforms.uPower.value = 0.7 * (stage.shown ?? 0);
    open.uniforms.uHum.value = pouredAt('center-heart', seconds);
    let brightest = 0;
    for (const [id, comes] of COMES) {
      const { x, y, z } = ARC[id];
      const since = seconds - comes;
      const rises = smooth(0, 2.4, since); // out of my ship, and to its place
      const light = smooth(0, 0.7, since) * fade;
      const present = light > 0.001;
      const turns = turnsAt(id);
      const turned = smooth(turns, turns + 2.6, seconds);
      const pool = circles[id];
      pool.mesh.visible = present && since > 2;
      pool.uniforms.uPower.value = 0.75 * smooth(2, 4.4, since) * fade;
      pool.uniforms.uHum.value = Math.exp(-(((since - 4.2) / 1.6) ** 2)) + smooth(turns, turns + 1, seconds) * (0.35 + 0.65 * smooth(turns + 6, turns + 1, seconds));
      stage.comes[id] = smooth(-0.9, 0.1, since) * (1 - smooth(0.6, 2, since));
      const grow = 0.1 + 0.9 * smooth(0.1, 2.7, since) ** 1.25;
      const one = id === 'slept' ? null : cast.get(id);
      if (present) {
        if (kin && shipView && id !== 'slept') kin.flower(id, spot).sub(stand.position); else if (shipView) shipView.pair(spot).sub(stand.position); else spot.set(MINE.x, MINE.y + 14, MINE.z + 8);
        goal.set(x, y, z);
        spot.lerp(goal, rises);
        spot.y += 40 * Math.sin(Math.PI * rises) + 14 * Math.sin(Math.PI * Math.min(1, 2 * rises)); // up and clear of my blossoms first
      }
      if (!one) {
        if (seeds.parent !== stand) stand.add(seeds);
        seeds.visible = present;
        seeds.position.copy(spot);
        seeds.scale.setScalar(grow);
        for (const pod of pods) pod.pose(0.025 * turned);
        silk.userData.uniforms.uThrough.value.setRGB(1.05, 0.78, 0.46).multiplyScalar(1.4 * light);
        silk.userData.uniforms.uLift.value.setRGB(0.3, 0.24, 0.15).multiplyScalar(light);
        sleeping.material.uniforms.uPower.value = 0.6 * light;
        continue;
      }
      if (one.group.parent !== stand) stand.add(one.group);
      one.group.visible = present;
      if (!present) continue;
      // It flies out, turns around to me, then to the dark, and once more to me.
      const way = (Math.atan2(x - MINE.x, z - MINE.z) * 180) / Math.PI;
      const away = way < 0 ? 0 : 360;
      const faces = mix(way + 180 * smooth(2, 3.8, since), away, turned);
      const eyeAt = view.position.distanceTo(goal.copy(spot).add(stand.position));
      one.pose({ x: spot.x, y: spot.y, z: spot.z, turn: mix(faces, way + 180, back), lean: 0, spread: mix(0.16, 1, turned), lit: 1, open: 1, light: light * (1.25 + 0.5 * turned),
        burn: id === 'small' ? 1 : 0, ember: id === 'small' ? 0.9 : 0, crest: 1.7 * fade, eye: 1, grow: grow * (id === 'stayed' ? 0.62 : 1) * (0.4 + 0.6 * fade) }, eyeAt, { ghost: 0.45, cut, aura: 0.45 });
      brightest = Math.max(brightest, light);
    }
    const { start, end } = TALES['center-heart'].pours;
    poured.pose(goal.set(0, -99, 0), spot.set(GAP, -8, 0), 0, 0);
    if (shipView && seconds > start && seconds < end) poured.pose(shipView.heart(goal).sub(stand.position), spot.set(GAP, -8, 0), (seconds - start) / (end - start), seconds - start, 1.2);
    return brightest;
  }

  /** @param list whose names, unless it is those of the scene itself */
  function nameThem(id, seconds, list = namesOf(id, seconds)) {
    names.length = 0;
    for (const { id: name, of, share, voice = null, words } of list) {
      let size = 9;
      const base = stands[id].position;
      if (of === 'recall') continue; // hangs under the ship of the earlier scene; see `recalled`
      if (of === 'present') { spot.copy(base); size = id === 'nursery-star' ? 48 : 17; } else if (TALES[id].arc) {
        const list = Array.isArray(of) ? of : [of];
        spot.set(0, 0, 0);
        for (const each of list) spot.add(each === 'slept' ? seeds.position : cast.get(each).ship.group.position);
        spot.divideScalar(list.length).add(base);
        size = list[0] === 'stayed' ? 19 : list[0] === 'know' ? 19 : 14; // clear of the pale roots
      } else {
        const list = Array.isArray(of) ? of : [of];
        spot.set(0, 0, 0);
        let grow = 1;
        for (const each of list) { const now = pose(TALES[id].ships[each], seconds); grow = now.grow ?? 1; spot.add(goal.set(now.x, now.y, now.z)); }
        spot.divideScalar(list.length);
        size = TALES[id].ships[list[0]].size * grow;
        if (id === 'slow-ship') size *= 1.7; // clear of its pale roots
        if (list.length > 1 && seconds > 33) size = 60; // two stars by now
        if (id === 'nursery-star' && seconds > 33) size = 34; // a star by now
        spot.applyAxisAngle(UP, stands[id].rotation.y).add(base);
      }
      names.push({ id: name, share, voice, words, at: spot.clone(), under: size * (TALES[id].arc && Array.isArray(of) && of.length > 1 ? 3.4 : 2.3), above: Boolean(TALES[id].arc) }); // at the center my own ship is below them
    }
  }

  /** The name of whoever has come, for the moment of another scene that shows meanwhile. */
  const glimpsed = (echo, { ship }) => namesOf(echo.id, echo.seconds).map((one) => ({ ...one, of: ship }));

  return {
    group, stage, names,
    /** @param made kin.js, once my ship is there */
    wear(made) { kin = made; },
    /** What is on the screen now, so that the picture can melt when that changes. */
    showing: ({ echo }) => (echo && glimpseAt(echo.id, echo.seconds)?.of) ?? 'now',
    /** For names and for the melting: the earlier scene whose picture must be drawn now, `{ id, seconds }`, or null. */
    recalled(state) {
      const { echo } = state;
      if (!echo) return null;
      const glimpse = glimpseAt(echo.id, echo.seconds);
      if (glimpse) return glimpse.of in ECHOES ? { id: glimpse.of, seconds: glimpse.seconds, glow: glimpse.glow, melt: glimpseMelt(echo.id, echo.seconds) } : null;
      const now = partOf(echo.id, echo.seconds);
      return now.part === 'recall' ? { id: TALES[echo.id].recall.of, seconds: now.seconds } : null;
    },
    /** The color of the ship that is being remembered in a tale, or null. */
    remembered({ echo }) {
      if (!echo) return null;
      const who = glimpseAt(echo.id, echo.seconds)?.name ?? (TALES[echo.id].glimpses && glimpseMelt(echo.id, echo.seconds) > 0 ? TALES[echo.id].glimpses.findLast(({ from }) => from <= echo.seconds)?.name ?? 'slept' : null) ?? (['recall', 'present'].includes(partOf(echo.id, echo.seconds).part) ? TALES[echo.id].name : null);
      return who ? lightOf(BLOSSOMS[COLORS[who === 'leave' ? 'stayed' : who === 'twins' ? 'blue' : who]]) : null;
    },
    /** The name in the earlier scene, and under what it hangs. */
    recalledName(state) {
      const glimpse = glimpseAt(state.echo.id, state.echo.seconds);
      if (glimpse) {
        const [one] = glimpsed(state.echo, glimpse);
        if (!one) return null;
        const { of, ship, seconds } = glimpse;
        return ship === 'seeds' ? { ...one, x: 39, y: -21, z: -23, of, under: 17 } : { ...one, ...shipAt(ECHOES[of].ships[ship], seconds), of, under: ECHOES[of].ships[ship].size * 2.3 };
      }
      const [shown] = namesOf(state.echo.id, state.echo.seconds);
      const { recall } = TALES[state.echo.id];
      const { seconds } = partOf(state.echo.id, state.echo.seconds);
      const { x, y, z } = recall.ship === 'last' ? youngAt(LAST, seconds) : shipAt(ECHOES[recall.of].ships[recall.ship], seconds);
      return shown ? { ...shown, x, y, z, of: recall.of, under: recall.ship === 'last' ? 7 : ECHOES[recall.of].ships[recall.ship].size * 2.3 } : null;
    },
    /** Before the camera is placed. @param curtain from two/tales.js */
    update({ state, camera, shipView, reducedMotion, curtain }) {
      const playing = state.echo;
      const glimpse = playing && glimpseAt(playing.id, playing.seconds);
      const echo = glimpse ? { id: glimpse.of, seconds: glimpse.seconds } : playing;
      const now = echo ? partOf(echo.id, echo.seconds) : { part: null, seconds: 0, melt: 0 };
      const on = now.part === 'present' || now.part === 'scene';
      Object.assign(stage, { on, part: now.part, id: on ? echo.id : null, curtain, melt: playing && now.part === 'scene' && TALES[playing.id].glimpses ? glimpseMelt(playing.id, playing.seconds) : now.melt, mine: false, crown: null, wheel: null, tone: null, hides: {}, watch: 0, hush: 0, cold: 0, comes: null });
      stage.sun.on = false;
      names.length = 0;
      for (const [id, stand] of Object.entries(stands)) stand.visible = stage.id === id;
      longAgo.group.visible = false;
      if (!on) { was = null; this.rest(state, camera); return; }
      const { id } = echo;
      const script = TALES[id];
      const stand = stands[id];
      if (id === 'twins-memory') stand.rotation.y = Math.PI - state.turned;
      const seconds = now.part === 'scene' ? echo.seconds : 0;
      stage.tone = script.tones.findLast(([from]) => from <= seconds)[1];
      if (script.crown) stage.crown = trackAt(script.crown, seconds);
      if (script.wheel) stage.wheel = trackAt(script.wheel, seconds);

      if (script.sky) { // up to where the crown stands. My ship is small, low and to the side, and hides nothing of it
        stage.mine = true;
        const p = set(spot, state.ship.position);
        const pole = goal.set(CROWN.x, CROWN.y, CROWN.z);
        const size = shipView.shown.size;
        const side = beside.set(-pole.z, 0, pole.x).normalize();
        stage.eye.copy(p).addScaledVector(pole, -62 * size).addScaledVector(side, 21 * size);
        stage.eye.y += 24 * size;
        stage.look.copy(stage.eye).addScaledVector(pole, 100);
        stage.light.copy(p);
        stage.power = 0.3;
        return;
      }

      // Where it is watched from.
      let look;
      if (now.part === 'present') {
        const { recall } = script;
        const then = recall.ship === 'last' ? youngAt(LAST, recall.from + recall.seconds) : shipAt(ECHOES[recall.of].ships[recall.ship], recall.from + recall.seconds);
        look = presentView(id, now.seconds, then);
      } else look = cameraAt(script, seconds, reducedMotion);
      if (now.part === 'scene' && script.close?.spans.some(([from, until]) => seconds >= from && seconds < until)) {
        const { x, y, z } = shipAt(script.mine, seconds);
        const k = shipView.shown.size / script.close.size;
        look = { ex: x + (look.ex - x) * k, ey: y + (look.ey - y) * k, ez: z + (look.ez - z) * k, lx: x + (look.lx - x) * k, ly: y + (look.ly - y) * k, lz: z + (look.lz - z) * k };
      }
      stage.eye.set(look.ex, look.ey, look.ez).applyAxisAngle(UP, stand.rotation.y).add(stand.position);
      stage.look.set(look.lx, look.ly, look.lz).applyAxisAngle(UP, stand.rotation.y).add(stand.position);
      stage.mine = Boolean(script.mine) && now.part === 'scene' && seconds >= script.mine.from;

      const view = { position: stage.eye };
      if (script.arc) {
        const light = gather(seconds, stand, view, shipView);
        stage.hides.center = true;
        shipView.heart(mineGlow.position).sub(stand.position);
        mineGlow.material.uniforms.uPower.value = 0.13 * (1 - pouredAt(id, seconds));
        stage.light.set(0, 30, -60).add(stand.position);
        stage.rgb = [1, 0.85, 0.65];
        stage.power = 0.5 * light;
        stage.ring = trackAt(script.ring, seconds);
        nameThem(id, seconds);
        return;
      }
      if (now.part === 'present') { // what stands here today
        stage.power = 0.8;
        stage.light.copy(stand.position);
        if (id === 'nursery-star') {
          stage.rgb = lightOf(BLOSSOMS.sheltered);
          stage.power = 6;
          scenes[id](script.seconds, [{ ...pose(script.ships[0], script.seconds) }], view);
          cast.get('small').group.visible = false;
          guests.group.visible = false;
          sparks[0].points.visible = false;
        } else {
          stage.hides.stayed = true;
          stage.rgb = lightOf(BLOSSOMS.moon);
          this.elder(stand, state, view, 0.6);
          for (const { made, ship } of ages) { made.set(0); ship.group.visible = false; }
          moon.visible = saved.points.visible = false;
          for (const object of [...last.objects, ...tries.objects]) object.visible = false;
          petals.points.visible = false;
          full.material.uniforms.uPower.value = 0;
        }
        nameThem(id, echo.seconds);
        return;
      }

      const poses = script.ships.map((one) => pose(one, seconds));
      const cut = was !== id;
      was = id;
      poses.forEach((one, i) => {
        const actor = cast.get(who[id][i]);
        if (actor.group.parent !== stand) stand.add(actor.group);
        actor.group.visible = true;
        heart[i].set(one.x, one.y, one.z);
        actor.pose(one, spot.copy(heart[i]).applyAxisAngle(UP, stand.rotation.y).add(stand.position).distanceTo(stage.eye), { cut });
        if (script.suns && sunAt(id, who[id][i] === 'small' ? 'pink' : who[id][i], seconds) > 0.9) actor.group.visible = false;
      });
      stage.light.copy(heart[0]);
      stage.rgb = cast.get(who[id][0]).rgb;
      stage.power = poses[0].light * (0.25 + 0.75 * poses[0].lit);
      if (id === 'stay-ship') { // its light, saved and never used, glows deep in its wood
        const inside = smooth(tale.dusk, tale.dusk + 0.1, seconds) * (1 - smooth(tale.gifts[0].start + 4.4, tale.gifts[0].end + 1, seconds));
        const { look: wood } = cast.get('stayed').ship;
        wood.uFill.value = Math.max(wood.uFill.value, inside);
        wood.uPower.value = Math.max(wood.uPower.value, 0.34 * inside);
      }
      stage.hides = { pink: id === 'nursery-star', nest: id === 'nursery-star', twins: id === 'twins-memory', know: id === 'slow-ship', stayed: id === 'stay-ship' };
      if (script.past) { const [gone, power] = [trackAt(script.past.gone, seconds), trackAt(script.past.power, seconds)]; longAgo.set({ eye: stage.eye, gone, power, turned: script.past.turns * seconds }); }
      scenes[id](seconds, poses, view, shipView);
      stage.light.applyAxisAngle(UP, stand.rotation.y);
      stage.light.y += id === 'stay-ship' ? 40 : 14;
      stage.light.add(stand.position);
      nameThem(id, echo.seconds, glimpse ? glimpsed(playing, glimpse) : undefined);
    },
    /** The One Who Saved Its Light, as it is today: withered, nearly out, and full of light it never used. @param given 0 to 1 */
    elder(stand, state, view, given = 0) {
      const one = cast.get('stayed');
      if (one.group.parent !== stand) stand.add(one.group);
      one.group.visible = true;
      const over = state.things['stay-ship'].awake;
      const beat = 0.5 + 0.5 * Math.sin(SHARED.uTime.value * 1.1);
      const light = over ? 0 : 0.1 + 0.05 * beat + 0.3 * given;
      one.pose({ turn: 0, spread: 0.7, lit: over ? 0 : 0.35 * given, open: 0.1 + 0.4 * given, light, crest: over ? 0 : 0.35 + 0.7 * given }, view.position.distanceTo(stand.position));
      const { look } = one.ship;
      if (!over) { look.uFill.value = 1; look.uPower.value = 0.3 + 0.16 * beat + 0.5 * given; } // full of light it never used
    },
    /** Between the scenes: whoever stands in the world today. */
    rest(state, camera) {
      const p = camera.position;
      const near = (id, far) => { const { x, y, z } = at(id); return Math.hypot(p.x - x, p.y - y, p.z - z) < far; };
      for (const { stand } of Object.values(real)) stand.visible = false;
      if (near('stay-ship', 2300)) {
        real.stay.stand.visible = true;
        const { given } = state.things['stay-ship'];
        this.elder(real.stay.stand, state, camera, Math.min(1, given / T.things.elder.needs));
      }
      if (near('slow-ship', 2300)) {
        real.know.stand.visible = true;
        const one = cast.get('know');
        if (one.group.parent !== real.know.stand) real.know.stand.add(one.group);
        one.group.visible = true;
        const { awake, given } = state.things['slow-ship'];
        const share = awake ? 1 : 0.35 * Math.min(1, given / T.things.soul.needs);
        // Its own time stands almost still: nothing about it moves.
        one.pose({ turn: 23, spread: 1, lit: 0.15 + 0.85 * share, open: 0.25 + 0.75 * share, light: 0.45 + 0.95 * share, eye: 0.3 + 0.7 * share }, p.distanceTo(real.know.stand.position));
      }
      // They stay as I sail past them, and fade behind me.
      const fade = state.phase === 'leaving' ? 1 - smooth(...T.leaving.fades, state.since) : state.phase === 'end' ? 0 : 1;
      if (state.done.center && fade > 0.01) { real.center.stand.visible = true; gather(99, real.center.stand, camera, null, fade); }
    },
  };
}

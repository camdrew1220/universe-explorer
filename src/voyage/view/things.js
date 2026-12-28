// Everything that can be given light: shelters under their arches, sleeping blossoms, rocks
// that remember light, the garden, the two seeds and the lost ships.
//
// Each is `{ object, position, light(now), update(...) }`. `light` says how bright it shines, for
// the few real lamps in the scene. Something half given to is half awake.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { ECHOES, isStaged, shellAt, trackAt, vigilAt } from '../rules/echoes.js';
import { createPod, podWood } from './garden.js';
import { createFlowers } from './grown/flowers.js';
import { growPlan } from './grown/plan.js';
import { createLook, grownMaterial } from './grown/wood.js';
import { FACES, MOON, SHELLS, THINGS } from '../rules/map.js';
import { flowersOf } from '../rules/path.js';
import { clamp, createRandom, smooth, toward } from '../rules/math.js';
import { tubeGeometry } from './shapes.js';
import { glowPoints, glowRay, glowSprite, lightOf, SHARED } from './materials.js';
import { createLostShip, createRingIce } from './lost.js';
import { createArch, WIDE } from './places/arches.js';
import { cragGeometry } from './places/forms.js';
import { glassMaterial } from './places/glass.js';
import { stoneMaterial } from './places/grown.js';
import { iceGeometry, iceMaterial } from './places/ice.js';
import { shard } from './places/mirrors.js';

/** The light in the arch of each place. */
const ARCH_LIGHT = { husk: [1, 0.62, 0.28], ring: [1, 0.76, 0.42], storm: [1, 0.66, 0.44], moon: [1, 0.7, 0.4], star: [1, 0.6, 0.3] };

/** One great flower that looks along `axis`, and `more` small ones that come out around it once it is awake. */
function flower(rgb, size, axis, more = 0) {
  const list = [{ point: axis.clone().multiplyScalar(-size * 0.45), axis, size, born: -9, index: 0, phase: 0.4 }];
  const side = new THREE.Vector3(axis.y, -axis.x, axis.z + 0.4).cross(axis).normalize();
  const other = axis.clone().cross(side);
  for (let k = 0; k < more; k++) {
    const a = k * 2.4;
    const out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
    const far = size * (0.62 + 0.3 * ((k * 0.618) % 1));
    list.push({ point: out.clone().multiplyScalar(far).addScaledVector(axis, -size * (0.55 + 0.35 * ((k * 0.38) % 1))), axis: out.multiplyScalar(0.9).addScaledVector(axis, 0.75).normalize(), size: size * (0.3 + 0.2 * ((k * 0.77) % 1)), born: 0.2 + 0.4 * (k / more), index: 0, phase: k });
  }
  const level = { value: 0 };
  const made = createFlowers(list, level, rgb, { halo: 0.5, detail: { outer: 9, inner: 7, stamens: 15, rows: 12 } });
  made.uniforms.uLit.value = 1;
  return { mesh: made.group, set(light, open, grown = 0) { made.uniforms.uPower.value = light; made.uniforms.uOpen.value = open; level.value = grown; } };
}

function shelter(entry, i, faces) {
  const style = entry.style ?? entry.place;
  const rgb = ARCH_LIGHT[style];
  const random = createRandom(200 + i);
  const object = new THREE.Group();
  const arch = new THREE.Group();
  const built = createArch(style, i);
  arch.add(built.object);
  // Lamps along the inside of the arch, and one great blossom at the top.
  const LAMPS = 26;
  const lamps = glowPoints({ count: LAMPS, sizeMin: 1.5 });
  const spots = Array.from({ length: LAMPS }, (_, k) => {
    const a = 0.06 + ((Math.PI - 0.12) * k) / (LAMPS - 1);
    return { x: Math.cos(a) * (WIDE - 5), y: Math.sin(a) * (WIDE - 5) * 1.08 - 4, z: (random() - 0.5) * 7, phase: random() * 6, order: Math.abs(a - Math.PI / 2) / (Math.PI / 2) };
  });
  const key = flower(rgb, 8, new THREE.Vector3(0, -1, 0.12).normalize());
  key.mesh.position.set(0, WIDE * 1.08 - 10, 0);
  const glow = glowSprite(rgb, 62);
  glow.position.set(0, 12, 0);
  arch.add(lamps.points, key.mesh);
  arch.rotation.y = faces[entry.id];
  object.add(arch, glow);
  let shine = 0;
  return {
    object,
    beatIn: arch,
    beatAt: key.mesh.position,
    rgb,
    get light() { return shine; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 20, entry.position.z),
    update({ now, share, answer, dt, state }) {
      const quiet = state.rest.at === entry.id ? smooth(T.rest.quietAfter, T.rest.quietAfter + T.rest.quietOver, state.rest.seconds) : 0;
      const wanted = now.awake ? 1 - 0.55 * quiet : share * 0.7;
      shine += (wanted - shine) * toward(dt, now.awake ? 1.8 : 5);
      const time = SHARED.uTime.value;
      const lit = shine + 0.14 * answer * (0.6 + 0.4 * Math.sin(time * 2.4));
      spots.forEach((spot, k) => {
        const on = smooth(spot.order - 0.25, spot.order + 0.1, shine * 1.3) * (0.8 + 0.2 * Math.sin(time * 1.3 + spot.phase)) + 0.05 * lit;
        lamps.set(k, spot.x, spot.y, spot.z, rgb[0] * on * 2.2, rgb[1] * on * 2.2, rgb[2] * on * 2.2, 3.2);
      });
      lamps.done();
      built.glow(shine);
      key.set(0.03 + 1.1 * lit, 0.1 + 0.9 * clamp(shine));
      glow.material.uniforms.uPower.value = 0.07 * lit;
    },
  };
}

function blossom(entry, i) {
  const rgb = lightOf(BLOSSOMS[entry.style ?? entry.place] ?? BLOSSOMS.mine);
  const object = new THREE.Group();
  const bloom = flower(rgb, 16, new THREE.Vector3(Math.sin(i) * 0.6, 0.75, Math.cos(i) * 0.6).normalize(), 7);
  // Clear ice, so that what is frozen in it can be seen from every side, and light in the ice itself.
  const casing = iceMaterial({ transparent: true, clear: 0.68, scale: 0.075, glow: rgb });
  const ice = new THREE.Mesh(iceGeometry(i + 5, 5, 15), casing);
  ice.scale.set(18, 21, 18);
  ice.rotation.set(i, i * 2, 0.4);
  ice.renderOrder = 2;
  const shards = new THREE.InstancedMesh(iceGeometry(i + 40, 1, 9), iceMaterial({ scale: 0.2, glow: rgb.map((c) => c * 0.25) }), 34);
  shards.frustumCulled = false;
  const random = createRandom(i + 900);
  const pieces = Array.from({ length: 34 }, () => ({
    way: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(), size: 0.7 + 2.2 * random(), spin: random() * 4, speed: 5 + 12 * random(),
  }));
  const glow = glowSprite(rgb, 42);
  object.add(bloom.mesh, ice, shards, glow);
  const matrix = new THREE.Matrix4();
  const place = new THREE.Vector3();
  let shine = 0;
  let beside = 0; // my ship rests here: a hidden flower goes soft then, so that the parts to choose stand out
  return {
    object, rgb,
    get light() { return shine; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 7, entry.position.z),
    update({ now, share, answer, dt, state }) {
      shine += ((now.awake ? 1 : share * 0.55) - shine) * toward(dt, now.awake ? 2.2 : 6);
      beside += ((state.rest.at === entry.id ? 1 : 0) - beside) * toward(dt, 1.2);
      const time = SHARED.uTime.value;
      const lit = (1 - 0.72 * beside) * shine * (0.9 + 0.1 * Math.sin(time * 1.4 + i)) + 0.16 * answer * (0.6 + 0.4 * Math.sin(time * 2.4));
      // Asleep it still shines through its ice, or it would be one more lump among hundreds.
      const asleep = now.awake ? 0 : 0.45 + 0.35 * Math.sin(time * 2.4 + entry.position.x);
      bloom.set(0.03 + 0.95 * lit + asleep, 0.3 + 0.7 * shine, now.awake ? shine : 0);
      ice.visible = !now.awake;
      casing.userData.uniforms.uInner.value.setRGB(...rgb).multiplyScalar(0.1 + 0.3 * asleep + 0.5 * share + 0.3 * lit);
      casing.userData.uniforms.uThick.value = 1 - 0.45 * share;
      shards.visible = now.awake && now.since < 14;
      if (shards.visible) {
        const t = now.since;
        pieces.forEach((piece, k) => {
          place.copy(piece.way).multiplyScalar(8 + piece.speed * (1 - Math.exp(-t * 0.9)) * 2.2);
          matrix.makeRotationY(piece.spin * t).setPosition(place);
          matrix.scale(new THREE.Vector3().setScalar(piece.size * (1 - smooth(6, 14, t)) + 1e-4));
          shards.setMatrixAt(k, matrix);
        });
        shards.instanceMatrix.needsUpdate = true;
      }
      glow.material.uniforms.uPower.value = 0.22 * lit;
    },
  };
}

/** Rocks full of small lights, like windows in a far town. */
function lamp(entry, i) {
  const random = createRandom(i + 70);
  const rgb = [1, 0.74, 0.42];
  const object = new THREE.Group();
  const stone = glassMaterial({ scale: 0.05, waves: 0.06, rim: [0.07, 0.13, 0.15], flat: true });
  for (let k = 0; k < 4; k++) {
    const rock = new THREE.Mesh(iceGeometry(i * 4 + k + 20, 4, 15), stone);
    rock.position.set((random() - 0.5) * 22, -9 + random() * 8, (random() - 0.5) * 22);
    rock.scale.set(7 + 6 * random(), 9 + 11 * random(), 7 + 6 * random());
    object.add(rock);
  }
  const COUNT = 46;
  const lights = glowPoints({ count: COUNT, sizeMin: 1.4 });
  const spots = Array.from({ length: COUNT }, () => {
    const a = random() * 6.28;
    const r = 7 + 11 * random();
    return { x: Math.cos(a) * r, y: -8 + 21 * random(), z: Math.sin(a) * r, at: random(), phase: random() * 6 };
  });
  object.add(lights.points);
  let shine = 0;
  return {
    object, rgb,
    get light() { return shine; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 14, entry.position.z),
    update({ now, share, answer, dt }) {
      shine += ((now.awake ? 1 : share * 0.6) - shine) * toward(dt, now.awake ? 1.2 : 5);
      const time = SHARED.uTime.value;
      spots.forEach((spot, k) => {
        const on = smooth(spot.at * 0.9, spot.at * 0.9 + 0.12, shine) * (0.75 + 0.25 * Math.sin(time * 1.9 + spot.phase)) + (spot.at < 0.06 ? 0.12 * answer : 0);
        lights.set(k, spot.x, spot.y, spot.z, rgb[0] * on * 3.4, rgb[1] * on * 3.4, rgb[2] * on * 3.4, 2.5);
      });
      lights.done();
    },
  };
}

function garden(entry) {
  const random = createRandom(12);
  const rgb = BLOSSOMS.moon;
  const object = new THREE.Group();
  // Shells that opened long ago. In the memory they open again.
  const wood = podWood();
  const shells = SHELLS.map((shell) => {
    const pod = createPod(wood);
    pod.mesh.position.set(shell.x, shell.y, shell.z);
    pod.mesh.scale.setScalar(shell.size);
    pod.mesh.rotation.set(shell.lean * Math.cos(shell.turn), shell.turn, shell.lean * Math.sin(shell.turn));
    object.add(pod.mesh);
    return pod;
  });
  const within = glowPoints({ count: SHELLS.length, sizeMin: 1.2 }); // a light inside each, only when there is a reason
  object.add(within.points);
  const heart = createFlowers([{ point: new THREE.Vector3(0, -19, 0), axis: new THREE.Vector3(0, 1, 0), size: 12, born: -9, index: 0, phase: 0.4 }], { value: 0 }, rgb, { halo: 0.6, detail: { outer: 11, inner: 8, stamens: 17, rows: 16 } });
  heart.uniforms.uLit.value = 1;
  heart.uniforms.uAmbient.value.setRGB(0.1, 0.13, 0.13);
  const stem = new THREE.Mesh(tubeGeometry(Array.from({ length: 8 }, (_, k) => new THREE.Vector3(Math.sin(k * 0.8), -36 + k * 2.6, Math.cos(k * 0.7) - 1)), (t) => 1.5 - 0.8 * t, 7), wood);
  object.add(heart.group, stem);
  // The lights come out rock by rock, from here to the edge of the moon.
  const COUNT = 1500;
  const lights = glowPoints({ count: COUNT, sizeMin: 1.4 });
  const spots = Array.from({ length: COUNT }, () => {
    const u = random() ** 0.8;
    const tilt = 0.12 + u * 1.5;
    const a = random() * 6.28;
    const r = MOON.radius + 2 + 16 * random() ** 3;
    return {
      x: Math.sin(tilt) * Math.cos(a) * r, y: Math.cos(tilt) * r - MOON.radius - 34, z: Math.sin(tilt) * Math.sin(a) * r,
      at: tilt * 3.2 + random() * 0.9, phase: random() * 6, warm: random(), size: 1.4 + 2.6 * random() ** 3,
    };
  });
  object.add(lights.points);
  let shine = 0;
  return {
    object, rgb: [0.5, 0.86, 0.72], // paler than the flower itself, or all that it lights turns green, my ship too
    get light() { return 0.75 * shine; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 26, entry.position.z),
    update({ now, share, answer, dt, state }) {
      const { echo } = state;
      const past = echo?.id === entry.id && isStaged(echo) ? echo.seconds : -1;
      const vigil = vigilAt(echo);
      const { hope, hush } = ECHOES['moon-seed-1'];
      const down = vigil < 0 ? 0 : trackAt(hush, vigil); // the whole moon goes dark for the two seeds
      const wanted = past >= 0 ? 0 : (now.awake ? 1 : share * 0.6) * (1 - 0.9 * down);
      shine += (wanted - shine) * toward(dt, now.awake ? 1.6 : 5);
      const time = SHARED.uTime.value;
      heart.uniforms.uPower.value = 0.03 + 0.62 * shine + 0.2 * answer * (0.6 + 0.4 * Math.sin(time * 2.4));
      heart.uniforms.uOpen.value = 0.06 + 0.82 * shine;
      heart.group.visible = stem.visible = past < 0;
      wood.userData.uniforms.uLift.value.setRGB(0.024, 0.036, 0.03).multiplyScalar(past >= 0 ? 0.35 : now.awake ? shine : share * 0.5);
      const lit = vigil < 0 ? 0 : trackAt(hope, vigil);
      SHELLS.forEach((shell, k) => {
        const open = past >= 0 ? shellAt(k, past) : shell.open;
        shells[k].pose(open);
        const inside = past >= 0 ? 0.9 * smooth(0, 0.25, open) * (1 - smooth(0.6, 1, open / shell.open)) : 0.5 * lit;
        within.set(k, shell.x, shell.y + 7, shell.z, inside, 0.7 * inside, 0.4 * inside, 24);
      });
      within.done();
      lights.points.visible = now.awake && past < 0;
      if (!lights.points.visible) return;
      spots.forEach((spot, k) => {
        const on = smooth(spot.at, spot.at + 0.8, now.since) * (0.6 + 0.4 * Math.sin(time * 1.6 + spot.phase)) * (1 - 0.94 * down);
        const w = spot.warm;
        lights.set(k, spot.x, spot.y, spot.z, (0.45 + 0.6 * w) * on * 1.5, 0.86 * on * 1.5, (0.8 - 0.4 * w) * on * 1.5, spot.size);
      });
      lights.done();
    },
  };
}

/** One of the two that never opened. */
function seed(entry) {
  const which = entry.id === 'moon-seed-1' ? 0 : 1;
  const object = new THREE.Group();
  const shell = podWood();
  const pod = createPod(shell);
  const SIZE = 2.5;
  pod.mesh.scale.setScalar(SIZE);
  pod.mesh.position.y = -10.5;
  const lean = new THREE.Group(); // toward the other
  const other = THINGS.find(({ kind, id }) => kind === 'seed' && id !== entry.id).position;
  const way = new THREE.Vector3(other.x - entry.position.x, 0, other.z - entry.position.z).normalize();
  const axis = new THREE.Vector3(0, 1, 0).cross(way);
  // What sleeps in it, seen between the strands when they part.
  const look = createLook({ wood: [0.4, 0.25, 0.15], sap: [1, 0.82, 0.52] });
  look.uAge.value = 0.2;
  const sleeper = new THREE.Mesh(growPlan(77, false).hull, grownMaterial('wood', look, { value: 0 }));
  sleeper.frustumCulled = false;
  sleeper.rotation.x = Math.PI / 2;
  sleeper.scale.setScalar(SIZE * 0.72);
  sleeper.position.y = 0;
  lean.add(pod.mesh, sleeper);
  const glow = glowSprite(BLOSSOMS.seeds, 34);
  object.add(lean, glow);
  let shine = 0;
  let parted = 0;
  return {
    object, rgb: BLOSSOMS.seeds,
    get light() { return shine * 0.6; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 8, entry.position.z + 14),
    update({ now, share, answer, dt, state }) {
      const { echo } = state;
      const vigil = vigilAt(echo);
      const script = ECHOES['moon-seed-1'];
      const past = echo?.id === 'moon-garden' && isStaged(echo) ? echo.seconds : -1;
      // Awake it glows and waits for the other. Together they nearly open, and then go still.
      let alive = now.still ? 0 : now.awake ? 0.8 : share * 0.7;
      let open = now.awake && !now.still ? 0.02 : 0;
      if (vigil >= 0 && !now.still) { alive = trackAt(script.glow[which], vigil); open = trackAt(script.open[which], vigil); }
      if (past >= 0) alive = Math.max(echo.glow ?? 0, 0.16 * smooth(5, 9, past) * (1 - smooth(20, 24, past)));
      shine += (alive - shine) * toward(dt, 4);
      parted += (open - parted) * toward(dt, 5);
      const time = SHARED.uTime.value;
      const beat = now.awake ? 0.78 + 0.22 * Math.sin(time * (vigil > 6 ? 2.2 : 4.2) + which) : 1;
      const lit = shine * beat + 0.06 * answer;
      pod.pose(parted + (vigil >= 0 && vigil < 6 ? 0.012 * Math.sin(time * 9 + which) * Math.min(1, vigil) : 0));
      lean.quaternion.setFromAxisAngle(axis, 0.13 + 0.05 * smooth(8, 12, vigil) + (now.still ? 0.05 : 0) * (vigil >= 0 ? 0 : 1));
      shell.userData.uniforms.uLift.value.setRGB(0.045, 0.034, 0.02).multiplyScalar(lit);
      shell.userData.uniforms.uThrough.value.setRGB(1.05, 0.72, 0.4).multiplyScalar(lit);
      look.uPower.value = 1.5 * lit;
      look.uFill.value = Math.min(1, 1.3 * lit);
      look.uLift.value.setRGB(1.05, 0.82, 0.5).multiplyScalar(lit);
      glow.material.uniforms.uPower.value = 0.17 * lit;
    },
  };
}

function lost(entry) {
  const look = entry.place === 'ring'
    ? { size: 9, blossoms: 'ring', tint: [0.17, 0.15, 0.15], rim: [0.2, 0.28, 0.4], open: 0.08, seed: 21, frost: 1 }
    : { size: 9.5, blossoms: 'storm', tint: [0.2, 0.16, 0.22], rim: [0.24, 0.15, 0.4], open: 0.14, seed: 33, shield: 3 };
  const ship = createLostShip(look);
  let woken = 0; // each blossom in the ice lights some of its own
  const object = new THREE.Group();
  object.add(ship.group);
  if (entry.place === 'ring') {
    object.add(createRingIce().group); // rooted in the ice
  } else {
    const rock = new THREE.Mesh(cragGeometry(8), stoneMaterial({ tint: [0.13, 0.11, 0.18], pale: [0.27, 0.25, 0.38], rim: [0.12, 0.08, 0.2], scale: 0.085, smooth: true }));
    rock.position.set(4, -40, -40);
    rock.scale.set(47, 30, 54);
    object.add(rock);
  }
  let shine = 0;
  return {
    object, rgb: BLOSSOMS[look.blossoms],
    get light() { return shine * 0.8; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 24, entry.position.z + 10),
    update({ now, share, answer, dt, state }) {
      const playing = state.echo?.id === entry.id;
      object.visible = !isStaged(state.echo) || !playing; // in its place stands the ship it was
      const wanted = now.awake ? (playing ? 0.25 : 0.42) : share * 0.6;
      shine += (wanted - shine) * toward(dt, 1.6);
      const beat = 0.55 + 0.45 * Math.sin(SHARED.uTime.value * 2.4);
      if (entry.place === 'ring') woken += (flowersOf(state).woken / T.ring.blossomsNeeded - woken) * toward(dt, 0.6);
      ship.glow(shine + (now.awake ? 0.1 : 1.1) * answer * beat, entry.place === 'ring' ? woken : 0);
    },
  };
}

const MAKERS = { shelter, blossom, lamp, garden, seed, lost, shard };
/** The heartbeat of what sleeps: how large it glows, and where. */
const BEATS = {
  shelter: { size: 26 }, blossom: { size: 46, ray: 230 }, lamp: { size: 30, up: 6 }, garden: { size: 44, up: -14 }, seed: { size: 15 }, shard: { size: 40 }, lost: { size: 90, up: 4, over: true },
};
const DRAWN_WITHIN = { shelter: 2600, blossom: 1700, lamp: 1200, garden: 1500, seed: 700, shard: 2600, lost: 1900 };

/** @param things where they are, `faces` which way arches look, and `more` kinds of things: those of Chapter 1 unless told */
export function createThings({ things: list = THINGS, faces = FACES, more = {} } = {}) {
  const group = new THREE.Group();
  const makers = { ...MAKERS, ...more.MAKERS };
  const beats = { ...BEATS, ...more.BEATS };
  const within = { ...DRAWN_WITHIN, ...more.DRAWN_WITHIN };
  const things = list.filter(({ kind }) => makers[kind]).map((entry, i) => {
    const made = makers[entry.kind](entry, i, faces);
    made.object.position.set(entry.position.x, entry.position.y, entry.position.z);
    group.add(made.object);
    const { size, up = 0, over = false, ray: tall = 0 } = beats[entry.kind];
    const rgb = entry.kind === 'blossom' ? made.rgb : [1, 0.66, 0.3];
    const beat = glowSprite(rgb, size, { depthTest: !over });
    beat.renderOrder = 5; // over the clouds
    beat.frustumCulled = false;
    if (made.beatAt) beat.position.copy(made.beatAt); else beat.position.y = up;
    (made.beatIn ?? made.object).add(beat);
    const ray = tall ? glowRay(rgb, tall, 5) : null;
    if (ray) { ray.renderOrder = 5; made.object.add(ray); }
    // How it answers the pulse: seen through everything, however far.
    const call = glowSprite(entry.kind === 'blossom' ? made.rgb : [1, 0.76, 0.42], size, { depthTest: false });
    call.renderOrder = 9;
    call.visible = false;
    call.position.set(entry.position.x, entry.position.y + up, entry.position.z);
    group.add(call);
    return { entry, made, beat, ray, call, sleeping: 1, called: 0, answer: 0, next: 0, shown: entry.hidden ? 0 : 1, far: 0 };
  });
  return {
    group,
    things,
    update({ state, dt, ready, events }) {
      for (const { type, to } of events) if (type === 'passed') for (const one of things) if (to.includes(one.entry.id)) one.called = 1;
      const p = state.ship.position;
      for (const one of things) {
        const { entry, made } = one;
        const now = state.things[entry.id];
        one.far = Math.hypot(entry.position.x - p.x, entry.position.y - p.y, entry.position.z - p.z);
        const burned = entry.id === 'star-shelter' && ['blaze', 'dark', 'end'].includes(state.phase); // nothing stands between me and what the blaze shows
        const calling = isStaged(state.echo) ? 0 : smooth(0, 1.8, now.called) * smooth(T.pulse.glow, T.pulse.glow - 0.35, now.called) * (0.72 + 0.28 * Math.sin(SHARED.uTime.value * 5));
        one.call.visible = calling > 0.01;
        one.call.material.uniforms.uPower.value = 2.4 * calling;
        one.call.material.uniforms.uSize.value = Math.max(14, one.far * 0.11);
        one.shown += ((now.hidden || burned ? 0 : 1) - one.shown) * toward(dt, 1.4);
        made.object.visible = one.shown > 0.01 && one.far < within[entry.kind];
        if (!made.object.visible) continue;
        made.object.scale.setScalar(0.2 + 0.8 * one.shown);
        const { needs, range } = T.things[entry.kind];
        // Something that could take light stirs when I am near enough to give.
        const stirs = ready(entry.id) && one.far < (entry.kind === 'lost' ? T.heartbeat.lost : range * 1.6) ? (state.give.target === entry.id ? 1 : 0.55) : 0;
        one.answer += (stirs - one.answer) * toward(dt, 2.5);
        // It fades in from far off, and is never smaller on the screen than a bright star.
        one.called = Math.max(0, one.called - dt / T.ring.called);
        one.sleeping += (((entry.kind === 'shard' ? now.awake && entry.id === state.gleam.goal && !state.glass.turning : !now.awake && ready(entry.id)) ? 1 : 0) - one.sleeping) * toward(dt, 1.5);
        // What comes next is seen from anywhere, and a little brighter: that is how I know where to go.
        one.next += ((entry.id === state.gleam.goal ? 1 : 0) - one.next) * toward(dt, 1.2);
        const seen = T.heartbeat[entry.kind];
        const power = isStaged(state.echo) ? 0 : one.sleeping * Math.max(one.next, 1 - smooth(seen * 0.7, seen, one.far)) * (0.9 + 0.35 * one.answer + 1.2 * one.called + T.next * one.next);
        const time = SHARED.uTime.value * 2.4 + entry.position.x;
        one.beat.visible = power > 0.01;
        one.beat.material.uniforms.uPower.value = power * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time)) ** 2);
        if (one.ray) {
          one.ray.visible = one.beat.visible;
          one.ray.material.uniforms.uPower.value = one.beat.material.uniforms.uPower.value * smooth(60, 220, one.far) * 1.8 + 0.25 * power;
        }
        one.beat.material.uniforms.uSize.value = Math.max(beats[entry.kind].size, one.far * (0.07 + 0.05 * one.called));
        made.update({ now, share: clamp(now.given / needs), answer: one.answer, dt, state });
      }
    },
  };
}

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
import { flowerGeometry, hullGeometry, placeWindow, rockGeometry, tubeGeometry, windowGeometry } from './shapes.js';
import { glowPoints, glowRay, glowSprite, petalMaterial, SHARED, solid } from './materials.js';
import { createLostShip, createRingIce } from './lost.js';

/** What each place's arches are made of, and the light in them. */
const ARCHES = {
  husk: { tint: [0.24, 0.17, 0.12], rim: [0.3, 0.16, 0.08], rough: 0.9, light: [1, 0.62, 0.28], lumps: 0.35 },
  ring: { tint: [0.62, 0.74, 0.86], rim: [0.28, 0.4, 0.55], rough: 0.25, light: [1, 0.76, 0.42], lumps: 0.6 },
  storm: { tint: [0.42, 0.36, 0.46], rim: [0.3, 0.2, 0.5], rough: 0.8, light: [1, 0.66, 0.44], lumps: 0.8 },
  moon: { tint: [0.03, 0.035, 0.045], rim: [0.14, 0.24, 0.26], rough: 0.12, light: [1, 0.7, 0.4], lumps: 0.7 },
  star: { tint: [0.2, 0.09, 0.06], rim: [0.6, 0.18, 0.07], rough: 0.7, light: [1, 0.6, 0.3], lumps: 0.5 },
};

function flower(rgb, size, layers = 2) {
  const material = petalMaterial();
  const geometry = flowerGeometry({ petals: 6, layers });
  const bloom = new THREE.InstancedBufferAttribute(new Float32Array(4), 4);
  geometry.setAttribute('bloom', bloom);
  const mesh = new THREE.InstancedMesh(geometry, material, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.scale.setScalar(size);
  mesh.frustumCulled = false;
  return { mesh, set(light, open) { bloom.setXYZW(0, rgb[0] * light, rgb[1] * light, rgb[2] * light, open); bloom.needsUpdate = true; } };
}

function shelter(entry, i) {
  const look = ARCHES[entry.place];
  const random = createRandom(200 + i);
  const object = new THREE.Group();
  const arch = new THREE.Group();
  const stone = solid({ tint: look.tint, rough: look.rough, rim: look.rim, flat: true });
  // An arch of piled pieces, thicker at its feet, that never quite touches itself.
  const WIDE = 33;
  const pieces = 44;
  const rocks = new THREE.InstancedMesh(rockGeometry(3 + i, 1, look.lumps), stone, pieces);
  const matrix = new THREE.Matrix4();
  for (let k = 0; k < pieces; k++) {
    const a = -0.42 + ((Math.PI + 0.84) * (k + 0.5)) / pieces;
    const foot = 1 - Math.sin(clamp(a, 0, Math.PI));
    const wide = 2.6 + 4.2 * foot ** 1.5 + 1.4 * random();
    const r = WIDE + (random() - 0.5) * 3;
    matrix.compose(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 1.08 - 4, (random() - 0.5) * 4),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6, random() * 6, random() * 6)), new THREE.Vector3(wide, wide * (0.8 + 0.6 * random()), wide));
    rocks.setMatrixAt(k, matrix);
  }
  arch.add(rocks);
  // Lamps along the inside of the arch, and one great blossom at the top.
  const LAMPS = 26;
  const lamps = glowPoints({ count: LAMPS, sizeMin: 1.5 });
  const spots = Array.from({ length: LAMPS }, (_, k) => {
    const a = 0.06 + ((Math.PI - 0.12) * k) / (LAMPS - 1);
    return { x: Math.cos(a) * (WIDE - 5), y: Math.sin(a) * (WIDE - 5) * 1.08 - 4, z: (random() - 0.5) * 7, phase: random() * 6, order: Math.abs(a - Math.PI / 2) / (Math.PI / 2) };
  });
  const key = flower(look.light, 6.5);
  key.mesh.position.set(0, WIDE * 1.08 - 9, 0);
  key.mesh.rotation.x = Math.PI / 2;
  const glow = glowSprite(look.light, 62);
  glow.position.set(0, 12, 0);
  arch.add(lamps.points, key.mesh);
  arch.rotation.y = FACES[entry.id];
  object.add(arch, glow);
  let shine = 0;
  return {
    object,
    beatIn: arch,
    beatAt: key.mesh.position,
    rgb: look.light,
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
        lamps.set(k, spot.x, spot.y, spot.z, look.light[0] * on * 2.2, look.light[1] * on * 2.2, look.light[2] * on * 2.2, 3.2);
      });
      lamps.done();
      key.set(0.03 + 1.5 * lit, 0.1 + 0.9 * clamp(shine));
      glow.material.uniforms.uPower.value = 0.1 * lit;
    },
  };
}

function blossom(entry, i) {
  const rgb = BLOSSOMS[entry.place] ?? BLOSSOMS.mine;
  const object = new THREE.Group();
  const bloom = flower(rgb, 15, 3);
  bloom.mesh.rotation.set(-1.1, i, 0);
  const ice = new THREE.Mesh(rockGeometry(i + 5, 2, 0.35), new THREE.MeshStandardMaterial({
    color: 0x6fb4ff, emissive: new THREE.Color(...rgb).multiplyScalar(0.16), roughness: 0.12, transparent: true, opacity: 0.34, depthWrite: false, flatShading: true,
  }));
  ice.scale.set(16, 17, 16);
  const shards = new THREE.InstancedMesh(rockGeometry(i + 40, 0, 0.5), solid({ tint: [0.6, 0.74, 0.9], rough: 0.2, rim: [0.2, 0.3, 0.45], flat: true }), 22);
  shards.frustumCulled = false;
  const random = createRandom(i + 900);
  const pieces = Array.from({ length: 22 }, () => ({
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
      bloom.set(0.03 + 1.25 * lit + asleep, 0.3 + 0.7 * shine);
      ice.visible = !now.awake;
      ice.material.opacity = 0.36 * (1 - 0.5 * share);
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
  const stone = solid({ tint: [0.07, 0.08, 0.1], rough: 0.2, rim: [0.1, 0.17, 0.19], flat: true });
  for (let k = 0; k < 4; k++) {
    const rock = new THREE.Mesh(rockGeometry(i * 4 + k, 1, 0.5), stone);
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
        lights.set(k, spot.x, spot.y, spot.z, rgb[0] * on * 2, rgb[1] * on * 2, rgb[2] * on * 2, 1.7);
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
    object, rgb,
    get light() { return shine; },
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
      heart.uniforms.uPower.value = 0.03 + 0.85 * shine + 0.2 * answer * (0.6 + 0.4 * Math.sin(time * 2.4));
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
  const look = createLook({ wood: [0.4, 0.25, 0.15], sap: [1, 0.62, 0.22] });
  look.uAge.value = 0.2;
  const sleeper = new THREE.Mesh(growPlan(77, false).hull, grownMaterial('wood', look, { value: 0 }));
  sleeper.frustumCulled = false;
  sleeper.rotation.x = Math.PI / 2;
  sleeper.scale.setScalar(SIZE * 0.72);
  sleeper.position.y = 0;
  lean.add(pod.mesh, sleeper);
  const glow = glowSprite([1, 0.74, 0.44], 34);
  object.add(lean, glow);
  let shine = 0;
  let parted = 0;
  return {
    object, rgb: [1, 0.74, 0.44],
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
      if (past >= 0) alive = 0.16 * smooth(5, 9, past) * (1 - smooth(20, 24, past));
      shine += (alive - shine) * toward(dt, 4);
      parted += (open - parted) * toward(dt, 5);
      const time = SHARED.uTime.value;
      const beat = now.awake ? 0.78 + 0.22 * Math.sin(time * (vigil > 6 ? 2.2 : 4.2) + which) : 1;
      const lit = shine * beat + 0.06 * answer;
      pod.pose(parted + (vigil >= 0 && vigil < 6 ? 0.012 * Math.sin(time * 9 + which) * Math.min(1, vigil) : 0));
      lean.quaternion.setFromAxisAngle(axis, 0.13 + 0.05 * smooth(8, 12, vigil) + (now.still ? 0.05 : 0) * (vigil >= 0 ? 0 : 1));
      shell.userData.uniforms.uLift.value.setRGB(0.05, 0.024, 0.008).multiplyScalar(lit);
      shell.userData.uniforms.uThrough.value.setRGB(1.25, 0.5, 0.13).multiplyScalar(lit);
      look.uPower.value = 1.5 * lit;
      look.uFill.value = Math.min(1, 1.3 * lit);
      look.uLift.value.setRGB(1.2, 0.62, 0.2).multiplyScalar(lit);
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
    const stone = solid({ tint: [0.26, 0.22, 0.3], rough: 0.9, rim: [0.16, 0.1, 0.28], flat: true });
    const rock = new THREE.Mesh(rockGeometry(8, 2, 0.5), stone);
    rock.position.set(4, -36, -40);
    rock.scale.set(46, 24, 52);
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

const MAKERS = { shelter, blossom, lamp, garden, seed, lost };
/** The heartbeat of what sleeps: how large it glows, and where. */
const BEATS = {
  shelter: { size: 26 }, blossom: { size: 46, ray: 230 }, lamp: { size: 30, up: 6 }, garden: { size: 44, up: -14 }, seed: { size: 15 }, lost: { size: 90, up: 4, over: true },
};
const DRAWN_WITHIN = { shelter: 2600, blossom: 1700, lamp: 1200, garden: 1500, seed: 700, lost: 1900 };

export function createThings() {
  const group = new THREE.Group();
  const things = THINGS.filter(({ kind }) => MAKERS[kind]).map((entry, i) => {
    const made = MAKERS[entry.kind](entry, i);
    made.object.position.set(entry.position.x, entry.position.y, entry.position.z);
    group.add(made.object);
    const { size, up = 0, over = false, ray: tall = 0 } = BEATS[entry.kind];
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
    return { entry, made, beat, ray, call, sleeping: 1, called: 0, answer: 0, shown: entry.hidden ? 0 : 1, far: 0 };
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
        made.object.visible = one.shown > 0.01 && one.far < DRAWN_WITHIN[entry.kind];
        if (!made.object.visible) continue;
        made.object.scale.setScalar(0.2 + 0.8 * one.shown);
        const { needs, range } = T.things[entry.kind];
        // Something that could take light stirs when I am near enough to give.
        const stirs = ready(entry.id) && one.far < (entry.kind === 'lost' ? T.heartbeat.lost : range * 1.6) ? (state.give.target === entry.id ? 1 : 0.55) : 0;
        one.answer += (stirs - one.answer) * toward(dt, 2.5);
        // It fades in from far off, and is never smaller on the screen than a bright star.
        one.called = Math.max(0, one.called - dt / T.ring.called);
        one.sleeping += ((!now.awake && ready(entry.id) ? 1 : 0) - one.sleeping) * toward(dt, 1.5);
        const seen = T.heartbeat[entry.kind];
        const power = isStaged(state.echo) ? 0 : one.sleeping * (1 - smooth(seen * 0.7, seen, one.far)) * (0.9 + 0.35 * one.answer + 1.2 * one.called);
        const time = SHARED.uTime.value * 2.4 + entry.position.x;
        one.beat.visible = power > 0.01;
        one.beat.material.uniforms.uPower.value = power * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time)) ** 2);
        if (one.ray) {
          one.ray.visible = one.beat.visible;
          one.ray.material.uniforms.uPower.value = one.beat.material.uniforms.uPower.value * smooth(60, 220, one.far) * 1.8 + 0.25 * power;
        }
        one.beat.material.uniforms.uSize.value = Math.max(BEATS[entry.kind].size, one.far * (0.07 + 0.05 * one.called));
        made.update({ now, share: clamp(now.given / needs), answer: one.answer, dt, state });
      }
    },
  };
}

// Everything that can be given light: shelters under their arches, sleeping blossoms, rocks
// that remember light, the garden, the two seeds and the lost ships.
//
// Each is `{ object, position, light(now), update(...) }`. `light` says how bright it shines, for
// the few real lamps in the scene. Something half given to is half awake.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { MOON, THINGS } from '../rules/map.js';
import { flowersOf } from '../rules/path.js';
import { clamp, createRandom, smooth, toward, turnTo, yawOf } from '../rules/math.js';
import { flowerGeometry, hullGeometry, placeWindow, rockGeometry, tubeGeometry, windowGeometry } from './shapes.js';
import { glowPoints, glowRay, glowSprite, petalMaterial, SHARED, solid } from './materials.js';
import { createLostShip } from './lost.js';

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
  const BEYOND = 52;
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
  object.add(arch, glow);
  let shine = 0;
  let turned = 0;
  return {
    object,
    beatIn: arch,
    beatAt: key.mesh.position,
    rgb: look.light,
    get light() { return shine; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 20, entry.position.z),
    update({ now, share, near, answer, dt, state }) {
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
      // The arch stands beyond the resting place, and turns until the way on shows through it.
      turned += turnTo(turned, yawOf(state.gleam.direction)) * (near ? toward(dt, 0.8) : 1);
      arch.rotation.y = turned;
      arch.position.set(-Math.sin(turned) * BEYOND, 0, -Math.cos(turned) * BEYOND);
      glow.position.set(arch.position.x, 14, arch.position.z);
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
  return {
    object, rgb,
    get light() { return shine; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 7, entry.position.z),
    update({ now, share, answer, dt }) {
      shine += ((now.awake ? 1 : share * 0.55) - shine) * toward(dt, now.awake ? 2.2 : 6);
      const time = SHARED.uTime.value;
      const lit = shine * (0.9 + 0.1 * Math.sin(time * 1.4 + i)) + 0.16 * answer * (0.6 + 0.4 * Math.sin(time * 2.4));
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
  // Empty husks like mine, half buried, all facing the dark, each with the same window.
  const wood = solid({ tint: [0.24, 0.2, 0.17], rough: 0.85, rim: [0.1, 0.16, 0.16], side: THREE.DoubleSide });
  const shape = hullGeometry({ open: 0.34, rings: 26, sides: 30 });
  const pane = windowGeometry();
  const down = (x, z) => Math.sqrt(MOON.radius ** 2 - x * x - z * z) - MOON.radius - 34;
  for (let k = 0; k < 15; k++) {
    const a = (k / 15) * Math.PI * 2 + 0.2 * random();
    const r = 54 + 34 * random();
    const husk = new THREE.Group();
    const window = new THREE.Group();
    window.add(new THREE.Mesh(pane.frame, wood), new THREE.Mesh(pane.glass, new THREE.MeshBasicMaterial({ color: 0x010202 })));
    placeWindow(window);
    husk.add(new THREE.Mesh(shape, wood), window);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    husk.position.set(x, down(x, z) + 3, z);
    husk.scale.setScalar(2.6 + 2.2 * random());
    husk.rotation.set(-0.12 - 0.35 * random(), Math.PI + (random() - 0.5) * 0.25, (random() - 0.5) * 0.7);
    object.add(husk);
  }
  const heart = flower(rgb, 9, 3);
  heart.mesh.position.y = -18;
  heart.mesh.rotation.x = -Math.PI / 2;
  const stem = new THREE.Mesh(tubeGeometry(Array.from({ length: 8 }, (_, k) => new THREE.Vector3(Math.sin(k * 0.8), -36 + k * 2.6, Math.cos(k * 0.7) - 1)), (t) => 1.5 - 0.8 * t, 7), wood);
  object.add(heart.mesh, stem);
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
    update({ now, share, answer, dt }) {
      shine += ((now.awake ? 1 : share * 0.6) - shine) * toward(dt, now.awake ? 1.1 : 5);
      const time = SHARED.uTime.value;
      heart.set(0.03 + 1.2 * shine + 0.14 * answer * (0.6 + 0.4 * Math.sin(time * 2.4)), 0.06 + 0.94 * shine);
      wood.userData.uniforms.uLift.value.setRGB(0.012, 0.03, 0.026).multiplyScalar(now.awake ? shine : share * 0.5);
      lights.points.visible = now.awake;
      if (!now.awake) return;
      spots.forEach((spot, k) => {
        const on = smooth(spot.at, spot.at + 0.8, now.since) * (0.6 + 0.4 * Math.sin(time * 1.6 + spot.phase));
        const w = spot.warm;
        lights.set(k, spot.x, spot.y, spot.z, (0.45 + 0.6 * w) * on * 1.5, 0.86 * on * 1.5, (0.8 - 0.4 * w) * on * 1.5, spot.size);
      });
      lights.done();
    },
  };
}

function seed(entry, i) {
  const object = new THREE.Group();
  const shell = solid({ tint: [0.2, 0.17, 0.15], rough: 0.7, rim: [0.1, 0.12, 0.12] });
  const pod = new THREE.Mesh(hullGeometry({ rings: 24, sides: 36 }), shell);
  pod.scale.set(2.5, 2.5, 1.7);
  pod.rotation.set(Math.PI / 2 - 0.1, 0, i % 2 ? 0.16 : -0.16); // they lean on each other
  const glow = glowSprite([1, 0.74, 0.44], 26);
  object.add(pod, glow);
  let shine = 0;
  return {
    object, rgb: [1, 0.74, 0.44],
    get light() { return shine * 0.6; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 8, entry.position.z),
    update({ now, share, answer, dt }) {
      // It glows for a moment, as if it might. Then it goes still.
      const alive = now.still ? 0 : now.awake ? 1 - smooth(T.moon.seedGlow * 0.55, T.moon.seedGlow, now.since) : share * 0.7;
      shine += (alive - shine) * toward(dt, 3.5);
      const time = SHARED.uTime.value;
      const beat = now.awake ? 0.75 + 0.25 * Math.sin(now.since * 4.2) : 1;
      const lit = shine * beat + 0.06 * answer;
      shell.userData.uniforms.uLift.value.setRGB(0.55, 0.32, 0.13).multiplyScalar(lit);
      glow.material.uniforms.uPower.value = 0.35 * lit;
    },
  };
}

function lost(entry) {
  const look = entry.place === 'ring'
    ? { size: 9, blossoms: 'ring', tint: [0.17, 0.15, 0.15], rim: [0.2, 0.28, 0.4], open: 0.08, seed: 21 }
    : { size: 9.5, blossoms: 'storm', tint: [0.2, 0.16, 0.22], rim: [0.24, 0.15, 0.4], open: 0.14, seed: 33 };
  const ship = createLostShip(look);
  let woken = 0; // each blossom in the ice lights some of its own
  const object = new THREE.Group();
  object.add(ship.group);
  if (entry.place === 'ring') {
    // Rooted in the ice: a berg around its roots.
    const ice = solid({ tint: [0.52, 0.66, 0.82], rough: 0.2, rim: [0.18, 0.28, 0.42], flat: true });
    const random = createRandom(61);
    for (let k = 0; k < 11; k++) {
      const rock = new THREE.Mesh(rockGeometry(k + 80, 1, 0.55), ice);
      const a = random() * 6.28;
      const r = 24 + 40 * random();
      rock.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.75 - 8, -52 - 34 * random());
      rock.scale.setScalar(15 + 17 * random());
      object.add(rock);
    }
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
    return { entry, made, beat, ray, sleeping: 1, called: 0, answer: 0, shown: entry.hidden ? 0 : 1, far: 0 };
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
        one.shown += ((now.hidden ? 0 : 1) - one.shown) * toward(dt, 1.4);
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
        const power = one.sleeping * (1 - smooth(seen * 0.7, seen, one.far)) * (0.9 + 0.35 * one.answer + 1.2 * one.called);
        const time = SHARED.uTime.value * 2.4 + entry.position.x;
        one.beat.visible = power > 0.01;
        one.beat.material.uniforms.uPower.value = power * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time)) ** 2);
        if (one.ray) {
          one.ray.visible = one.beat.visible;
          one.ray.material.uniforms.uPower.value = one.beat.material.uniforms.uPower.value * smooth(60, 220, one.far) * 1.8 + 0.25 * power;
        }
        one.beat.material.uniforms.uSize.value = Math.max(BEATS[entry.kind].size, one.far * (0.07 + 0.05 * one.called));
        made.update({ now, share: clamp(now.given / needs), near: one.far < 500, answer: one.answer, dt, state });
      }
    },
  };
}

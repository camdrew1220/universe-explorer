// What Chapter 2 adds to the things that can be given light (view/things.js draws the rest).

import * as THREE from 'three';
import { TUNING as T } from '../../tuning.js';
import { BLOSSOMS } from '../../story.js';
import { smooth, toward } from '../../rules/math.js';
import { createLivingShip } from '../../view/lost.js';
import { glowSprite, lightOf, SHARED } from '../../view/materials.js';
import { stoneMaterial } from '../../view/places/grown.js';

/** Who the burned-out stars were, for a heartbeat. No two are alike: [color, seed, size, how it stands: turn, lean]. */
const WERE = [['ring', 61, 7.5, 200, 14], ['storm', 62, 9.5, 150, -20], ['moon', 63, 5.6, 300, 6], ['husk', 64, 8.4, 20, 26], ['star', 65, 10.5, 230, -8], ['blue', 66, 6.4, 110, 18]];

function dead(entry) {
  const which = Number(entry.id.split('-')[1]) - 1;
  const [color, seed, size, turn, lean] = WERE[which];
  const rgb = lightOf(BLOSSOMS[color]);
  const object = new THREE.Group();
  const stone = stoneMaterial({ tint: [0.05, 0.04, 0.042], pale: [0.17, 0.13, 0.12], rim: [0.1, 0.055, 0.05], ember: [0.05, 0.007, 0.002], scale: 2.2 });
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 20), stone);
  ball.scale.setScalar(entry.radius);
  ball.rotation.set(which, which * 2, 0);
  const ship = createLivingShip({ size, blossoms: color, seed });
  const ghost = new THREE.Group();
  ghost.add(ship.group);
  const glow = glowSprite(rgb, entry.radius * 3.2);
  object.add(ball, ghost, glow);
  let shine = 0;
  let answered = 0;
  return {
    object, rgb,
    get light() { return shine; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + entry.radius + 6, entry.position.z + 10),
    update({ now, share, answer, dt, state }) {
      // Awake for a heartbeat: the stone goes thin, and in it stands the ship. Then dark again.
      const t = now.awake ? now.since / T.glimpse.seconds : 9;
      const seen = smooth(0.03, 0.2, t) * (1 - smooth(0.66, 1, t));
      const beat = seen * (0.86 + 0.14 * Math.sin(now.since * 7));
      shine = seen;
      answered += ((now.awake ? 0 : share * 0.5 + 0.2 * answer) - answered) * toward(dt, 4);
      ghost.visible = seen > 0.01;
      ball.visible = seen < 0.35;
      const small = 1 - 0.9 * smooth(0, 0.35, seen);
      ball.scale.setScalar(entry.radius * small);
      if (ghost.visible) {
        // It looks at me from where the star was, turning slowly.
        const p = state.ship.position;
        const way = Math.atan2(p.x - entry.position.x, p.z - entry.position.z);
        ghost.rotation.y = way;
        ship.pose({ turn: turn - 180 + 26 * t, lean, spread: 0.35 + 0.65 * seen, lit: seen, open: seen, light: 1.9 * beat });
        ship.look.uLift.value.setRGB(...rgb).multiplyScalar(0.4 * beat);
      }
      glow.material.uniforms.uPower.value = 0.4 * beat + 0.16 * answered;
    },
  };
}

/** A story whose ship or star is drawn elsewhere (cast.js, places.js): here is only the light it throws. */
function soul(entry) {
  const object = new THREE.Group();
  const up = entry.kind === 'elder' ? 40 : 26;
  let shine = 0;
  return {
    object, rgb: lightOf(BLOSSOMS[entry.color]),
    get light() { return shine; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + up, entry.position.z + 40),
    update({ now, share, dt }) {
      const wanted = entry.id === 'nursery-star' ? 2.4 : entry.kind === 'elder' ? (now.awake ? 0 : 0.12 + 0.3 * share) : now.awake ? 0.9 : 0.3 + 0.5 * share;
      shine += (wanted - shine) * toward(dt, 1.5);
    },
  };
}

/** Two small lights, blue and green, that hang still until somebody flies with them. */
function memory(entry) {
  const object = new THREE.Group();
  const lights = ['blue', 'green'].map((who) => glowSprite(lightOf(BLOSSOMS[who]), 24));
  object.add(...lights);
  let shine = 1;
  return {
    object, rgb: [0.6, 0.9, 0.9],
    get light() { return 0.7 * shine; },
    lampAt: new THREE.Vector3(entry.position.x, entry.position.y + 12, entry.position.z),
    update({ now, share, dt, state }) {
      const time = SHARED.uTime.value;
      shine += ((state.dance || state.done.twins ? 0 : 1) - shine) * toward(dt, 3);
      lights.forEach((light, i) => {
        const a = time * 0.9 + i * Math.PI;
        light.position.set(Math.cos(a) * 11, Math.sin(a * 1.7) * 5, Math.sin(a) * 11);
        light.visible = shine > 0.01;
        light.material.uniforms.uPower.value = shine * ((i ? 0.75 : 1) + 0.8 * share + (now.awake ? 0.5 : 0));
      });
    },
  };
}

export const MAKERS = { dead, soul, elder: soul, memory };
export const BEATS = { dead: { size: 60, over: true }, soul: { size: 90 }, elder: { size: 130, up: 10 }, memory: { size: 60 } };
export const DRAWN_WITHIN = { dead: 2600, soul: 1500, elder: 1500, memory: 2200 };

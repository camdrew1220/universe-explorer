// The picture of Chapter 3: its places, what the ships there remember, and the end. view/index.js draws my ship and the
// air for all chapters, and asks here for the rest. What is left of my ship comes from `looksOf` in three/game.js.

import * as THREE from 'three';
import { clamp, smooth } from '../../rules/math.js';
import { createThings } from '../../view/things.js';
import { createKin } from '../../two/view/kin.js';
import { answerAt } from '../end.js';
import { heartOf } from '../game.js';
import { ANSWERS, FRIENDS, SILENT, THINGS } from '../map.js';
import { nextFriend } from '../lanterns.js';
import { goalOf } from '../path.js';
import { createCrossing } from './crossing.js';
import { createDepths } from './depths.js';
import { createEnding } from './ending.js';
import { createFirst } from './first.js';
import { createScenes } from './scenes.js';
import { createSilent } from './silent.js';

/** As in view/index.js: the air of each place, and of each part of a scene. */
const TONES = {
  crossing: { above: [0.05, 0.055, 0.085], below: [0.022, 0.02, 0.034], power: 1, dust: [0.13, 0.14, 0.2], sky: [0.006, 0.008, 0.016], gas: [0.008, 0.008, 0.02], dim: 0.55, key: [0.22, 0.24, 0.36] },
  open: { above: [0.05, 0.055, 0.085], below: [0.02, 0.02, 0.032], power: 1, dust: [0.12, 0.13, 0.18], sky: [0.006, 0.008, 0.016], gas: [0.008, 0.008, 0.02], dim: 0.5, key: [0.2, 0.22, 0.34] },
  first: { above: [0.055, 0.075, 0.11], below: [0.02, 0.034, 0.05], power: 1, dust: [0.16, 0.24, 0.34], sky: [0.005, 0.01, 0.018], gas: [0.006, 0.014, 0.024], dim: 0.45, key: [0.2, 0.3, 0.42] },
  silent: { above: [0.07, 0.07, 0.09], below: [0.03, 0.028, 0.034], power: 1, dust: [0.2, 0.2, 0.24], sky: [0.006, 0.007, 0.012], gas: [0.008, 0.008, 0.014], dim: 0.4, key: [0.26, 0.26, 0.34] },
  lit: { above: [0.2, 0.11, 0.07], below: [0.08, 0.04, 0.026], power: 1, dust: [0.7, 0.4, 0.22], sky: [0.014, 0.008, 0.007], gas: [0.03, 0.014, 0.009], dim: 0.4, key: [2.2, 1.15, 0.55] },
  // Scenes.
  void: { above: [0.075, 0.095, 0.14], below: [0.03, 0.036, 0.06], power: 1, dust: [0.14, 0.18, 0.26], sky: [0.005, 0.008, 0.015], gas: [0.006, 0.009, 0.02], dim: 0.4, key: [0.3, 0.36, 0.5] },
  light: { above: [0.1, 0.13, 0.18], below: [0.04, 0.05, 0.075], power: 1, dust: [0.2, 0.28, 0.36], sky: [0.006, 0.01, 0.018], gas: [0.008, 0.012, 0.024], dim: 0.45, key: [0.36, 0.44, 0.58] },
  last: { above: [0.05, 0.065, 0.1], below: [0.02, 0.026, 0.044], power: 1, dust: [0.1, 0.13, 0.2], sky: [0.004, 0.006, 0.012], gas: [0.004, 0.007, 0.016], dim: 0.35, key: [0.22, 0.28, 0.4] },
  dawn: { above: [0.3, 0.27, 0.25], below: [0.14, 0.16, 0.2], power: 1.1, dust: [0.7, 0.6, 0.45], sky: [0.022, 0.02, 0.026], gas: [0.04, 0.032, 0.03], dim: 0.8, key: [2, 1.6, 1.1] },
  leaves: { above: [0.14, 0.14, 0.17], below: [0.06, 0.065, 0.085], power: 1, dust: [0.3, 0.3, 0.32], sky: [0.01, 0.011, 0.018], gas: [0.014, 0.013, 0.02], dim: 0.5, key: [0.9, 0.75, 0.55] },
  cold: { above: [0.06, 0.08, 0.12], below: [0.024, 0.034, 0.05], power: 1, dust: [0.12, 0.17, 0.25], sky: [0.004, 0.007, 0.014], gas: [0.004, 0.008, 0.017], dim: 0.35, key: [0.2, 0.28, 0.4] },
  lastStar: { above: [0.16, 0.095, 0.08], below: [0.07, 0.042, 0.04], power: 1, dust: [0.5, 0.28, 0.2], sky: [0.014, 0.008, 0.009], gas: [0.028, 0.012, 0.011], dim: 0.4, key: [1.3, 0.6, 0.34] },
  tries: { above: [0.08, 0.1, 0.14], below: [0.034, 0.04, 0.058], power: 1, dust: [0.18, 0.24, 0.34], sky: [0.005, 0.008, 0.014], gas: [0.006, 0.01, 0.018], dim: 0.35, key: [0.3, 0.38, 0.5] },
  lifts: { above: [0.085, 0.1, 0.13], below: [0.04, 0.042, 0.055], power: 1, dust: [0.18, 0.22, 0.3], sky: [0.005, 0.008, 0.013], gas: [0.007, 0.01, 0.016], dim: 0.35, key: [0.3, 0.36, 0.46] },
};
TONES.red = TONES.asleep = TONES.void; // Chapter 1 has its own there

const thing = (rgb, up) => (entry) => ({
  object: new THREE.Group(), rgb, light: 0, lampAt: new THREE.Vector3(entry.position.x, entry.position.y + up, entry.position.z + 20),
  update({ now, share }) { this.light = now.awake ? 0.25 : 0.1 + 0.6 * share; },
});
const more = {
  MAKERS: { petal: thing([0.6, 0.85, 1], 10), oldest: thing([1, 0.84, 0.6], 14), hollow: thing([1, 0.66, 0.36], 30) },
  BEATS: { petal: { size: 34 }, oldest: { size: 52 }, hollow: { size: 60 } },
  DRAWN_WITHIN: { petal: 3200, oldest: 2600, hollow: 3000 },
};

export function createChapterView() {
  const group = new THREE.Group();
  const heavens = new THREE.Group();
  const depths = createDepths();
  heavens.add(depths.mesh);
  const crossing = createCrossing();
  const first = createFirst();
  const silent = createSilent();
  const scenes = createScenes();
  const things = createThings({ things: THINGS, faces: {}, more });
  group.add(crossing.group, first.group, silent.group, scenes.group, things.group);
  const { stage } = scenes;
  const source = { way: new THREE.Vector3(0, 0.6, 1), rgb: [1, 1, 1], power: 0.3 };
  let kin = null;
  let ending = null;
  const heart = { value: 0 };
  let pod = 1; // in the pod I light hardly anything

  const C = SILENT.center;
  const lamps = [...things.things, ...crossing.things, first.thing];

  return {
    make() {}, paint() {},
    group, heavens, also: scenes.also, things: lamps, stage, names: scenes.names, source,
    recalled: scenes.recalled, recalledNames: scenes.recalledNames, showing: scenes.showing, remembered: () => null,
    dress(shipView) {
      kin = createKin(shipView.look);
      shipView.body.add(kin.group);
      ending = createEnding(shipView);
      group.add(ending.group);
    },
    settle() {},
    galaxy: () => undefined, // the stars that I leave behind me
    dark: () => -1, // the dark is ahead
    tone(state) {
      if (stage.tone) return TONES[stage.tone];
      if (state.phase === 'after' || state.phase === 'seed') return TONES.lit;
      return TONES[state.inPlace ?? 'open'];
    },
    /** How much stronger than usual my own light is: it grows with everything I give. */
    glow: () => pod * (1 + 2.2 * heart.value),
    update({ state, dt, camera, shipView, reducedMotion }) {
      const { path, end } = state;
      const mine = state.phase === 'seed' ? 0 : heartOf(state);
      heart.value += (mine - heart.value) * (Math.abs(mine - heart.value) > 0.5 ? 1 : clamp(dt * 1.2));
      pod = state.phase === 'seed' ? 0.03 + 0.97 * smooth(0, 3, state.seed.free) : 1;
      const gone = {};
      const next = nextFriend(state);
      for (const who of FRIENDS) {
        const left = path.lanterns.some((one) => one.who === who) ? (path.takes === who ? 1 - path.pour : 1) : who === next && !path.takes ? path.pour : 0;
        if (who === 'twins') gone.blue = gone.green = left; else gone[who] = left;
      }
      const whole = state.phase !== 'seed';
      kin.update({ grown: whole, at: whole ? 3 : 0, light: shipView.shown.light, rush: state.ship.thrust, dt, gone });
      kin.group.visible &&= FRIENDS.some((who) => (who === 'twins' ? gone.blue : gone[who]) < 1);
      scenes.update({ state, camera, reducedMotion });
      ending.update({ state, dt, camera, reducedMotion, stage, heartLight: heart.value });
      if (end.part !== 'far' || heart.value > 0.01) { // it shines out of my window and through my wood
        const { look, hollow } = shipView.tree;
        look.uPower.value *= 1 + 0.9 * heart.value;
        hollow.multiplyScalar(1 + 2.4 * heart.value);
      }
    },
    /** Once the camera stands. */
    draw({ state, dt, camera, shipView, dim, ready, events }) {
      const { now } = ending;
      const past = stage.on;
      const next = state.phase === 'fly' && !past ? goalOf(state) : null;
      depths.mesh.position.copy(camera.position);
      depths.uniforms.uPower.value = past ? 0.85 : 1;
      const [note, strength] = state.phase === 'fly' ? answerAt(state.end) : [-1, 0];
      crossing.update({ state, dt, camera, shipView, past, answer: [note >= 0 ? ANSWERS[note] : null, strength], next: next?.id === 'petal' || next?.id === 'last-petal' ? next.position : null, lamp: past && stage.id === 'last-petal' ? { at: stage.light, rgb: [0.6, 0.85, 1], power: 0.55 * stage.power } : null });
      const sun = past ? scenes.sunOn(state) : now.morning;
      first.update({ state, dt, camera, shipView, past: past && stage.id !== 'hollow' && stage.id !== 'last-petal', sun, dim });
      silent.update({ state, dt, camera, shipView, past, warm: scenes.warm, age: now.age, sun: now.sun, last: scenes.lastStar(state), given: now.given, next });
      things.update({ state, dt, ready, events });
      things.group.visible = !past && state.phase === 'fly';
      // What lights solid things: the star that is mine, or hardly anything.
      const p = state.ship.position;
      if (now.sun > 0.01) {
        source.way.set(C.x - p.x, C.y - p.y, C.z - p.z);
        const d = source.way.length();
        source.way.normalize();
        source.power = 1.9 * Math.min(1, now.sun) * smooth(9000, 700, d);
        if (state.phase === 'seed') source.power *= 0.03 + 0.97 * smooth(0.5, 5, state.seed.free); // hardly any of it gets into the pod
      } else { source.way.set(0.1, 0.5, 1).normalize(); source.power = 0.5 * smooth(-9000, 500, p.z) + 0.12; }
    },
  };
}

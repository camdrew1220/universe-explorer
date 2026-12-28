// The picture of Chapter 2: its places, its sky, the ships that return and what they remember.
// view/index.js draws my ship, light on the move and the air for both chapters, and asks here for the rest.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { smooth } from '../../rules/math.js';
import { TUNING as T } from '../../tuning.js';
import { lightOf } from '../../view/materials.js';
import { createThings } from '../../view/things.js';
import { at, CENTER, FACES, PORT, SLOW, THINGS, twinAt } from '../map.js';
import { isSung } from '../song.js';
import { curtainAt } from '../tales.js';
import { createCast } from './cast.js';
import { createKin } from './kin.js';
import { createHeavens } from './heavens.js';
import { createPlaces } from './places.js';
import { createTales } from './tales.js';
import * as more from './things.js';

/** As in view/index.js: the air of each place, and of each part of a scene. */
const TONES = {
  shore: { above: [0.15, 0.12, 0.15], below: [0.055, 0.04, 0.045], power: 1, dust: [0.34, 0.27, 0.27], sky: [0.02, 0.014, 0.022], gas: [0.045, 0.02, 0.03], dim: 1, key: [1.7, 1.1, 0.6] },
  open: { above: [0.13, 0.12, 0.18], below: [0.05, 0.04, 0.05], power: 1, dust: [0.28, 0.28, 0.38], sky: [0.018, 0.015, 0.03], gas: [0.045, 0.02, 0.045], dim: 1, key: [1, 0.8, 0.6] },
  nursery: { above: [0.15, 0.065, 0.11], below: [0.06, 0.025, 0.045], power: 1, dust: [0.5, 0.24, 0.34], sky: [0.010, 0.045, 0.060], gas: [0.020, 0.120, 0.135], dim: 0.9, key: [1.5, 0.7, 0.95] },
  twins: { above: [0.12, 0.17, 0.2], below: [0.05, 0.075, 0.06], power: 1, dust: [0.36, 0.5, 0.46], sky: [0.012, 0.024, 0.032], gas: [0.018, 0.05, 0.05], dim: 0.8, key: [1.2, 1.5, 1.5] },
  slow: { above: [0.13, 0.12, 0.13], below: [0.07, 0.05, 0.035], power: 1, dust: [0.5, 0.4, 0.3], sky: [0.016, 0.02, 0.05], gas: [0.05, 0.022, 0.075], dim: 1, key: [1.3, 0.95, 0.65] },
  stay: { above: [0.13, 0.14, 0.15], below: [0.055, 0.055, 0.055], power: 1, dust: [0.36, 0.36, 0.34], sky: [0.012, 0.014, 0.017], gas: [0.02, 0.022, 0.026], dim: 0.5, key: [0.42, 0.42, 0.42] },
  center: { above: [0.15, 0.13, 0.14], below: [0.06, 0.05, 0.045], power: 1, dust: [0.5, 0.42, 0.32], sky: [0.022, 0.017, 0.022], gas: [0.05, 0.034, 0.03], dim: 0.7, key: [0.6, 0.5, 0.4] },
  // Scenes.
  cradle: { above: [0.2, 0.15, 0.25], below: [0.08, 0.055, 0.1], power: 1.1, dust: [0.42, 0.3, 0.5], sky: [0.018, 0.01, 0.026], gas: [0.04, 0.014, 0.05], dim: 0.8, key: [0.6, 0.55, 0.85] },
  joy: { above: [0.42, 0.2, 0.28], below: [0.2, 0.08, 0.12], power: 1.1, dust: [1.1, 0.6, 0.72], sky: [0.05, 0.014, 0.03], gas: [0.12, 0.026, 0.06], dim: 0.8, key: [1.4, 0.8, 0.95] },
  pairDark: { above: [0.13, 0.15, 0.23], below: [0.05, 0.06, 0.09], power: 1.1, dust: [0.28, 0.34, 0.5], sky: [0.008, 0.01, 0.02], gas: [0.012, 0.018, 0.034], dim: 0.8, key: [0.4, 0.46, 0.66] },
  pair: { above: [0.24, 0.36, 0.38], below: [0.1, 0.15, 0.12], power: 1.1, dust: [0.6, 0.8, 0.7], sky: [0.014, 0.03, 0.036], gas: [0.02, 0.06, 0.06], dim: 0.9, key: [0.9, 1.1, 1.1] },
  edge: { above: [0.22, 0.19, 0.18], below: [0.1, 0.07, 0.05], power: 1.1, dust: [0.6, 0.5, 0.4], sky: [0.01, 0.01, 0.016], gas: [0.016, 0.012, 0.016], dim: 1, key: [1.8, 1.25, 0.8] },
  deep: { above: [0.15, 0.15, 0.18], below: [0.08, 0.06, 0.045], power: 1.1, dust: [0.35, 0.3, 0.26], sky: [0.005, 0.006, 0.01], gas: [0.006, 0.006, 0.01], dim: 1.15, key: [1.3, 0.95, 0.66] },
  ages: { above: [0.2, 0.2, 0.23], below: [0.08, 0.08, 0.085], power: 1.1, dust: [0.36, 0.36, 0.38], sky: [0.014, 0.014, 0.02], gas: [0.026, 0.024, 0.032], dim: 0.9, key: [0.5, 0.52, 0.6] },
  dusk: { above: [0.14, 0.15, 0.16], below: [0.06, 0.06, 0.06], power: 1, dust: [0.36, 0.36, 0.34], sky: [0.01, 0.012, 0.015], gas: [0.016, 0.018, 0.022], dim: 0.4, key: [0.4, 0.42, 0.44] },
  heart: { above: [0.17, 0.14, 0.15], below: [0.07, 0.055, 0.05], power: 1, dust: [0.45, 0.38, 0.3], sky: [0.018, 0.014, 0.019], gas: [0.055, 0.03, 0.032], dim: 0.9, key: [0.5, 0.42, 0.36] },
  away: { above: [0.06, 0.07, 0.1], below: [0.025, 0.025, 0.035], power: 1, dust: [0.1, 0.1, 0.13], sky: [0.006, 0.007, 0.012], gas: [0.004, 0.006, 0.012], dim: 0.4, key: [0.6, 0.5, 0.4] },
};

export function createChapterView() {
  const group = new THREE.Group();
  const places = createPlaces();
  const things = createThings({ things: THINGS, faces: FACES, more });
  const heavens = createHeavens();
  const cast = createCast();
  const tales = createTales(cast);
  group.add(places.group, things.group, tales.group);
  const { stage } = tales;
  let kin = null;
  let settled = true; // it did not grow just now: it was as large already
  const source = { way: new THREE.Vector3(), rgb: [1, 1, 1], power: 0 };
  const from = new THREE.Vector3();
  let crowned = 0; // how much of the crown is out, as it is drawn
  let ring = 0;
  const parted = new THREE.Vector3();
  /** As I sail away the camera swings around me until it looks back at the galaxy. At the very end I fly past it, out of the picture. */
  function lookBack({ phase, since, ship }, dt, size) {
    const [first, last] = T.leaving.turns;
    const t = phase === 'end' ? 1 : smooth(first, last, since);
    const around = 2.86 * t;
    const { x, y, z } = ship.position;
    if (phase === 'end') parted.z -= 9 * dt; else parted.set(x, y, z);
    const away = size * (22 + 26 * t);
    stage.watch = phase === 'end' ? 1 : smooth(0, first + 1, since);
    stage.eye.set(parted.x + Math.sin(around) * away, parted.y + size * (6 - 2.5 * t), parted.z + Math.cos(around) * away);
    stage.look.copy(parted).lerp(from.set(parted.x - 60 * t, parted.y + 260 * t, parted.z + (t < 0.5 ? -1 : 1) * 900 * Math.abs(2 * t - 1)), 0.05);
  }
  /** As I arrive the camera sees me in front of the last star, with my leaves opening in its light, and then swings around to look where I fly. */
  let welcomed = null; // seconds of it
  function welcome({ phase, since, ship }, dt, reducedMotion, size = T.grownSize.first) {
    if (phase === 'arriving') welcomed = since;
    else if (welcomed === null) return;
    else welcomed += dt * 2; // whoever flies on early need not wait for it
    const [first, last] = T.arriving.turns;
    const t = reducedMotion ? (welcomed > last - 2 ? 1 : 0) : smooth(first, last, welcomed);
    if (t >= 1) { if (phase !== 'arriving') welcomed = null; return; }
    const around = 2.75 * (1 - t);
    const away = size * (16 + 6 * Math.sin(Math.PI * t));
    const { x, y, z } = ship.position;
    stage.watch = 1 - smooth(0.72, 1, t);
    stage.eye.set(x + Math.sin(around) * away, y + size * (1.5 + 3.5 * t), z + Math.cos(around) * away);
    // First between the star and me, and at last ahead.
    const seen = 0.075 * (1 - smooth(0.05, 0.6, t));
    stage.look.set(x, y + size * (1.6 - 5 * (1 - smooth(0.05, 0.6, t))), z - 26 * size * smooth(0.4, 1, t)).lerp(from.set(PORT.center.x, PORT.center.y, PORT.center.z), seen);
  }
  return {
    make: places.make, paint: places.paint,
    group, cast, heavens: heavens.group, things: things.things, stage, names: tales.names, source,
    recalled: tales.recalled,
    recalledNames: tales.recalledNames,
    showing: tales.showing,
    remembered: tales.remembered,
    /** The last stage of growth, on my own ship. Before the shaders are made. */
    dress(shipView) { kin = createKin(shipView.look); shipView.body.add(kin.group); tales.wear(kin); },
    /** My ship has this size at once. */
    settle() { settled = true; },
    /** The far galaxy, whole and bright as I come. */
    galaxy(state) {
      const { phase, since } = state;
      if (phase === 'arriving') return { share: 1 - smooth(...T.arriving.galaxy, since), size: 1.7 + 0.12 * since, power: 1.5, way: { x: 0.1, y: 0.16, z: -1 } };
      return null; // when I leave, its heart lies there itself, with every place I have been behind it
    },
    /** Where no star is: toward +Z as everywhere, 1, or at the center on the other side, -1. */
    dark: (camera) => 1 - 2 * smooth(-8250, -9150, camera.position.z),
    tone(state) {
      if (stage.tone) return TONES[stage.tone];
      if (['arriving', 'leaving', 'end'].includes(state.phase)) return TONES[state.phase === 'arriving' ? 'shore' : 'away'];
      return TONES[state.inPlace ?? 'open'];
    },
    update({ state, dt, camera, shipView, reducedMotion }) {
      const { echo } = state;
      const whole = shipView.shown.size > (T.grownSize.open[3] + T.grownSize.whole) / 2;
      kin?.update({ grown: whole, at: whole && settled ? 3 : undefined, light: shipView.shown.light, rush: state.ship.thrust, dt, comes: stage.comes ?? undefined });
      settled = false;
      tales.update({ state, dt, camera, shipView, reducedMotion, curtain: echo ? curtainAt(echo.id, echo.seconds) : 0 });
      welcome(state, dt, reducedMotion);
      if (state.phase === 'leaving' || state.phase === 'end') lookBack(state, dt, shipView.shown.size);
    },
    /** Once the camera stands. */
    draw({ state, dt, camera, size, dim, ready, events, reducedMotion }) {
      places.update({ state, dt, camera, stage, mask: stage.hides, events, reducedMotion });
      things.update({ state, dt, ready, events });
      things.group.visible = !stage.on || stage.id === 'nursery-star' || stage.id === 'slow-after';
      const wanted = stage.on && stage.ring !== undefined && stage.id === 'center-heart' ? stage.ring : state.done.center ? (state.phase === 'fly' ? 0.8 : 0) : !state.done.stay ? 0 : isSung(state) ? 0.7 : 0.14 + 0.86 * (state.song.lights.mine ?? 0);
      ring += (wanted - ring) * Math.min(1, dt * 3);
      places.ring.set(ring);
      stage.shown = ring;
      const gone = stage.crown ?? (state.done.slow ? 1 : 0);
      crowned = stage.crown !== null || Math.abs(gone - crowned) > 0.5 ? gone : crowned + (gone - crowned) * Math.min(1, dt);
      heavens.update({ camera, size, turned: state.slow.turned, rate: stage.on ? stage.wheel ?? 0 : 0.0016 * state.slow.fast, gone: crowned, dim, dark: this.dark(camera) });
      // The nearest star lights what is solid.
      const eye = stage.on ? stage.light : from.set(state.ship.position.x, state.ship.position.y, state.ship.position.z);
      let best = 0;
      const stars = [[PORT.center, [1, 0.72, 0.42], 700], [at('nursery-star'), lightOf(BLOSSOMS.sheltered), stage.hides.pink ? 0 : 520], [twinAt(0, state.turned), lightOf(BLOSSOMS.blue), stage.hides.twins ? 0 : 760], [twinAt(1, state.turned), lightOf(BLOSSOMS.green), stage.hides.twins ? 0 : 640], [SLOW.center, [1, 0.76, 0.5], 520]];
      for (const [center, rgb, reach] of stars) {
        const far = Math.hypot(center.x - eye.x, center.y - eye.y, center.z - eye.z);
        const power = reach / (far + 160);
        if (power > best) { best = power; source.way.set(center.x - eye.x, center.y - eye.y, center.z - eye.z).normalize(); source.rgb = rgb; }
      }
      source.power = Math.min(2.6, best * 1.5);
      if (stage.on && stage.id === 'center-heart') source.way.set(CENTER.center.x - 40, 300, 300).normalize();
    },
  };
}

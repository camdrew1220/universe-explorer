// What the ships of Chapter 3 remember, drawn: the stage for view/index.js, the old ship and its burden, the first of all,
// and the place in Chapter 1 where I woke. `tales.js` says who is where.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { capacityOf } from '../../rules/growth.js';
import { createGame as createChapterOne } from '../../rules/game.js';
import { latest, shipAt, trackAt } from '../../rules/echoes.js';
import { mix, smooth } from '../../rules/math.js';
import { createSun } from '../../two/view/suns.js';
import { createLivingShip } from '../../view/lost.js';
import { glowSprite, lightOf } from '../../view/materials.js';
import { bellGeometry, bellMaterial } from '../../view/grown/bells.js';
import { at, HOLLOW } from '../map.js';
import { curtainAt, heldAt, isTold, namesOf, stageAt, sunAt, TALES, viewAt } from '../tales.js';
import { LAST_REST, PETAL } from './crossing.js';
import { createOld } from './old.js';
import { STILL } from './silent.js';

const ICE = lightOf(BLOSSOMS.husk);
const quiet = new THREE.Vector3();

export function createScenes() {
  const group = new THREE.Group(); // in the places of Chapter 3
  const also = new THREE.Group(); // in the place of Chapter 1
  const stands = Object.fromEntries(Object.keys(TALES).map((id) => {
    const stand = new THREE.Group();
    const { x, y, z } = at(id);
    stand.position.set(x, y, z);
    stand.scale.setScalar(TALES[id].measure);
    stand.visible = false;
    group.add(stand);
    return [id, stand];
  }));
  const old = createOld();
  stands['last-petal'].add(...old.objects); // somewhere in the scene from the start, so that it is made ready while the chapter loads
  const first = createLivingShip({ size: 5.2, blossoms: 'first', seed: 3, wood: [0.34, 0.25, 0.18], halo: 0.35 });
  const lantern = glowSprite([1, 0.78, 0.45], 26); // its window
  stands['first-ship'].add(first.group, first.trails, lantern);
  const { petals: falls } = TALES['last-petal'];
  const leaf = bellGeometry(2.4);
  const petals = falls.map(() => { const mesh = new THREE.Mesh(leaf, bellMaterial(0.9)); stands['last-petal'].add(mesh); return mesh; });
  const gleams = falls.map(() => { const glow = glowSprite([0.5, 0.82, 1], 44); stands['last-petal'].add(glow); return glow; });
  const suns = {
    'first-ship': createSun({ rgb: [1, 0.8, 0.5], radius: 420 }),
    hollow: createSun({ rgb: [1, 0.46, 0.24], radius: 330 }),
  };
  for (const [id, sun] of Object.entries(suns)) { const [x, y, z] = TALES[id].sun.from; sun.group.position.set(x, y, z); stands[id].add(sun.group); }
  const kindled = glowSprite([0.75, 0.93, 1], 620); // the light it tries to shine with
  stands.hollow.add(kindled);

  const stage = { on: false, mine: false, id: null, part: null, eye: new THREE.Vector3(), look: new THREE.Vector3(), light: new THREE.Vector3(), rgb: ICE, power: 0, cold: 0, curtain: 0, sun: { on: false, way: new THREE.Vector3(), power: 0 }, watch: 0, hush: 0, melt: 0, hides: {}, crown: null, wheel: null, tone: null };
  const names = [];
  let red = null; // Chapter 1 as it is at its very first moment
  let was = null;
  const spot = new THREE.Vector3();
  const free = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), share: 0 };
  const turning = new THREE.Euler(0, 0, 0, 'YXZ');
  const HALF = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  const turnOf = ({ lean, turn, bank = 0 }) => new THREE.Quaternion().setFromEuler(turning.set((lean * Math.PI) / 180, Math.PI + (turn * Math.PI) / 180, (bank * Math.PI) / 180)).multiply(HALF);

  function chapterOne(playing) {
    if (!red) {
      const { state } = createChapterOne({});
      Object.assign(state, { time: 100, since: 10, phase: 'husk', crack: 0 });
      state.gleam.strength = 0;
      red = state;
    }
    Object.assign(red, { looks: playing.looks, grown: playing.grown, paired: playing.paired });
    red.light = (playing.light / capacityOf(playing)) * capacityOf(red);
    return red;
  }
  const into = (parent, objects) => { for (const one of objects) if (one.parent !== parent) parent.add(one); };
  /** The old ship in the scene `id`, `seconds` into it. */
  function carry(id, seconds, cut) {
    const now = shipAt(TALES[id].ships[0], seconds);
    free.share = 0;
    if (id === 'last-petal') {
      const [from, until] = TALES[id].free;
      const pose = shipAt(TALES[id].ships[0], from);
      const held = heldAt(pose);
      free.position.set(pose.x + held.x, pose.y + held.y - 3 * smooth(from, until, seconds), pose.z + held.z);
      free.quaternion.copy(turnOf(pose));
      free.share = smooth(from, from + 1, seconds) * (1 - smooth(until - 1, until, seconds));
    } else if (id === 'hollow') {
      free.position.set(0, 0, 0);
      free.quaternion.copy(STILL);
      free.share = 1 - smooth(25.6, 26.8, seconds);
    }
    into(stands[id], old.objects);
    old.pose(now, cut, { free });
    return now;
  }
  const LAST = falls.length - 1;
  function dropPetals(seconds) {
    const { ships: [ship], seconds: all, measure } = TALES['last-petal'];
    const size = PETAL / measure;
    falls.forEach((fall, i) => {
      const t = seconds - fall;
      const [mesh, glow] = [petals[i], gleams[i]];
      mesh.visible = glow.visible = t > 0;
      if (t <= 0) return;
      const from = shipAt(ship, fall);
      const side = [34, -40, 22, 46, -30, 38, 24][i];
      const land = smooth(0, all - LAST_LANDS - fall, t);
      spot.set(from.x + side + 8 * Math.sin(t * 0.9 + i), from.y - 36 - 9 * t, from.z + 30 + 60 * (1 - Math.exp(-t * 0.8)));
      if (i === LAST) spot.lerp(quiet.set(0, 0, 0), land);
      mesh.position.copy(spot);
      mesh.scale.setScalar(size * mix(0.55, 1, i === LAST ? land : smooth(0, 1.4, t)));
      const wild = i === LAST ? 1 - land : 1;
      mesh.rotation.set(LAST_REST.x + wild * (t * 0.8 + i), LAST_REST.y + wild * t * 0.5, LAST_REST.z + wild * Math.sin(t + i));
      mesh.material.userData.uniforms.uShade.value = 0.9 + 1.2 * Math.exp(-t * 0.6);
      glow.position.copy(spot);
      glow.material.uniforms.uPower.value = 0.12 + 0.3 * Math.exp(-t * 0.7);
    });
  }
  const LAST_LANDS = 1.6;
  let warm = null;

  return {
    group, also, stage, names, old,
    get warm() { return warm; },
    /** The blue world's light in the scene of The First One, or null: `{ way, rgb, day, alive }`. */
    sunOn(state) {
      if (!isTold(state.echo) || state.echo.id !== 'first-ship') return null;
      const { seconds } = state.echo;
      const { x, y, z } = suns['first-ship'].group.position;
      return { way: spot.set(x, y, z).normalize(), rgb: [1, 0.86, 0.64], day: sunAt('first-ship', seconds), alive: trackAt(TALES['first-ship'].world.alive, seconds) };
    },
    lastStar: (state) => (isTold(state.echo) && state.echo.id === 'hollow' && state.echo.seconds < 20 ? sunAt('hollow', state.echo.seconds) : 0),
    /** Which place shows now, so that nothing glides from one into the other. */
    showing({ echo }) { if (!isTold(echo)) return 'now'; const now = stageAt(echo.id, echo.seconds); return `${now.stage}-${now.id}`; },
    /** When the picture is the one in Chapter 1: all that view/index.js needs to draw it. */
    recalled(state) {
      const { echo } = state;
      if (!isTold(echo)) return null;
      const now = stageAt(echo.id, echo.seconds);
      if (now.stage !== 'red') return null;
      const script = TALES[echo.id].red;
      const pose = shipAt({ moments: script.ship }, now.seconds);
      into(also, old.objects);
      const touched = trackAt(script.touched, now.seconds);
      old.pose(pose, was !== 'red', { twist: 2.4 * trackAt(script.pod, now.seconds), red: touched });
      was = 'red';
      return { id: 'red', seconds: now.seconds, state: chapterOne(state), view: viewAt(echo.id, echo.seconds), curtain: curtainAt(echo.id, echo.seconds), lies: false };
    },
    recalledNames(state) {
      const { echo } = state;
      const pose = shipAt({ moments: TALES[echo.id].red.ship }, stageAt(echo.id, echo.seconds).seconds);
      return namesOf(echo.id, echo.seconds).map((one) => ({ ...one, at: new THREE.Vector3(pose.x, pose.y - 20, pose.z + 30), under: 110 }));
    },
    update({ state, camera, reducedMotion }) {
      const { echo } = state;
      const on = isTold(echo);
      names.length = 0;
      warm = null;
      for (const stand of Object.values(stands)) stand.visible = false;
      Object.assign(stage, { on, part: null, id: on ? echo.id : null, curtain: echo ? curtainAt(echo.id, echo.seconds) : 0, tone: null, watch: 0, hush: 0, mine: false });
      stage.sun.on = false;
      if (!on) { was = null; return; }
      const now = stageAt(echo.id, echo.seconds);
      const { id, seconds } = now;
      const stand = stands[id];
      const { measure: k } = TALES[id];
      stand.visible = true;
      stage.id = id;
      stage.tone = latest(TALES[echo.id].tones, echo.seconds);
      const view = viewAt(echo.id, echo.seconds, reducedMotion);
      stage.eye.copy(view.eye);
      stage.look.copy(view.look);
      const key = `${now.stage}-${id}`;
      const cut = was !== key;
      was = key;
      let pose;
      if (id === 'first-ship') {
        pose = shipAt(TALES[id].ships[0], seconds);
        first.pose({ ...pose, lit: Math.min(1, pose.light), open: 0.2 + 0.8 * Math.min(1, pose.light) }, cut);
        first.tree.hollow.setRGB(1, 0.72, 0.36).multiplyScalar(0.005 + 1.7 * pose.window);
        lantern.position.set(pose.x, pose.y, pose.z).add(spot.set(0, 5, -9).applyQuaternion(first.group.quaternion));
        lantern.material.uniforms.uPower.value = 0.5 * pose.window * (1 - 0.6 * Math.min(1, pose.light));
        stage.rgb = [1, 0.84, 0.62];
      } else {
        pose = carry(id, seconds, cut);
        stage.rgb = ICE;
        if (id === 'last-petal') dropPetals(seconds);
        else {
          warm = { at: new THREE.Vector3(HOLLOW.x + pose.x, HOLLOW.y + pose.y - 40, HOLLOW.z + pose.z), power: trackAt(TALES[id].warm, seconds) };
          kindled.position.set(pose.x, pose.y, pose.z);
          kindled.material.uniforms.uPower.value = 1.1 * smooth(0.95, 2.1, pose.light);
        }
      }
      const power = TALES[id].sun ? sunAt(id, seconds) : 0;
      if (suns[id]) {
        suns[id].set(power, camera);
        stage.sun.on = power > 0.005;
        stage.sun.way.copy(suns[id].group.position).normalize();
        stage.sun.power = power * (id === 'hollow' ? 0.55 : 0.8);
      }
      stage.light.set(pose.x, pose.y + 12, pose.z).multiplyScalar(k).add(stand.position);
      stage.power = (id === 'first-ship' ? 0.12 : 1.1) * pose.light;
      for (const { id: name, share, voice, words } of namesOf(echo.id, echo.seconds)) {
        names.push({ id: name, share, voice, words, at: new THREE.Vector3(pose.x, pose.y, pose.z).multiplyScalar(k).add(stand.position), under: (id === 'first-ship' ? 13 : 150) * k });
      }
    },
  };
}

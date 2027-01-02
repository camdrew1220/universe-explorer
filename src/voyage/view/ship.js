// My ship: everything that shows how much light it has and what has grown.
//
// Light: sap stands in the creases of the hull like water in a glass, blossoms go out one after
// another, leaves lose their color and fold. Growth: `shown` follows the real levels slowly, so roots
// lengthen, boughs reach out, scales close and buds open while you watch.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { BLOSSOMS } from '../story.js';
import { clamp, smooth, toward } from '../rules/math.js';
import { capacityOf } from '../rules/growth.js';
import { SHARED } from './materials.js';
import { hullRadius } from './shapes.js';
import { createFlowers } from './grown/flowers.js';
import { rootAt } from './grown/roots.js';
import { createTrails } from './grown/trails.js';
import { byLevel, createTree } from './grown/tree.js';
import { createVeil } from './grown/veil.js';

const PARTS = ['roots', 'leaves', 'shield', 'blossoms'];
const FLOWERS = [0, 6, 13, 22];
/** The two flowers that carry the light of the two seeds: side by side behind the window, a little larger than mine, and none of mine beside them. */
const PAIR = [-1, 1].map((side, i) => {
  const point = new THREE.Vector3(side * 0.78, hullRadius(-1.35) + 0.3, -1.35);
  return { point, axis: new THREE.Vector3(side * 0.75, 1, 0.12).normalize(), size: 0.88, born: 0, index: 0, phase: i * 0.6 };
});
const TRAILS = 10; // roots that leave light behind them

export function createShipView() {
  const root = new THREE.Group();
  const body = new THREE.Group(); // breathes and shivers inside `root`
  root.add(body);
  const tree = createTree({ seed: 77, rgb: BLOSSOMS.mine, wood: [0.35, 0.205, 0.115], sap: [1, 0.44, 0.1], bare: true });
  body.add(tree.group);
  const { look, level, pose, leaves, flowers } = tree;
  const petals = flowers.uniforms;
  const paired = { value: 0 };
  const pair = createFlowers(PAIR, paired, BLOSSOMS.seeds, { halo: 0.9 });
  pair.uniforms.uLit.value = 1;
  body.add(pair.group);
  // A skin of light over the scales, only when it is needed.
  const skin = createVeil({ petals: 7 });
  skin.mesh.scale.set(3.1, 2.9, 5.6);
  body.add(skin.mesh);
  const trails = createTrails({ count: TRAILS, reach: 5.5, wide: 0.034 });
  const tips = Array.from({ length: TRAILS }, () => ({ p: new THREE.Vector3(), light: 0 }));

  const shown = { roots: 0, leaves: 0, shield: 0, blossoms: 0, size: T.growth.size[0], light: 0, flow: 0, beat: 0, bloom: 0, bloomed: 0, folded: 0, skin: 0, chosen: { roots: 0, leaves: 0, shield: 0, blossoms: 0 } };
  const swing = { bendSpeedX: 0, bendSpeedY: 0 };
  Object.assign(pose, { spread: 0.4, sway: 0.3 });
  let started = false;
  let hit = 0;

  return {
    root, body, look, tree,
    shown,
    /** Lives in the world and not in the ship. */
    trails: trails.mesh,
    /** @param chosen the part picked at a shelter @param full there is no more room for light */
    update({ state, dt, reducedMotion, size, chosen = null, full = false, events = [], tone = null }) {
      const { ship } = state;
      const grown = state.looks ?? state.grown; // in Chapter 3 parts of it leave me little by little
      const slow = toward(dt, 0.75);
      for (const part of PARTS) {
        shown[part] += (grown[part] - shown[part]) * (started ? slow : 1);
        if (Math.abs(grown[part] - shown[part]) < 0.002) shown[part] = grown[part];
        shown.chosen[part] += ((chosen === part ? 1 : 0) - shown.chosen[part]) * toward(dt, 6);
        level[part].value = shown[part];
      }
      shown.size += (size - shown.size) * (started ? toward(dt, 0.6) : 1);
      const fraction = state.light / capacityOf(state);
      shown.light += (fraction - shown.light) * (started ? toward(dt, 5) : 1);
      shown.flow += ((state.give.on ? state.give.flow : 0) - shown.flow) * toward(dt, 7);
      if (full) shown.bloom = 1;
      shown.bloom = Math.max(0, shown.bloom - dt / T.bloom);
      const bloomed = shown.bloomed = Math.sin(Math.PI * Math.sqrt(1 - shown.bloom)); // rises quickly, falls slowly
      const light = shown.light;
      const vigor = smooth(0, T.light.low * 1.2, light); // 1 when well, 0 when almost out
      const time = SHARED.uTime.value;
      // Giving comes in heartbeats. Each sends a wave of light down the stream and pushes the ship back a little.
      const phase = (state.give.held * T.give.beats) % 1;
      shown.beat = shown.flow * Math.exp(-phase * 3.4) * smooth(0, 0.08, phase);
      const flow = shown.flow * 0.75 + 0.6 * shown.beat;
      // A weak ship flickers, as an ember does.
      const flicker = 1 - (1 - vigor) * 0.4 * (0.5 + 0.5 * Math.sin(time * 5.3) * Math.sin(time * 3.1 + 1));
      const calmer = reducedMotion ? 0.35 : 1;
      const old = smooth(T.growth.size[0], 1, shown.size);
      const { chosen: picked } = shown;

      root.position.set(ship.position.x, ship.position.y, ship.position.z);
      root.rotation.set(ship.pitch, ship.yaw, ship.roll, 'YXZ');
      root.scale.setScalar(shown.size);
      const breath = Math.sin(time * 1.25);
      const plump = 0.88 + 0.12 * old;
      const swell = plump * (1 + 0.012 * breath + 0.05 * shown.flow + 0.02 * shown.beat);
      body.scale.set(swell, swell, 1);
      body.position.y = reducedMotion ? 0 : 0.1 * Math.sin(time * 0.8);
      body.position.z = 0.35 * shown.beat * calmer;

      look.uFill.value = light;
      look.uRun.value += dt * shown.flow;
      look.uPower.value = (0.42 + 0.75 * vigor + 1.25 * flow + 2.6 * bloomed) * flicker;
      look.uAge.value = 0.2 + 0.8 * old;
      look.uRim.value.setRGB(0.6, 0.34, 0.14).multiplyScalar(0.12 + 0.5 * vigor + 0.7 * shown.flow);
      look.uLift.value.setRGB(0.05, 0.026, 0.01).multiplyScalar(0.25 + 0.75 * vigor + 1.2 * flow);
      const inside = (0.06 + 0.5 * vigor * flicker) * (1 + 0.5 * flow);
      tree.hollow.setRGB(inside, inside * 0.56, inside * 0.2);

      // Roots trail behind a turn and swing past it a little.
      const spring = Math.min(dt, 0.05);
      swing.bendSpeedX += ((-ship.yawRate * 0.34 - pose.bendX) * 46 - swing.bendSpeedX * 7.5) * spring;
      swing.bendSpeedY += ((ship.pitchRate * 0.34 - pose.bendY) * 46 - swing.bendSpeedY * 7.5) * spring;
      pose.bendX += swing.bendSpeedX * spring;
      pose.bendY += swing.bendSpeedY * spring;
      const burst = clamp(ship.burst * 3);
      const asleep = state.phase === 'dormant' ? 1 - vigor : 0;
      const resting = state.rest.at ? 0.72 : 0.42;
      const spread = asleep ? 0.1 : resting * (1 - 0.86 * ship.thrust) + 0.05 + 0.3 * shown.flow + 0.12 * shown.beat + (state.rest.at ? 0.15 : 0.5) * ship.brake;
      pose.spread += ((burst ? 0 : spread) - pose.spread) * toward(dt, burst ? 9 : 2.6 + 4 * ship.brake);
      pose.sway += ((0.22 + 0.2 * ship.thrust + 0.25 * burst) * (0.35 + 0.65 * vigor) * calmer - pose.sway) * toward(dt, 3);
      pose.clock += dt * (0.7 + 2.4 * ship.thrust + 5 * burst) * calmer;
      const push = (ship.thrust * 0.5 + burst * 2.4 + 0.1 + 0.4 * flow) * (0.25 + 0.75 * vigor) * flicker + 1.5 * picked.roots;
      tree.tip.setRGB(push, 0.42 * push, 0.1 * push);
      if (tone) petals.uAmbient.value.copy(tone.above).lerp(tone.below, 0.3).multiplyScalar(0.9);

      // Leaves unfold with growth and fold with loss.
      shown.folded += (Math.max(1 - vigor, asleep) - shown.folded) * toward(dt, 1.4);
      leaves.uniforms.uClock.value = pose.clock * 0.9 + time * 0.25 * calmer;
      // Near a star they open wide and shine through; flying into its light they only flutter.
      const { open: sails = 0, flutter = 0 } = state.sail ?? {};
      leaves.uniforms.uSail.value = sails;
      leaves.uniforms.uGust.value = 0.2 + 0.55 * ship.thrust + 0.7 * burst + 0.9 * flutter;
      leaves.uniforms.uFold.value = shown.folded - 0.9 * ship.brake * (1 - shown.folded) - 0.35 * shown.flow;
      // Before the open star it is a dark shape, and comes back slowly in the night after it.
      const dusk = state.phase === 'blaze' ? 1 - 0.8 * smooth(1, 4, state.since) : state.phase === 'dark' ? 0.2 + 0.5 * smooth(2, 14, state.since) : state.phase === 'end' ? 0.7 : 1;
      const green = dusk * (0.22 + 0.7 * vigor * flicker) * (1 + 0.9 * flow + 1.6 * bloomed) + 1.6 * picked.leaves;
      leaves.uniforms.uGlow.value.setRGB(green * 1.05 + 1.5 * sails, green + 0.8 * sails, green * 0.7 + 0.12 * sails);
      leaves.uniforms.uVein.value.setRGB(0.5, 0.34, 0.08).multiplyScalar(0.35 * vigor + 0.9 * flow + 0.6 * bloomed + picked.leaves + 0.4 * sails);

      // Blossoms go out one after another.
      const open = byLevel(FLOWERS, shown.blossoms);
      petals.uLit.value = light * 1.15 * Math.max(1, open) + 40 * picked.blossoms;
      petals.uOpen.value = (0.35 + 0.65 * vigor) * (1 - 0.95 * clamp(1.6 * (shown.pair ?? 0)));
      const step = 1 - 0.94 * clamp(1.6 * (shown.pair ?? 0)); // while somebody looks at the two pale ones, my own stand back
      petals.uPower.value = step * ((0.8 + 1.2 * bloomed + 0.7 * picked.blossoms) * flicker + 0.6 * flow);
      petals.uFlare.value = clamp(flow + 0.5 * bloomed);

      // The two never go out, not even when all my own have.
      paired.value += ((state.done.moon || state.paired ? 1 : 0) - paired.value) * (started ? toward(dt, 0.5) : 1);
      pair.group.visible = paired.value > 0.01;
      pair.uniforms.uPower.value = 0.8 + 0.08 * Math.sin(time * 1.1) + 0.5 * flow + 0.8 * bloomed + 1.2 * (shown.pair = (shown.pair ?? 0) + ((state.paired?.glow ?? 0) - (shown.pair ?? 0)) * toward(dt, 3));
      pair.uniforms.uOpen.value = 0.8;

      // Scales lie open in calm places, like a bud in the sun, and close when it storms.
      const { weather } = state;
      const need = Math.max(weather.storm, weather.heat);
      const shut = clamp(need + 0.35 * burst);
      for (const event of events) if (event.type === 'strike' && event.hit) hit = 1;
      hit = Math.max(0, hit - dt / 0.8);
      tree.hinge.value += ((1 - shut) * (1 + 0.04 * breath) - tree.hinge.value) * toward(dt, 3);
      const heat = weather.heat > weather.storm ? 1 : 0;
      const guard = 0.1 + 0.6 * need + 1.6 * picked.shield + 1.2 * hit;
      tree.seam.setRGB(mix(0.62, 1, heat), mix(0.4, 0.4, heat), mix(1.1, 0.16, heat)).multiplyScalar(guard * (0.35 + 0.65 * vigor));
      shown.skin += ((need > 0.05 || picked.shield > 0.05 ? 1 : 0) - shown.skin) * toward(dt, 2.2);
      const armor = shown.shield;
      const u = skin.uniforms;
      u.uPower.value = clamp(armor) * (Math.max(need, picked.shield) * (0.28 + 0.1 * armor) + 0.5 * hit) * (0.4 + 0.6 * vigor);
      u.uShut.value = shown.skin * (0.55 + 0.15 * armor);
      u.uHit.value = hit;
      u.uColor.value.setRGB(mix(0.52, 1, heat), mix(0.38, 0.36, heat), mix(1, 0.14, heat));
      skin.mesh.visible = u.uPower.value > 0.004;

      tree.settle();
      root.updateMatrixWorld(true);
      // Light from the tips of the roots stays in the air for a moment.
      const leave = (0.5 * ship.thrust * smooth(8, 45, ship.speed ?? 0) + 1.8 * burst) * (0.2 + 0.8 * vigor);
      tips.forEach((tip, i) => {
        const one = tree.plan.rootSet[i];
        rootAt(one, clamp(shown.roots - Math.max(0, one.born), one.born < 0 ? 1 : 0, 1), pose, tip.p).applyMatrix4(tree.group.matrixWorld);
        tip.light = leave * (one.born < 0 ? 1 : smooth(0.3, 1, shown.roots - one.born));
      });
      if (events.some(({ type }) => type === 'moved')) trails.cut();
      trails.uniforms.uWide.value = 0.034 * shown.size;
      trails.update(tips, dt, shown.size);
      started = true;
    },
    /** A spot on the ship in the world, for streams of light. */
    heart(target) { return target.set(0, 0.5, -2.6).applyMatrix4(root.matrixWorld); },
    /** Between my two pale flowers. */
    pair(target) { return target.set(0, hullRadius(-1.35) + 0.6, -1.35).applyMatrix4(body.matrixWorld); },
    /** Where one of its blossoms is in the world, for petals that come loose. */
    blossom(k, target) { return target.copy(tree.plan.blossoms[k % tree.plan.blossoms.length].point).applyMatrix4(tree.group.matrixWorld); },
  };
}
const mix = (a, b, t) => a + (b - a) * t;

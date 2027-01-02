// Nothing that grows on a ship may jump from one frame to the next, however its speed and its light change.

import assert from 'node:assert/strict';
import test from 'node:test';
import { register } from 'node:module';

// The page finds Three.js through its import map. Node is told here.
const three = new URL('../../vendor/three/three.module.js', import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`export const resolve = (name, context, next) => (name === 'three' ? { url: '${three}', shortCircuit: true } : next(name, context));`)}`);
const THREE = await import('three');
const { ECHOES, shipAt } = await import('../../src/voyage/rules/echoes.js');
const { poseOf: poseTwo, TALES: TWO } = await import('../../src/voyage/two/tales.js');
const { TALES: THREE_TALES } = await import('../../src/voyage/three/tales.js');
// The last scene of Chapter 3 goes on in the place where I woke.
const RED = { ...THREE_TALES.hollow, seconds: 19, ships: [{ ...THREE_TALES.hollow.ships[0], moments: THREE_TALES.hollow.red.ship }] };
const TALES = { ...TWO, ...THREE_TALES, red: RED };
const poseOf = (id, k, seconds) => (id in TWO ? poseTwo(id, k, seconds) : shipAt(TALES[id].ships[k], seconds));
const { rootAt } = await import('../../src/voyage/view/grown/roots.js');
const { createLivingShip } = await import('../../src/voyage/view/lost.js');
const { SHARED } = await import('../../src/voyage/view/materials.js');

const STEP = 1 / 60;

test('the roots of every ship move smoothly through every scene, even after an hour of play', () => {
  for (const [id, { ships, seconds }] of Object.entries({ ...ECHOES, ...TALES })) {
    for (const [k, script] of ships.entries()) {
      const ship = createLivingShip({ size: script.size, blossoms: script.color, seed: script.seed });
      const before = ship.tree.plan.rootSet.map(() => new THREE.Vector3());
      const now = new THREE.Vector3();
      for (let i = 0; i * STEP < seconds; i++) {
        SHARED.uTime.value = 3600 + i * STEP;
        ship.pose(id in TALES ? poseOf(id, k, i * STEP) : shipAt(script, i * STEP), i === 0);
        ship.tree.plan.rootSet.forEach((root, n) => {
          rootAt(root, 1, ship.tree.pose, now);
          // In lengths of the ship a second. Opening its roots quickly takes about ten.
          if (i && !script.moments.some(({ at, cut }) => cut && at > (i - 1) * STEP && at <= i * STEP)) assert.ok(now.distanceTo(before[n]) / STEP < 14, `${id}, ship ${k}, root ${n} at ${(i * STEP).toFixed(2)} s: ${(now.distanceTo(before[n]) / STEP).toFixed(1)}`);
          before[n].copy(now);
        });
      }
    }
  }
});

test('no ship whips around: whoever turns can be followed with the eye', () => {
  for (const [id, { ships, seconds }] of Object.entries(TALES)) {
    for (const [k, { moments }] of ships.entries()) {
      let last = poseOf(id, k, 0);
      for (let t = 0.1; t < seconds; t += 0.1) {
        const now = poseOf(id, k, t);
        const turned = Math.abs(((((now.turn - last.turn) % 360) + 540) % 360) - 180) / 0.1;
        if (!moments.some(({ at, cut }) => cut && at > t - 0.11 && at <= t + 0.01)) assert.ok(turned < 170, `${id}, ship ${k} at ${t.toFixed(1)} s: ${turned.toFixed(0)} degrees a second`);
        last = now;
      }
    }
  }
});

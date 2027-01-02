// The Crossing: immense dead shapes that are only seen where a lantern shines on them, the flowers that I give, the threads
// of light between them, and the pale petals of the one who came this way before.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { TUNING as T } from '../../tuning.js';
import { createRandom, smooth, toward } from '../../rules/math.js';
import { bellGeometry, bellMaterial } from '../../view/grown/bells.js';
import { createFlowers } from '../../view/grown/flowers.js';
import { glowPoints, glowSprite, lightOf, SHARED } from '../../view/materials.js';
import { createArch } from '../../view/places/arches.js';
import { cragGeometry } from '../../view/places/forms.js';
import { grown, relief } from '../../view/places/grown.js';
import { LOOKS } from '../../two/view/cast.js';
import { chainOf, linksOf, sees } from '../lanterns.js';
import { FRIENDS, LAST_LIGHT, PETALS, SHAPES } from '../map.js';
import { createLine } from './line.js';

const LAMPS = FRIENDS.length + 2; // the flowers, the last light, and mine
const WARM = [1, 0.66, 0.34];
/** The colors of each friend's flower: the Two Together have both. */
export const COLORS = { held: ['ring'], turned: ['storm'], small: ['sheltered'], slept: ['seeds', 'seeds'], know: ['know'], twins: ['blue', 'green'], stayed: ['moon'] };
const SHAPED = { held: ['held'], turned: ['turned'], small: ['small'], slept: [null, null], know: ['know'], twins: ['blue', 'green'], stayed: ['stayed'] };
export const colorOf = (who) => { const list = COLORS[who].map((name) => lightOf(BLOSSOMS[name])); return list[0].map((_, i) => list.reduce((sum, one) => sum + one[i], 0) / list.length); };
/** Each petal lies as it came to rest. */
const RESTS = PETALS.map((_, i) => new THREE.Euler(0.9 + 0.5 * Math.sin(i * 1.9), i * 2.1, 0.5 * Math.cos(i * 2.7)));
export const LAST_REST = RESTS.at(-1);
export const PETAL = 15; // meters

/** Dead stone that takes the light of up to nine lamps, however far off. */
function shapeMaterial(lamps, powers) {
  return grown({
    tint: [0.2, 0.19, 0.22], rough: 0.95, rim: [0.02, 0.028, 0.05], smooth: true,
    uniforms: { uLamps: { value: lamps }, uPowers: { value: powers } },
    head: `uniform vec3 uLamps[${LAMPS}]; uniform vec3 uPowers[${LAMPS}];`,
    shape: `
      vec3 stoneAt = vWorldAt * 0.0052;
      vec4 broad = grain(TURN_A * stoneAt), fine = grain(TURN_B * stoneAt * 5.1);
      ${relief('grain(TURN_A * at).b * 0.9 + grain(TURN_B * at * 5.1).b * 0.3', 'stoneAt', '0.02', '2.2')}`,
    paint: 'diffuseColor.rgb *= 0.35 + 1.1 * broad.b * (0.5 + fine.r); ',
    light: `
      for (int i = 0; i < ${LAMPS}; i++) {
        vec3 toLamp = uLamps[i] - vWorldAt;
        float far = length(toLamp), k = max(0.0, dot(normalize(normal), normalize((viewMatrix * vec4(toLamp, 0.0)).xyz)));
        outgoingLight += diffuseColor.rgb * uPowers[i] * (k + 0.04) * 5.5 / (1.0 + far * far / 90000.0) * smoothstep(2200.0, 700.0, far);
      }`,
  });
}

/** One flower as large as a small ship, or a pair of them, and its light in the air. */
function createLantern(who) {
  const object = new THREE.Group();
  const level = { value: 3 };
  const names = COLORS[who];
  const flowers = names.map((name, i) => {
    const look = LOOKS[SHAPED[who][i]];
    const side = names.length > 1 ? i * 2 - 1 : 0;
    const axis = new THREE.Vector3(side * 0.5, 1, 0.35).normalize();
    const made = createFlowers([{ point: new THREE.Vector3(side * 9, 0, 0), axis, size: names.length > 1 ? 17 : 23, born: -9, index: 0, phase: i }], level, lightOf(BLOSSOMS[name]), { halo: 0.7, fine: look ? { throat: look.throat, form: look.form } : null });
    made.uniforms.uLit.value = 1;
    object.add(made.group);
    return made;
  });
  const rgb = colorOf(who);
  const [glow, air, star] = [glowSprite(rgb, 95), glowSprite(rgb, 620), glowSprite(rgb, 60, { depthTest: false })];
  for (const one of [glow, air, star]) { one.renderOrder = 4; object.add(one); }
  // Roots as thin as hair hold it in nothing.
  return {
    object, rgb, flowers, shown: 0, light: 0,
    lampAt: new THREE.Vector3(),
    /** @param shown 0 to 1, has it taken root @param answer how brightly it answers a note of the song @param far from the eye */
    set(shown, answer, far) {
      this.shown = shown;
      object.visible = shown > 0.01;
      if (!object.visible) { this.light = 0; return; }
      const time = SHARED.uTime.value;
      const breath = 1 + 0.07 * Math.sin(time * 1.1 + object.position.x);
      const near = smooth(9000, 2500, far);
      for (const one of flowers) { one.uniforms.uOpen.value = 0.15 + 0.8 * shown; one.uniforms.uPower.value = (0.9 + 1.4 * answer) * shown; one.uniforms.uFlare.value = Math.max(0, 1 - shown) + answer; }
      object.scale.setScalar(0.35 + 0.65 * shown);
      glow.material.uniforms.uPower.value = (0.75 + 1.2 * answer) * shown * breath;
      air.material.uniforms.uPower.value = (0.1 + 0.3 * answer) * shown * breath * smooth(200, 900, far);
      // From very far off it is still a point of light of its own color.
      star.material.uniforms.uSize.value = Math.max(40, far * (0.0062 + 0.034 * answer));
      star.material.uniforms.uPower.value = (1.5 + 2.8 * answer) * shown * (1 - near); // from so far off, dead shapes no longer hide it
      this.light = 1.5 * shown;
    },
  };
}

export function createCrossing() {
  const group = new THREE.Group();
  const lampAt = Array.from({ length: LAMPS }, () => new THREE.Vector3(0, 0, 1e6));
  const lampRgb = Array.from({ length: LAMPS }, () => new THREE.Vector3());
  const stone = shapeMaterial(lampAt, lampRgb);
  const shapes = SHAPES.map(({ center, radius }, i) => {
    const mesh = new THREE.Mesh(cragGeometry(300 + i, 120), stone);
    mesh.geometry.computeBoundingSphere();
    const most = mesh.geometry.boundingSphere.radius + mesh.geometry.boundingSphere.center.length();
    mesh.scale.setScalar((radius * 1.12) / most);
    mesh.scale.y *= 1.05;
    mesh.rotation.set(i * 1.3, i * 2.2, i * 0.7);
    mesh.position.set(center.x, center.y, center.z);
    group.add(mesh);
    return mesh;
  });
  // The last of the old light: an arch, as everywhere.
  const arch = new THREE.Group();
  const built = createArch('star', 77);
  arch.add(built.object);
  arch.position.set(LAST_LIGHT.x, LAST_LIGHT.y - 42, LAST_LIGHT.z);
  arch.scale.setScalar(2.1);
  const dusk = glowSprite(WARM, 300);
  dusk.position.copy(LAST_LIGHT);
  const ember = glowSprite(WARM, 40);
  ember.position.copy(LAST_LIGHT);
  group.add(arch, dusk, ember);

  const lanterns = Object.fromEntries(FRIENDS.map((who) => [who, createLantern(who)]));
  const links = FRIENDS.map(() => createLine({ most: 24, rgb: [1, 0.86, 0.6], wide: 2.2, least: 1.2, runs: 1.6 }));
  const thread = createLine({ most: 24, rgb: [1, 0.86, 0.6], wide: 2.6, least: 1.8, runs: 0.8 });
  group.add(...Object.values(lanterns).map(({ object }) => object), ...links.map(({ mesh }) => mesh), thread.mesh);

  const leaf = bellGeometry(2.4);
  const petals = PETALS.map((at, i) => {
    const mesh = new THREE.Mesh(leaf, bellMaterial(0.25));
    mesh.scale.setScalar(PETAL);
    mesh.position.set(at.x, at.y, at.z);
    mesh.rotation.copy(RESTS[i]);
    const glow = glowSprite([0.5, 0.82, 1], 50);
    glow.position.copy(mesh.position);
    group.add(mesh, glow);
    return { mesh, glow, lit: 0, near: 0 };
  });
  // Dust that shows how far the light reaches.
  const random = createRandom(17);
  const COUNT = 900;
  const dust = glowPoints({ count: COUNT, sizeMin: 1.1 });
  const grains = Array.from({ length: COUNT }, () => ({ p: new THREE.Vector3((random() - 0.5) * 3200, (random() - 0.5) * 1900, 500 - random() * 8000), size: 2 + 4 * random() ** 3, k: 0.3 + random() }));
  group.add(dust.points);
  let turn = 0;

  const bow = (from, to, sag) => Array.from({ length: 24 }, (_, i) => { const t = i / 23; const h = -sag * 4 * t * (1 - t); return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + h, z: from.z + (to.z - from.z) * t }; });
  const mine = new THREE.Vector3();
  return {
    group, shapes, petals,
    /** For the lamps that light my ship. */
    things: FRIENDS.map((who) => ({ entry: { kind: 'lamp', id: who }, made: lanterns[who], far: 1e9 })),
    /** @param past nothing of mine stands there yet @param answer `[whose, how bright]` @param dim 0 to 1 */
    update({ state, dt, camera, shipView, past, answer = [null, 0], dim = 1, next, lamp = null }) {
      const { path } = state;
      const eye = camera.position;
      const time = SHARED.uTime.value;
      FRIENDS.forEach((who, i) => {
        const lantern = lanterns[who];
        const one = path.lanterns.find((each) => each.who === who);
        if (one) lantern.object.position.set(one.position.x, one.position.y, one.position.z);
        lantern.lampAt.copy(lantern.object.position).add(mine.set(0, 12, 0));
        const leaves = path.takes === who ? 1 - path.pour : 1;
        const wanted = past ? 0 : one ? smooth(0, 1.6, one.since) * leaves : 0;
        lantern.set(wanted * (dim > 0.01 ? 1 : 0), answer[0] === who ? answer[1] : 0, eye.distanceTo(lantern.object.position));
        lantern.object.visible &&= dim > 0.01;
        lampAt[i].copy(lantern.object.position);
        lampRgb[i].set(...lantern.rgb).multiplyScalar(one ? 1.15 * wanted : 0);
      });
      const warm = past ? 0 : 1;
      lampAt[LAMPS - 2].copy(LAST_LIGHT); lampRgb[LAMPS - 2].set(...WARM).multiplyScalar(warm);
      shipView.heart(mine);
      lampAt[LAMPS - 1].copy(mine); lampRgb[LAMPS - 1].set(1, 0.7, 0.42).multiplyScalar(past ? 0 : 0.35 * shipView.shown.light);
      if (lamp) { lampAt[LAMPS - 1].copy(lamp.at); lampRgb[LAMPS - 1].set(...lamp.rgb).multiplyScalar(lamp.power); }
      dusk.material.uniforms.uPower.value = 0.5 * warm * (1 + 0.06 * Math.sin(time));
      ember.material.uniforms.uPower.value = 1.6 * warm;
      arch.visible = !past;

      // The threads that tie one light to the next.
      const pairs = past ? [] : linksOf(state);
      const fade = state.done.crossing ? 0.35 : 1;
      links.forEach((line, i) => {
        const pair = pairs[i];
        line.mesh.visible = Boolean(pair) && dim > 0.3;
        if (!pair) return;
        line.set(bow(pair.from.position, pair.to.position, 24));
        line.uniforms.uColor.value.setRGB(...(pair.to.who ? lanterns[pair.to.who].rgb : WARM));
        line.uniforms.uPower.value = 0.3 * fade * smooth(0, 2, pair.to.since ?? 9);
      });
      const tied = !past && !state.done.crossing && path.thread;
      thread.mesh.visible = Boolean(tied);
      if (tied) {
        const p = state.ship.position;
        const far = Math.hypot(tied.from.x - p.x, tied.from.y - p.y, tied.from.z - p.z);
        const thin = smooth(T.lantern.reach, T.lantern.reach * 0.62, far); // it says how much farther its light goes
        thread.set(bow(tied.from, p, 30 * thin));
        thread.uniforms.uColor.value.setRGB(...(tied.who ? lanterns[tied.who].rgb : WARM));
        thread.uniforms.uWide.value = 0.7 + 3 * thin;
        thread.uniforms.uTorn.value = smooth(0.3, 0, thin) * 0.85;
        thread.uniforms.uPower.value = (0.28 + 0.75 * thin) * Math.max(0, tied.share);
      }
      const chain = past ? [] : chainOf(state);
      petals.forEach((petal, i) => {
        const lit = chain.some(({ position }) => Math.hypot(position.x - PETALS[i].x, position.y - PETALS[i].y, position.z - PETALS[i].z) < T.lantern.reach && sees(position, PETALS[i])) ? 1 : 0;
        petal.lit += (lit - petal.lit) * toward(dt, 1.5);
        const isNext = next && next.x === PETALS[i].x && next.z === PETALS[i].z ? 1 : 0;
        petal.near += (isNext - petal.near) * toward(dt, 1.5);
        const far = eye.distanceTo(petal.mesh.position);
        petal.mesh.visible = petal.glow.visible = !past && dim > 0.3;
        petal.mesh.rotation.y = RESTS[i].y + 0.25 * Math.sin(time * 0.13 + i);
        petal.mesh.material.userData.uniforms.uShade.value = 0.4 + 0.9 * petal.lit + 0.6 * petal.near;
        petal.glow.material.uniforms.uSize.value = Math.max(20, far * (0.012 + 0.03 * petal.near));
        petal.glow.material.uniforms.uPower.value = (0.16 + 0.12 * petal.lit + petal.near * (0.55 + 0.45 * Math.sin(time * 2.4))) * smooth(60, 300, far + 120 * petal.near);
      });
      turn += dt;
      grains.forEach(({ p, size, k }, i) => {
        if ((i + Math.floor(turn * 60)) % 6) return; // a sixth of them each frame: they change slowly
        let [r, g, b] = [0.004, 0.006, 0.012];
        for (let l = 0; l < LAMPS - 1; l++) {
          if (lampRgb[l].lengthSq() === 0) continue;
          const far = p.distanceTo(lampAt[l]);
          if (far > T.lantern.reach) continue;
          const share = (1 - far / T.lantern.reach) ** 1.5 * 0.55 * (sees(lampAt[l], p) ? 1 : 0);
          r += lampRgb[l].x * share; g += lampRgb[l].y * share; b += lampRgb[l].z * share;
        }
        dust.set(i, p.x, p.y, p.z, r * k, g * k, b * k, size);
      });
      dust.points.visible = !past && dim > 0.3;
      dust.done();
    },
  };
}

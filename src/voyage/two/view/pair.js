// The two lights that I fly with at the Twins: a memory of two ships, one blue and one green. They wait
// before the stars in a small pocket of night, because against a star's own light nobody would find them.
// Beads of light run from me to them, so that I know where they are even when they are out of sight.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { TUNING as T } from '../../tuning.js';
import { smooth, toward } from '../../rules/math.js';
import { createLivingShip } from '../../view/lost.js';
import { createTrails } from '../../view/grown/trails.js';
import { glowSprite, lightOf, SHARED } from '../../view/materials.js';
import { at } from '../map.js';

const WHO = [['blue', 41], ['green', 42]]; // the same two plants as in their scene
const BEADS = 16;

/** Darkness around them, so that their light shows. */
function createNight() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uPower: { value: 0 }, uSize: { value: 1 } },
    vertexShader: 'uniform float uSize; varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0) + vec4(position.xy * uSize, 0.0, 0.0)); }',
    fragmentShader: 'uniform float uPower; varying vec2 vAt; void main() { gl_FragColor = vec4(0.002, 0.005, 0.009, uPower * (1.0 - smoothstep(0.35, 1.0, length(vAt)))); }',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

export function createPair() {
  const group = new THREE.Group();
  const night = createNight();
  const rgbs = WHO.map(([who]) => lightOf(BLOSSOMS[who]));
  const ships = WHO.map(([who, seed]) => createLivingShip({ size: T.twins.size, blossoms: who, seed }));
  const halos = rgbs.map((rgb) => glowSprite(rgb, 20));
  const calls = rgbs.map((rgb) => glowSprite(rgb, 20, { ring: 1 }));
  const beads = Array.from({ length: BEADS }, (_, i) => glowSprite(rgbs[i % 2], 2));
  const tails = createTrails({ count: 2, points: 15, every: 0.05, wide: 0.6, colors: rgbs });
  const tips = ships.map(() => ({ p: new THREE.Vector3(), light: 0 }));
  for (const one of [...halos, ...calls, ...beads]) one.renderOrder = 6;
  group.add(night, ...ships.map((ship) => ship.group), ...halos, ...calls, ...beads, tails.mesh);

  const middle = new THREE.Vector3();
  const last = new THREE.Vector3();
  const way = new THREE.Vector3(0, 0, 1);
  const wanted = new THREE.Vector3();
  const side = new THREE.Vector3();
  const me = new THREE.Vector3();
  let shown = 0;
  let awake = 0;
  let thread = 0;
  return {
    group,
    /** @param visible false while a scene is on, or somewhere else */
    update({ state, dt, camera, visible }) {
      const { dance, ship } = state;
      const there = visible && !state.done.twins && !dance?.over;
      shown += ((there ? 1 : 0) - shown) * toward(dt, 3);
      group.visible = visible && shown > 0.01;
      if (!group.visible) { tails.cut(); return; }
      const time = SHARED.uTime.value;
      const flies = Boolean(dance);
      awake += ((flies ? 1 : 0) - awake) * toward(dt, 1.6);
      const from = dance?.position ?? at('twins-memory');
      middle.set(from.x, from.y + T.twins.above * awake, from.z);
      me.set(ship.position.x, ship.position.y, ship.position.z);
      const far = middle.distanceTo(me);

      // Asleep, or when I have fallen behind, they look at me. Otherwise they look where they fly.
      wanted.copy(middle).sub(last);
      if (!flies || far > T.twins.waits * 0.7 || wanted.length() < dt * 4) wanted.copy(me).sub(middle);
      last.copy(middle);
      way.lerp(wanted.normalize(), toward(dt, 1.8)).normalize();
      side.set(way.z, 0, -way.x).normalize();
      const turn = (Math.atan2(-way.x, -way.z) * 180) / Math.PI - 180;

      const breath = 0.5 + 0.5 * Math.sin(time * 2.4);
      const eye = camera.position;
      const away = middle.distanceTo(eye);
      night.position.copy(middle).sub(eye).multiplyScalar(1 + 34 / Math.max(40, away)).add(eye);
      night.material.uniforms.uSize.value = 52 + 0.08 * away;
      night.material.uniforms.uPower.value = 0.92 * shown * (1 - 0.35 * awake);
      ships.forEach((one, i) => {
        const a = time * (0.35 + 0.5 * awake) + i * Math.PI;
        const wide = T.twins.apart;
        const p = tips[i].p.copy(middle).addScaledVector(side, wide * (i ? 1 : -1)).add(wanted.set(0, 3 * Math.sin(a), 0));
        const light = shown * (0.75 + 0.35 * breath + 0.7 * awake);
        one.pose({ x: p.x, y: p.y, z: p.z, turn, lean: 7 * Math.sin(a), spread: 0.5 - 0.3 * awake, lit: 1, open: 0.5 + 0.5 * awake, light });
        one.look.uLift.value.setRGB(...rgbs[i]).multiplyScalar(0.34 * light);
        halos[i].position.copy(p);
        halos[i].material.uniforms.uSize.value = Math.max(13, 0.06 * away);
        halos[i].material.uniforms.uPower.value = shown * (0.7 + 0.4 * breath * (1 - awake));
        // While they sleep they call: a ring opens around each, one after the other.
        const t = (time * 0.42 + i * 0.5) % 1;
        calls[i].position.copy(p);
        calls[i].visible = awake < 0.98;
        calls[i].material.uniforms.uSize.value = 12 + 58 * t;
        calls[i].material.uniforms.uPower.value = 1.5 * shown * (1 - awake) * (1 - t) * smooth(0, 0.1, t);
        tips[i].light = 1.4 * shown * awake;
      });
      if (awake > 0.05) tails.update(tips, dt); else tails.cut();

      const B = T.twins.beads;
      const leads = state.phase === 'fly' && !state.growing && (flies ? smooth(B.from, B.from + 40, far) : state.rest.at ? 0 : smooth(60, 110, far) * (1 - smooth(B.seen * 0.85, B.seen, far)));
      thread += ((leads || 0) - thread) * toward(dt, 3);
      beads.forEach((bead, i) => {
        const t = (i + ((time * 1.1) % 2)) / BEADS % 1; // two at a time, so that the colors stay in turn
        bead.visible = thread > 0.01;
        bead.position.copy(me).lerp(middle, t * 0.94 + 0.03);
        const near = bead.position.distanceTo(eye);
        bead.material.uniforms.uSize.value = Math.max(2.2, 0.03 * near);
        bead.material.uniforms.uPower.value = 2.6 * shown * thread * smooth(0.02, 0.16, t) * (1 - smooth(0.88, 1, t)) * smooth(6, 16, near);
      });
    },
  };
}

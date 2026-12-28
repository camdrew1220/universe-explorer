// The two lights that I fly with at the Twins: a memory of two ships, one blue and one green. They wait
// before the stars in a small pocket of night, because against a star's own light nobody would find them.

import * as THREE from 'three';
import { BLOSSOMS } from '../../story.js';
import { TUNING as T } from '../../tuning.js';
import { mix, smooth, toward } from '../../rules/math.js';
import { createLivingShip } from '../../view/lost.js';
import { createTrails } from '../../view/grown/trails.js';
import { glowSprite, lightOf, SHARED } from '../../view/materials.js';
import { at } from '../map.js';
import { facingOf, twirled } from '../twirl.js';
import { LOOKS } from './cast.js';
import { createStrand } from './strand.js';

const NOWHERE = new THREE.Vector3();
const WHO = [['blue', 41], ['green', 42]]; // the same two plants as in their scene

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
  const ships = WHO.map(([who, seed]) => createLivingShip({ size: T.twins.size, blossoms: who, seed, wood: LOOKS[who].wood, fine: LOOKS[who] }));
  const halos = rgbs.map((rgb) => glowSprite(rgb, 20));
  const calls = rgbs.map((rgb) => glowSprite(rgb, 20, { ring: 1 }));
  // Their light hangs in the air behind them, and draws how they flew around each other.
  const tails = createTrails({ count: 2, points: 34, every: 0.034, wide: 0.2, colors: rgbs });
  const strand = createStrand(...rgbs);
  strand.uniforms.uWide.value = 0.12;
  const tips = ships.map(() => ({ p: new THREE.Vector3(), light: 0 }));
  for (const one of [...halos, ...calls]) one.renderOrder = 6;
  group.add(night, ...ships.map((ship) => ship.group), ...halos, ...calls, tails.mesh, strand.mesh);

  const middle = new THREE.Vector3();
  const last = new THREE.Vector3();
  const way = new THREE.Vector3(0, 0, 1);
  const wanted = new THREE.Vector3();
  const faces = ships.map(() => new THREE.Vector3(0, 0, 1));
  const me = new THREE.Vector3();
  let shown = 0;
  let awake = 0;
  let flies = 0; // 1 in full flight, 0 on the spot
  let angle = 0;
  let cycle = 0;
  let cut = true; // they were not here a moment ago
  return {
    group,
    /** @param visible false while a scene is on, or somewhere else */
    update({ state, dt, camera, visible }) {
      const { dance, ship } = state;
      const there = visible && !state.done.twins && !dance?.over;
      shown += ((there ? 1 : 0) - shown) * toward(dt, 3);
      group.visible = visible && shown > 0.01;
      if (!group.visible) { tails.cut(); cut = true; return; }
      const time = SHARED.uTime.value;
      const wakes = Boolean(dance);
      awake += ((wakes ? 1 : 0) - awake) * toward(dt, 1.6);
      const from = dance?.position ?? at('twins-memory');
      middle.set(from.x, from.y + T.twins.above * awake, from.z);
      me.set(ship.position.x, ship.position.y, ship.position.z);
      if (cut) last.copy(middle);
      wanted.copy(middle).sub(last);
      last.copy(middle);
      // In flight they twirl along their way. When I have fallen behind they wait, circling on the spot.
      const speed = dt > 0 ? wanted.length() / dt : 0;
      flies += ((speed > 6 ? Math.min(1, speed / (0.6 * T.twins.speed)) : 0) - flies) * toward(dt, 1.5);
      if (speed > 6) way.lerp(wanted.normalize(), toward(dt, 1.8)).normalize();
      const quick = mix(0.25, mix(0.75, 1, flies), awake);
      angle += dt * T.twins.turns * quick;
      cycle += (dt / T.twins.each) * quick * awake;

      const breath = 0.5 + 0.5 * Math.sin(time * 2.4);
      const eye = camera.position;
      const away = middle.distanceTo(eye);
      night.position.copy(middle).sub(eye).multiplyScalar(1 + 34 / Math.max(40, away)).add(eye);
      night.material.uniforms.uSize.value = 52 + 0.08 * away;
      night.material.uniforms.uPower.value = 0.92 * shown * (1 - 0.35 * awake);
      ships.forEach((one, i) => {
        const spun = twirled(i, { angle, cycle, wide: T.twins.apart, middle, way, flies });
        const { p } = tips[i];
        const face = faces[i];
        if (cut) p.copy(spun);
        // Asleep they look at me; awake each looks where it flies itself.
        wanted.copy(spun).sub(p);
        if (awake < 0.3 || wanted.lengthSq() < 1e-8) wanted.copy(me).sub(middle);
        p.copy(spun);
        face.lerp(wanted.normalize(), cut ? 1 : toward(dt, 6)).normalize();
        const { turn, lean } = facingOf(NOWHERE, face);
        const light = shown * (0.75 + 0.35 * breath + 0.7 * awake);
        one.pose({ x: p.x, y: p.y, z: p.z, turn, lean, bank: spun.bank * awake, spread: 0.5 - 0.4 * awake * flies, lit: 1, open: 0.5 + 0.5 * awake, light }, cut);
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
      strand.pose(tips[0].p, tips[1].p, { slack: 1.5, power: 0.8 * shown * awake });
      cut = false;
      if (awake > 0.05) tails.update(tips, dt); else tails.cut();
    },
  };
}

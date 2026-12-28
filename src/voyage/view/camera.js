// The camera behind the ship. It follows position exactly and direction a moment late, which is
// what makes a turn feel heavy. It never rolls much, and reduced motion takes out all the rest.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { STAR } from '../rules/map.js';
import { clamp, facing, mix, smooth, toward, turnTo } from '../rules/math.js';

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(T.camera.fov, 1, 0.4, 26000);
  const now = { yaw: 0, pitch: 0, back: T.camera.back, up: T.camera.up, fov: T.camera.fov, roll: 0, orbit: 0, shake: 0, near: 0 };
  const look = new THREE.Vector3();
  const place = new THREE.Vector3();
  const star = new THREE.Vector3();
  const over = new THREE.Vector3();
  const from = new THREE.Vector3();
  const stand = new THREE.Vector3(); // where it stays behind when my ship flies off at the end
  const drift = new THREE.Vector3();
  let cut = true;

  return {
    camera,
    /** Jump instead of gliding, after the ship was moved. */
    cut() { cut = true; },
    /** For pictures: stand somewhere else. */
    from({ eye, look: to, fov = 50 }, aspect) {
      camera.position.copy(eye);
      camera.up.set(0, 1, 0);
      camera.lookAt(to.x, to.y, to.z);
      Object.assign(camera, { fov, aspect });
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    },
    shake(amount) { now.shake = Math.max(now.shake, amount); },
    /** @param stage where a memory is watched from, `{ on, eye, look }` */
    update({ state, dt, size, reducedMotion, aspect, stage }) {
      const C = T.camera;
      const { ship, give } = state;
      const k = cut ? 1 : toward(dt, 1 / C.lag);
      now.yaw += turnTo(now.yaw, ship.yaw) * k;
      now.pitch += (ship.pitch - now.pitch) * k;
      const ease = (rate) => (cut ? 1 : toward(dt, rate));
      const parting = state.phase === 'end';
      const speed = parting ? 0 : clamp((ship.speed ?? 0) / T.flight.topSpeed[0] / Math.max(1, size) ** T.grownSize.faster, 0, 1.5);
      const inside = state.phase === 'husk' ? 1 : 0;
      const resting = state.rest.at ? 1 : 0;
      const showing = state.growing && state.growing.length >= T.growth.seconds ? 1 : 0;
      const strengthened = state.growing && !showing ? 1 : 0;
      const ending = state.phase === 'blaze' || state.phase === 'dark' || state.phase === 'end' ? 1 : 0;

      // Growth is watched from the side: a slow half circle around the ship and back.
      const t = showing ? state.growing.seconds / state.growing.length : 0;
      const orbit = showing ? 1.9 * Math.sin(Math.PI * smooth(0, 1, t)) * (reducedMotion ? 0.35 : 1) : 0;
      now.orbit += (orbit - now.orbit) * ease(3);
      now.near += (Math.max(resting * 0.06, showing * 0.35, strengthened * 0.25, give.on ? 0.1 * give.flow : 0) - now.near) * ease(1.6);
      const back = C.back * size * (1 + C.far * Math.min(1, speed) * (reducedMotion ? 0.4 : 1)) * (1 - now.near) * (1 + 0.35 * ending) * (inside ? 0.62 : 1) * (aspect < 1 ? 1.35 : 1);
      const up = C.up * size * (1 + 0.2 * resting) * (inside ? 0.35 : 1);
      now.back += (back - now.back) * ease(2.6);
      now.up += (up - now.up) * ease(2);
      let fov = C.fov;
      if (!reducedMotion) {
        fov += C.fovSpeed * smooth(0.3, 1.3, speed) + C.fovBurst * clamp(ship.burst * 2.5) + C.fovDraft * (state.race?.draft ?? 0);
        fov += give.on && (give.target || give.bud) ? C.fovGive * give.flow : 0;
      }
      now.fov += (fov - now.fov) * ease(3.2);

      const yaw = now.yaw + now.orbit;
      const pitch = now.pitch * (1 - 0.25 * showing);
      const ahead = facing(yaw, pitch);
      if (parting) stand.addScaledVector(drift, dt * Math.exp(-state.since * 0.5));
      else { stand.copy(ship.position); drift.copy(ship.velocity); }
      look.copy(stand);
      place.set(-ahead.x, -ahead.y, -ahead.z).multiplyScalar(now.back);
      const lift = Math.cos(pitch);
      place.y += now.up * lift;
      place.x += Math.sin(yaw) * Math.sin(pitch) * now.up;
      place.z += Math.cos(yaw) * Math.sin(pitch) * now.up;
      camera.position.copy(look).add(place);

      // Look past the ship, so it sits a little below the middle.
      const past = mix(26, 4, clamp(now.near * 2.4)) * size * (1 - 0.6 * showing);
      look.x += ahead.x * past;
      look.y += ahead.y * past + 1.6 * size;
      look.z += ahead.z * past;

      // In the last blaze my ship is small and low, and the star stands over it.
      const watching = state.phase === 'blaze' ? smooth(0.3, 4.5, state.since) : state.phase === 'dark' ? 1 - smooth(1, C.starBack, state.since) : 0;
      if (watching > 0) {
        const { x, y, z } = STAR.center;
        star.set(x, y, z).sub(from.copy(ship.position));
        const far = star.length();
        star.divideScalar(far);
        over.set(0, 1, 0).addScaledVector(star, -star.y).normalize();
        from.addScaledVector(star, -C.starFar * size).addScaledVector(over, C.starFar * size * C.starLow);
        camera.position.lerp(from, watching);
        look.lerp(star.set(x, y, z), watching);
      }

      const narrow = Math.max(1, 1.5 / aspect);
      // While a lost ship remembers, the scene has its own camera. Narrow windows stand a little farther back and see wider.
      if (stage.on) {
        look.copy(stage.look);
        camera.position.copy(stage.eye).sub(look).multiplyScalar(Math.min(1.25, narrow)).add(look);
      }
      if (stage.watch > 0) {
        look.lerp(stage.look, stage.watch);
        camera.position.lerp(stage.eye, stage.watch);
      }
      camera.up.set(0, 1, 0);
      camera.lookAt(look);
      now.roll += ((reducedMotion ? 0 : ship.roll * 0.16) - now.roll) * ease(4);
      if (!stage.on) camera.rotateZ(now.roll * (1 - stage.watch));
      now.shake *= Math.exp(-dt * 4.5);
      if (!reducedMotion && now.shake > 0.002) {
        const time = state.time * 31;
        camera.rotateX(now.shake * C.shake * 0.12 * Math.sin(time));
        camera.rotateY(now.shake * C.shake * 0.12 * Math.sin(time * 1.31 + 2));
      }
      // The blaze pushes everything back a little.
      if (state.phase === 'blaze' && !reducedMotion) now.fov += 4 * Math.min(dt, 0.1);
      const wide = (fov, share) => (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * share);
      camera.fov = stage.on ? Math.min(95, wide(50, narrow / Math.min(1.25, narrow))) : mix(now.fov, Math.min(92, Math.max(now.fov, wide(56, 1 / aspect))), watching); // all of the star, in narrow windows too
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      cut = false;
    },
  };
}

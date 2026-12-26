// The camera behind the ship. It follows position exactly and direction a moment late, which is
// what makes a turn feel heavy. It never rolls much, and reduced motion takes out all the rest.

import * as THREE from 'three';
import { TUNING as T } from '../tuning.js';
import { THINGS } from '../rules/map.js';
import { clamp, facing, mix, smooth, toward, turnTo } from '../rules/math.js';

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(T.camera.fov, 1, 0.4, 26000);
  const now = { yaw: 0, pitch: 0, back: T.camera.back, up: T.camera.up, fov: T.camera.fov, roll: 0, orbit: 0, shake: 0, near: 0, stage: 0 };
  const stage = { id: null, eye: new THREE.Vector3(), look: new THREE.Vector3() }; // where an echo is watched from
  const look = new THREE.Vector3();
  const place = new THREE.Vector3();
  let cut = true;

  return {
    camera,
    /** Jump instead of gliding, after the ship was moved. */
    cut() { cut = true; },
    /** 0 to 1: how far the camera has stepped away to watch an echo. */
    get stage() { return now.stage; },
    shake(amount) { now.shake = Math.max(now.shake, amount); },
    update({ state, dt, size, reducedMotion, aspect }) {
      const C = T.camera;
      const { ship, give } = state;
      const k = cut ? 1 : toward(dt, 1 / C.lag);
      now.yaw += turnTo(now.yaw, ship.yaw) * k;
      now.pitch += (ship.pitch - now.pitch) * k;
      const ease = (rate) => (cut ? 1 : toward(dt, rate));
      const speed = clamp((ship.speed ?? 0) / T.flight.topSpeed[0], 0, 1.5);
      const inside = state.phase === 'husk' ? 1 : 0;
      const resting = state.rest.at ? 1 : 0;
      const showing = state.growing && state.growing.length >= T.growth.seconds ? 1 : 0;
      const strengthened = state.growing && !showing ? 1 : 0;
      const ending = state.phase === 'blaze' || state.phase === 'dark' || state.phase === 'end' ? 1 : 0;

      // Growth is watched from the side: a slow half circle around the ship and back.
      const t = showing ? state.growing.seconds / state.growing.length : 0;
      const orbit = showing ? 1.9 * Math.sin(Math.PI * smooth(0, 1, t)) * (reducedMotion ? 0.35 : 1) : 0;
      now.orbit += (orbit - now.orbit) * ease(3);
      now.near += (Math.max(resting * 0.18, showing * 0.35, strengthened * 0.25, give.on ? 0.1 * give.flow : 0) - now.near) * ease(1.6);
      const back = C.back * size * (1 + C.far * Math.min(1, speed) * (reducedMotion ? 0.4 : 1)) * (1 - now.near) * (1 + 0.35 * ending) * (inside ? 0.62 : 1) * (aspect < 1 ? 1.35 : 1);
      const up = C.up * size * (1 + 0.5 * resting) * (inside ? 0.35 : 1);
      now.back += (back - now.back) * ease(2.6);
      now.up += (up - now.up) * ease(2);
      let fov = C.fov;
      if (!reducedMotion) {
        fov += C.fovSpeed * smooth(0.3, 1.3, speed) + C.fovBurst * clamp(ship.burst * 2.5);
        fov += give.on && (give.target || give.bud) ? C.fovGive * give.flow : 0;
      }
      now.fov += (fov - now.fov) * ease(3.2);

      const yaw = now.yaw + now.orbit;
      const pitch = now.pitch * (1 - 0.25 * showing);
      const ahead = facing(yaw, pitch);
      look.set(ship.position.x, ship.position.y, ship.position.z);
      place.set(-ahead.x, -ahead.y, -ahead.z).multiplyScalar(now.back);
      const lift = Math.cos(pitch);
      place.y += now.up * lift;
      place.x += Math.sin(yaw) * Math.sin(pitch) * now.up;
      place.z += Math.cos(yaw) * Math.sin(pitch) * now.up;
      camera.position.copy(look).add(place);

      // Look past the ship, so it sits a little below the middle.
      const past = mix(26, 4, clamp(now.near * 2.4)) * size * (1 - 0.6 * showing);
      look.x += ahead.x * past;
      look.y += ahead.y * past + (resting ? 2.4 : 1.6) * size;
      look.z += ahead.z * past;

      // While a lost ship remembers, the camera steps away to its side, so that all of it is seen
      // wherever my ship happens to be. With reduced motion it is simply there.
      if (state.echo && stage.id !== state.echo.id) {
        const { position } = THINGS.find(({ id }) => id === state.echo.id);
        const side = ship.position.x < position.x ? -1 : 1;
        const away = T.echo.away * (aspect < 1.4 ? 1.4 / aspect : 1);
        stage.id = state.echo.id;
        stage.look.set(position.x, position.y + 6, position.z);
        stage.eye.set(position.x + side * away, position.y + T.echo.up, position.z + away * 0.22);
      }
      if (!state.echo && now.stage < 0.001) stage.id = null;
      const wanted = state.echo ? 1 : 0;
      now.stage = reducedMotion ? wanted : clamp(now.stage + Math.sign(wanted - now.stage) * Math.min(Math.abs(wanted - now.stage), dt / T.echo.glide));
      if (now.stage > 0) {
        const share = smooth(0, 1, now.stage);
        camera.position.lerp(stage.eye, share);
        look.lerp(stage.look, share);
      }
      camera.up.set(0, 1, 0);
      camera.lookAt(look);
      now.roll += ((reducedMotion ? 0 : ship.roll * 0.16) - now.roll) * ease(4);
      camera.rotateZ(now.roll * (1 - now.stage));
      now.shake *= Math.exp(-dt * 4.5);
      if (!reducedMotion && now.shake > 0.002) {
        const time = state.time * 31;
        camera.rotateX(now.shake * C.shake * 0.12 * Math.sin(time));
        camera.rotateY(now.shake * C.shake * 0.12 * Math.sin(time * 1.31 + 2));
      }
      // The blaze pushes everything back a little.
      if (state.phase === 'blaze' && !reducedMotion) now.fov += 4 * dt;
      camera.fov = now.fov;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      cut = false;
    },
  };
}

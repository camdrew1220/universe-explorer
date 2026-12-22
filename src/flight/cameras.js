// Chase and cockpit cameras. The camera is always an offset from the ship, a few
// meters long, so nothing here can shake however far from the Sun the ship is.

import { quatFromAxisAngle, quatMultiply, rotate, scale, vec } from '../core/vec3.js';
import { approach, turnBetween, turnBy } from './handling.js';

const METER = 0.001;
const CHASE = Object.freeze({ lag: 0.16 });
const COCKPIT = Object.freeze({ lag: 0.035, maxYaw: 1.9, maxPitch: 0.75 });
const MAX_LAG_ANGLE = 0.35; // the ship may swing this far from the middle of the chase view
const SPEED_FOV = 5; // extra degrees at full power, a gentle sense of push

/** @param baseFov the app's normal field of view in degrees */
export function createCameras(baseFov) {
  let base = null; // orientation following the ship
  let push = 0; // 0 to 1, eased engine power
  let zoom = 1;
  let zoomGoal = 1;
  let look = { yaw: 0, pitch: 0 };
  let recentering = false;

  return {
    /** Cut straight behind the ship, after a jump or a change of view. */
    snap() {
      base = null;
      look = { yaw: 0, pitch: 0 };
      recentering = false;
    },
    recenter() { recentering = true; },
    look(yaw, pitch) {
      if (!yaw && !pitch) return;
      recentering = false;
      look = { yaw: look.yaw + yaw, pitch: look.pitch + pitch };
    },
    zoom(wheel) { zoomGoal = Math.min(5, Math.max(0.6, zoomGoal * Math.exp(wheel * 0.0015))); },

    /**
     * @param framing from the ship: `chase` is how far up, back and to the right of
     *   the ship the camera sits (a camera to the right shows the ship on the left), and `eye` is the pilot's eye, all in meters
     * @returns {{offset, orientation, fov}} for view.setCamera
     */
    update(dt, orientation, mode, power, framing, aspect = 16 / 9) {
      const cockpit = mode === 'cockpit';
      base ??= orientation;
      const lag = turnBetween(base, orientation);
      const angle = Math.hypot(lag.x, lag.y, lag.z);
      let follow = approach(dt, cockpit ? COCKPIT.lag : CHASE.lag);
      if (angle > MAX_LAG_ANGLE) follow = Math.max(follow, 1 - MAX_LAG_ANGLE / angle);
      base = turnBy(base, scale(lag, follow));

      push += (power - push) * approach(dt, 0.7);
      zoom += (zoomGoal - zoom) * approach(dt, 0.12);
      if (recentering) {
        const keep = 1 - approach(dt, 0.35);
        look.yaw = Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw)) * keep;
        look.pitch *= keep;
      }
      const limit = cockpit ? COCKPIT.maxPitch : 1.35;
      look.pitch = Math.min(limit, Math.max(-limit, look.pitch));
      if (cockpit) look.yaw = Math.min(COCKPIT.maxYaw, Math.max(-COCKPIT.maxYaw, look.yaw));

      const view = quatMultiply(base, quatMultiply(
        quatFromAxisAngle(vec(0, 1, 0), look.yaw), quatFromAxisAngle(vec(1, 0, 0), look.pitch)));
      const fov = baseFov + SPEED_FOV * push;
      if (cockpit) return { offset: rotate(orientation, scale(framing.eye, METER)), orientation: view, fov };
      const back = framing.chase.back * METER * zoom * (1 + 0.12 * push);
      // Straight behind, the ship sits low so the way ahead is clear. Looking around centers it.
      const aside = Math.min(1, Math.hypot(Math.sin(look.yaw / 2) * 2, look.pitch));
      const beside = METER * zoom * (1 - 0.8 * aside);
      // In a narrow window the ship must not slide off the side.
      const widest = 0.5 * aspect * Math.tan((fov * Math.PI) / 360) * framing.chase.back;
      const side = Math.min(widest, Math.max(-widest, framing.chase.side));
      return { offset: rotate(view, vec(side * beside, framing.chase.up * beside, back)), orientation: view, fov };
    },
  };
}

// Chase and cockpit cameras. The camera is always an offset from the ship, a few
// meters long, so nothing here can shake however far from the Sun the ship is.
//
// The view is built in three steps: follow the ship or stay locked on a world
// ("Keep in view") or hold still in space ("Free cam"), then add free look on top. Sway only slides the camera and
// never turns it, so the ship moves a little on screen but planets hold still.

import {
  add, cross, dot, length, normalize, quatFromAxisAngle, quatLookAlong, quatMultiply, quatNormalize, rotate, scale, sub, vec,
} from '../core/vec3.js';
import { approach, toward, turnBetween, turnBy } from './handling.js';

const METER = 0.001;
const CHASE = Object.freeze({ lag: 0.16, maxPitch: 1.35 });
const COCKPIT = Object.freeze({ lag: 0.035, maxYaw: 1.9, maxPitch: 0.75 });
const MAX_LAG_ANGLE = 0.35; // the ship may swing this far from the middle of the chase view
const REST_RATE = 0.012; // radians per second: once the ship stops turning, the view catches up at least this fast, so it comes to rest
const REST_PUSH = 0.06; // a second, the same for the sense of push
const SPEED_FOV = 5; // extra degrees at full power, a gentle sense of push
const SURGE = 0.45; // how far the ship pulls ahead when it speeds up, as a share of the camera distance
const SWAY_M = 0.16; // meters at top speed
const FREE_PITCH = 1.55; // Free cam can look almost straight up and down
const LOOK_REST = 0.5; // seconds after letting go before the view eases back
const LOCK_SECONDS = 1.1; // to swing onto a world or back behind the ship
const FULL_ASPECT = 1.6; // in windows narrower than this shape the ship is drawn smaller
const FORWARD = vec(0, 0, -1);
const UP = vec(0, 1, 0);

const conjugate = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const smooth = (t) => t * t * (3 - 2 * t);

/** Yaw and pitch from the nose to a direction, in radians. */
export function bearing(orientation, direction) {
  const local = rotate(conjugate(orientation), normalize(direction));
  return { yaw: Math.atan2(-local.x, -local.z), pitch: Math.asin(Math.max(-1, Math.min(1, local.y))) };
}

/** Can the pilot turn their head far enough to see it from the cockpit? */
export function inCockpitView(orientation, direction) {
  const { yaw, pitch } = bearing(orientation, direction);
  return Math.abs(yaw) <= COCKPIT.maxYaw && Math.abs(pitch) <= COCKPIT.maxPitch;
}

/**
 * Turn a view so it looks exactly along `direction`, by the shortest way, then
 * ease its roll toward the ship's up. Roll waits while the ship's up points at
 * the world, where "up" has no meaning, so the picture never spins.
 */
export function holdDirection(view, direction, shipUp, dt) {
  const forward = rotate(view, FORWARD);
  const axis = cross(forward, direction);
  const sine = length(axis);
  const angle = Math.atan2(sine, dot(forward, direction));
  const turnAxis = sine > 1e-9 ? scale(axis, 1 / sine) : rotate(view, UP);
  let next = angle > 1e-12 ? quatNormalize(quatMultiply(quatFromAxisAngle(turnAxis, angle), view)) : view;
  const flat = sub(shipUp, scale(direction, dot(shipUp, direction)));
  const weight = dot(flat, flat);
  if (dt > 0 && weight > 1e-6) {
    const local = rotate(conjugate(next), flat);
    const roll = Math.atan2(-local.x, local.y);
    next = quatMultiply(next, quatFromAxisAngle(vec(0, 0, 1), roll * weight * approach(dt, 0.7)));
  }
  return quatNormalize(next);
}

/** @param baseFov the app's normal field of view in degrees */
export function createCameras(baseFov) {
  let base = null; // orientation following the ship
  let shipBefore = null; // the ship's orientation one frame ago
  let locked = null; // orientation looking at the kept world
  let free = false; // Free cam: free look stays where it is left
  let held = null; // orientation standing still in space, for Free cam outside the ship
  let zoomBefore = 1; // to go back to after Free cam
  let source = 'ship'; // what the view follows: 'ship' | 'locked' | 'held'
  let leftover = null; // { turn, seconds } while swinging from one to another
  let lastView = null; // without free look
  let shown = null; // with free look
  let centered = 0; // 0 to 1, how far looking around has brought the ship to the middle
  let centeredBefore = 0; // the same when the swing began
  let push = 0; // 0 to 1, eased engine power
  // The ship pulls ahead when it speeds up: a quick average of effort minus a slow one.
  let quick = 0;
  let slow = 0;
  let sway = 0;
  let zoom = 1;
  let zoomGoal = 1;
  let look = { yaw: 0, pitch: 0 };
  let restSeconds = 0; // since the mouse let go
  let holding = false; // the mouse button is down this frame

  return {
    /** Cut straight to the right view, after a jump or a change of view. */
    snap() {
      base = null;
      locked = null;
      held = null;
      look = { yaw: 0, pitch: 0 };
    },
    /** Start easing free look back now. @param zoomToo and the zoom with it */
    recenter(zoomToo = false) {
      restSeconds = Math.max(restSeconds, LOOK_REST);
      if (zoomToo) zoomGoal = 1;
    },
    /** Free cam. On, the view stays where it is left. Off, it glides back to where it was. */
    setFree(on) {
      if (free === on) return;
      free = on;
      if (on) zoomBefore = zoomGoal;
      else {
        zoomGoal = zoomBefore;
        restSeconds = LOOK_REST;
      }
    },
    /** Free look. @param pressed true while the mouse button is down */
    look(yaw, pitch, pressed) {
      if (yaw || pitch || pressed) restSeconds = 0;
      holding = pressed;
      look = { yaw: look.yaw + yaw, pitch: look.pitch + pitch };
    },
    get isLooking() { return Math.hypot(look.yaw, look.pitch) > 0.02; },
    zoom(wheel) { zoomGoal = Math.min(5, Math.max(0.6, zoomGoal * Math.exp(wheel * 0.0015))); },

    /**
     * @param mode 'chase' | 'cockpit'
     * @param framing from the ship: `chase` is how far up, back and to the right of
     *   the ship the camera sits (a camera to the right shows the ship on the left), and
     *   `eye` is the pilot's eye, all in meters
     * @param lookDirection unit vector to the world kept in view, or null
     * @param effort 0 to 1, how fast; `backward` is true in reverse
     * @param stacked true when the controls take two rows, so there is less room above them
     * @returns {{offset, orientation, fov}} for view.setCamera
     */
    update(dt, orientation, {
      mode, framing, power = 0, effort = 0, backward = false, time = 0, lookDirection = null, aspect = 16 / 9,
      reducedMotion = false, stacked = false,
    }) {
      const cockpit = mode === 'cockpit';
      const cut = base === null;
      if (cut) shipBefore = orientation;
      base ??= orientation;
      // Follow the turn as if it went on evenly all through the frame. Taking it as one
      // step at the end would shake the view by a pixel or two whenever a frame runs long.
      const lagTime = cockpit ? COCKPIT.lag : CHASE.lag;
      const lag = turnBetween(base, orientation);
      const turned = turnBetween(shipBefore, orientation);
      const caughtUp = approach(dt, lagTime);
      const stillTurning = dt > 0 ? (lagTime / dt) * caughtUp - (1 - caughtUp) : 0;
      const trailing = add(scale(lag, 1 - caughtUp), scale(turned, stillTurning));
      const left = length(turned) > 1e-9 ? trailing : toward(trailing, REST_RATE * dt);
      const angle = length(left);
      base = turnBy(base, sub(lag, scale(left, Math.min(1, MAX_LAG_ANGLE / Math.max(angle, 1e-12)))));
      shipBefore = orientation;

      // Keep in view. When it goes on or off, the turn left over from the old view melts away.
      const shipUp = rotate(orientation, UP);
      if (lookDirection) locked = holdDirection(locked ?? quatLookAlong(lookDirection, shipUp), lookDirection, shipUp, dt);
      else locked = null;
      // Free cam starts from the view it finds. In the cockpit it moves with the pilot's seat instead.
      if (free && !cockpit) held ??= cut ? base : lastView;
      else held = null;
      const steady = held ?? locked ?? base;
      const from = source;
      source = held ? 'held' : locked ? 'locked' : 'ship';
      if (cut) {
        leftover = null;
        centeredBefore = 0;
      } else if (source !== from) {
        centeredBefore = leftover || from === 'held' ? centered : 0;
        // Leaving Free cam, the look around is part of the turn that melts away.
        if (from === 'held') look = { yaw: 0, pitch: 0 };
        leftover = held ? null : { turn: turnBetween(steady, from === 'held' ? shown : lastView), seconds: 0 };
      }
      let view = steady;
      let swinging = held ? 1 : 0;
      if (leftover) {
        leftover.seconds += dt;
        const share = 1 - smooth(Math.min(1, leftover.seconds / LOCK_SECONDS));
        view = turnBy(steady, scale(leftover.turn, share));
        swinging = share;
        if (share === 0) leftover = null;
      }
      lastView = view;

      // Free look
      restSeconds = holding ? 0 : restSeconds + dt; // one slow frame must not pull the view back out of someone's hand
      holding = false;
      if (!free && restSeconds > LOOK_REST) {
        const keep = 1 - approach(dt, 0.35);
        look.yaw = Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw)) * keep;
        look.pitch *= keep;
      }
      const limit = cockpit ? COCKPIT.maxPitch : free ? FREE_PITCH : CHASE.maxPitch;
      look.pitch = Math.min(limit, Math.max(-limit, look.pitch));
      if (cockpit) look.yaw = Math.min(COCKPIT.maxYaw, Math.max(-COCKPIT.maxYaw, look.yaw));
      view = quatMultiply(view, quatMultiply(
        quatFromAxisAngle(UP, look.yaw), quatFromAxisAngle(vec(1, 0, 0), look.pitch)));
      shown = view;

      // Sense of motion
      const calm = reducedMotion ? 0 : 1;
      if (dt > 0) {
        quick += (effort * calm - quick) * approach(dt, 0.25);
        slow += (effort * calm - slow) * approach(dt, 1.2);
        push += (power * calm - push) * approach(dt, 0.7);
        if (power * calm === 0) push = Math.max(0, push - REST_PUSH * dt);
        sway += (effort * calm - sway) * approach(dt, 0.8);
      }
      zoom += (zoomGoal - zoom) * approach(dt, 0.12);
      const fov = baseFov + SPEED_FOV * push * (backward ? -0.5 : 1);
      const swayM = SWAY_M * sway * sway * (cockpit ? 0.12 : 1);
      const drift = vec(
        swayM * (Math.sin(time * 2.3) + 0.6 * Math.sin(time * 5.1 + 1)),
        swayM * (Math.sin(time * 2.9 + 2) + 0.5 * Math.sin(time * 6.7)),
        0);
      if (cockpit) {
        return { offset: rotate(orientation, scale(sub(framing.eye, drift), METER)), orientation: view, fov };
      }

      // In a narrow window the camera backs off, so the ship still fits between the world
      // ahead and the edge, and rises a little to clear the stacked speed controls.
      const farther = Math.min(1.7, Math.max(stacked ? 1.25 : 1, FULL_ASPECT / aspect));
      const reach = framing.chase.back * farther * zoom;
      const back = reach * (1 + 0.12 * push + SURGE * (quick - slow) * (backward ? -0.5 : 1));
      // Straight behind, the ship sits aside so the way ahead is clear. Looking around centers it.
      centered = Math.max(centeredBefore * swinging, Math.min(1, Math.hypot(Math.sin(look.yaw / 2) * 2, look.pitch)));
      const beside = zoom * (1 - 0.8 * centered);
      const halfWidth = aspect * Math.tan((fov * Math.PI) / 360) * framing.chase.back * farther;
      const side = Math.min(0.6 * halfWidth, Math.max(-0.6 * halfWidth, framing.chase.side));
      // Seen from the side or the front, its tail reaches toward the world in the middle, so it moves over.
      const tail = rotate(conjugate(view), rotate(orientation, vec(0, 0, 1))).x * Math.sign(side);
      const over = Math.sign(side) * Math.max(0, Math.min(tail * framing.hull.halfLength, 0.72 * halfWidth - Math.abs(side)));
      return {
        offset: rotate(view, scale(vec((side + over) * beside + drift.x, (framing.chase.up / farther ** 2) * beside + drift.y, back), METER)),
        orientation: view, fov,
      };
    },
  };
}

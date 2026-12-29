// The one sign of where to go, in both chapters. The next thing glows by itself (view/things.js). Only while
// it is out of view, a soft light lies on the edge of the picture on its side. Pure: how strong that light is.
// Nothing flies off my ship to show the way: Cameron took that for something that happened to them.

import { distance, dot, normalize, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, facing, smooth, toward } from './math.js';

export const freshCue = () => ({ share: 0, seconds: 0, direction: vec(0, 0, -1) }); // `seconds` that it has been out of view

/** @param goal what comes next, or null @param busy I am in the middle of what there is to do here */
export function moveCue(state, goal, busy, dt) {
  const { cue, ship } = state;
  const C = T.cue;
  let wanted = 0;
  const lost = state.glass?.turning && state.glass.astray > T.glass.astray; // I turn the light on the Dark Moon and it finds nothing
  const quiet = !goal || (busy && !lost) || state.phase !== 'fly' || state.echo || state.growing || state.rest.at || (state.give.on && !lost) || distance(goal.position, ship.position) < C.near;
  if (quiet) cue.seconds = 0;
  else {
    cue.direction = normalize(sub(goal.position, ship.position));
    const turned = Math.acos(clamp(dot(cue.direction, facing(ship.yaw, ship.pitch)), -1, 1));
    cue.seconds = turned > C.from ? cue.seconds + dt : 0;
    wanted = smooth(C.from, C.to, turned) * smooth(C.after, C.after + 1, cue.seconds);
  }
  cue.share += (wanted - cue.share) * toward(dt, C.quick);
}

/**
 * Where on the edge of the picture the light lies, from the direction as the camera sees it (x right, y up,
 * z toward the eye) and the picture's half width and height at one meter. `{ x, y, out }`: x and y from -1 to 1,
 * and `out` 0 while the thing itself can be seen.
 */
export function edgeAt({ x, y, z }, wide, high) {
  const across = Math.abs(x) / wide;
  const up = Math.abs(y) / high;
  const front = -z;
  const share = front > 0 ? Math.max(across, up) / front : Infinity; // 1 at the edge
  // Behind me up and down mean little: it is quicker to turn around.
  const flat = front > 0 ? 1 : 0.35;
  const most = Math.max(across, up * flat, 1e-6);
  return { x: (Math.sign(x) || 1) * across / most, y: Math.sign(y) * (up * flat) / most, out: smooth(0.86, 1.25, share) };
}

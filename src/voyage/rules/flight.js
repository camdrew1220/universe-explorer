// How the ship flies. Pure. The nose follows the hand quickly, the path follows the
// nose a little later, and that delay is the weight. Down stays down, so nobody gets lost.

import { add, addScaled, dot, length, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, facing, pitchOf, toward, turnTo, yawOf } from './math.js';
import { vigorOf } from './growth.js';

/** @param around { resting: a position or null, wind } */
export function fly(state, input, dt, { resting, wind }) {
  const { ship, give } = state;
  const F = T.flight;
  const level = state.grown.roots;

  if (resting) {
    // Held in the warmth, turning to look out through the arch.
    const pull = sub(resting, ship.position);
    const wanted = scale(pull, Math.min(T.rest.pull, T.rest.pullMost / Math.max(1e-6, length(pull))));
    ship.velocity = add(ship.velocity, scale(sub(wanted, ship.velocity), toward(dt, 1.6)));
    const { direction } = state.gleam;
    const k = T.rest.turn;
    ship.yawRate += (clamp(turnTo(ship.yaw, yawOf(direction)), -0.8, 0.8) * k - ship.yawRate) * toward(dt, 3);
    ship.pitchRate += (clamp(clamp(pitchOf(direction), -0.4, 0.4) - ship.pitch, -0.8, 0.8) * k - ship.pitchRate) * toward(dt, 3);
  } else {
    const ease = toward(dt, 1 / F.turnEase);
    ship.yawRate += (-input.steerX * F.yawRate - ship.yawRate) * ease;
    ship.pitchRate += (input.steerY * F.pitchRate - ship.pitchRate) * ease;
  }
  ship.yaw += ship.yawRate * dt;
  const pitch = clamp(ship.pitch + ship.pitchRate * dt, -F.maxPitch, F.maxPitch);
  if (pitch !== ship.pitch + ship.pitchRate * dt) ship.pitchRate = 0;
  ship.pitch = pitch;
  ship.roll += ((ship.yawRate / F.yawRate) * F.bank - ship.roll) * toward(dt, 1 / F.bankEase);

  // Speed along the nose, and the slide to the side of it.
  const ahead = facing(ship.yaw, ship.pitch);
  const pushing = input.thrust && !resting;
  ship.brake += ((input.brake ? 1 : 0) - ship.brake) * toward(dt, F.brakeEase); // seen in its roots and leaves
  ship.thrust += ((pushing ? 1 : 0) - ship.thrust) * toward(dt, 7);
  const vigor = vigorOf(state);
  let top = F.topSpeed[level] * (F.weakSpeed + (1 - F.weakSpeed) * vigor);
  if (give.on && (give.target || give.bud)) top *= F.giveSpeed;
  ship.burst = Math.max(0, ship.burst - dt);
  ship.burstRest = Math.max(0, ship.burstRest - dt);
  const bursting = ship.burst > 0;
  if (bursting) top = F.topSpeed[level] * T.burst.speed[level];

  if (!resting) {
    const along = dot(ship.velocity, ahead);
    let slide = addScaled(ship.velocity, ahead, -along);
    let speed = along;
    if (bursting) speed += (top - speed) * toward(dt, 5);
    else if (pushing) speed += (top - speed) * toward(dt, speed > top ? F.speedUp * 0.7 : F.speedUp);
    else speed *= Math.exp(-dt * F.glide);
    if (give.on && (give.target || give.bud) && !bursting) speed += (Math.min(speed, top) - speed) * toward(dt, 1.6);
    if (input.brake) speed *= Math.exp(-dt * F.brake);
    slide = scale(slide, Math.exp(-dt * F.grip * (input.brake ? 1.6 : 1)));
    ship.velocity = add(add(scale(ahead, speed), slide), scale(wind ?? vec(), dt));
  }
  ship.position = addScaled(ship.position, ship.velocity, dt);
  ship.speed = length(ship.velocity);
}

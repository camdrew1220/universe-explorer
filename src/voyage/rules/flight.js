// How the ship flies. Pure. The nose follows the hand quickly, the path follows the
// nose a little later, and that delay is the weight. Down stays down, so nobody gets lost.

import { add, addScaled, dot, length, scale, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, facing, toward } from './math.js';
import { vigorOf } from './growth.js';

/**
 * @param around `{ resting, wind, carry }`: at a shelter the ship floats to a stop but still turns freely. `carry` is what starlight in
 * the leaves and a swing around a star do (Chapter 2): `{ top, speed }`, times the top speed, and the speed it reaches without any key.
 * `haste`: times every speed, for a ship that has grown large
 */
export function fly(state, input, dt, { resting, wind, carry = null, haste = 1 }) {
  const { ship, give } = state;
  const F = T.flight;
  const level = state.grown.roots;

  const ease = toward(dt, 1 / F.turnEase);
  ship.yawRate += (-input.steerX * F.yawRate - ship.yawRate) * ease;
  ship.pitchRate += (input.steerY * F.pitchRate - ship.pitchRate) * ease;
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
  if (carry) top *= carry.top;
  top *= haste;
  const carried = carry ? carry.speed * haste : 0;

  if (resting) ship.velocity = scale(ship.velocity, Math.exp(-dt * (input.brake ? F.brake : T.rest.settle)));
  else {
    const along = dot(ship.velocity, ahead);
    let slide = addScaled(ship.velocity, ahead, -along);
    let speed = along;
    if (bursting) speed += (top - speed) * toward(dt, 5);
    else if (pushing) speed += (top - speed) * toward(dt, speed > top ? F.speedUp * 0.7 : F.speedUp);
    else speed *= Math.exp(-dt * F.glide);
    if (give.on && (give.target || give.bud) && !bursting) speed += (Math.min(speed, top) - speed) * toward(dt, 1.6);
    if (carry && !input.brake && !give.on && speed < carried) speed += (carried - speed) * toward(dt, T.sail.takes);
    if (input.brake) speed *= Math.exp(-dt * F.brake);
    slide = scale(slide, Math.exp(-dt * F.grip * (input.brake ? 1.6 : 1)));
    ship.velocity = add(add(scale(ahead, speed), slide), scale(wind ?? vec(), dt));
  }
  ship.position = addScaled(ship.position, ship.velocity, dt);
  ship.speed = length(ship.velocity);
}

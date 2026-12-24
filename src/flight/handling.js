// How the ship turns, skims past planets and sees the Sun. Pure math.

import { clearanceRadiusKm, sweep } from '../core/collision.js';
import { directionTo } from '../core/atlas.js';
import { displacementKm, distanceKm, moveKm } from '../core/frames.js';
import {
  add, addScaled, cross, dot, length, normalize, quatFromAxisAngle, quatMultiply, quatNormalize,
  rotate, scale, sub, vec,
} from '../core/vec3.js';

export const FORWARD = Object.freeze(vec(0, 0, -1));
const RESPONSE = 0.14; // seconds for the turn rate to follow the controls
const AUTO_GAIN = 1.7; // how eagerly the ship turns to a goal; settles without overshoot
const AUTO_MAX_RATE = 1.8; // radians per second
const DRAG_TIME = 0.05; // seconds to smooth out mouse steps
const REST = 0.05; // radians per second squared: what is left of a turn once the keys are let go stops, instead of fading forever
const CLOSE = 0.0008; // radians, about a pixel; from here to the goal it turns a little faster than AUTO_GAIN
const THERE = 5e-5; // a tenth of a pixel
const MAX_STEP = 1 / 120;
const MAX_CATCH_UP = 1; // seconds of turning to simulate after a stall

export const approach = (dt, time) => 1 - Math.exp(-dt / time);

const conjugate = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });

/** The turn from one orientation to another, as axis * angle in the first one's local axes. */
export function turnBetween(from, to) {
  const q = quatMultiply(conjugate(from), to);
  const sign = q.w < 0 ? -1 : 1;
  const sine = Math.hypot(q.x, q.y, q.z);
  if (sine < 1e-12) return vec();
  return scale(q, (sign * 2 * Math.atan2(sine, Math.abs(q.w))) / sine);
}

/** Turn an orientation by a local axis * angle vector. */
export function turnBy(orientation, turn) {
  const angle = length(turn);
  if (angle === 0) return orientation;
  return quatNormalize(quatMultiply(orientation, quatFromAxisAngle(scale(turn, 1 / angle), angle)));
}

/** A vector made shorter by `by`, down to nothing. */
export const toward = (v, by) => scale(v, Math.max(0, 1 - by / Math.max(length(v), 1e-12)));

/** Smoothed turning, the same at any frame rate. */
export function createHandling() {
  let rates = vec(); // local radians per second
  let drag = vec(); // mouse turn still to be applied, radians

  return {
    reset() {
      rates = vec();
      drag = vec();
    },
    /**
     * @param wanted turn rate from the keys, or null to turn toward `goal`
     * @param dragTurn new mouse turn in radians
     */
    step(orientation, dt, { wanted = vec(), dragTurn = vec(), goal = null }) {
      drag = add(drag, dragTurn);
      if (goal && dt > MAX_CATCH_UP) {
        this.reset();
        return goal;
      }
      const total = Math.min(dt, MAX_CATCH_UP);
      const steps = Math.ceil(total / MAX_STEP);
      const h = total / steps;
      let result = orientation;
      for (let i = 0; i < steps; i++) {
        let target = wanted;
        if (goal) {
          const error = turnBetween(result, goal);
          const angle = length(error);
          if (angle < THERE && length(rates) < THERE * 10) {
            result = goal;
            rates = vec();
            continue;
          }
          target = scale(error, Math.min(AUTO_GAIN + 2 * Math.exp(-angle / CLOSE), AUTO_MAX_RATE / Math.max(angle, 1e-12)));
        }
        const before = rates;
        rates = add(rates, scale(sub(target, rates), approach(h, RESPONSE)));
        if (!goal && length(target) === 0) rates = toward(rates, REST * h);
        const pull = scale(drag, approach(h, DRAG_TIME));
        drag = sub(drag, pull);
        result = turnBy(result, add(scale(add(before, rates), h / 2), pull));
      }
      return result;
    },
  };
}

/**
 * Move the ship by hand. Slow ships that brush the safety limit at a shallow
 * angle slide along it, so low passes work. Anything else stops there.
 * @returns {{position, movedKm, hit: object|null}} `hit` is set only when the ship stopped
 */
export function moveShip(position, direction, stepKm, bodies, canSkim) {
  const result = sweep(position, direction, stepKm, bodies);
  const { hit } = result;
  if (!hit || !canSkim) return result;

  const up = directionTo(hit.position, result.position);
  const descent = -dot(direction, up);
  if (descent > 0.5) return result; // steeper than 30 degrees
  const tangent = normalize(addScaled(direction, up, descent));
  const radius = Math.max(clearanceRadiusKm(hit), distanceKm(result.position, hit.position));
  const slideKm = (stepKm - result.movedKm) * Math.sqrt(1 - descent * descent);
  const angle = slideKm / radius;
  if (angle > 0.1) return result; // a long stall, not a normal frame
  const next = moveKm(hit.position,
    add(scale(up, Math.cos(angle)), scale(tangent, Math.sin(angle))), radius);
  const others = bodies.filter((body) => body !== hit);
  if (sweep(result.position, tangent, slideKm, others).hit) return result;
  return { position: next, movedKm: result.movedKm + slideKm, hit: null };
}

/** Share of the Sun's disk visible from a position, 0 to 1, as bodies pass in front. */
export function sunVisibility(position, sun, bodies) {
  const toSun = displacementKm(position, sun.position);
  const sunKm = length(toSun);
  if (sunKm <= sun.radiusKm) return 1;
  const sunSize = Math.asin(sun.radiusKm / sunKm);
  let visible = 1;
  for (const body of bodies) {
    if (body === sun) continue;
    const toBody = displacementKm(position, body.position);
    const km = length(toBody);
    if (km >= sunKm || km <= body.radiusKm) continue;
    const size = Math.asin(body.radiusKm / km);
    const apart = Math.atan2(length(cross(toBody, toSun)), dot(toBody, toSun));
    const smaller = Math.min(size, sunSize);
    // Straight-line fit between first touch and full overlap.
    const covered = Math.min(1, Math.max(0, (size + sunSize - apart) / (2 * smaller)));
    visible = Math.min(visible, 1 - covered * Math.min(1, (size / sunSize) ** 2));
  }
  return visible;
}

/** Unit vector the nose points along. */
export const headingOf = (orientation) => normalize(rotate(orientation, FORWARD));

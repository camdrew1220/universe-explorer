// The numbers in the target display. Pure.

import { createCruise } from '../core/cruise.js';
import { travelTimeSeconds, lightTimeSeconds } from '../core/travel.js';
import { nearestBody, viewingDistanceKm } from '../core/navigation.js';
import { displacementKm, distanceKm as distanceBetween } from '../core/frames.js';
import { dot, rotate, vec } from '../core/vec3.js';

/**
 * Both times cover the same path, from here to where autopilot stops. That way
 * they match exactly at 1x light speed. Distance is to the target's center.
 * @param cruiseSeconds the length of a timed trip, or 0 to fly at the selected speed
 */
export function tripReadout(state, target, selectedKmS, cruiseSeconds = 0) {
  const distanceKm = distanceBetween(state.position, target.position);
  const { trip } = state;
  if (trip && trip.targetId === target.id) {
    return {
      distanceKm,
      remainingKm: trip.remainingKm,
      arriveSeconds: trip.remainingSeconds,
      lightSeconds: lightTimeSeconds(trip.remainingKm),
      speedKmS: selectedKmS,
      progress: trip.totalSeconds > 0 ? Math.min(1, trip.elapsedSeconds / trip.totalSeconds) : 1,
      here: false,
    };
  }
  const remainingKm = Math.max(0, distanceKm - viewingDistanceKm(target));
  // Coasting by hand uses the real speed; standing still previews the selected one.
  const speedKmS = state.speedKmS > 0 ? state.speedKmS : selectedKmS;
  return {
    distanceKm,
    remainingKm,
    arriveSeconds: cruiseSeconds && !(state.speedKmS > 0) ? cruiseSeconds : travelTimeSeconds(remainingKm, speedKmS),
    lightSeconds: lightTimeSeconds(remainingKm),
    speedKmS,
    progress: null,
    here: remainingKm <= distanceKm * 0.002,
  };
}

/** The fastest a Cruise from here would go, before any bends around other worlds. */
export function cruiseTopSpeed(state, target, bodies, seconds) {
  const distanceKm = distanceBetween(state.position, target.position) - viewingDistanceKm(target);
  if (distanceKm <= 0) return 0;
  const { body } = nearestBody(state.position, bodies);
  return createCruise({
    distanceKm, seconds, startScaleKm: distanceBetween(state.position, body.position), endScaleKm: viewingDistanceKm(target),
  }).topSpeedKmS;
}

/** Is the ship, flown by hand, getting farther from the target? */
export function isMovingAway(state, target) {
  if (state.trip || !(state.speedKmS > 0)) return false;
  const nose = rotate(state.orientation, vec(0, 0, -1));
  return dot(nose, displacementKm(state.position, target.position)) * (state.reverse ? -1 : 1) <= 0;
}

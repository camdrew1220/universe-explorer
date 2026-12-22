// The numbers in the target display. Pure.

import { travelTimeSeconds, lightTimeSeconds } from '../core/travel.js';
import { viewingDistanceKm } from '../core/navigation.js';
import { distance } from '../core/vec3.js';

/**
 * Both times cover the same path, from here to where autopilot stops. That way
 * they match exactly at 1x light speed. Distance is to the target's center.
 */
export function tripReadout(state, target, selectedKmS) {
  const distanceKm = distance(state.position, target.position);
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
    arriveSeconds: travelTimeSeconds(remainingKm, speedKmS),
    lightSeconds: lightTimeSeconds(remainingKm),
    speedKmS,
    progress: null,
    here: remainingKm <= distanceKm * 0.002,
  };
}

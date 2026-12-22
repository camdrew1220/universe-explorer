// Travel time. Everything is measured from Earth; relativity is ignored.

import { LIGHT_SPEED_KM_S } from './units.js';
import { addScaled, distance, normalize, sub } from './vec3.js';

export const travelTimeSeconds = (distanceKm, speedKmS) =>
  distanceKm <= 0 ? 0 : speedKmS > 0 ? distanceKm / speedKmS : Infinity;

export const lightTimeSeconds = (distanceKm) => distanceKm / LIGHT_SPEED_KM_S;

/**
 * A straight trip at one constant speed. Position comes from the elapsed time,
 * not from adding up frames, so arrival is exact at any frame rate.
 */
export function createTrip(start, end, speedKmS) {
  const direction = normalize(sub(end, start));
  const distanceKm = distance(start, end);
  const totalSeconds = travelTimeSeconds(distanceKm, speedKmS);
  return Object.freeze({
    start: { ...start },
    end: { ...end },
    direction,
    distanceKm,
    speedKmS,
    totalSeconds,
    at(elapsedSeconds) {
      const elapsed = Math.max(0, elapsedSeconds);
      const arrived = elapsed >= totalSeconds;
      const traveledKm = arrived ? distanceKm : speedKmS * elapsed;
      return {
        position: arrived ? { ...end } : addScaled(start, direction, traveledKm),
        traveledKm,
        remainingKm: distanceKm - traveledKm,
        remainingSeconds: Math.max(0, totalSeconds - elapsed),
        arrived,
      };
    },
  });
}

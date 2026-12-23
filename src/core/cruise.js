// Cruise: a trip that takes exactly the time you choose. Pure math.
//
// Easing distance directly would leave a planet in a blink and reach the next
// one as a dot that explodes into view. Instead the ship's speed follows how far
// it is from both ends, so nearby worlds grow and shrink at an even pace:
//   progress p = ln((s + a) / (D - s + b)),
// where s is the distance covered, D the whole path, and a and b are the
// distances to the worlds at each end. p is eased from start to finish, and s is
// solved from it, so position depends only on the clock and arrival is exact.

/** Trip lengths on offer, in seconds. */
export const CRUISE_SECONDS = Object.freeze([10, 20, 30, 60]);

// Eased 0 to 1 with no jolt at either end. `slope` lets a trip start already moving.
const ease = (u, slope) => u ** 3 * (10 - 15 * u + 6 * u * u) + slope * (u - 6 * u ** 3 + 8 * u ** 4 - 3 * u ** 5);
const easeRate = (u, slope) => (1 - u) ** 2 * (30 * u * u + slope * (1 + 2 * u - 15 * u * u));
const CLOSEST = 1e-13; // of the whole path: near a planet of a star across the galaxy
const MAX_SLOPE = 2; // any more would overshoot and come back

/**
 * @param startScaleKm distance to the world being left, @param endScaleKm to the one ahead on arrival
 * @param startKmS speed at the start, for changing plans on the way
 */
export function createCruise({ distanceKm, seconds, startScaleKm, endScaleKm, startKmS = 0 }) {
  const a = Math.max(startScaleKm, distanceKm * CLOSEST, 1e-6);
  const b = Math.max(endScaleKm, distanceKm * CLOSEST, 1e-6);
  const total = distanceKm + a + b;
  const from = Math.log(a / (distanceKm + b));
  const span = Math.log((distanceKm + a) / b) - from;
  const rateAt = (gone, left) => ((gone + a) * (left + b)) / total;
  const slope = Math.min(MAX_SLOPE, (startKmS * seconds) / (rateAt(0, distanceKm) * span) || 0);

  function at(elapsedSeconds) {
    const u = Math.min(1, Math.max(0, elapsedSeconds / seconds));
    if (u === 1) return { traveledKm: distanceKm, remainingKm: 0, speedKmS: 0 };
    const ratio = Math.exp(from + span * ease(u, slope));
    // Each end is worked out from its own side, so neither loses precision.
    const remainingKm = Math.min(distanceKm, Math.max(0, total / (1 + ratio) - b));
    const traveledKm = Math.min(distanceKm, Math.max(0, total / (1 + 1 / ratio) - a));
    const speedKmS = (rateAt(traveledKm, remainingKm) * span * easeRate(u, slope)) / seconds;
    return { traveledKm, remainingKm, speedKmS };
  }

  let topSpeedKmS = 0;
  for (let i = 0; i <= 1000; i++) topSpeedKmS = Math.max(topSpeedKmS, at((seconds * i) / 1000).speedKmS);
  return Object.freeze({ distanceKm, seconds, topSpeedKmS, at });
}

// On The Last Journey the ship's blossoms fall asleep one by one, and near home they wake one by
// one. The shaders let a wave of waking spread from one blossom; this says how far it has come, so
// that they follow each other evenly however unevenly they grow. Pure.

/** Meters behind the front of the wave over which a blossom wakes. */
export const STIR_M = 0.9;

/** @param points where the blossoms are @param from the first to wake, and the last to fall asleep */
export function createWaking(points, from) {
  const away = points.map((point) => Math.hypot(...point.map((x, i) => x - from[i]))).sort((a, b) => a - b);
  const last = away.length - 1;
  return {
    from,
    /** How far the wave has come, in meters. @param share of the blossoms that are awake, 0 to 1 */
    reach(share) {
      const at = Math.min(1, Math.max(0, share)) * (last + 1);
      const i = Math.floor(at);
      if (i > last) return away[last] + STIR_M;
      return away[i] + ((away[i + 1] ?? away[last] + STIR_M) - away[i]) * (at - i);
    },
  };
}

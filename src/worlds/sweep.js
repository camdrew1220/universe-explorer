// Keeps a picture up to date a few rows at a time (streamers.js). Pure, so Node can test it.

const FIRST_FRAMES = 12; // to make all of it
const FRAMES = 64; // to renew all of it
const TOLERANCE = 0.0004; // radians: about half a pixel

/**
 * Which rows to draw, and whether the picture may be used. Pure.
 * @param pose anything that changes the picture, as numbers in radians
 */
export function createSweep(height) {
  const near = (a, b) => Boolean(a && b) && a.every((x, i) => Math.abs(x - b[i]) < TOLERANCE);
  let last = null; // the pose a frame ago
  let whole = null; // the pose when the oldest rows of a complete picture were begun
  let begun = null; // the pose when this round began
  let row = 0;
  return {
    /** @returns {{ from: number, to: number, usable: boolean }} rows to draw now, none if they are the same */
    next(pose) {
      const steady = near(last, pose);
      last = pose;
      if (!near(whole, pose)) whole = null;
      if (!steady || !near(begun, pose)) {
        // Slow drifting only starts another round. The rows from before may still be good.
        begun = steady ? pose : null;
        row = 0;
      }
      if (!begun) return { from: 0, to: 0, usable: false };
      const from = row;
      row = Math.min(height, row + Math.ceil(height / (whole ? FRAMES : FIRST_FRAMES)));
      const to = row;
      if (row === height) {
        whole = begun;
        begun = pose;
        row = 0;
      }
      return { from, to, usable: Boolean(whole) };
    },
  };
}

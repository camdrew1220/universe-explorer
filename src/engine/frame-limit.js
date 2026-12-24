// How many frames a second to draw. Pure, so Node can test it.
//
// Drawing less often never changes how far the ship flies: every frame carries the real time
// since the one before (loop.js), so a trip takes exactly as long at 30 frames a second as at 60.

export const FRAME_LIMITS = Object.freeze([60, 30, 0]); // 0 is as many as the screen shows
const COOLER = 30;
const BEHIND_MENU = 30;
const AWAY = 20; // another window is in use, but this one may still be in sight
const EARLY_MS = 3.5; // a screen's frames come a little early or late

/** @returns {number} frames a second, or Infinity */
export function frameLimit({ chosen = 60, cooler = false, menu = false, away = false }) {
  return Math.min(chosen || Infinity, cooler ? COOLER : Infinity, menu ? BEHIND_MENU : Infinity, away ? AWAY : Infinity);
}

/** Is it time for the next frame? Always the same number of screen refreshes apart, so motion stays even. */
export const isDue = (sinceMs, limit) => sinceMs >= 1000 / limit - EARLY_MS;

const WINDOW = 45; // frames looked at before a decision
const EVEN = 30; // half of the 60 that most screens show
const HOLD_SECONDS = 4; // before trying for more again, and twice as long after each failure
const LONGEST_HOLD = 32;

/**
 * A heavy place that needs 20 to 30 ms a frame would be shown for one refresh of the screen, then
 * two, then one: more frames, but motion that shudders. This settles for an even 30 instead.
 */
export function createSteady() {
  let times = [];
  let held = 0; // seconds left at 30
  let hold = HOLD_SECONDS;
  return {
    get limit() { return held > 0 ? EVEN : Infinity; },
    /** @param dt seconds since the last frame */
    add(dt) {
      if (held > 0) { held -= dt; return; }
      if (!(dt > 0) || dt > 0.25) return;
      times.push(dt);
      if (times.length < WINDOW) return;
      const mean = times.reduce((sum, x) => sum + x, 0) / WINDOW;
      const odd = times.filter((x) => Math.abs(x / mean - 1) > 0.25).length / WINDOW;
      times = [];
      if (odd > 0.25 && mean > 1 / 45 && mean < 1 / 28) {
        held = hold;
        hold = Math.min(LONGEST_HOLD, hold * 2);
      } else hold = HOLD_SECONDS;
    },
  };
}

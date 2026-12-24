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

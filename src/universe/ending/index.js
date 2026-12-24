// The ending: the edge of everything we can see, and how quiet it is there.
//
// This only says how far along things are. The view there is vista.js, the drift is in src/flight/,
// and the display, the music and the ship each read `calm` or `hush` and follow.

import { distanceKm } from '../../core/frames.js';

const LAST_SECONDS = 5; // of the way in, over which the quiet begins
const SETTLE_SECONDS = 9; // and how long it then takes
const LEAVE_SECONDS = 3;
const AWAKE = 6; // seconds left of the fall home when the display starts to come back

/** One step of `value` toward `goal` at an even pace. */
const toward = (value, goal, step) => (value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step));
const ease = (t) => t * t * (3 - 2 * t);

export function createEnding({ atlas, flight }) {
  const edge = atlas.get('edge');
  let still = 0; // calm before easing
  let quiet = 0; // hush before easing
  let seconds = 0;

  return {
    /** How far the ending has taken over, 0 to 1: the blossoms dim and the music thins with it. */
    calm: 0,
    /** The same for the display, which also stays away through the fall home. */
    hush: 0,
    /** How long the ship has been here. */
    get seconds() { return seconds; },
    /** Skip ahead, for pictures and checks. */
    settle(after = 60) { seconds = after; still = quiet = this.calm = this.hush = 1; },
    update({ dt }) {
      const { state } = flight;
      const { trip } = state;
      const here = distanceKm(state.position, edge.position) < edge.radiusKm;
      const arriving = trip?.targetId === edge.id && trip.remainingSeconds < LAST_SECONDS;
      const falling = Boolean(trip?.skippable);
      const isCalm = arriving || (here && !trip);
      still = toward(still, isCalm ? 1 : 0, dt / (isCalm ? SETTLE_SECONDS : LEAVE_SECONDS));
      quiet = toward(quiet, isCalm || (falling && trip.remainingSeconds > AWAKE) ? 1 : 0, dt / (isCalm ? SETTLE_SECONDS * 0.6 : LEAVE_SECONDS));
      seconds = here || (falling && seconds > 0) ? seconds + dt : 0;
      this.calm = ease(still);
      this.hush = ease(quiet);
    },
  };
}

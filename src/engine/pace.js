// Keeps flying smooth on slower computers by drawing fewer pixels when frames
// come too slowly. Pure: it only sees frame times, so Node can test it.
//
// Some screens are simply capped at 30 frames a second (battery saver, for
// one). Fewer pixels can't help there, so if even the smallest picture brings
// no gain, the full one comes back and stays.

const WINDOW = 40; // frames measured before each decision
const SLOW = 1 / 50; // seconds; steadily slower than this looks rough
const FAST = 1 / 57;
const SCALES = Object.freeze([1, 0.8, 0.65]);
const GAIN = 0.9; // a real gain cuts the frame time to at most this share
const CALM_WINDOWS = 12; // good windows in a row before trying more pixels

export function createPace() {
  let step;
  let times;
  let slowWindows;
  let calmWindows;
  let calmNeeded; // doubles each time more pixels turn out to be too many
  let climbed; // the last change was upward
  let trial; // { step, typical } from before the current run of steps down
  let capped; // fewer pixels do not help on this screen

  function reset() {
    step = 0;
    times = [];
    slowWindows = 0;
    calmWindows = 0;
    calmNeeded = CALM_WINDOWS;
    climbed = false;
    trial = null;
    capped = false;
  }
  reset();

  function goTo(next) {
    step = next;
    slowWindows = 0;
    calmWindows = 0;
    return true;
  }

  return {
    /** Share of the full width and height to draw. */
    get scale() { return SCALES[step]; },
    /** Start over: the quality level or the window changed. */
    reset,
    /** Feed one frame's length in seconds. @returns {boolean} true if `scale` changed */
    add(dt) {
      if (!(dt > 0) || dt > 0.25) return false; // paused, hidden, or a one-off load
      times.push(dt);
      if (times.length < WINDOW) return false;
      const typical = times.sort((a, b) => a - b)[WINDOW >> 1];
      times = [];

      if (trial) {
        if (typical < trial.typical * GAIN) trial = null;
        else if (step < SCALES.length - 1) return goTo(step + 1);
        else {
          capped = true;
          const { step: start } = trial;
          trial = null;
          return goTo(start);
        }
      }
      slowWindows = typical > SLOW ? slowWindows + 1 : 0;
      calmWindows = typical < FAST ? calmWindows + 1 : 0;
      if (slowWindows >= 2 && step < SCALES.length - 1 && !capped) {
        if (climbed) calmNeeded *= 2;
        climbed = false;
        trial = { step, typical };
        return goTo(step + 1);
      }
      if (calmWindows >= calmNeeded && step > 0) {
        climbed = true;
        return goTo(step - 1);
      }
      return false;
    },
  };
}

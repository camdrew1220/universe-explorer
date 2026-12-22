// The throttle: from full reverse (-1) through zero to full ahead (1). Pure.

const NUDGE_RATE = 0.9; // per second while W or S is held
const FLIP_RATE = 3; // per second while changing direction

const clamp = (value) => Math.min(1, Math.max(-1, value));

export function createThrottle() {
  let value = 0;
  let goal = null; // where a flip is heading, or null
  let backward = false; // the way "go" will fly from a stop

  function put(next) {
    value = clamp(next);
    if (value !== 0) backward = value < 0;
  }
  return {
    get value() { return value; },
    get backward() { return backward; },
    set(next) {
      goal = null;
      put(next);
    },
    /** Full power, the way it was last set to fly. */
    go() { this.set(backward ? -1 : 1); },
    /** Stop, and remember the direction. */
    pause() {
      goal = null;
      value = 0;
    },
    /** Stop, and be ready to fly forward. */
    reset() {
      this.pause();
      backward = false;
    },
    /** Change direction. In motion the ship slows, passes zero and speeds up again. */
    flip() {
      const heading = goal ?? value;
      if (heading === 0) backward = !backward;
      else goal = -heading;
    },
    /** @param axis -1 to 1 from the keys, which take over from a flip */
    update(axis, dt) {
      if (axis) this.set(value + axis * Math.min(dt, 0.1) * NUDGE_RATE);
      else if (goal !== null) {
        const step = Math.min(dt, 0.1) * FLIP_RATE;
        put(Math.abs(goal - value) <= step ? goal : value + Math.sign(goal - value) * step);
        if (value === goal) goal = null;
      }
    },
  };
}

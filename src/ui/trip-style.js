// The choice of how autopilot flies: hold the selected speed exactly, or a
// Cruise that takes a set number of seconds. Used in the display and the picker.

import { CRUISE_SECONDS } from '../core/cruise.js';
import { h } from './dom.js';

/** @param get returns the seconds chosen, 0 for exact speed, @param set called with a new choice */
export function createTripStyle(get, set) {
  const option = (seconds, text, title) => {
    const node = h('button', { title, 'aria-label': title, onclick: () => { set(seconds); draw(); } }, text);
    return { seconds, node, on: null };
  };
  const exact = option(0, 'Exact speed', 'Autopilot holds the selected speed exactly');
  const cruises = CRUISE_SECONDS.map((seconds) => option(seconds, `${seconds}s`, `Cruise: arrive in ${seconds} seconds`));
  function draw() {
    for (const entry of [exact, ...cruises]) {
      const on = entry.seconds === get();
      if (entry.on !== on) { entry.on = on; entry.node.setAttribute('aria-pressed', String(on)); }
    }
  }
  const node = h('div.trip-style', { role: 'group', 'aria-label': 'How autopilot flies' },
    exact.node, h('span.dim', {}, 'Cruise'), ...cruises.map((entry) => entry.node));
  return { node, draw };
}

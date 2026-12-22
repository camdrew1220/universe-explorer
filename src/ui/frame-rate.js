// The frame rate, shown small under the menus only when the address ends in ?fps.

import { h, setText } from './dom.js';

const WINDOW_S = 1;

export function createFrameRate({ params }) {
  const element = h('span.frame-rate', { hidden: !params.has('fps') });
  let frames = 0;
  let seconds = 0;
  return {
    element,
    add(dt) {
      if (element.hidden || !(dt > 0)) return;
      frames += 1;
      seconds += dt;
      if (seconds < WINDOW_S) return;
      setText(element, `${Math.round(frames / seconds)} fps`);
      frames = 0;
      seconds = 0;
    },
  };
}

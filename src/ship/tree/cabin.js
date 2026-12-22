// The shape of the pilot's cabin: a hollow grown in the nose, looking out
// through a knot-hole. Pure math. Meters, ship axes.

import { mix, smooth } from './growth.js';

export const EYE = Object.freeze([0, 0.1, -6.9]);

/** Half sizes of the window, one meter ahead of the pilot. */
export const OPENING = Object.freeze({ side: 0.76, top: 0.56, bottom: 0.27 });

const RIM = 0.075; // thickness of the wood around the window

/** The window's edge at an angle, one meter ahead: x and y from the eye. */
export function rimAt(angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const wobble = 1 + 0.025 * Math.sin(angle * 3 + 0.6) + 0.018 * Math.sin(angle * 7 + 2);
  return [OPENING.side * c * wobble, (s > 0 ? OPENING.top : OPENING.bottom) * s * wobble];
}

/**
 * The cabin's inner wall. `k` runs from outside the rim (0), around it, and
 * back past the pilot to the far end (1).
 */
export function cabinPoint(angle, k) {
  const [x, y] = rimAt(angle);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  // Strands of wood wind around the window like the grain around a knot.
  const strand = Math.abs(Math.sin(angle * 5.5 + k * 5));
  const swell = 0.05 * smooth(0, 0.25, k) * (strand - 0.5) * (0.5 + smooth(0.2, 0.6, k)) + 0.02 * Math.sin(angle * 4 + k * 9);
  let out;
  let z;
  if (k < 0.3) {
    const turn = mix(-1.9, Math.PI / 2, k / 0.3);
    const thick = RIM * (1 + 0.35 * Math.sin(angle * 2 + 1) + 0.5 * smooth(-0.3, -1, s));
    out = thick * (1 - Math.cos(turn)) + swell * 0.5;
    z = -1 + thick * Math.sin(turn);
    return { point: [EYE[0] + x + c * out, EYE[1] + y + s * out, EYE[2] + z], strand };
  }
  const w = (k - 0.3) / 0.7;
  const wide = 1.08 - 0.22 * smooth(0, -1, s);
  const start = Math.hypot(x, y) + RIM;
  const close = Math.sqrt(Math.max(0, 1 - Math.max(0, (w - 0.4) / 0.6) ** 2));
  const r = (mix(start, wide, smooth(0, 0.42, w)) - swell) * close;
  const [ox, oy] = [mix(x / Math.hypot(x, y), c, smooth(0, 0.42, w)), mix(y / Math.hypot(x, y), s, smooth(0, 0.42, w))];
  z = mix(-0.92, 1.6, w);
  return { point: [EYE[0] + ox * r, EYE[1] + oy * r, EYE[2] + z], strand };
}

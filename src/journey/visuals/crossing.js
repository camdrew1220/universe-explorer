// How the ship passes through the wall, in the wall's own measure. Pure.
//
// The ship covers billions of light-years here and slows down ten thousandfold, far too much for any
// cloud to keep its shape. So the cloud has a depth of its own: z runs back toward home, its far face, which
// opens on the galaxies beyond, is near 0, and a unit is about as far as one can see in the thick of it.

import { MOMENTS } from '../timeline.js';
import { curveThrough, smooth } from '../steer.js';

/** How thick the wall is: its near face, toward home, is this deep. */
export const THICK = 46;
/** Where the ship comes to rest, looking back at it. */
export const REST_DEPTH = -46;

const CLOSED = -8;
const { out, home, still } = MOMENTS;
const OUT = curveThrough([[52, 74], [55, 52], [out.wallFills, 36], [59.5, 21], [out.opens, 11], [64, 5], [66, -1], [68, -7.5], [70, -14.5], [72, -21], [76, -30], [out.facesHome, -40], [95, REST_DEPTH]]);
const HOME = curveThrough([[0, REST_DEPTH], [3, -42], [5, -31], [6.5, -17], [7.8, -1], [9, 16], [10.1, 35], [home.dark, 52], [12.5, 90]]);

/** The ship's depth in the wall. */
export function depthAt(phase, time) {
  if (phase === 'out') return OUT(Math.min(95, Math.max(52, time)));
  if (phase === 'home') return HOME(Math.min(12.5, Math.max(0, time)));
  return REST_DEPTH;
}

/** How wide the gap is through which home is seen, in the same units. Below 0 it is closed and the cloud is thickest there. */
export function gapAt(phase, time) {
  if (phase === 'out') return 15 * smooth(66, 74, time) - (15 - CLOSED) * smooth(out.reddens + 1.5, out.gone + 1.8, time);
  if (phase === 'still') return CLOSED + (15 - CLOSED) * smooth(still.homeReturns, still.homeIsBack, time);
  // On the way back it is a tunnel, with home at its end.
  return phase === 'home' ? 15 - 9 * smooth(0, 4.5, time) : 0;
}

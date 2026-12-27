// Whose light is what color: the burned-out stars, and the rings at the center.

import { BLOSSOMS } from '../../story.js';

/** Who the burned-out stars were, for a heartbeat. No two are alike: [color, seed, size, how it stands: turn, lean]. */
export const WERE = Object.freeze([['ring', 61, 7.5, 200, 14], ['storm', 62, 9.5, 150, -20], ['moon', 63, 5.6, 300, 6], ['husk', 64, 8.4, 20, 26], ['blue', 66, 6.4, 110, 18]]);
export const RING_COLORS = Object.freeze({ held: 'ring', turned: 'storm', small: 'sheltered', know: 'know', stayed: 'moon', slept: 'seeds', blue: 'blue', green: 'green' });

export const colorOf = ({ id, kind, who }) => BLOSSOMS[kind === 'dead' ? WERE[Number(id.split('-')[1]) - 1][0] : RING_COLORS[who]];

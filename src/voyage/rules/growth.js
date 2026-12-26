// What growth changes. Pure.

import { TUNING as T } from '../tuning.js';
import { PLACES } from './map.js';

export const capacityOf = ({ grown }) => T.light.capacity[grown.leaves];
/** How large the ship is, 1 when all three places are finished. */
export const sizeOf = ({ done }) => T.growth.size[PLACES.filter((place) => done[place]).length];
/** Leaves can grow anywhere. The others must first be given by their place. */
export const canStrengthen = ({ grown }, part) => grown[part] < T.growth.most && (part === 'leaves' || grown[part] > 0);
/** 1 with light to spare, falling to 0 as the last of it goes. */
export const vigorOf = (state) => Math.min(1, state.light / (capacityOf(state) * T.light.low));

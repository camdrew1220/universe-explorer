// Every place beyond the Milky Way. Companions come after the galaxy they belong to.

import { EDGE } from './edge.js';
import { GALAXIES } from './galaxies.js';
import { IMAGINED_GALAXIES } from './imagined.js';

export const UNIVERSE_PLACES = Object.freeze([...GALAXIES, ...IMAGINED_GALAXIES, ...EDGE]);

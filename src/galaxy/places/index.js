// Every place beyond the solar system. Companions and planets come after their star.

import { IMAGINED } from './imagined.js';
import { NEBULAE } from './nebulae.js';
import { STARS } from './stars.js';

export const PLACES = Object.freeze([...STARS, ...NEBULAE, ...IMAGINED]);

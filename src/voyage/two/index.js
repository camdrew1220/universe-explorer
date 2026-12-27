// Chapter 2, loaded only when it is played. VOYAGE.md has its story; `path.js` what comes next,
// `map.js` where everything is, `tales.js` what the ships remember, `view/` its pictures.

import { trackAt } from '../rules/echoes.js';
import { THINGS } from './map.js';
import { TALES } from './tales.js';

export { createGame, placeMine } from './game.js';
export { FACES, STARTS, THINGS } from './map.js';
export { COURSE } from './course.js';
export { TALES } from './tales.js';
export { MUSIC } from './music.js';
export { createChapterView } from './view/index.js';
/** For whoever plays a scene again: how my pale flowers shine in it, and where it is. */
export const glowAt = (id, seconds) => trackAt(TALES[id].pair, seconds);
export const placeOf = (id) => THINGS.find((thing) => thing.id === id).place;

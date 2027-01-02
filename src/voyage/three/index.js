// Chapter 3, the last one, loaded only when it is played. VOYAGE.md has its story; `path.js` what comes next, `map.js`
// where everything is, `tales.js` what the ships remember, `end.js` the time of the ending, `view/` its pictures.

export { createGame, placeMine, sizeIn } from './game.js';
export { FRIENDS, placeOf, STARTS, THINGS } from './map.js';
export { createPlayer } from './player.js';
export { wordsAt } from './seed.js';
export { TALES, tellsAt } from './tales.js';
export { createChapterView } from './view/index.js';
export { remembered } from './game.js';
export const FACES = Object.freeze({});
/** As in Chapter 2: nobody pours light in these scenes, and the two pale flowers do not answer. */
export const pouredAt = () => 0;
export const glowAt = () => 0;
export { MUSIC } from './music.js';

// What there is to do at the Center. Pure. The places of the eight others hum the lost ships' song, one note
// each, and light up as they do. Then I point at them and give light in the same order, from where I stand or flying
// from one to the next: first three, then five, then all eight. A slip only plays the phrase once more, and what I
// have finished stays lit. After the eighth note my own place lights up too, without a sound: the last note is
// missing (VOYAGE.md, “The song”).
//
// Somebody who flies around lighting whatever is nearest gets nowhere (tests/voyage/two-lazy.test.js).

import { distance, dot, length, normalize, sub } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { facing } from '../rules/math.js';
import { HUM } from '../story.js';
import { CENTER } from './map.js';

/** Who hums which note of the song. */
export const ORDER = Object.freeze(['held', 'turned', 'small', 'slept', 'know', 'blue', 'green', 'stayed'].map((who) => `center-${who}`));
/** How many notes each phrase has. */
export const PHRASES = Object.freeze([3, 5, 8]);
/** When each note begins, in seconds after the phrase does, and how long it is. */
export const NOTES = Object.freeze(HUM.reduce((list, [note, beats]) => {
  const before = list.at(-1);
  list.push(Object.freeze({ note, at: before ? before.at + before.seconds : 0, seconds: Math.max(T.song.least, beats * T.song.beat) }));
  return list;
}, []));

const awake = (state, id) => state.things[id].awake;
/** How many phrases are done. */
export const phraseOf = (state) => { const k = PHRASES.findIndex((many) => !ORDER.slice(0, many).every((id) => awake(state, id))); return k < 0 ? PHRASES.length : k; };
export const isSung = (state) => ORDER.every((id) => awake(state, id));

/** `part`: 'waits' for me to come and look, 'plays' the phrase, is 'mine' to repeat, 'slips' after a wrong one, 'rings' when a phrase is done. */
export const freshSong = () => ({
  part: 'waits', seconds: 0, // in this part
  sung: 0, // notes heard so far while it plays
  right: 0, // places I have lit in the right order in this phrase
  again: false, // it only repeats what I have heard: I may begin at any time
  idle: 0, // seconds since I did something
  lights: {}, // how brightly each place shines just now, 0 to 1, by id; `mine` is my own
  held: false, pours: 0, // Give is down, and seconds that the light of a press still flows
});

/** Is there a song to play here now? */
export const isSinging = (state) => state.done.stay && !state.done.center && !isSung(state) && !state.echo && !state.growing && distance(state.ship.position, CENTER.center) < T.song.from;
/** May I give light to the places now? */
export const isMyTurn = (state) => isSinging(state) && (state.song.part === 'mine' || (state.song.part === 'plays' && state.song.again));
/** The one that is right now, for the automatic player and the tests. */
export const nextNote = (state) => ORDER[state.song.right];

const turnTo = (song, part) => { song.part = part; song.seconds = 0; };

/** Once a step. */
export function singOn(state, dt, emit) {
  const { song, ship } = state;
  const S = T.song;
  song.pours = Math.max(0, song.pours - dt);
  for (const id of [...ORDER, 'mine']) song.lights[id] = Math.max(0, (song.lights[id] ?? 0) * Math.exp(-dt * S.fades));
  if (!isSinging(state)) { if (song.part !== 'waits') { turnTo(song, 'waits'); song.right = 0; song.again = false; } return; }
  song.seconds += dt;
  const many = PHRASES[phraseOf(state)];
  if (song.part === 'waits') {
    // It begins when I can see them all, or after a while anyhow.
    const to = sub(CENTER.center, ship.position);
    const sees = dot(normalize(to), facing(ship.yaw, ship.pitch)) > S.sees && length(to) > S.stands && length(to) < S.near;
    if (song.seconds > (sees ? S.after : S.waits)) { turnTo(song, 'plays'); song.sung = 0; }
  } else if (song.part === 'plays') {
    const next = NOTES[song.sung];
    if (song.sung < many && song.seconds >= next.at) { emit('sings', { id: ORDER[song.sung], i: song.sung }); song.lights[ORDER[song.sung]] = 1; song.sung += 1; }
    const over = NOTES[many - 1].at + NOTES[many - 1].seconds;
    if (many === ORDER.length && song.seconds > over && song.seconds - dt <= over) song.lights.mine = 1; // and no sound
    if (song.seconds > over + (many === ORDER.length ? S.silence : 0.2)) { turnTo(song, 'mine'); song.idle = 0; song.again = true; }
  } else if (song.part === 'mine') {
    song.idle += dt;
    if (song.idle > S.repeats) { turnTo(song, 'plays'); song.sung = 0; }
  } else if (song.part === 'slips') {
    if (song.seconds > S.slips) { turnTo(song, 'plays'); song.sung = 0; song.again = false; }
  } else if (song.seconds > S.rings) turnTo(song, 'waits');
}

/** The key goes down: did I turn to the right one? */
export function answer(state, giving, emit) {
  const { song, give } = state;
  const pressed = giving && !song.held;
  song.held = giving;
  const id = give.target;
  if (!pressed || !isMyTurn(state) || !ORDER.includes(id)) return;
  song.pours = T.song.pours;
  song.idle = 0;
  if (id !== ORDER[song.right]) {
    song.lights = {};
    song.right = 0;
    turnTo(song, 'slips');
    emit('slip', { id });
    return;
  }
  if (song.part === 'plays') { turnTo(song, 'mine'); song.lights = {}; }
  song.lights[id] = 1;
  emit('answers', { id, i: song.right });
  song.right += 1;
  const many = PHRASES[phraseOf(state)];
  if (song.right < many) return;
  for (const one of ORDER.slice(0, many)) { if (!awake(state, one)) Object.assign(state.things[one], { awake: true, given: T.things.ring.needs, since: 0 }); song.lights[one] = 1; }
  Object.assign(song, { right: 0, again: false });
  turnTo(song, 'rings');
  state.idle = 0;
  emit('phrase', { i: PHRASES.indexOf(many) });
  emit('save');
}

/** How brightly a place shines: what I have lit in this phrase stays bright, what is finished glows on. */
export const shineOf = (state, id) => Math.max(state.song.lights[id] ?? 0, ORDER.indexOf(id) < state.song.right ? T.song.held : 0, awake(state, id) ? T.song.stays : 0);

/** A save may hold places that no phrase ends with: those are heard again. */
export function settleSong(state) {
  const many = [0, ...PHRASES][phraseOf(state)];
  for (const id of ORDER.slice(many)) if (awake(state, id)) Object.assign(state.things[id], { awake: false, given: 0 });
}
/** Where all of them can be seen at once. */
export const STAND = Object.freeze({ x: CENTER.center.x, y: CENTER.center.y + 20, z: CENTER.center.z + T.song.stands + 400 });

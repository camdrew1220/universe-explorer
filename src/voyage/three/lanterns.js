// What there is to do in the Crossing. Pure. The dark drinks my light, except where a lantern shines. I give away my
// friends' seven flowers, one at a time, and choose where each will stand. A flower takes root only where the light of
// another still falls, and light stops at the dead shapes. I can take one back and give it again somewhere else, so
// there are no dead ends. The path is done when all seven stand and their light has come, from one to the next, as far
// as the last petal.

import { distance, sub } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { nearestOn, toward } from '../rules/math.js';
import { FRIENDS, LAST_LIGHT, LAST_PETAL, PETALS, SHAPES } from './map.js';

export const freshPath = () => ({
  lanterns: [], // { who, position, since }, in the order in which they were given
  pour: 0, // 0 to 1: how far the next one has left me, or the one beside me has come back
  takes: null, // whose flower I am taking back
  lit: 1, // how much light falls on me, eased
  thread: null, // { from: position, share }: what ties me to the nearest lantern whose light reaches me
  reached: 0, // how many petals the path has lit
  refused: null, // why no flower can take root here: 'dark', 'near', 'fast'
});

/** Does light get from one to the other, past the dead shapes? */
export const sees = (a, b) => SHAPES.every(({ center, radius }) => distance(nearestOn(a, b, center), center) > radius * 0.98);
export const reaches = (from, to) => distance(from, to) < T.lantern.reach && sees(from, to);

/** Everything that shines: the last light behind me, and the flowers that stand. */
export const lightsOf = (state) => [{ who: null, position: LAST_LIGHT }, ...state.path.lanterns];
/** The lights that are tied, one to the next, to the last light behind me. */
export function chainOf(state) {
  const all = lightsOf(state);
  const tied = new Set([0]);
  for (let grew = true; grew;) {
    grew = false;
    all.forEach((one, i) => { if (!tied.has(i) && [...tied].some((k) => reaches(all[k].position, one.position))) { tied.add(i); grew = true; } });
  }
  return all.filter((_, i) => tied.has(i));
}
/** Which light is before which in the chain, for the threads between them: pairs of positions. */
export function linksOf(state) {
  const all = chainOf(state);
  const done = [all[0]];
  const links = [];
  const rest = all.slice(1);
  while (rest.length) {
    let best = null;
    for (const to of rest) for (const from of done) if (reaches(from.position, to.position)) { const far = distance(from.position, to.position); if (!best || far < best.far) best = { from, to, far }; }
    links.push({ from: best.from, to: best.to });
    done.push(best.to);
    rest.splice(rest.indexOf(best.to), 1);
  }
  return links;
}
export const isLit = (state, position, lights = chainOf(state)) => lights.some((one) => reaches(one.position, position));
export const isPathDone = (state) => state.path.lanterns.length === FRIENDS.length && isLit(state, LAST_PETAL);
/** Whose flower comes next. Those I took back keep their place in the order. */
export const nextFriend = ({ path }) => FRIENDS.find((who) => !path.lanterns.some((one) => one.who === who)) ?? null;
/** The first petal that the path does not light yet, or null. */
export const darkPetal = (state) => { const lights = chainOf(state); const i = PETALS.findIndex((petal) => !isLit(state, petal, lights)); return i < 0 ? null : i; };

/** The lantern beside me whose flower I could take back. */
const besideMe = ({ path, ship }) => path.lanterns.filter(({ position }) => distance(position, ship.position) < T.lantern.beside).sort((a, b) => distance(a.position, ship.position) - distance(b.position, ship.position))[0] ?? null;
/** Could a flower take root where I am? null, or why not. */
export function refusal(state) {
  const p = state.ship.position;
  if (!isLit(state, p)) return 'dark';
  if (lightsOf(state).some(({ position }) => distance(position, p) < T.lantern.apart)) return 'near';
  return null;
}

/**
 * One step. @param gives I hold the key @returns is the key used here?
 */
export function tendPath(state, dt, gives, emit) {
  const { path, ship } = state;
  const L = T.lantern;
  const p = ship.position;
  const chain = chainOf(state);
  const lights = chain.filter(({ position }) => reaches(position, p)).sort((a, b) => distance(a.position, p) - distance(b.position, p));
  const any = lights[0] ?? lightsOf(state).find(({ position }) => reaches(position, p));
  path.lit += ((any ? 1 : 0) - path.lit) * toward(dt, any ? 3 : 1.3);
  if (lights[0]) path.thread = { from: lights[0].position, who: lights[0].who, share: Math.min(1, (path.thread?.share ?? 0) + dt * 2) };
  else if (path.thread) { const was = path.thread.share; path.thread.share -= dt * 2.5; if (was === 1 || path.thread.share <= 0) { if (was === 1) emit('threadBreaks'); if (path.thread.share <= 0) path.thread = null; } }
  for (const one of path.lanterns) one.since += dt;

  const beside = path.takes ? path.lanterns.find(({ who }) => who === path.takes) ?? null : besideMe(state);
  path.refused = null;
  if (!gives) { path.pour = Math.max(0, path.pour - dt * 2); if (path.pour === 0) path.takes = null; path.spent = false; return false; }
  if (path.spent) return true;
  const next = nextFriend(state);
  const taking = path.takes || (beside && !state.done.crossing);
  const why = taking ? null : next ? refusal(state) : 'none';
  if (why) { path.refused = why; path.pour = Math.max(0, path.pour - dt * 2); return false; }
  if (taking) path.takes = beside.who;
  if (path.pour === 0) emit(taking ? 'takesBack' : 'gifts', { who: taking ? beside.who : next, what: 'flower' });
  path.pour = Math.min(1, path.pour + dt / (taking ? L.takes : L.gives));
  ship.velocity = { x: ship.velocity.x * Math.exp(-dt * L.slows), y: ship.velocity.y * Math.exp(-dt * L.slows), z: ship.velocity.z * Math.exp(-dt * L.slows) };
  if (path.pour < 1) return true;
  path.pour = 0;
  path.spent = true;
  if (taking) {
    path.lanterns.splice(path.lanterns.indexOf(beside), 1);
    path.takes = null;
    emit('tookBack', { who: beside.who });
  } else {
    path.lanterns.push({ who: next, position: { ...p }, since: 0 });
    emit('lantern', { who: next, i: FRIENDS.indexOf(next) });
  }
  const dark = darkPetal(state);
  path.reached = dark ?? PETALS.length;
  emit('save');
  return true;
}
/** For a test: a path that somebody has finished. */
export const finishedPath = () => WELL.map(([x, y, z], i) => ({ who: FRIENDS[i], position: { x, y, z }, since: 1000 }));
const WELL = [[20, 90, -900], [930, 190, -1700], [1040, 0, -2700], [150, -270, -3400], [-850, -140, -4100], [-880, 260, -5150], [60, 400, -5900]];
/** How far off the nearest point of a dead shape is. */
export const clearOf = (p) => Math.min(...SHAPES.map(({ center, radius }) => Math.hypot(...Object.values(sub(p, center))) - radius));

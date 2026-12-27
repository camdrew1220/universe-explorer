// What there is to do in each place of Chapter 2 before its scene. Pure. Cameron's rule: no place is
// only “fly there, give light, watch”. Nothing here takes back what I have done, and nothing hurries me.
//
// Shore: a burned-out star that I give light flares, and carries me on through the dark (sail.js has its light).
// Nursery: seeds sleep in the shadow of the pillars. Awake they follow me, and settle around the pink star.
// Slow Place: rings of torn light with one opening each. Afterward only a swing gets me out again.
// The One Who Saved Its Light: dust hides it, its heartbeat leads to it, and its great roots wake first.
// Center: the places of the others light up before mine.

import { add, addScaled, cross, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, facing, mix, smooth, toward } from '../rules/math.js';
import { at, GATES, gateWay, HOMES, SLOW, STAY, THINGS } from './map.js';

const of = (kind) => THINGS.filter((thing) => thing.kind === kind).map(({ id }) => id);
export const SEEDS = Object.freeze(of('seedling'));
export const ROOTS = Object.freeze(of('root'));
export const RINGS = Object.freeze(of('ring'));

export const freshPlay = () => ({
  calm: 0, // 0 to 1: no light carries me, and the dark is thick
  flock: [], // the seeds that are awake, in the order in which I found them: { id, home: seconds or null, position }
  homing: 0, // seconds since the last one left me for the star
  gates: 0, // how many rings of torn light are behind me
  torn: -9, // when a ring last threw me back
  murk: 0, // 0 to 1: dust around me
  heart: { wait: 1, since: 9, near: 0 }, // the old ship's: seconds until and since a beat, and how near it is
});
/** What of it is saved. */
export const PLAYED = Object.freeze(['flock', 'gates']);

const awake = (state, id) => state.things[id].awake;
const count = (state, ids) => ids.filter((id) => awake(state, id)).length;
/** Can its scene begin? */
export const isPrepared = (state, id) => ({
  'nursery-star': () => state.flock.filter(({ home }) => home !== null).length === SEEDS.length,
  'slow-ship': () => state.gates >= GATES.length,
  'stay-ship': () => ROOTS.every((root) => awake(state, root)),
  'center-heart': () => RINGS.every((ring) => awake(state, ring)),
})[id]?.() ?? true;

/** How far I am with what there is to do here, `{ done, of }`, or null. */
export function tallyOf(state) {
  const { inPlace, done } = state;
  if (state.echo || state.phase !== 'fly' || done[inPlace]) return null;
  if (inPlace === 'nursery') return { done: state.flock.length, of: SEEDS.length };
  if (inPlace === 'slow') return { done: state.gates, of: GATES.length };
  if (inPlace === 'stay' && ['nursery', 'twins', 'slow'].every((place) => done[place])) return { done: count(state, ROOTS), of: ROOTS.length };
  if (inPlace === 'center' && done.stay) return { done: count(state, RINGS), of: RINGS.length };
  return null;
}

/** Whatever was finished before this was here, or was started from later on, counts as played. */
export function catchUp(state) {
  const wake = (id) => Object.assign(state.things[id], { awake: true, given: 1, since: 1000 });
  if (state.done.nursery) { SEEDS.forEach(wake); state.flock = SEEDS.map((id, i) => ({ id, home: 99, position: { ...HOMES[i] } })); }
  if (state.done.slow) state.gates = GATES.length;
  if (state.done.stay) ROOTS.forEach(wake);
  if (state.done.center) RINGS.forEach(wake);
  // Those that followed me still do. None can be awake and lost.
  for (const id of SEEDS) if (awake(state, id) && !state.flock.some((one) => one.id === id)) state.flock.push({ id, home: null, position: { ...state.ship.position }, offset: vec() });
  state.flock.forEach((one, i) => { one.offset = vec(); one.position = { ...(one.home === null ? state.ship.position : HOMES[i]) }; });
}

/** The dark of the shore, until its arch is lit. */
export function feelCalm(state, dt) {
  const { ship, sail } = state;
  const out = state.inPlace === 'shore' && !awake(state, 'shore-shelter') ? 1 - smooth(T.calm.to, T.calm.from, ship.position.z) : 0;
  const near = 1 - smooth(250, 420, distance(ship.position, at('shore-shelter'))); // its arch is a haven
  state.calm += (out * (1 - near) * (1 - smooth(0.06, 0.3, sail.light)) - state.calm) * toward(dt, 0.9);
}

/** As a star flares, its first gust throws me away from it. @returns an acceleration */
export function gust(state) {
  const { after, gust: [strong, seconds, reach] } = T.flare;
  let push = vec();
  for (const { id, kind, position } of THINGS) {
    const { awake: burns, since } = state.things[id];
    if (kind !== 'dead' || !burns || since < after || since > after + seconds) continue;
    const away = sub(state.ship.position, position);
    const far = Math.max(1, length(away));
    push = addScaled(push, away, (strong * (1 - smooth(reach * 0.35, reach, far))) / far);
  }
  return push;
}

/** Burned-out stars go dark again, and can be given light once more. */
export function burnOut(state) {
  const { after, rises, holds, fades } = T.flare;
  for (const { id, kind } of THINGS) {
    const now = state.things[id];
    if (kind === 'dead' && now.awake && now.since > after + rises + holds + fades + 0.5) Object.assign(now, { awake: false, given: 0, since: 0 });
  }
}

/** The seeds fly with me. Near the pink star they go to it. */
export function follow(state, dt, size, emit) {
  const { ship, flock } = state;
  const F = T.flock;
  const star = at('nursery-star');
  state.homing += dt;
  const next = flock.find(({ home }) => home === null);
  if (next && state.homing > F.each && !state.echo && distance(ship.position, star) < F.home) { state.homing = 0; next.home = 0; emit('home', { id: next.id, i: flock.indexOf(next) }); }
  // Around my nose, where I can see them, going slowly round. They swing out a little when I turn.
  const ahead = facing(ship.yaw, ship.pitch);
  const right = normalize(cross(ahead, vec(0, 1, 0)));
  const above = cross(right, ahead);
  const wide = F.apart * (0.55 + 0.45 * size);
  flock.forEach((one, i) => {
    if (one.home !== null) {
      one.home += dt;
      one.position = addScaled(one.position, sub(HOMES[i], one.position), toward(dt, 3 * smooth(0, F.settles, one.home)));
      return;
    }
    const a = (i / SEEDS.length) * Math.PI * 2 + state.time * 0.35;
    const slot = addScaled(addScaled(scale(ahead, wide * (0.9 + 0.35 * Math.sin(i * 2.4))), right, Math.cos(a) * wide), above, (0.25 + Math.sin(a)) * wide * 0.72);
    one.offset ??= sub(one.position, ship.position);
    one.offset = addScaled(one.offset, sub(slot, one.offset), toward(dt, F.quick));
    one.position = add(ship.position, one.offset);
  });
}

/** The rings of torn light: through an opening, or back. And later the hold of the black hole. */
export function crossRings(state, size, emit) {
  const { ship } = state;
  const away = sub(ship.position, SLOW.center);
  const far = length(away);
  const out = scale(away, 1 / Math.max(1, far));
  if (!state.done.slow && state.gates < GATES.length) {
    const { radius, wide } = GATES[state.gates];
    const least = radius + 2.4 * size;
    if (far > least + 60) return;
    const open = Math.acos(clamp(dot(out, gateWay(state.gates, state.time)), -1, 1)) < wide;
    if (open) {
      if (far < radius - 12) { state.gates += 1; emit('gate', { i: state.gates }); emit('save'); }
      return;
    }
    if (far > least) return;
    ship.position = addScaled(SLOW.center, out, least);
    const down = -dot(ship.velocity, out);
    if (down <= 0) return;
    ship.velocity = addScaled(scale(addScaled(ship.velocity, out, down), T.gates.keeps), out, T.gates.back);
    if (state.time - state.torn > 0.7) emit('torn', { force: clamp(down / 80) });
    state.torn = state.time;
    return;
  }
  if (!holdsMe(state)) return;
  const rises = dot(ship.velocity, out);
  const most = mix(T.gates.free[0], T.gates.free[1], smooth(0.3, 0.75, state.swing.charge));
  if (rises > most) ship.velocity = addScaled(ship.velocity, out, most - rises);
}
/** After the scene, deep down: only a swing sets me free. */
export const holdsMe = (state) => state.done.slow && !state.sawGone && !state.echo && distance(state.ship.position, SLOW.center) < T.gates.holds;

/** Where to fly at the black hole: to an opening and through it, or around until I am flung out. */
export function wayIn(state) {
  const { ship, gates } = state;
  const { radius, wide } = GATES[gates];
  const out = normalize(sub(ship.position, SLOW.center));
  const way = gateWay(gates, state.time);
  const inLine = Math.acos(clamp(dot(out, way), -1, 1)) < wide * 0.6;
  return { id: 'slow-gate', kind: 'gate', position: addScaled(SLOW.center, inLine ? way : gateWay(gates, state.time + 1.5), inLine ? radius - 90 : radius + 75) };
}
export function wayOut(state) {
  const away = sub(state.ship.position, SLOW.center);
  const far = length(away);
  const { x, y, z } = scale(away, 1 / Math.max(1, far));
  const { velocity } = state.ship;
  const sense = away.z * velocity.x - away.x * velocity.z > 0 ? 1 : -1; // on around the same way
  const turn = 0.55 * sense;
  const free = state.swing.charge > 0.6;
  const reach = free ? T.gates.holds + 220 : Math.max(330, Math.min(far + 10, 430));
  return { id: 'slow-out', kind: 'gate', position: addScaled(SLOW.center, normalize(vec(x * Math.cos(turn) + z * Math.sin(turn), y * 0.6, z * Math.cos(turn) - x * Math.sin(turn))), reach) };
}

/** The dust, and the heartbeat in it. */
export function feelMurk(state, dt, emit) {
  const M = T.murk;
  const far = distance(state.ship.position, STAY.center);
  const lit = count(state, ROOTS);
  const thick = state.inPlace === 'stay' && !state.done.stay ? (1 - smooth(M.to, M.from, far)) * (1 - M.each * lit) : 0;
  state.murk += (thick - state.murk) * toward(dt, 1.4);
  const { heart } = state;
  heart.near = state.murk > 0.02 ? 1 - smooth(120, 950, far) : 0;
  heart.since += dt;
  heart.wait -= dt;
  if (heart.wait <= 0 && state.murk > 0.1 && !state.echo) {
    heart.wait = mix(M.beats[0], M.beats[1], Math.max(heart.near, lit / ROOTS.length));
    heart.since = 0;
    emit('heartbeat', { near: heart.near });
  }
}
/** What stands before the great ship: the nearest sleeping root. */
export const nearestOf = (state, ids) => ids.filter((id) => !awake(state, id)).sort((a, b) => distance(at(a), state.ship.position) - distance(at(b), state.ship.position))[0] ?? null;

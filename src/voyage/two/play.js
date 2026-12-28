// What there is to do in each place of Chapter 2 before its scene. Pure. Cameron's rule: no place is
// only “fly there, give light, watch”. Nothing here takes back what I have done, and nothing hurries me.
//
// Shore: burned-out stars that I give light send out beams that swing through the dark, and I ride them (beams.js).
// Nursery: seeds sleep in the shadow of the pillars. A seed that wakes plays tag: once caught it follows me for good.
// Edge of Time: rings of torn light with one opening each. Afterward it holds me, and only once around it gets me out again.
// The One Who Saved Its Light: dust hides it, its heartbeat leads to it, and I wake its great roots in time with that.
// Center: the places of the others hum the song, and I give light to them in the same order (song.js).
//
// A lazy player who only holds W, presses Shift and flies straight must get through none of this
// (tests/voyage/lazy.js).

import { add, addScaled, cross, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, facing, mix, smooth, toward } from '../rules/math.js';
import { CHAIN, freshRide, partnerOf } from './beams.js';
import { freshSong, isSung, settleSong } from './song.js';
import { at, GATES, gateWay, HOMES, RUNS, SLOW, STAY, THINGS } from './map.js';

const of = (kind) => THINGS.filter((thing) => thing.kind === kind).map(({ id }) => id);
export const SEEDS = Object.freeze(of('seedling'));
export const ROOTS = Object.freeze(of('root'));
export const RINGS = Object.freeze(of('ring'));

/** `gone`: how much of the way around I have flown, 0 to 1. `axis`: around which axis. `from`: how high I could rise at first. `far`: how high I am. `free`: it has let me go. */
export const freshClimb = () => ({ gone: 0, axis: vec(), from: 0, far: 0, free: false });
export const freshPlay = () => ({
  calm: 0, // 0 to 1: I am out of the light, and the dark holds me
  ride: freshRide(), // the beam I am in: beams.js
  flock: [], // the seeds that are awake, in the order in which I found them: { id, home: seconds or null, position }, and `run` while it plays and is not caught yet: { u, seconds }
  homing: 0, // seconds since the last one left me for the star
  song: freshSong(), // at the center: song.js
  gates: 0, // how many rings of torn light are behind me
  torn: -9, // when a ring last threw me back
  climb: freshClimb(), // my way out of the black hole
  murk: 0, // 0 to 1: dust around me
  heart: { wait: 1, since: 9, near: 0, pours: 0, held: false }, // the old ship's: seconds until and since a beat, how near it is, and seconds that a root still drinks from a press in time
});
/** What of it is saved. */
export const PLAYED = Object.freeze(['flock', 'gates']);

const awake = (state, id) => state.things[id].awake;
/** The seeds that follow me, or have. */
export const caughtOf = ({ flock }) => flock.filter(({ run }) => !run).length;
const count = (state, ids) => ids.filter((id) => awake(state, id)).length;
/** Can its scene begin? */
export const isPrepared = (state, id) => ({
  'nursery-star': () => caughtOf(state) === SEEDS.length && state.flock.every(({ home }) => home !== null),
  'slow-ship': () => state.gates >= GATES.length,
  'stay-ship': () => ROOTS.every((root) => awake(state, root)),
  'center-heart': () => isSung(state),
})[id]?.() ?? true;

/** How far I am with what there is to do here, `{ done, of }`, or null. */
export function tallyOf(state) {
  const { inPlace, done } = state;
  if (holdsMe(state) && !state.climb.free) return { done: Math.floor(state.climb.gone * 4), of: 4 }; // the quarters of the way around
  if (state.echo || state.phase !== 'fly' || done[inPlace]) return null;
  if (inPlace === 'shore' && !awake(state, 'shore-shelter') && awake(state, CHAIN[0])) return { done: count(state, CHAIN), of: CHAIN.length };
  if (inPlace === 'nursery') return { done: caughtOf(state), of: SEEDS.length };
  if (inPlace === 'slow') return { done: state.gates, of: GATES.length };
  if (inPlace === 'stay' && ['nursery', 'twins', 'slow'].every((place) => done[place])) return { done: count(state, ROOTS), of: ROOTS.length };
  if (inPlace === 'center' && done.stay) return { done: Math.max(count(state, RINGS), state.song.right), of: RINGS.length };
  return null;
}

/** Whatever was finished before this was here, or was started from later on, counts as played. */
export function catchUp(state) {
  const wake = (id) => Object.assign(state.things[id], { awake: true, given: 1, since: 1000 });
  if (state.done.nursery) { SEEDS.forEach(wake); state.flock = SEEDS.map((id, i) => ({ id, home: 99, position: { ...HOMES[i] } })); }
  if (state.done.slow) state.gates = GATES.length;
  if (state.done.stay) ROOTS.forEach(wake);
  if (state.done.center) RINGS.forEach(wake); else settleSong(state);
  // What lights up beside another does so a moment later. Left in that moment, it would never.
  for (const { id } of THINGS) if (awake(state, id) && partnerOf(id)) wake(partnerOf(id));
  // Those that followed me still do. None can be awake and lost.
  for (const id of SEEDS) if (awake(state, id) && !state.flock.some((one) => one.id === id)) state.flock.push({ id, home: null, position: { ...state.ship.position }, offset: vec() });
  state.flock.forEach((one, i) => { delete one.run; one.offset = vec(); one.position = { ...(one.home === null ? state.ship.position : HOMES[i]) }; });
}

/** The seeds fly with me. Near the pink star they go to it. */
export function follow(state, dt, size, emit) {
  const { ship, flock } = state;
  const F = T.flock;
  const star = at('nursery-star');
  state.homing += dt;
  const next = flock.find(({ home, run }) => home === null && !run);
  if (next && state.homing > F.each && !state.echo && distance(ship.position, star) < F.home) { state.homing = 0; next.home = 0; emit('home', { id: next.id, i: flock.indexOf(next) }); }
  // Around my nose, where I can see them, going slowly round. They swing out a little when I turn.
  const ahead = facing(ship.yaw, ship.pitch);
  const right = normalize(cross(ahead, vec(0, 1, 0)));
  const above = cross(right, ahead);
  const wide = F.apart * (0.55 + 0.45 * size);
  flock.forEach((one, i) => {
    if (one.run) { play(state, one, dt, size, emit); return; }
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

/** Where a seed runs: a figure of eight around two pillars. `u` from 0 to 1 is once around it all. */
export function runAt(id, u) {
  const { points } = RUNS[id];
  const n = points.length;
  const t = ((u % 1) + 1) % 1 * n;
  const i = Math.floor(t);
  const f = t - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[(i + k + n) % n]);
  const bend = (axis) => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * f + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * f * f + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * f ** 3);
  return vec(bend('x'), bend('y'), bend('z'));
}
/** It leaps off, and runs while I am near. It waits for me when I fall behind, it tires, and it never gets lost. */
function play(state, one, dt, size, emit) {
  const { ship } = state;
  const G = T.tag;
  const { run } = one;
  const far = distance(one.position, ship.position);
  const near = 1 - smooth(G.waits[0], G.waits[1], far);
  run.seconds += dt * near;
  const speed = T.flight.topSpeed[state.grown.roots] * size ** T.grownSize.faster * G.speed * (1 - G.tires * smooth(G.after[0], G.after[1], run.seconds)) * near;
  run.u += (speed * dt) / RUNS[one.id].long;
  one.position = addScaled(one.position, sub(runAt(one.id, run.u), one.position), toward(dt, G.quick));
  if (state.time - run.from < G.free || distance(one.position, ship.position) > G.reach + 2.4 * size) return;
  delete one.run;
  one.offset = sub(one.position, ship.position);
  state.idle = 0;
  emit('follows', { i: caughtOf(state) - 1 });
}
/** A seed wakes, and begins to run from the point of its way that is nearest to it. */
export function leap(state, id) {
  const { points } = RUNS[id];
  const steps = Array.from({ length: points.length * 4 }, (_, i) => i / (points.length * 4));
  const u = steps.reduce((best, now) => (distance(runAt(id, now), at(id)) < distance(runAt(id, best), at(id)) ? now : best));
  state.flock.push({ id, home: null, position: { ...at(id) }, run: { u: u + 0.02, seconds: 0, from: state.time } });
}

/** Does a root take light now? Only for a moment, after a press in time with the heart. In light a second. */
export function drinks(state, entry) {
  return state.heart.pours > 0 ? T.things[entry.kind].needs / T.beat.each / T.beat.pours : 0;
}
/** The key goes down beside a root: is it in time? */
export function keepTime(state, dt, giving, emit) {
  const { heart, give } = state;
  const pressed = giving && !heart.held;
  heart.held = giving;
  heart.pours = Math.max(0, heart.pours - dt);
  if (!pressed || !give.target || !ROOTS.includes(give.target) || awake(state, give.target)) return;
  const off = Math.min(heart.since, heart.wait);
  if (off < T.beat.close && state.ship.speed < T.beat.still) { heart.pours = T.beat.pours + 1e-3; emit('inTime', { i: Math.round((state.things[give.target].given / T.things.root.needs) * T.beat.each) }); }
  else emit('offBeat', {});
}

/** The rings of torn light: through an opening, or back. And later the hold of the black hole. */
export function crossRings(state, dt, size, emit) {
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
    // Close above it the torn light sweeps me along as fast as it turns: whoever only presses against it stays as far from the opening as before.
    const swept = ((Math.PI * 2 * dt) / GATES[state.gates].seconds) * (1 - smooth(least + 15, least + 60, far));
    ship.position = add(SLOW.center, vec(away.x * Math.cos(swept) - away.z * Math.sin(swept), away.y, away.x * Math.sin(swept) + away.z * Math.cos(swept)));
    if (far > least) return;
    ship.position = addScaled(SLOW.center, normalize(sub(ship.position, SLOW.center)), least);
    const down = -dot(ship.velocity, out);
    if (down <= 0) return;
    ship.velocity = addScaled(scale(addScaled(ship.velocity, out, down), T.gates.keeps), out, T.gates.back);
    if (state.time - state.torn > 0.7) emit('torn', { force: clamp(down / 80) });
    state.torn = state.time;
    return;
  }
  if (!holdsMe(state)) return;
  goAround(state, dt, emit);
  // It never pulls me back down: it only lets me rise no higher than I have earned.
  const { climb } = state;
  const C = T.climb;
  climb.from ||= clamp(far + 20, C.low, C.most);
  const lid = mix(climb.from, C.holds - 30, climb.gone);
  const most = climb.free ? C.rises : clamp((lid - far) * C.soft, 0, C.rises);
  const rises = dot(ship.velocity, out);
  if (rises > most) ship.velocity = addScaled(ship.velocity, out, most - rises);
  if (climb.free) return;
  const top = Math.max(lid, Math.min(far, climb.far));
  if (far > top) ship.position = addScaled(SLOW.center, out, top); // my own push has carried me a little farther
  climb.far = Math.min(far, top);
}
/** After the scene, deep down: only flying around it sets me free. */
export const holdsMe = (state) => state.done.slow && !state.sawGone && !state.echo && distance(state.ship.position, SLOW.center) < T.climb.holds;

/** Either way around the black hole counts, but not weaving to and fro: that unwinds what I have. */
function goAround(state, dt, emit) {
  const { ship, climb } = state;
  const C = T.climb;
  if (climb.free) return;
  const away = sub(ship.position, SLOW.center);
  const turning = scale(cross(away, ship.velocity), dt / dot(away, away));
  const step = length(turning) / C.around;
  if (step < 1e-8) return;
  const same = length(climb.axis) === 0 || dot(climb.axis, turning) >= 0;
  climb.gone = clamp(climb.gone + (same ? step : -step * C.unwinds));
  climb.axis = climb.gone === 0 ? vec() : same ? normalize(addScaled(climb.axis, normalize(turning), length(climb.axis) ? toward(dt, 1.5) : 1)) : climb.axis;
  if (climb.gone < 1) return;
  climb.free = true;
  const out = normalize(away);
  ship.velocity = addScaled(addScaled(ship.velocity, normalize(ship.velocity), C.flings), out, C.flings * 0.6);
  state.swing.charge = 1;
  emit('swing', { around: 'slow', out: true });
}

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
  const reach = state.climb.free ? T.climb.holds + 220 : Math.max(T.climb.low - 60, far);
  return { id: 'slow-out', kind: 'gate', position: addScaled(SLOW.center, normalize(vec(x * Math.cos(turn) + z * Math.sin(turn), y * 0.6, z * Math.cos(turn) - x * Math.sin(turn))), reach) };
}

/** The dust, and the heartbeat in it. */
export function feelMurk(state, dt, emit) {
  const M = T.murk;
  const far = distance(state.ship.position, STAY.center);
  const lit = count(state, ROOTS);
  const beside = nearestOf(state, ROOTS);
  const steady = beside && distance(at(beside), state.ship.position) < T.things.root.range * 1.3; // beside a root it keeps one pace, so that I can follow it
  const thick = state.inPlace === 'stay' && !state.done.stay ? (1 - smooth(M.to, M.from, far)) * (1 - M.each * lit) : 0;
  state.murk += (thick - state.murk) * toward(dt, 1.4);
  const { heart } = state;
  heart.near = state.murk > 0.02 ? 1 - smooth(120, 950, far) : 0;
  heart.since += dt;
  heart.wait -= dt;
  if (heart.wait <= 0 && state.murk > 0.1 && !state.echo) {
    heart.wait = steady ? T.beat.every : mix(M.beats[0], M.beats[1], Math.max(heart.near, lit / ROOTS.length));
    heart.since = 0;
    emit('heartbeat', { near: heart.near });
  }
}
/** What stands before the great ship: the nearest sleeping root. */
/** The next ring at the center. */
export const nearestOf = (state, ids) => ids.filter((id) => !awake(state, id)).sort((a, b) => distance(at(a), state.ship.position) - distance(at(b), state.ship.position))[0] ?? null;

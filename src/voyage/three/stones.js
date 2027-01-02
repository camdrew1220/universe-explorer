// What there is to do at the First Husk. Pure. Stones of ice fall toward the small frozen world, one after another,
// from different sides. Each glows for a while before it comes, and its light shows its way. I place myself in that way
// and open my shield, with the key that gives. A stone that I catch bursts into soft light and shows more of the world.
// One that I miss burns up as a shooting star, and another comes. Nothing hurries me. At the end my shield stays there.

import { addScaled, distance, dot, length, sub } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { toward } from '../rules/math.js';
import { FIRST_HUSK, STONES } from './map.js';

export const freshStones = () => ({
  caught: [], // which of STONES have burst, in order
  now: null, // { i, part: 'glows' | 'falls', seconds, far, tries }: the one that comes, and how far it is from the world
  rest: 3, // seconds until the next
  shield: 0, // 0 to 1: how far mine is open
  veil: 0, // 0 to 1: how much of it I have given to the world
  burst: null, // { i, seconds, position }
  missed: 0, trail: null, // { i, seconds }: one that burned up
});
const C = FIRST_HUSK.center;
export const caughtAll = ({ stones }) => stones.caught.length >= STONES.length;
/** Where a stone is, or would be, `far` meters from the middle of the world. */
export const wayOf = (i, far) => addScaled(C, STONES[i], far);
/** Where I should wait for it. */
export const waitFor = (i) => wayOf(i, T.stones.waits);
/** How far I am from the way of the stone that comes. */
export function besideWay(state) {
  const { now } = state.stones;
  if (!now) return Infinity;
  const away = sub(state.ship.position, C);
  const along = dot(away, STONES[now.i]);
  return along < FIRST_HUSK.radius ? Infinity : length(addScaled(away, STONES[now.i], -along));
}

/** One step. @returns is the key used here? */
export function tendStones(state, dt, gives, emit) {
  const { stones, ship } = state;
  const S = T.stones;
  const near = distance(ship.position, C) < S.near;
  if (stones.burst) { stones.burst.seconds += dt; if (stones.burst.seconds > 6) stones.burst = null; }
  if (stones.trail) { stones.trail.seconds += dt; if (stones.trail.seconds > 5) stones.trail = null; }
  const giving = caughtAll(state);
  const open = gives && near && !stones.spent && !(giving && stones.veil >= 1);
  if (!gives) stones.spent = false;
  if (open && stones.shield === 0) emit('shieldOpens');
  stones.shield += ((open ? 1 : 0) - stones.shield) * toward(dt, open ? S.opens : 1.6);
  if (stones.shield < 0.005 && !open) stones.shield = 0;
  if (open) { const k = Math.exp(-dt * S.slows); ship.velocity = { x: ship.velocity.x * k, y: ship.velocity.y * k, z: ship.velocity.z * k }; }

  if (giving) { // now the shield itself
    if (stones.burst && stones.burst.seconds < 3) return open; // first I see what the last one showed
    if (open) {
      if (stones.veil === 0) emit('gifts', { who: 'world', what: 'shield' });
      stones.veil = Math.min(1, stones.veil + dt / S.gives);
      if (stones.veil === 1) { stones.spent = true; emit('veil'); }
    } else if (stones.veil < 1) stones.veil = Math.max(0, stones.veil - dt * 0.5);
    return open;
  }
  if (!stones.now) {
    stones.rest -= dt;
    if (stones.rest <= 0 && near) {
      const i = STONES.findIndex((_, k) => !stones.caught.includes(k));
      stones.now = { i, part: 'glows', seconds: 0, far: S.from };
      emit('stone', { i });
    }
    return open;
  }
  const { now } = stones;
  now.seconds += dt;
  if (now.part === 'glows') { if (now.seconds > S.glows && near) Object.assign(now, { part: 'falls', seconds: 0 }); return open; }
  const before = now.far;
  now.far -= S.speed * dt;
  const mine = dot(sub(ship.position, C), STONES[now.i]);
  // It meets my shield: I stand in its way, and it is open.
  if (stones.shield > 0.5 && besideWay(state) < S.catches && before >= mine - S.deep && now.far <= mine + S.deep) {
    stones.caught.push(now.i);
    stones.burst = { i: now.i, seconds: 0, position: wayOf(now.i, mine + 30) };
    state.light += S.fills;
    stones.now = null;
    stones.rest = S.between;
    emit('caught', { i: stones.caught.length - 1 });
    emit('save');
  } else if (now.far < FIRST_HUSK.radius + 60) {
    stones.trail = { i: now.i, seconds: 0 };
    stones.now = null;
    stones.rest = S.between * 0.7;
    stones.missed += 1;
    emit('missed');
  }
  return open;
}

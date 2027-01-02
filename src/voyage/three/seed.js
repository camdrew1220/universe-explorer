// After the end, a beginning. Pure. In the ring around my star a new seed wakes, in a pod, in its weak orange light. It
// can only turn and fly. It breaks free, hums the first note of the song, and flies toward an arch with a faint gleam in it.

import { add, distance, normalize, scale, sub } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { pitchOf, smooth, yawOf } from '../rules/math.js';
import { HUM } from '../story.js';
import { HOLLOW_TURN, onRing } from './map.js';

const L = T.last;
const TURN = HOLLOW_TURN - 0.62;
const middle = onRing(TURN);
const inward = normalize(sub(onRing(TURN, 100), middle));
const along = normalize(sub(onRing(TURN + 0.01), middle));
/** The way leads across the ring, past the star that woke it, and out between the others on the far side: so it is seen where I am, and that the star is not me any more. */
const ASIDE = 0.56;
const way = normalize(add(scale(inward, Math.cos(ASIDE)), scale(along, Math.sin(ASIDE))));
export const ARCH = Object.freeze({ position: Object.freeze(add(middle, scale(way, 1760))), yaw: yawOf(way) });
export const POD = Object.freeze({ position: Object.freeze(middle), yaw: yawOf(way), pitch: pitchOf(way), way: Object.freeze(way) });

export const freshSeed = () => ({ part: 'asleep', seconds: 0, crack: 0, free: 0, flown: 0, over: false }); // `free`: seconds since it broke out, `flown`: meters

/** One step. @returns how fast it may fly, times the usual */
export function growSeed(state, dt, input, emit) {
  const { seed, ship } = state;
  seed.seconds += dt;
  if (seed.part === 'asleep') {
    if (seed.seconds < L.stirs) return 1;
    seed.ready = true;
    seed.crack = Math.min(1, Math.max(0, seed.crack + (input.thrust ? dt / L.breaks : -dt * 0.3)));
    if (seed.crack === 1) { seed.part = 'free'; ship.velocity = scale(POD.way, 30); emit('born'); emit('hum', { note: HUM[0][0] }); }
    return 1;
  }
  seed.free += dt;
  seed.flown += ship.speed * dt;
  const near = distance(ship.position, ARCH.position) < L.arrives;
  if (!seed.over && seed.free > L.credits[1] - 1 && (near || seed.free > L.over)) { seed.over = true; seed.overAt = seed.free; }
  return 1.5;
}
const shows = ([from, until], t) => smooth(from, from + 2.2, t) * (1 - smooth(until - 2, until, t));
/** What is on the screen: the title, then a very short credit, each 0 to 1. */
export const wordsAt = ({ seed }) => (seed && seed.part === 'free' ? { title: shows(L.title, seed.free), credits: shows(L.credits, seed.free) } : { title: 0, credits: 0 });

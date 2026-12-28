// The beams of light to ride over the Dead Shore. Pure. A star that I give light sends one wide beam through
// the dark, and the beam swings. Inside it my leaves fill, and I fly fast. Whoever falls out glides on, and the
// beam waits. Flying back into it is always easy; flying past it, on into the dark, soon gets nobody anywhere.
// Only somebody who stays lost out there is carried back, gently. So I must turn with the beam to get across.

import { add, addScaled, cross, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, facing, mix, smooth, toward } from '../rules/math.js';
import { at, CENTERS, OPEN, REACH, RIDES } from './map.js';

const UP = vec(0, 1, 0);
/** The stars, one after the other. */
export const CHAIN = Object.freeze(RIDES.map(({ from }) => from));
/** The beams as the map has them, made ready: where each starts, which way it goes on average, and across that. */
export const BEAMS = Object.freeze(RIDES.flatMap(({ from, to, beams, partner }, step) => beams.map((beam) => {
  const start = beam.start ?? at(from);
  const way = sub(beam.end ?? at(to), start);
  const ahead = normalize(way);
  const flat = normalize(cross(ahead, UP));
  const up = cross(flat, ahead);
  // It swings mostly to the side, and by `lean` also up and down.
  const side = addScaled(scale(flat, Math.cos(beam.lean ?? 0)), up, Math.sin(beam.lean ?? 0));
  return { bow: 0, turn: 1, ...beam, lit: beam.start ? partner : from, from, to, step, start, ahead, side, long: length(way) };
})).map((beam, id) => Object.freeze({ ...beam, id })));
/** What lights up by itself together with something else. */
export const partnerOf = (id) => RIDES.find(({ from }) => from === id)?.partner ?? null;

/** Which way a beam points, `seconds` after its star woke, and how that turns to the side. `calmed`: 1 when it points at its goal and waits. */
export function wayOf(beam, seconds, calmed = 0) {
  const a = (1 - calmed) * beam.turn * beam.swing * Math.cos((Math.max(0, seconds - T.ride.opens) / beam.seconds) * Math.PI * 2);
  return { way: addScaled(scale(beam.ahead, Math.cos(a)), beam.side, Math.sin(a)), across: addScaled(scale(beam.side, Math.cos(a)), beam.ahead, -Math.sin(a)) };
}
/** The middle of a beam `far` from its star. */
export function pointOf(beam, far, seconds, calmed = 0) {
  const { way, across } = wayOf(beam, seconds, calmed);
  return addScaled(addScaled(beam.start, way, far), across, beam.bow * Math.sin((Math.PI * clamp(far, 0, beam.long)) / beam.long));
}
/** Half its width. It opens a little on its way. */
export const wideAt = (beam, far) => beam.wide * (0.72 + 0.28 * clamp(far / beam.long));

/** Seconds on the clock of a beam's swing: like those since its star woke, but it stands still while the beam waits for me. */
export const swungOf = (state, beam) => state.things[beam.lit].since - (state.ride.waited[beam.id] ?? 0);

/** How strong a beam is now, 0 to 1: it opens when its star flares, and fades when the next one is lit. */
export function powerOf(state, beam) {
  const { awake, since } = state.things[beam.lit];
  if (!awake || since < T.ride.opens) return 0;
  const next = state.things[beam.to];
  return smooth(T.ride.opens, T.ride.opens + 0.8, since) * (next.awake ? 1 - smooth(0.4, 2.6, next.since) : 1);
}

/** 0 to 1: how far a beam has come to rest on its goal. */
export const calmedOf = ({ ride }, beam) => ride.calmed[beam.id] ?? 0;

/** Where I am in a beam: `{ inside: 0 to 1, along, way }`. */
export function insideOf(state, beam, position) {
  const power = powerOf(state, beam);
  if (!power) return { inside: 0, along: 0, way: beam.ahead };
  const { since } = state.things[beam.lit];
  const calmed = calmedOf(state, beam);
  const swung = swungOf(state, beam);
  const { way, across } = wayOf(beam, swung, calmed);
  const from = sub(position, beam.start);
  const along = dot(from, way);
  const front = (since - T.ride.opens) * T.ride.light; // the light itself is still on its way
  if (along < 0 || along > Math.min(front, beam.long + T.ride.past)) return { inside: 0, along, way };
  const slope = ((beam.bow * Math.PI) / beam.long) * Math.cos((Math.PI * Math.min(along, beam.long)) / beam.long);
  const aside = distance(position, pointOf(beam, along, swung, calmed)) / Math.sqrt(1 + slope * slope);
  const wide = wideAt(beam, along);
  return {
    inside: power * (1 - smooth(wide * 0.8, wide * 1.15, aside)) * (1 - smooth(beam.long + T.ride.past * 0.3, beam.long + T.ride.past, along)),
    along, way: normalize(addScaled(way, across, slope)),
    sweeps: scale(sub(pointOf(beam, along, swung + 0.05, calmed), pointOf(beam, along, swung, calmed)), 20), // how fast it moves here, in meters a second
  };
}

export const freshRide = () => ({
  inside: 0, touches: 0, way: vec(0, 0, -1), sweeps: vec(), last: null, seconds: 0, long: 0, fell: 0, // `last`: when I was in the light, and `long` how many seconds of it I still feel
  calmed: [], waited: [], reached: [], // of each beam: how far it has come to rest, how many seconds it has waited for me, and how many meters along it I have ridden
  back: null, edge: 0, past: 0, // outside: the way back into the nearest beam, how many meters it is to its edge, and 0 to 1: I am farther on than the light has brought me, or far from it
  heads: 0, lost: 0, // 0 to 1: I turn back to it. And how many seconds I have not
});

/** Do I ride here now? From the first star to the shelter, and never again after that. */
export function isRiding({ done, things, ship }) {
  if (things['shore-shelter'].awake || OPEN.some((place) => done[place])) return false;
  return !OPEN.some((place) => distance(ship.position, CENTERS[place]) < REACH[place]);
}
/** The next star that waits for light. */
export const nextOf = (state) => CHAIN.find((id) => !state.things[id].awake) ?? null;
/** Can this star be given light? Only one after the other. Later the dead stars are only what they were. */
export const isNext = (state, { id }) => !state.things[id].awake && (state.things['shore-shelter'].awake || nextOf(state) === id);
const lastOf = (state) => CHAIN.filter((id) => state.things[id].awake).at(-1) ?? null;
/** The last star I lit, where the dark lets go of me. */
export const anchorOf = (state) => (isRiding(state) ? at(lastOf(state) ?? CHAIN[0]) : null);
const goalOf = (state) => at(nextOf(state) ?? 'shore-shelter');

/** While I ride it, a beam comes to rest on its goal, so whoever stays in it always arrives. Once I fall out it stands still for a while. */
function settle(state, dt) {
  const { ride, ship } = state;
  const R = T.ride;
  let before = 0; // of two that cross, the second waits for whoever rides the first
  for (const beam of BEAMS) {
    const { inside, along } = insideOf(state, beam, ship.position);
    const crosses = beam.start !== at(beam.from) ? before : 0;
    const wanted = Math.max(crosses, inside > 0.3 && ride.inside > 0.3 ? smooth(beam.long * 0.25, beam.long * 0.8, along) : 0);
    const now = calmedOf(state, beam);
    ride.calmed[beam.id] = now + (wanted - now) * toward(dt, wanted > now ? 1.6 : 0.3);
    const power = powerOf(state, beam);
    before = power > 0.1 ? wanted : 0;
    const fallen = ride.last === null ? 0 : (1 - smooth(R.waits[0], R.waits[1], state.time - ride.last)) * (1 - ride.inside);
    if (power > 0) ride.waited[beam.id] = (ride.waited[beam.id] ?? 0) + dt * 0.92 * Math.max(fallen, ride.touches > 0 ? 0 : ride.heads * 0.7);
  }
}

/** The light of the beams here, and the dark between them. Once a step, before the ship moves. */
export function feelBeams(state, dt, emit) {
  const { ship, ride } = state;
  const R = T.ride;
  const riding = isRiding(state);
  const nose = facing(ship.yaw, ship.pitch);
  let inside = 0;
  let way = vec();
  let sweeps = vec();
  let nearest = null;
  if (riding) {
    settle(state, dt);
    for (const beam of BEAMS) {
      const here = insideOf(state, beam, ship.position);
      inside = Math.max(inside, here.inside);
      way = addScaled(way, here.way, here.inside ** 2);
      if (here.inside > 0 && here.inside === inside) sweeps = here.sweeps;
      if (powerOf(state, beam) < 0.3) continue;
      if (here.inside > 0.5 && ride.inside > 0.5) ride.reached[beam.id] = Math.max(ride.reached[beam.id] ?? 0, here.along);
      // The way back is to where I lost it, and not to where it may be farther on: nobody can cut across.
      const most = (ride.reached[beam.id] ?? 0) + R.ahead;
      const far = clamp(here.along, 0, Math.min(beam.long, most));
      const middle = pointOf(beam, far, swungOf(state, beam), calmedOf(state, beam));
      const edge = Math.max(0, distance(ship.position, middle) - wideAt(beam, far));
      if (!nearest || edge < nearest.edge) nearest = { edge, past: Math.max(smooth(most * 0.6, most, here.along), smooth(R.beside[0], R.beside[1], edge)), back: normalize(sub(middle, ship.position)) };
    }
  }
  if (inside > 0.02) ride.way = normalize(way);
  ride.touches = inside; // whatever way I point
  inside *= catches(dot(nose, ride.way));
  ride.sweeps = sweeps;
  const was = ride.inside;
  ride.inside = inside;
  ride.seconds = inside > 0.5 ? ride.seconds + dt : 0;
  if (inside > 0.5 && was <= 0.5 && state.time - (ride.last ?? -9) > 1.5) emit('caught', {});
  if (inside > 0.5) ride.last = state.time;
  ride.long = inside > 0.5 ? Math.min(R.glides, ride.long + dt * R.earns) : Math.max(0, ride.long - dt);

  let dark = 0;
  if (riding) {
    const free = (p) => 1 - smooth(R.haven[0], R.haven[1], distance(ship.position, p));
    dark = smooth(R.from, R.to, ship.position.z) * (1 - Math.max(free(anchorOf(state)), free(goalOf(state))));
  }
  const wanted = dark * (1 - smooth(0.05, 0.4, inside));
  if (state.calm < 0.5 && wanted > 0.5 && inside < 0.05 && ride.last && state.time - ride.last < 2 && ride.fell !== ride.last) { ride.fell = ride.last; emit('fell', {}); }
  state.calm += (wanted - state.calm) * toward(dt, wanted > state.calm ? R.closes : 5);

  // Outside: do I turn back to the light?
  ride.back = nearest?.back ?? null;
  ride.edge = nearest?.edge ?? 0;
  ride.past = nearest?.past ?? 0;
  const heads = ride.back ? smooth(R.heads[0], R.heads[1], dot(nose, ride.back)) : 0;
  ride.heads += (heads - ride.heads) * toward(dt, 6);
  const lost = state.calm > 0.5 && ride.touches < 0.05 && ride.heads < 0.5 && ride.edge > R.lost[2];
  ride.lost = lost ? ride.lost + dt : Math.max(0, ride.lost - dt * 5);
}
/** How much of a beam my leaves catch, by how well I point along it (1): it carries only whoever turns with it. */
const catches = (turned) => smooth(T.ride.points[0], T.ride.points[1], turned);
/** Outside: how much of my speed is still mine, while I glide on after a ride and whenever I turn back to the light. 0 to 1. */
const freeOf = ({ ride }) => Math.max(ride.heads, smooth(0, 1.2, ride.long));
/** What the beam makes of my speed. `carry` is what sailing gives without it. @returns the same for `fly` */
export function carried(state, carry) {
  const { ride, ship, calm } = state;
  const R = T.ride;
  const caught = Math.max(0, dot(facing(ship.yaw, ship.pitch), ride.way));
  const own = T.flight.topSpeed[state.grown.roots];
  // My own strength outside: enough to fly back in at any time, and too little to fly past the light.
  const outside = mix(mix(R.crawl[0], R.crawl[1], ride.past), R.returns, freeOf(state));
  const top = mix(carry.top * mix(1, outside, calm), R.top * caught, ride.inside);
  return { top: ship.burst > 0 ? mix(top, R.burst * caught, ride.inside) : top, speed: mix(carry.speed * (1 - calm), own * R.speed * caught, ride.inside) };
}
/** Inside, a beam takes me along as it swings. Outside nothing pulls at me, until I have been lost for a while: then the dark carries me back to where light last was. */
export function drift(state, dt) {
  const { ride, ship } = state;
  const R = T.ride;
  if (ride.inside > 0) ship.position = addScaled(ship.position, ride.sweeps, dt * R.holds * ride.inside);
  ship.velocity = scale(ship.velocity, Math.exp(-dt * R.drag * ride.past * state.calm * (1 - freeOf(state)) * (1 - ride.touches)));
  const anchor = anchorOf(state);
  const pull = smooth(R.lost[0], R.lost[1], ride.lost) * state.calm;
  if (pull < 0.01 || !anchor) return;
  const back = sub(anchor, ship.position);
  ship.position = addScaled(ship.position, back, (pull * R.back * dt) / Math.max(1, length(back)));
}

/** For the automatic player, and nobody else: where in the beam to fly next. Null close to where the beam ends. */
export function rideAim(state) {
  if (!isRiding(state)) return null;
  const { position } = state.ship;
  if (distance(position, goalOf(state)) < T.ride.haven[1] * 0.9 || !lastOf(state)) return null;
  const on = BEAMS.filter((beam) => powerOf(state, beam) > 0.3).map((beam) => ({ beam, ...insideOf(state, beam, position) }));
  if (!on.length) return anchorOf(state);
  // The last beam that I am in or close to; otherwise the first.
  const last = on.findLast(({ beam, inside, along }) => inside > 0.1 || (on.length > 1 && along > 0 && distance(position, pointOf(beam, along, swungOf(state, beam), calmedOf(state, beam))) < beam.wide * 2.4)) ?? on[0];
  const { beam, along } = last;
  return pointOf(beam, clamp(along + 85, 60, beam.long), swungOf(state, beam) + 0.5, calmedOf(state, beam));
}

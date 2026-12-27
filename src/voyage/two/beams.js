// Beams of light to ride: over the Dead Shore, and to the middle of the Center. Pure. A star (or a ring) that
// I give light sends one wide beam through the dark, and the beam swings. Inside it my leaves fill, and I fly
// fast. Outside it the dark holds me: neither W nor Shift gets me anywhere, and I drift back to the last light.
// So I must keep turning with the beam. A miss costs nothing but the way back.

import { add, addScaled, cross, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, facing, mix, smooth, toward } from '../rules/math.js';
import { at, CENTER, CENTERS, OPEN, REACH, RIDES } from './map.js';

const UP = vec(0, 1, 0);
/** A beam as the map has it, made ready: where it starts, which way it goes on average, and across that. */
const ready = (chain, i) => {
  const { from, to, beams, partner } = chain[i];
  return beams.map((beam) => {
    const start = beam.start ?? at(from);
    const way = sub(beam.end ?? at(to), start);
    const ahead = normalize(way);
    const flat = normalize(cross(ahead, UP));
    const up = cross(flat, ahead);
    // It swings mostly to the side, and by `lean` also up and down.
    const side = addScaled(scale(flat, Math.cos(beam.lean ?? 0)), up, Math.sin(beam.lean ?? 0));
    return Object.freeze({ bow: 0, turn: 1, ...beam, lit: beam.start ? partner : from, from, to, step: i, start, ahead, side, long: length(way) });
  });
};
export const CHAINS = Object.freeze(Object.fromEntries(Object.entries(RIDES).map(([place, chain]) => [place, Object.freeze(chain.map(({ from }) => from))])));
export const BEAMS = Object.freeze(Object.fromEntries(Object.entries(RIDES).map(([place, chain]) => [place, Object.freeze(chain.flatMap((_, i) => ready(chain, i)).map((beam, id) => Object.freeze({ ...beam, id })))])));
const PARTNERS = Object.freeze(Object.values(RIDES).flat().filter(({ partner }) => partner).map(({ from, partner }) => [from, partner]));
/** What lights up by itself together with something else. */
export const partnerOf = (id) => PARTNERS.find(([from]) => from === id)?.[1] ?? null;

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

/** How strong a beam is now, 0 to 1: it opens when its star flares, and fades when the next one is lit. */
export function powerOf(state, beam) {
  const { awake, since } = state.things[beam.lit];
  if (!awake || since < T.ride.opens) return 0;
  const next = state.things[beam.to];
  return smooth(T.ride.opens, T.ride.opens + 0.8, since) * (next.awake ? 1 - smooth(0.4, 2.6, next.since) : 1);
}

/** While I ride it, a beam comes to rest on its goal: whoever stays in it always arrives. 0 to 1. */
export const calmedOf = ({ ride }, beam) => ride.calmed[beam.id] ?? 0;
function settle(state, dt, place) {
  const { ride, ship } = state;
  let before = 0; // of two that cross, the second waits for whoever rides the first
  for (const beam of BEAMS[place]) {
    const { inside, along } = insideOf(state, beam, ship.position);
    const crosses = beam.id > 0 && beam.start !== at(beam.from) ? before : 0;
    const wanted = Math.max(crosses, inside > 0.3 && ride.inside > 0.3 ? smooth(beam.long * 0.25, beam.long * 0.8, along) : 0);
    const now = calmedOf(state, beam);
    ride.calmed[beam.id] = now + (wanted - now) * toward(dt, wanted > now ? 1.6 : 0.3);
    before = powerOf(state, beam) > 0.1 ? wanted : 0;
  }
}

/** Where I am in a beam: `{ inside: 0 to 1, along, way }`. */
export function insideOf(state, beam, position) {
  const power = powerOf(state, beam);
  if (!power) return { inside: 0, along: 0, way: beam.ahead };
  const { since } = state.things[beam.lit];
  const calmed = calmedOf(state, beam);
  const { way, across } = wayOf(beam, since, calmed);
  const from = sub(position, beam.start);
  const along = dot(from, way);
  const front = (since - T.ride.opens) * T.ride.light; // the light itself is still on its way
  if (along < 0 || along > Math.min(front, beam.long + T.ride.past)) return { inside: 0, along, way };
  const slope = ((beam.bow * Math.PI) / beam.long) * Math.cos((Math.PI * Math.min(along, beam.long)) / beam.long);
  const aside = distance(position, pointOf(beam, along, since, calmed)) / Math.sqrt(1 + slope * slope);
  const wide = wideAt(beam, along);
  return {
    inside: power * (1 - smooth(wide * 0.8, wide * 1.15, aside)) * (1 - smooth(beam.long + T.ride.past * 0.3, beam.long + T.ride.past, along)),
    along, way: normalize(addScaled(way, across, slope)),
    sweeps: scale(sub(pointOf(beam, along, since + 0.05, calmed), pointOf(beam, along, since, calmed)), 20), // how fast it moves here, in meters a second
  };
}

export const freshRide = () => ({ inside: 0, touches: 0, way: vec(0, 0, -1), sweeps: vec(), last: null, seconds: 0, fell: 0, calmed: [] });

/** Which ride is on here: 'shore', 'center' or null. */
export function rideOf(state) {
  const { done, things, ship } = state;
  if (!things['shore-shelter'].awake && !OPEN.some((place) => done[place])) return OPEN.some((place) => distance(ship.position, CENTERS[place]) < REACH[place]) ? null : 'shore';
  if (done.stay && !things['center-heart'].awake && CHAINS.center.some((id) => !things[id].awake) && distance(ship.position, CENTER.center) < REACH.center * 1.6) return 'center';
  return null;
}
/** The next one of a chain that waits for light. */
export const nextOf = (state, place) => CHAINS[place].find((id) => !state.things[id].awake) ?? null;
/** Can this link of a chain be given light? Only one after the other. Later the dead stars are only what they were. */
export function isNext(state, { id, place }) {
  if (state.things[id].awake) return false;
  if (place === 'shore' && state.things['shore-shelter'].awake) return true;
  return nextOf(state, place) === id;
}
const lastOf = (state, place) => CHAINS[place].filter((id) => state.things[id].awake).at(-1) ?? null;
/** Where the dark lets go of me again. */
export function anchorOf(state, place = rideOf(state)) {
  const last = place && lastOf(state, place);
  return last ? at(last) : place === 'shore' ? at(CHAINS.shore[0]) : null;
}

/** The light of the beams here, and the dark between them. Once a step, before the ship moves. */
export function feelBeams(state, dt, size, emit) {
  const { ship, ride } = state;
  const R = T.ride;
  const place = rideOf(state);
  if (place) settle(state, dt, place);
  let inside = 0;
  let way = vec();
  let sweeps = vec();
  if (place) {
    for (const beam of BEAMS[place]) {
      const here = insideOf(state, beam, ship.position);
      inside = Math.max(inside, here.inside);
      way = addScaled(way, here.way, here.inside ** 2);
      if (here.inside > 0 && here.inside === inside) sweeps = here.sweeps;
    }
  }
  if (inside > 0.02) ride.way = normalize(way);
  ride.touches = inside; // whatever way I point
  inside *= catches(dot(facing(ship.yaw, ship.pitch), ride.way));
  ride.sweeps = sweeps;
  const was = ride.inside;
  ride.inside = inside;
  ride.seconds = inside > 0.5 ? ride.seconds + dt : 0;
  if (inside > 0.5 && was <= 0.5 && state.time - (ride.last ?? -9) > 1.5) emit('caught', {});
  if (inside > 0.5) ride.last = state.time;

  let dark = 0;
  if (place) {
    const anchor = anchorOf(state, place);
    const next = nextOf(state, place);
    const ends = next ? at(next) : place === 'shore' ? at('shore-shelter') : CENTER.center;
    const [near, far] = R.haven;
    const wide = size > 4 ? R.larger : 1; // everything at the center is made for a large ship
    const free = (p) => 1 - smooth(near * wide, far * wide, distance(ship.position, p));
    const begun = place === 'shore' ? smooth(R.from, R.to, ship.position.z) : anchor ? 1 : 0;
    dark = begun * (1 - Math.max(anchor ? free(anchor) : 0, free(ends)));
  }
  const wanted = dark * (1 - smooth(0.05, 0.4, inside));
  if (state.calm < 0.5 && wanted > 0.5 && inside < 0.05 && ride.last && state.time - ride.last < 2 && ride.fell !== ride.last) { ride.fell = ride.last; emit('fell', {}); }
  state.calm += (wanted - state.calm) * toward(dt, wanted > state.calm ? R.closes : 5);
}
/** How much of a beam my leaves catch, by how well I point along it (1): it carries only whoever turns with it. */
const catches = (turned) => smooth(T.ride.points[0], T.ride.points[1], turned);
/** What the beam makes of my speed. `carry` is what sailing gives without it. @returns the same for `fly` */
export function carried(state, carry) {
  const { ride, ship, calm } = state;
  const R = T.ride;
  const turned = dot(facing(ship.yaw, ship.pitch), ride.way);
  const caught = turned > 0 ? turned : 0;
  const own = T.flight.topSpeed[state.grown.roots];
  const grand = state.done.stay ? R.grand : 1;
  const top = mix(carry.top * (1 - (1 - R.crawl) * calm), grand * R.top * caught, ride.inside);
  return { top: ship.burst > 0 ? mix(top, grand * R.burst * caught, ride.inside) : top, speed: mix(carry.speed * (1 - calm), own * grand * R.speed * caught, ride.inside) };
}
/** Inside, a beam takes me along as it swings. Outside, my speed goes, and slowly the dark carries me back to where light last was. */
export function drift(state, dt) {
  const { ride } = state;
  if (ride.inside > 0) state.ship.position = addScaled(state.ship.position, ride.sweeps, dt * T.ride.holds * ride.inside);
  const anchor = anchorOf(state);
  if (state.calm < 0.02 || !anchor) return;
  const { ship } = state;
  const R = T.ride;
  const back = sub(anchor, ship.position);
  const far = Math.max(1, length(back));
  const wanted = scale(back, Math.min(R.back[1], R.back[0] + far * R.back[2]) / far);
  ship.velocity = add(ship.velocity, scale(sub(wanted, ship.velocity), toward(dt, R.drag * state.calm ** 2)));
}

/** For the automatic player, and nobody else: where in the beam to fly next. Null close to where the beam ends. */
export function rideAim(state) {
  const place = rideOf(state);
  if (!place) return null;
  const { position } = state.ship;
  const next = nextOf(state, place);
  const goal = next ? at(next) : place === 'shore' ? at('shore-shelter') : CENTER.center;
  const wide = state.done.stay ? T.ride.larger : 1;
  if (distance(position, goal) < T.ride.haven[1] * 0.9 * wide || !lastOf(state, place)) return null;
  const on = BEAMS[place].filter((beam) => powerOf(state, beam) > 0.3).map((beam) => ({ beam, ...insideOf(state, beam, position) }));
  if (!on.length) return anchorOf(state, place);
  // The last beam that I am in or close to; otherwise the first.
  const last = on.findLast(({ beam, inside, along }) => inside > 0.1 || (on.length > 1 && along > 0 && distance(position, pointOf(beam, along, state.things[beam.lit].since, calmedOf(state, beam))) < beam.wide * 2.4)) ?? on[0];
  const { beam, along } = last;
  return pointOf(beam, clamp(along + 85 * wide, 60 * wide, beam.long), state.things[beam.lit].since + 0.5, calmedOf(state, beam));
}

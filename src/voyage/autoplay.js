// Plays the chapter by itself, with the same few keys a person has. The tests use it to
// prove that Voyage can be finished in any order, and `?voyage&autoplay` lets you watch.
// It follows the gleam's own list of steps (rules/path.js) and knows nothing else.

import { addScaled, cross, distance, dot, length, normalize, sub } from '../core/vec3.js';
import { TUNING as T } from './tuning.js';
import { ICE, PLACES, SOLID, THINGS } from './rules/map.js';
import { clamp, createRandom, pitchOf, turnTo, yawOf } from './rules/math.js';
import { aimOf } from './rules/glass.js';
import { isRacing } from './rules/race.js';
import { AWAKE } from './rules/waking.js';

const NOTHING = { steerX: 0, steerY: 0, thrust: false, brake: false, give: false, burst: false, pulse: false };

/** A way around anything solid between here and there. */
function around(from, to, solids) {
  const away = sub(to, from);
  const far = length(away);
  const ahead = normalize(away);
  let first = null;
  for (const { center, radius, room } of solids) {
    const toCenter = sub(center, from);
    const along = dot(toCenter, ahead);
    if (along <= 0 || along > far + radius * 0.2) continue;
    const beside = sub(addScaled(from, ahead, along), center);
    const clear = radius + room;
    if (length(beside) >= clear || distance(to, center) < radius) continue;
    if (!first || along < first.along) first = { along, center, clear, beside };
  }
  if (!first) return to;
  let out = first.beside;
  if (length(out) < 1) out = cross(ahead, { x: 0.3, y: 1, z: 0.1 });
  return addScaled(first.center, normalize(out), first.clear * 1.08);
}

/** The way through Chapter 1. Chapter 2 has its own, in two/course.js. */
const FIRST_CHAPTER = {
  places: PLACES,
  safe: (id) => THINGS.find((thing) => thing.id === id),
  place: (state, order) => (!state.things['husk-shelter'].awake ? 'husk' : order.find((id) => !state.done[id]) ?? 'star'),
  /** How near to go, and how much light it takes. */
  near: ({ kind }) => (kind === 'star' ? 1170 : Math.min(30, T.things[kind].range * 0.5)),
  reserve: ({ kind }) => (kind === 'star' ? 75 : kind === 'garden' ? 32 : kind === 'seed' ? 14 : 8),
  solids: (state) => [...SOLID.map((one) => ({ ...one, room: isRacing(state) ? 25 : 60 })), ...(state.place === 'ring' ? ICE.map(({ position, radius }) => ({ center: position, radius, room: 9 })) : [])],
};

/**
 * @param course what this chapter's way is like @param order the places in the order to visit
 * @param skill 1 is steady; lower wanders, forgets to rest and gives late
 * @param strengthen which part to strengthen at shelters, or null to never do it
 */
export function createAutoplay(game, { course = FIRST_CHAPTER, order = course.places, skill = 1, strengthen = 'leaves', seed = 5, extras = false } = {}) {
  const random = createRandom(seed);
  let wander = { x: 0, y: 0, until: 0 };
  let chose = 0; // when it last moved between buds
  let pulsed = -10;

  return function play() {
    const { state } = game;
    const input = { ...NOTHING };
    const { ship } = state;
    if (state.phase === 'husk') { input.thrust = state.since > AWAKE + 1; return input; }
    if (state.phase !== 'fly') return input;

    const place = course.place(state, order);
    let step = game.nextStep(place);
    if (extras && state.give.target) step = game.things.get(state.give.target);
    if (!step || state.growing || state.echo) { input.brake = true; return input; }

    // At a shelter: fill up, and perhaps grow.
    if (state.rest.at && !state.give.target) {
      const buds = state.rest.buds ?? [];
      const bud = buds.indexOf(strengthen);
      const full = state.light > game.capacity() * (skill > 0.6 ? 0.96 : 0.7);
      if (bud >= 0) {
        if (state.rest.choice !== bud) { // short taps, until the one it wants
          if (state.time - chose > 0.5) chose = state.time;
          input.give = state.time - chose < 0.1;
          return input;
        }
        input.give = full || (state.give.on && state.give.held > T.rest.tap && state.light > 25);
        return input;
      }
      if (!full) return input;
    }

    if (state.time > wander.until) wander = { x: (random() - 0.5) * 2 * (1 - skill), y: (random() - 0.5) * 2 * (1 - skill), until: state.time + 0.4 + random() };
    // Beside a shard that shines: turn its light to the next one.
    if (step.kind === 'shard' && state.things[step.id].awake && distance(ship.position, step.position) < T.glass.range * 0.8) {
      const to = sub(course.safe(aimOf(step.id)).position, ship.position);
      const across = turnTo(ship.yaw, yawOf(to));
      const up = pitchOf(to) - ship.pitch;
      return { ...input, brake: true, steerX: clamp(-across * 2.4 + 0.5 * wander.x, -1, 1), steerY: clamp(up * 2.4 + 0.5 * wander.y, -1, 1), give: ship.speed < 25 && !state.give.spent };
    }

    // Where to: the next step, or back to the last shelter if the light would not last.
    const racing = Boolean(state.race) && isRacing(state);
    let goal = step.by ?? step.position;
    let near = step.by ? 1 : course.near(step);
    const reserve = course.reserve(step);
    const safe = state.safe && course.safe(state.safe);
    const home = safe ? distance(safe.position, ship.position) : Infinity;
    const low = state.light < reserve && home < 1100;
    const passing = state.light < game.capacity() * 0.85 && home < 170; // a warm place right here: stay a moment
    if ((low || passing) && !racing && skill > 0.4 && !state.give.target && (step.kind !== 'star' || state.things.star.given === 0)) { goal = safe.position; near = 12; }

    const aim = around(ship.position, goal, course.solids(state));
    const direct = aim === goal;
    // Aim against the sideways slide.
    const to = sub(aim, addScaled(ship.position, ship.velocity, 0.25));
    const across = turnTo(ship.yaw, yawOf(to));
    const up = pitchOf(to) - ship.pitch;
    input.steerX = clamp(-across * 2.4 + wander.x, -1, 1);
    input.steerY = clamp(up * 2.4 + wander.y, -1, 1);
    const far = distance(goal, ship.position);
    const speed = length(ship.velocity);
    const facingIt = Math.abs(across) < 0.6 && Math.abs(up) < 0.6;
    const stopping = speed / T.flight.brake + 4;
    if (racing) input.thrust = Math.abs(across) + Math.abs(up) < 1; // the storm is behind me: never stop, only let go of W in a sharp turn
    else if (direct && far - near < stopping) input.brake = speed > 4;
    else input.thrust = facingIt || speed < 12;
    if (direct && far < near && !racing) { input.thrust = false; input.brake = true; }
    if ((state.give.target === step.id || (step.kind === 'seed' && state.things[state.give.target]?.awake === false)) && far < (T.things[step.kind]?.range ?? 0) * 0.95 && (!state.things[step.id].awake || step.kind === 'ring')) input.give = course.gives?.(state, step) ?? true;
    if (facingIt && far > 420 && ship.burstRest <= 0 && state.light > 45 && skill > 0.5) input.burst = true;
    if (state.things[step.id]?.hidden && far < 420 && state.time - pulsed > 3) { input.pulse = true; pulsed = state.time; }
    return input;
  };
}

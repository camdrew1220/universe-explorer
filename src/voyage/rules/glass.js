// Bending the light on the Dark Moon. No light reaches the garden, so I bring it there: the last light of the star falls
// on the first shard of black glass, and beside a shard that shines, Give turns it: its light goes where I look. Once
// another shard has caught it, that one can be turned too. Pure. map.js has the shards and cliffs, tuning.js the feel.
//
// Nothing here hurries, and nothing is lost: any shard in the light can be turned again.

import { add, addScaled, cross, distance, dot, normalize, scale, sub } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { CLIFFS, MOON, STAR, THINGS } from './map.js';
import { clamp, facing, nearestOn, toward } from './math.js';

const BY_ID = new Map(THINGS.map((thing) => [thing.id, thing]));
const at = (id) => BY_ID.get(id).position;
export const GARDEN = 'moon-garden';
export const SHARDS = Object.freeze(THINGS.filter(({ kind }) => kind === 'shard').map(({ id }) => id));
const FIRST = SHARDS[0];
const LAMPS = THINGS.filter(({ kind, place }) => kind === 'lamp' && place === 'moon');
/** Where the light of the star comes from, seen from the first shard. */
export const FROM_STAR = normalize(sub(STAR.center, at(FIRST)));

/** How far light gets from a spot before it falls on a cliff or on the moon, at most `far` meters. */
export function reachOf(from, direction, far, spare = 0) {
  let t = 0;
  while (t < far) {
    const p = addScaled(from, direction, t);
    let room = distance(p, MOON.center) - MOON.radius - spare;
    for (const { foot, tip, radius } of CLIFFS) room = Math.min(room, distance(p, nearestOn(foot, tip, p)) - radius - spare);
    if (room < 0.5) return t;
    t += Math.max(1, room); // nothing is nearer than that
  }
  return far;
}
/** Can light go from here to there? */
const isOpen = (a, b) => { const far = distance(a, b); return reachOf(a, normalize(sub(b, a)), far, T.glass.spare) >= far; };
/** Which of the others each shard can send its light to. */
export const SIGHTS = Object.freeze(Object.fromEntries(SHARDS.map((id) => [id, Object.freeze([...SHARDS, GARDEN].filter((other) => other !== id && isOpen(at(id), at(other))))])));

/** The shortest way from a shard to the garden, both included: what is left to do. */
function wayFrom(start) {
  const ways = [[start]];
  const seen = new Set([start]);
  for (const way of ways) {
    if (way.at(-1) === GARDEN) return way;
    for (const next of SIGHTS[way.at(-1)] ?? []) if (!seen.has(next)) { seen.add(next); ways.push([...way, next]); }
  }
  return null;
}
export const ROUTE = Object.freeze(wayFrom(FIRST));

export const freshGlass = () => ({
  aims: {}, // where each shard sends its light
  way: [FIRST], // the shards that shine, in order, and the garden once it has the light
  turning: null, // the shard that I turn now, `{ id, direction, far, at, seconds }`: where its light goes, how far, whom it meets and since when
  astray: 0, // seconds that it has fallen on nothing
  given: 0, // 0 to 1: how much of it the garden has
  lamps: 0, // rocks that are still to answer
  wait: 0,
});

/** Is the garden still dark? */
export const isDark = (state) => !state.things[GARDEN].awake && !state.done.moon;
export const endOf = ({ glass }) => glass.way.at(-1);
/** How many of the turns that the shortest way takes are made. */
export const linksOf = (state) => (isDark(state) ? Math.max(0, ...state.glass.way.map((id) => ROUTE.indexOf(id))) : ROUTE.length - 1);

/** Follows the light from shard to shard. */
export function followLight(state) {
  const { glass } = state;
  const way = [FIRST];
  while (way.at(-1) !== GARDEN) {
    const next = glass.aims[way.at(-1)];
    if (!next || way.includes(next)) break;
    way.push(next);
  }
  glass.way = way;
  for (const id of SHARDS) {
    const now = state.things[id];
    const lit = way.includes(id);
    if (now.awake !== lit) Object.assign(now, { awake: lit, since: 0, given: 0 });
  }
}

/** From a save, or for a chapter that begins later: a garden that is awake has its light. */
export function restoreGlass(state, aims = {}) {
  for (const [from, to] of Object.entries(aims)) if (SIGHTS[from]?.includes(to)) state.glass.aims[from] = to;
  if (!isDark(state)) ROUTE.slice(0, -1).forEach((id, i) => { state.glass.aims[id] = ROUTE[i + 1]; });
  followLight(state);
}

/** The shard to go to next: the end of the light, or if that sees nothing new, the last one before it that leads on. */
export function nextShard({ glass }) {
  const { way } = glass;
  for (let i = way.length - 1; i > 0; i--) {
    const on = wayFrom(way[i]);
    if (on && !on.some((id) => way.slice(0, i).includes(id))) return way[i];
  }
  return FIRST;
}
/** Where that one has to send its light, for the automatic player. */
export const aimOf = (id) => wayFrom(id)?.[1] ?? null;

/**
 * Moves the light on. Call it before the ship flies.
 * @returns what is left of the input: while I turn a shard the ship stays where it is, and gives to nothing else
 */
export function moveGlass(g, dt, input) {
  const { state, ship, emit, lesson, learned, takeBack } = g;
  const { glass, give } = state;
  const G = T.glass;
  answer(g, dt);
  if (!isDark(state) || state.inPlace !== 'moon' || state.phase !== 'fly' || g.isHeld()) { glass.turning = null; return input; }
  if (endOf(state) === GARDEN) { // the garden drinks it
    glass.turning = null;
    glass.given = Math.min(1, glass.given + dt / G.fills);
    state.things[GARDEN].given = glass.given * T.things.garden.needs;
    if (glass.given >= 1) g.wake(BY_ID.get(GARDEN));
    return { ...input, give: false };
  }

  const near = glass.way.map((id) => ({ id, far: distance(at(id), ship.position) })).filter(({ far }) => far < G.range).sort((a, b) => a.far - b.far)[0]?.id ?? null;
  const id = glass.turning?.id ?? near;
  if (near) lesson('bend');
  if (!input.give) give.spent = false;
  if (!id || !near || !input.give || give.spent) {
    if (glass.turning) { glass.turning = null; emit('give', { on: false }); }
    glass.astray = 0;
    return id && input.give ? { ...input, give: false } : input;
  }

  const from = at(id);
  const ahead = facing(ship.yaw, ship.pitch);
  if (!glass.turning) {
    const old = glass.aims[id];
    glass.turning = { id, direction: old ? normalize(sub(at(old), from)) : ahead, far: 0, at: null, seconds: 0 };
    emit('give', { on: true });
  }
  const { turning } = glass;
  // Whom I look at gets it, if it can get there. Those before this one in the light are not asked.
  const before = glass.way.slice(0, glass.way.indexOf(id) + 1);
  let best = null;
  for (const other of [...SHARDS, GARDEN]) {
    if (before.includes(other)) continue;
    const away = sub(at(other), ship.position);
    const off = (Math.acos(clamp(dot(normalize(away), ahead), -1, 1)) * 180) / Math.PI;
    if (off < G.catches && (!best || off < best.off)) best = { id: other, off };
  }
  const wanted = normalize(sub(best ? at(best.id) : addScaled(ship.position, ahead, 330), from));
  turning.direction = normalize(addScaled(scale(turning.direction, 1 - toward(dt, 1 / G.turns)), wanted, toward(dt, 1 / G.turns)));
  const open = best && SIGHTS[id].includes(best.id);
  const there = open && dot(turning.direction, wanted) > 0.9992;
  const whom = there ? best.id : null;
  if (whom !== turning.at) { turning.at = whom; turning.seconds = 0; if (whom) emit('meets', { id: whom }); }
  turning.far = whom ? distance(at(whom), from) : reachOf(from, turning.direction, G.reach);
  turning.hits = !whom && turning.far < G.reach;
  turning.seconds += dt;
  glass.astray = whom ? 0 : glass.astray + dt;
  if (glass.astray > G.astray) { learned('bend'); lesson('astray'); }

  // Meanwhile I glide behind the glass and to the side of it, so that I see where its light goes.
  const right = normalize(cross(ahead, { x: 0, y: 1, z: 0 }));
  turning.side ??= dot(sub(ship.position, from), right) < 0 ? -1 : 1;
  const stand = add(from, add(scale(ahead, -G.stands[0]), scale(right, turning.side * G.stands[1])));
  ship.position = addScaled(ship.position, sub(stand, ship.position), toward(dt, G.glides));

  // The same light goes from me into the glass, a little of it.
  Object.assign(give, { on: true, target: id, bud: null, held: give.held + dt, flow: Math.min(G.flows, give.flow + dt / T.give.swell), rate: G.costs });
  g.spend(Math.min(G.costs * dt, Math.max(0, state.light - 1)));
  if (whom && turning.seconds >= G.holds) {
    const isNew = glass.aims[id] !== whom;
    glass.turning = null;
    give.spent = true;
    glass.aims[id] = whom;
    const was = linksOf(state);
    followLight(state);
    state.idle = 0;
    emit('give', { on: false });
    if (isNew) {
      emit('bent', { from: id, to: whom, i: linksOf(state), on: linksOf(state) > was });
      emit('save');
      learned('bend');
      takeBack('astray');
      takeBack('dark');
      takeBack('again');
      if (whom !== GARDEN) { if (linksOf(state) > was) lesson('onward'); else lesson('again'); }
      if (linksOf(state) > was) glass.lamps += 1;
      if (linksOf(state) > 1) learned('onward');
    }
  }
  return { ...input, steerX: input.steerX * G.steers, steerY: input.steerY * G.steers, thrust: false, brake: true, burst: false, give: false, holds: true };
}

/** With each turn that leads on, the rock nearest to the light remembers it too. */
function answer(g, dt) {
  const { state } = g;
  const { glass } = state;
  if (!glass.lamps) return;
  glass.wait += dt;
  if (glass.wait < T.glass.lamps) return;
  glass.wait = 0;
  glass.lamps -= 1;
  const end = at(endOf(state));
  const asleep = LAMPS.filter(({ id }) => !state.things[id].awake).sort((a, b) => distance(a.position, end) - distance(b.position, end))[0];
  if (asleep) g.wake(asleep);
}

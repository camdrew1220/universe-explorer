// The race through the Storm Giant: three runs through a winding canyon of cloud, from arch to arch, while the storm
// closes in behind me. Pure. map.js has the canyon (`RUNS`), and tuning.js how fast all of it is.
//
// Close to the walls the air carries me faster, and in the cloud I am slow. The storm never falls far behind.
// If it catches me it carries me back to the start of this run, with all the light I had there, and I fly on at once.
// Only somebody who flew the canyon can wake the arch at its end: straight through the cloud nobody gets there.

import { addScaled, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { vigorOf } from './growth.js';
import { RUNS, STORM, THINGS } from './map.js';
import { clamp, mix, pitchOf, smooth, toward, yawOf } from './math.js';

const at = (id) => THINGS.find((thing) => thing.id === id).position;
const LAST = RUNS.at(-1).to;

export const freshRace = () => ({
  run: null, // which of RUNS I am in, or null
  s: 0, // meters along it that I have come
  front: 0, // and the storm behind me
  off: 0, // how far I am from its middle: 1 is where the cloud begins
  draft: 0, // 0 to 1: how much the air along the wall carries me
  cloud: 0, // 0 to 1: how deep I am in the cloud
  shut: 0, // 0 to 1: how far the storm closes the canyon behind its front, for the view
  bend: 0, // the next bend that lightning will show
  light: 0, // what I had at the start
  tries: 0, // how many times it caught me in this run
  caught: null, // seconds since it did
  through: [], // the arches I have reached
});

export const isRacing = ({ race }) => race.run !== null;
const reached = (state, id) => state.things[id].awake || state.race.through.includes(id);

/** The run that is next: the first one whose end I have not reached. Null when all are done. */
export function nextRun(state) {
  if (state.done.storm || reached(state, LAST)) return null;
  const k = RUNS.findIndex(({ to }) => !reached(state, to));
  return k < 0 ? null : k;
}
/** What this cannot be woken without: the arch where the way to it begins. Null when nothing is missing. */
export function startOf(state, id) {
  if (id !== 'storm-lost' && !RUNS.some(({ to }) => to === id)) return null;
  if (id === 'storm-lost' ? reached(state, LAST) : reached(state, id) || (isRacing(state) && RUNS[state.race.run].to === id)) return null; // I am as good as there
  const k = nextRun(state);
  return k === null ? null : RUNS[k].from;
}

/** Where the way is `s` meters along a run. */
export const pointAt = (k, s) => { const { points } = RUNS[k]; return points[clamp(Math.round(s / points[1].s), 0, points.length - 1)]; };

/** Where I am in the canyon: `{ point, off }`, looking only near `s`, so that nobody can leap over a bend. */
function findMe(k, position, s, reach) {
  let best = null;
  for (const point of RUNS[k].points) {
    if (Math.abs(point.s - s) > reach) continue;
    const away = sub(position, point.position);
    const side = Math.abs(dot(away, point.right)) / point.wide;
    const up = dot(away, normalize(sub(point.position, STORM.center)));
    const far = length(away);
    if (!best || far < best.far) best = { far, point, off: Math.max(side, up > 0 ? up / T.race.high : -up / T.race.deep) };
  }
  return best;
}

/** Where to fly now, for the sign of the way and the automatic player: into the canyon, and on in it. */
export function wayOn(state) {
  const k = nextRun(state);
  if (k === null) return null;
  const { race, ship } = state;
  if (race.run === k) return pointAt(k, race.s + T.race.looks * Math.max(40, length(ship.velocity))).position;
  const near = findMe(k, ship.position, 0, T.race.mouth[1]);
  return near.far < 130 ? pointAt(k, near.point.s + 60).position : null;
}

/**
 * Moves the race on. Call it before the ship flies.
 * @returns what the canyon does to its flight, for `fly`: `{ top }` times its top speed, or null outside a run
 */
export function moveRace(g, dt) {
  const { state, ship, emit, lesson } = g;
  const { race } = state;
  const R = T.race;
  race.shut += ((race.run !== null && race.caught === null ? 1 : 0) - race.shut) * toward(dt, race.run === null ? 0.9 : 2.5);
  if (race.caught !== null) { carriedBack(g, dt); return null; }
  if (state.phase !== 'fly' || state.echo || state.growing || state.rest.at) return null;
  if (race.run === null) {
    const k = nextRun(state);
    if (k === null || !state.things[RUNS[k].from].awake || distance(ship.position, at(RUNS[k].from)) > R.mouth[1] + 60) return null;
    const me = findMe(k, ship.position, 0, R.mouth[1]);
    if (me.off > 1 || me.point.s < R.mouth[0] || dot(ship.velocity, me.point.ahead) < 12) return null;
    if (race.last !== k) race.tries = 0;
    Object.assign(race, { run: k, last: k, s: me.point.s, front: me.point.s - R.head[k], off: me.off, draft: 0, cloud: 0, bend: 0, light: state.light });
    emit('race', { run: k });
    lesson('race');
  }
  const { run: k } = race;
  const { bends, long, to } = RUNS[k];
  const me = findMe(k, ship.position, race.s, 40 + length(ship.velocity) * dt * 2);
  race.off = me.off;
  // Out of the storm again, up into the sky: then there is no race.
  if (distance(ship.position, STORM.center) - STORM.radius > R.leaves) { race.run = null; race.draft = race.cloud = 0; emit('escaped', { run: k, left: true }); return null; }
  if (me.off < R.counts) race.s = me.point.s;
  const speed = length(ship.velocity);
  const skims = me.off > R.skims[0] && me.off < R.skims[1] && speed > 30;
  const before = race.draft;
  race.draft = clamp(race.draft + (skims ? dt / R.gathers : -dt / R.fades));
  if (before < 0.5 && race.draft >= 0.5) emit('skim', { side: Math.sign(dot(sub(ship.position, me.point.position), me.point.right)) });
  if (race.s > 220 && state.seen.lessons.race === 'shown') { g.learned('race'); g.learned('caught'); lesson('skim'); }
  if (race.draft >= 0.98) g.learned('skim');
  const inside = smooth(...R.inCloud, me.off);
  if (race.cloud < 0.3 && inside >= 0.3) emit('cloud', {});
  race.cloud = inside;
  if (inside > 0) {
    ship.velocity = scale(ship.velocity, Math.exp(-dt * R.drags * inside));
    // It holds me gently toward the open way.
    const back = sub(me.point.position, ship.position);
    ship.velocity = addScaled(ship.velocity, normalize(back), dt * R.pushes * inside);
  }

  // The storm behind me: as fast as I am strong, a little slower each time it has caught me.
  const F = T.flight;
  const own = F.topSpeed[state.grown.roots] * (F.weakSpeed + (1 - F.weakSpeed) * vigorOf(state));
  race.front = Math.max(race.front + dt * own * R.speed[k] * Math.max(1 - R.eases * race.tries, R.least), race.s - R.leash[k]);
  const bend = bends[race.bend];
  if (bend && race.s > bend.s - R.shows) { race.bend += 1; emit('strike', { position: bend.wall, hit: false, shows: true }); }

  if (distance(ship.position, at(to)) < R.arrives || race.s > long - R.arrives * 0.8) {
    race.run = null;
    race.draft = race.cloud = race.tries = 0;
    race.through.push(to);
    state.idle = 0;
    emit('escaped', { run: k });
    emit('save');
    for (const id of ['race', 'skim', 'caught']) g.learned(id);
    return null;
  }
  if (race.front > race.s - R.catches) {
    race.caught = 0;
    race.tries += 1;
    race.draft = 0;
    state.give.target = state.give.bud = null;
    emit('swallowed', { run: k });
  }
  return { top: (1 + R.carries * smooth(0, 1, race.draft)) * mix(1, R.slow, inside), speed: 0 };
}

/** It has me: it whirls me around in the dark, and I am at the start again. */
function carriedBack(g, dt) {
  const { state, ship, emit, lesson } = g;
  const { race } = state;
  const { takes, wakes } = T.race;
  const before = race.caught;
  race.caught += dt;
  if (race.caught < takes) {
    ship.velocity = scale(ship.velocity, Math.exp(-dt * 1.5));
    ship.roll += dt * 2.6 * smooth(0, takes, race.caught);
    ship.position = addScaled(ship.position, ship.velocity, dt);
    ship.thrust = 0;
    return;
  }
  const start = pointAt(race.run, T.race.mouth[0] - 25);
  if (before < takes) {
    Object.assign(ship, { velocity: vec(), yaw: yawOf(start.ahead), pitch: clamp(pitchOf(start.ahead), -0.5, 0.5), roll: 0, yawRate: 0, pitchRate: 0, burst: 0, burstRest: 0 });
    state.light = Math.max(state.light, race.light);
    race.front = -T.race.leash[race.run];
    race.shut = 0;
    state.motes.forEach((mote) => { if (mote.gone > 0) mote.gone = Math.min(mote.gone, 0.01); });
    emit('moved', { quick: true });
    lesson('caught');
  }
  ship.position = { ...start.position };
  if (race.caught < takes + wakes) return;
  race.caught = null;
  race.run = null; // it begins once more as soon as I fly on
  ship.velocity = scale(start.ahead, 24);
}

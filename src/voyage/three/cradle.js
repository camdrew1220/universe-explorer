// What there is to do in the Silent Galaxy. Pure. I tie one of my roots to a group of seeds, and it becomes a thread
// that follows wherever I fly. Once around the group and back to the knot, and the thread closes and draws the seeds
// together, into their part of a great ring. Any order works. A thread that I pull too far comes loose, and can be tied
// again. With each root I grow slower and more graceful.

import { add, addScaled, cross, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { smooth } from '../rules/math.js';
import { GROUPS, RING_AXES, SILENT } from './map.js';

export const freshCradle = () => ({
  tied: [], // { i, since }: the groups whose thread is closed, in order, and seconds since then
  thread: null, // { i, points, around }: the one that follows me, and how far around the group it has come, 0 to 1
  pour: 0, // 0 to 1: how far the next root has left me
  loose: null, // { i, points, seconds }: one that came loose
});
export const isWoven = ({ cradle }) => cradle.tied.length === GROUPS.length;
export const isTied = ({ cradle }, i) => cradle.tied.some((one) => one.i === i);
/** How far group `i` has come home, 0 to 1. */
export const homeOf = ({ cradle }, i) => { const one = cradle.tied.find((each) => each.i === i); return one ? smooth(0, T.cradle.draws, one.since) : 0; };
/** How many roots I have given, and in parts while one is leaving me. */
export const rootsGiven = ({ cradle }) => cradle.tied.length + (cradle.thread ? 1 : cradle.pour);
/** My top speed, which goes with them: from full to slow and graceful. In meters a second, or null before the first. */
export const speedNow = (state, full) => { const k = rootsGiven(state) / GROUPS.length; return full + (T.cradle.slowest - full) * (1 - (1 - k) ** 1.6); };

const openGroups = (state) => GROUPS.map((group, i) => ({ ...group, i })).filter(({ i }) => !isTied(state, i));
/** The group beside me that no thread holds yet, or null. */
export const groupBeside = (state) => openGroups(state).map((one) => ({ ...one, far: distance(one.center, state.ship.position) })).filter(({ far }) => far < T.cradle.ties).sort((a, b) => a.far - b.far)[0] ?? null;
export const nearestGroup = (state) => openGroups(state).sort((a, b) => distance(a.center, state.ship.position) - distance(b.center, state.ship.position))[0] ?? null;

/** How many times a closed line goes around a point, seen along the line's own axis. 0 when it lies flat or passes beside it. */
export function turnsAround(points, center) {
  const from = points.map((p) => sub(p, center));
  let area = vec();
  from.forEach((p, i) => { area = add(area, cross(p, from[(i + 1) % from.length])); });
  if (length(area) < 2 * 60 * 60) return 0;
  const n = normalize(area);
  const u = normalize(Math.abs(n.y) < 0.9 ? cross(n, vec(0, 1, 0)) : cross(n, vec(1, 0, 0)));
  const v = cross(n, u);
  let turned = 0;
  from.forEach((p, i) => {
    const q = from[(i + 1) % from.length];
    const [a, b] = [Math.atan2(dot(p, v), dot(p, u)), Math.atan2(dot(q, v), dot(q, u))];
    turned += Math.atan2(Math.sin(b - a), Math.cos(b - a));
  });
  return turned / (Math.PI * 2);
}
/** How far around an open line has come, 0 to 1. */
function shareAround(points, center) {
  let turned = 0;
  const way = { x: 0, y: 0, z: 0 };
  for (let i = 1; i < points.length; i++) { const c = cross(sub(points[i - 1], center), sub(points[i], center)); way.x += c.x; way.y += c.y; way.z += c.z; }
  if (length(way) < 1) return 0;
  const n = normalize(way);
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [sub(points[i - 1], center), sub(points[i], center)].map((p) => addScaled(p, n, -dot(p, n)));
    turned += Math.atan2(dot(cross(a, b), n), dot(a, b));
  }
  return Math.min(1, Math.max(0, turned / (Math.PI * 2)));
}

/** One step. @returns is the key used here? */
export function weave(state, dt, gives, emit) {
  const { cradle, ship } = state;
  const W = T.cradle;
  const p = ship.position;
  for (const one of cradle.tied) one.since += dt;
  if (cradle.loose) { cradle.loose.seconds += dt; if (cradle.loose.seconds > 3) cradle.loose = null; }
  if (!gives) cradle.spent = false;
  const { thread } = cradle;
  if (thread) {
    const group = GROUPS[thread.i];
    const last = thread.points.at(-1);
    if (distance(last, p) > W.step) { thread.points.push({ ...p }); thread.around = shareAround(thread.points, group.center); }
    const knot = thread.points[0];
    const closes = thread.around > 0.6 && Math.abs(turnsAround([...thread.points, p], group.center)) > 0.9
      && (distance(knot, p) < W.joins || thread.points.slice(0, Math.floor(thread.points.length * 0.3)).some((one) => distance(one, p) < W.joins * 0.7));
    if (closes) {
      cradle.tied.push({ i: thread.i, since: 0, line: thread.points.filter((_, k) => k % 2 === 0) });
      cradle.thread = null;
      cradle.spent = true;
      emit('joined', { i: cradle.tied.length - 1 });
      emit('save');
    } else if (distance(group.center, p) > W.tears || thread.points.length > W.most) {
      cradle.loose = { i: thread.i, points: thread.points, seconds: 0 };
      cradle.thread = null;
      emit('loose');
    }
    return gives;
  }
  const group = groupBeside(state);
  if (!gives || cradle.spent || !group) { cradle.pour = Math.max(0, cradle.pour - dt * 2); return gives && Boolean(group); }
  if (cradle.pour === 0) emit('gifts', { who: 'seeds', what: 'root' });
  cradle.pour = Math.min(1, cradle.pour + dt / W.gives);
  const k = Math.exp(-dt * 1.6);
  ship.velocity = { x: ship.velocity.x * k, y: ship.velocity.y * k, z: ship.velocity.z * k };
  if (cradle.pour === 1) {
    cradle.pour = 0;
    cradle.spent = true;
    cradle.thread = { i: group.i, points: [{ ...p }], around: 0 };
    emit('tied', { i: cradle.tied.length });
  }
  return true;
}

/** Where to fly to go around the group of my thread, for the automatic player: a circle that begins and ends at the knot. */
export function aroundAim(state) {
  const { points, i } = state.cradle.thread;
  const { center } = GROUPS[i];
  const first = sub(points[0], center);
  const far = Math.max(T.cradle.circles, length(first));
  const out = normalize(first);
  const side = normalize(cross(RING_AXES.n, out));
  const now = sub(state.ship.position, center);
  let a = Math.atan2(dot(now, side), dot(now, out));
  if (a < -0.2 || (state.cradle.thread.around > 0.5 && a < 0)) a += Math.PI * 2;
  const to = a + 0.5;
  if (to > Math.PI * 2 - 0.35 && state.cradle.thread.around > 0.6) return points[0];
  return add(center, add(scale(out, Math.cos(to) * far), scale(side, Math.sin(to) * far)));
}
/** All that the finished ring is: how far it has come, 0 to 1. */
export const ringShare = (state) => (isWoven(state) ? Math.min(...state.cradle.tied.map(({ i }) => homeOf(state, i))) : 0);
export const MIDDLE = SILENT.center;

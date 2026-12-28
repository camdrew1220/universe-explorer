// The way through Chapter 2 for the automatic player (autoplay.js).

import { distance } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { nearestOn } from '../rules/math.js';
import { GATES, OPEN, PILLARS, SLOW, SOLID, THINGS, twinAt, TWINS } from './map.js';

export const COURSE = {
  places: OPEN,
  safe: (id) => THINGS.find((thing) => thing.id === id),
  place: (state, order) => (!state.things['shore-shelter'].awake ? 'shore' : order.find((id) => !state.done[id]) ?? (state.done.stay ? 'center' : 'stay')),
  near: ({ kind, radius = 0 }) => ({ away: 1, gate: 1, seedling: 40, root: 60, ring: 640, song: 390, gather: 150, memory: 34, elder: 205, soul: 128, dead: radius + 55 })[kind] ?? Math.min(30, T.things[kind].range * 0.5),
  reserve: ({ kind }) => ({ elder: 52, gather: 20, soul: 26, memory: 18 })[kind] ?? 8,
  /** Beside a great root: a short press with each beat of the heart. For a note of the song: one press. */
  gives: ({ heart, song, time }, { kind }) => (kind === 'root' ? heart.since < 0.2 : kind !== 'ring' || (!song.held && time % 1 > 0.5)),
  solids(state) {
    const p = state.ship.position;
    const list = SOLID.filter(({ center, radius }) => distance(center, p) < 900 + radius).map((one) => ({ ...one, room: 24 }));
    if (!state.dance || state.dance.over) for (const which of [0, 1]) list.push({ center: twinAt(which, state.turned), radius: TWINS.radii[which], room: 70 });
    list.push({ center: SLOW.center, radius: SLOW.floor, room: 60 });
    if (!state.done.slow) for (const { radius } of GATES.slice(state.gates, state.gates + 2)) list.push({ center: SLOW.center, radius: radius + 10, room: 30 });
    // A pillar is as wide as it is at the height of the ship.
    for (const { foot, tip, radius } of PILLARS) list.push({ center: nearestOn(foot, tip, p), radius, room: 45 });
    return list;
  },
};

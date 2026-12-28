// What is heard around my ship in Chapter 2 besides the music: how much of each, 0 to 1. Pure.

import { clamp, smooth } from '../rules/math.js';
import { nearHole } from './band.js';
import { isTold } from './tales.js';

/**
 * `sail`: wind in my open leaves, `flutter`: they shake because I fly into the light, `beam`: light all around me,
 * `deep`: the black hole, `wall`: how much stands between the music and me, in the dust and where time is slow.
 */
export function around(state) {
  const told = isTold(state.echo);
  const flying = state.phase === 'dormant' || told ? 0 : 1;
  const deep = nearHole(state);
  return {
    sail: flying * clamp(state.sail.power * (1 - 0.6 * state.ride.inside)),
    flutter: flying * clamp(state.sail.flutter),
    beam: flying * clamp(state.ride.inside),
    deep: state.phase === 'dormant' ? 0 : deep,
    wall: told ? 0 : clamp(Math.max(0.72 * state.murk, 0.3 * smooth(0.5, 1, deep))),
  };
}

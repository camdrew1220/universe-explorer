// A player of “Bend the light” who knows only what can be seen: no list of steps, no solution. It flies to the glass
// that shines last, looks around for dark glass and for the garden, and turns the light to one that it has not tried
// from there. `likes` says which it tries first. autoplay.js knows the answer, so it can't tell whether anybody can find it.

import { distance, dot, length, normalize, scale, addScaled, sub } from '../../src/core/vec3.js';
import { GARDEN, isDark, SHARDS } from '../../src/voyage/rules/glass.js';
import { CLIFFS, MOON, SPIRES, THINGS } from '../../src/voyage/rules/map.js';
import { clamp, nearestOn, pitchOf, turnTo, yawOf } from '../../src/voyage/rules/math.js';

const at = (id) => THINGS.find((thing) => thing.id === id).position;
const TIP = 30; // a blade is 37 meters from its middle to its end

/** Is any part of it in view from here? */
export function isSeen(from, id) {
  const middle = at(id);
  const up = normalize(sub(middle, MOON.center));
  return [0, TIP, -TIP].some((high) => {
    const to = addScaled(middle, up, high);
    const far = distance(from, to);
    const ahead = normalize(sub(to, from));
    for (let along = 6; along < far - 6; along += 4) {
      const p = addScaled(from, ahead, along);
      if (distance(p, MOON.center) < MOON.radius) return false;
      if ([...CLIFFS, ...SPIRES].some(({ foot, tip, radius }) => distance(p, nearestOn(foot, tip, p)) < radius)) return false;
    }
    return true;
  });
}

/** The player: call it for its input each frame. It has `stuck`: the glass from which nothing is left to try, or null. */
export function createSeeing(game, { likes = () => 0, patience = 6 } = {}) {
  const { state } = game;
  const { ship } = state;
  const tried = new Map(SHARDS.map((id) => [id, new Set()]));
  let goal = null;
  let since = 0;
  const play = () => {
    const { way } = state.glass;
    const here = way.at(-1);
    if (here === GARDEN || !isDark(state)) return { steerX: 0, steerY: 0 };
    if (goal && goal.from !== here) goal = null;
    const to = sub(at(here), ship.position);
    let input = { steerX: 0, steerY: 0, brake: true };
    const look = (at) => { const way = sub(at, ship.position); return { steerX: clamp(-turnTo(ship.yaw, yawOf(way)) * 2.4, -1, 1), steerY: clamp((pitchOf(way) - ship.pitch) * 2.4, -1, 1) }; };
    if (goal?.from !== here && length(to) > 45) { // over the moon rather than through it
      const height = distance(ship.position, MOON.center) - MOON.radius;
      const up = normalize(sub(ship.position, MOON.center));
      const aim = length(to) > 90 && height < 130 ? addScaled(at(here), up, 90) : at(here);
      input = { ...look(aim), thrust: dot(normalize(sub(aim, ship.position)), scale({ x: Math.sin(ship.yaw) * Math.cos(ship.pitch), y: -Math.sin(ship.pitch), z: Math.cos(ship.yaw) * Math.cos(ship.pitch) }, -1)) > 0.8, brake: length(to) < 75 };
    } else if (goal?.from !== here) {
      const open = [...SHARDS, GARDEN].filter((id) => !way.includes(id) && !tried.get(here).has(id) && isSeen(ship.position, id));
      if (!open.length) { play.stuck = here; return input; }
      goal = { from: here, to: open.sort((a, b) => likes(a) - likes(b))[0] };
      tried.get(here).add(goal.to);
      since = state.time;
    } else {
      input = { ...look(at(goal.to)), give: true, brake: true };
      if (state.time - since > patience) { input.give = false; goal = null; }
    }
    return input;
  };
  play.stuck = null;
  return play;
}

/** Plays until the garden is awake, or nothing is left to try. @returns `{ moves, stuck }` */
export function playBySight(game, { likes, seconds = 400 }) {
  const play = createSeeing(game, { likes });
  const moves = [];
  const until = game.state.time + seconds;
  while (isDark(game.state) && !play.stuck && game.state.time < until) {
    game.step(1 / 40, play());
    for (const { type, from, to } of game.events.splice(0)) if (type === 'bent') moves.push(`${from}>${to}`);
  }
  return { moves, stuck: isDark(game.state) ? game.state.glass.way.at(-1) : null };
}

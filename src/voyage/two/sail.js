// What stars do to a ship: their light in its leaves carries it, and their weight tugs at it and
// swings it around. Pure. All the numbers are in tuning.js, under `sail` and `pull`.

import { addScaled, cross, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { clamp, facing, nearestOn, smooth, toward } from '../rules/math.js';
import { at as positionOf, NURSERY, PILLARS, PORT, SLOW, THINGS, twinAt, TWINS } from './map.js';

const BURNED = THINGS.filter(({ kind }) => kind === 'dead');
/** How brightly a burned-out star flares, `seconds` after I gave it light. */
export function flareAt(seconds) {
  const { after, rises, holds, fades } = T.flare;
  return smooth(after, after + rises, seconds) * (1 - smooth(after + rises + holds, after + rises + holds + fades, seconds));
}

/**
 * Everything near that shines or tugs: `{ id, center, radius, rgb, light, reach, weight }`. `light` is how
 * bright it is, and `reach` how far its light still fills a leaf.
 */
export function starsOf(state) {
  return [
    { id: 'port', center: PORT.center, radius: PORT.radius, light: 1, reach: 1900, weight: 1 },
    { id: 'pink', center: positionOf('nursery-star'), radius: 60, light: 0.95, reach: 980, weight: 0.8, shaded: true },
    ...[0, 1].map((which) => ({ id: which ? 'green' : 'blue', center: twinAt(which, state.turned), radius: TWINS.radii[which], light: 0.9, reach: 1250, weight: 1.15 })),
    { id: 'hole', center: SLOW.center, radius: SLOW.edge * 1.25, light: 0.55, reach: 1150, weight: 1.7, around: 8 },
    ...BURNED.filter(({ id }) => state.things[id].awake).map(({ id, position, radius }) => ({ id, center: position, radius, light: flareAt(state.things[id].since), reach: T.flare.reach, weight: 0 })),
  ];
}

/** Does a pillar stand between a star and me? 0 to 1. */
export function shadeAt(position, star) {
  let shade = 0;
  if (distance(position, NURSERY.center) > NURSERY.reach * 1.2) return shade;
  for (const { foot, tip, radius } of PILLARS) {
    // Where the way of the light comes nearest to the pillar.
    const way = sub(position, star);
    for (const t of [0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
      const p = addScaled(star, way, t);
      shade = Math.max(shade, 1 - smooth(radius * 0.8, radius * 1.25, distance(p, nearestOn(foot, tip, p))));
    }
  }
  return shade;
}

export const freshSail = () => ({ light: 0, open: 0, power: 0, turn: 0, flutter: 0, way: vec(0, 0, -1), good: 0, wrong: 0, flare: false });
export const freshSwing = () => ({ charge: 0, around: null, turned: 0, last: null });

/** The light here, and what my leaves make of it. @returns `carry` for `fly` */
export function sail(state, dt, stars, { held = false } = {}) {
  const { ship, sail: now, swing } = state;
  const S = T.sail;
  let wind = vec();
  for (const star of stars) {
    if (!star.light) continue;
    const away = sub(ship.position, star.center);
    const far = length(away);
    if (far > star.reach) continue;
    let strength = star.light * (1 - smooth(star.radius * 3, star.reach, far)) ** 0.8;
    if (star.shaded) strength *= 1 - shadeAt(ship.position, star.center);
    wind = addScaled(wind, away, strength / far);
  }
  now.flare = stars.some(({ reach, center, weight, light: shines }) => weight === 0 && shines > 0.2 && distance(center, ship.position) < reach * 0.8);
  const light = Math.min(1, length(wind));
  if (light > 0.02) now.way = normalize(wind);
  now.light += (light - now.light) * toward(dt, 3);
  now.turn = dot(facing(ship.yaw, ship.pitch), now.way); // 1 straight away from the star, -1 into its light
  const caught = now.turn >= 0 ? S.across + (1 - S.across) * now.turn : S.across * (1 - smooth(0, S.against, -now.turn));
  now.flutter = now.light * smooth(S.against * 0.5, S.against * 1.3, -now.turn);
  const free = held || state.rest.at || state.give.on ? 0 : 1;
  now.open += (free * now.light - now.open) * toward(dt, S.eases);
  now.power += (free * now.light * caught - now.power) * toward(dt, S.eases);
  now.good = now.power > 0.45 && now.turn > 0.45 ? now.good + dt : now.good;
  now.wrong = !held && now.light > 0.3 && now.turn < -S.against ? now.wrong + dt : 0;
  const top = 1 + S.speed * now.power - S.slows * now.light * Math.max(0, -now.turn) + T.pull.speed * swing.charge;
  const own = T.flight.topSpeed[state.grown.roots];
  return { top: top * (1 - (1 - T.calm.speed) * (state.calm ?? 0)), speed: own * (S.push * (1 + S.speed) * now.power + 0.8 * swing.charge) };
}

/** The tug of everything heavy, and the speed won by going around it. @returns an acceleration */
export function pull(state, dt, stars, emit = () => {}) {
  const { ship, swing } = state;
  const P = T.pull;
  let tug = vec();
  let nearest = null;
  for (const star of stars) {
    if (!star.weight) continue;
    const to = sub(star.center, ship.position);
    const far = Math.max(1, length(to));
    const near = star.radius * P.near;
    tug = addScaled(tug, to, Math.min(P.most, P.strength * star.weight * (near / far) ** 2) * (1 - smooth(star.radius * 9, star.radius * 13, far)) / far);
    if (far < star.radius * (star.around ?? P.reach) && (!nearest || far / star.radius < nearest.share)) nearest = { star, far, share: far / star.radius };
  }
  // How far I have gone around it, always in the same sense.
  const before = swing.charge;
  let around = 0;
  if (nearest) {
    const from = sub(ship.position, nearest.star.center);
    const turning = scale(cross(from, ship.velocity), 1 / (nearest.far * nearest.far)); // radians a second
    if (swing.around !== nearest.star.id) Object.assign(swing, { around: nearest.star.id, turned: 0, last: null });
    if (swing.last && dot(swing.last, turning) < 0) swing.turned = 0;
    swing.last = turning;
    around = length(turning) * dt;
    swing.turned += around;
  } else Object.assign(swing, { around: null, turned: 0, last: null });
  const won = around > 0 ? smooth(0.15, 1, swing.turned / P.swing) : 0;
  const fades = dt / P.lasts * (won > 0 ? 1 - P.steady : 1);
  swing.charge = clamp(Math.max(swing.charge - fades, Math.min(won, swing.charge + dt * 0.8)));
  if (before < 0.6 && swing.charge >= 0.6) emit('swing', { around: swing.around });
  return tug;
}

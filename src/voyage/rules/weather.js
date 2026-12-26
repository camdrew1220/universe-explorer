// The Storm Giant's wind and where it blows. Pure.

import { add, distance, dot, length, normalize, scale, sub, vec } from '../../core/vec3.js';
import { TUNING as T } from '../tuning.js';
import { STORM } from './map.js';
import { smooth } from './math.js';

const HIGH = 620; // meters over the clouds where the storm is gone
const EDGE = Math.cos((50 * Math.PI) / 180); // it covers the top of the world
const CALM = [90, 170]; // still air around a shelter, and where the storm is full again

/** How strong the storm is here, 0 to 1. @param shelters things with still air around them */
export function stormAt(p, shelters) {
  const away = sub(p, STORM.center);
  const far = length(away);
  const high = far - STORM.radius;
  if (high > HIGH) return 0;
  const cover = smooth(EDGE - 0.02, EDGE + 0.09, away.y / far);
  let calm = 1;
  for (const { position } of shelters) calm = Math.min(calm, smooth(CALM[0], CALM[1], distance(p, position)));
  return cover * calm * (1 - smooth(HIGH * 0.75, HIGH, high));
}

/** The push of the air, in meters a second each second. */
export function windAt(p, time, storm) {
  if (storm <= 0) return vec();
  const { wind, ceiling, fall } = T.storm;
  const out = normalize(sub(p, STORM.center));
  const high = distance(p, STORM.center) - STORM.radius;
  // Slow rolls that cross each other, so every gust can be felt coming and leaned into.
  const roll = (a, b, c) => Math.sin(time * a + p.x * 0.011 * b + p.z * 0.009 * c);
  const gust = 0.45 + 0.55 * roll(0.7, 1, -1) * roll(0.31, -0.6, 0.8);
  let push = vec(roll(0.53, 0.7, 1.1), 0.35 * roll(0.8, 1.3, 0.4), 0.7 * roll(0.41, -1.2, 0.5));
  push = scale(push, wind * gust * storm);
  const level = add(push, scale(out, -dot(push, out) * 0.7));
  const down = smooth(ceiling, ceiling + 160, high) * fall;
  const up = (1 - smooth(20, 55, high)) * fall * 0.9;
  return add(level, scale(out, (up - down) * storm));
}

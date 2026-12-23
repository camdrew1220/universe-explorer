// Swept collision. Checks the whole path of a step against every body, so the
// ship cannot skip through a planet between two frames at any speed.

import { displacementKm, moveKm, toFrame } from './frames.js';
import { addScaled, dot, length } from './vec3.js';

/** Closest the ship may come to a body's center. */
export const clearanceRadiusKm = (body) => body.radiusKm + (body.cloudTopKm ?? 0) + Math.max(1, body.radiusKm * 0.02);

/** Distance along unit `direction` to a sphere, or Infinity. 0 if inside and moving in. */
export function distanceToSphere(origin, direction, center, radius) {
  const toCenter = displacementKm(origin, center);
  const along = dot(toCenter, direction);
  if (along <= 0) return Infinity; // moving away
  // The perpendicular offset keeps precision that b*b - 4ac would lose far away.
  const miss = length(addScaled(toCenter, direction, -along));
  if (miss >= radius) return Infinity;
  return Math.max(0, along - Math.sqrt((radius - miss) * (radius + miss)));
}

/**
 * Move `distanceKm` along `direction`, stopping at the first body in the way.
 * Positions may be in any frames.
 * @returns {{position, movedKm: number, hit: object|null}}
 */
export function sweep(origin, direction, distanceKm, bodies) {
  let movedKm = distanceKm;
  let hit = null;
  for (const body of bodies) {
    const reach = distanceToSphere(origin, direction, body.position, clearanceRadiusKm(body));
    if (reach < movedKm) {
      movedKm = reach;
      hit = body;
    }
  }
  // A stop is worked out in the body's own frame, where a step is finest.
  const from = hit ? toFrame(origin, hit.position.frame ?? 'solar') : origin;
  return { position: moveKm(from, direction, movedKm), movedKm, hit };
}

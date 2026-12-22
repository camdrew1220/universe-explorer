// Swept collision. Checks the whole path of a step against every body, so the
// ship cannot skip through a planet between two frames at any speed.

import { addScaled, dot, length, sub } from './vec3.js';

/** Closest the ship may come to a body's center. */
export const clearanceRadiusKm = (body) => body.radiusKm + (body.cloudTopKm ?? 0) + Math.max(1, body.radiusKm * 0.02);

/** Distance along unit `direction` to a sphere, or Infinity. 0 if inside and moving in. */
export function distanceToSphere(origin, direction, center, radius) {
  const toCenter = sub(center, origin);
  const along = dot(toCenter, direction);
  if (along <= 0) return Infinity; // moving away
  // The perpendicular offset keeps precision that b*b - 4ac would lose far away.
  const miss = length(addScaled(toCenter, direction, -along));
  if (miss >= radius) return Infinity;
  return Math.max(0, along - Math.sqrt((radius - miss) * (radius + miss)));
}

/**
 * Move `distanceKm` along `direction`, stopping at the first body in the way.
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
  return { position: addScaled(origin, direction, movedKm), movedKm, hit };
}

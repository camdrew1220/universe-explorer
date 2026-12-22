// How much of the Sun's disk is in view, and how much sunlit ground fills the
// eye. Pure math, so Node can test it.

import { cross, dot, length } from '../core/vec3.js';

const angularRadius = (radiusKm, distanceKm) => Math.asin(Math.min(1, radiusKm / Math.max(distanceKm, 1e-9)));

export const angleBetween = (a, b) => Math.atan2(length(cross(a, b)), dot(a, b));

/** Share of a small disk of radius `a` hidden by a disk of radius `b`. */
export function coveredShare(a, b, separation) {
  if (separation >= a + b) return 0;
  if (separation <= b - a) return 1;
  if (separation <= a - b) return (b / a) ** 2;
  const angleA = Math.acos((separation ** 2 + a ** 2 - b ** 2) / (2 * separation * a));
  const angleB = Math.acos((separation ** 2 + b ** 2 - a ** 2) / (2 * separation * b));
  const overlap = a ** 2 * (angleA - Math.sin(2 * angleA) / 2) + b ** 2 * (angleB - Math.sin(2 * angleB) / 2);
  return overlap / (Math.PI * a ** 2);
}

/**
 * Visible share of the Sun, 0 to 1. Vectors run from the camera, in km.
 * Eclipses by two bodies at once are multiplied, which is close enough.
 */
export function sunVisibility(sun, blockers) {
  const sunDistance = length(sun.relative);
  const sunRadius = angularRadius(sun.radiusKm, sunDistance);
  let visible = 1;
  for (const { relative, radiusKm } of blockers) {
    const bodyDistance = length(relative);
    if (bodyDistance >= sunDistance) continue;
    const radius = angularRadius(radiusKm, bodyDistance);
    visible *= 1 - coveredShare(sunRadius, radius, angleBetween(relative, sun.relative));
  }
  return visible;
}

/** Share of the whole sky, 0 to 0.5, covered by the sunlit part of a body. */
export function litSkyShare(relative, radiusKm, sunRelative) {
  const radius = angularRadius(radiusKm, length(relative));
  const towardCamera = { x: -relative.x, y: -relative.y, z: -relative.z };
  const towardSun = {
    x: sunRelative.x - relative.x, y: sunRelative.y - relative.y, z: sunRelative.z - relative.z,
  };
  const litShare = (1 + Math.cos(angleBetween(towardCamera, towardSun))) / 2;
  return ((1 - Math.cos(radius)) / 2) * litShare;
}

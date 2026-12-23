// Light from worlds too small to see as disks. Pure math.

import { AU_KM } from '../core/units.js';

/** Share of full brightness at a phase angle in radians, for a matte sphere. */
export const matteSpherePhase = (angle) => (Math.sin(angle) + (Math.PI - angle) * Math.cos(angle)) / Math.PI;

/** Apparent magnitude of a sunlit body, as astronomers measure it. Lower is brighter. */
export function apparentMagnitude({ albedo, radiusKm, sunKm, viewerKm, phaseAngle }) {
  const share = albedo * matteSpherePhase(phaseAngle) * (radiusKm / viewerKm) ** 2 * (AU_KM / sunKm) ** 2;
  return share > 0 ? -26.74 - 2.5 * Math.log10(share) : Infinity;
}

/** Magnitude of the Sun from a distance. */
export const sunMagnitude = (viewerKm) => -26.74 + 5 * Math.log10(viewerKm / AU_KM);

/** HDR brightness of the Sun as a point. The star field fades to the same curve (src/sky/star-look.js). */
export function sunBrightness(magnitude) {
  const t = Math.min(1, Math.max(0, (-magnitude - 8) / 8.7));
  const near = t * t * (3 - 2 * t);
  return Math.min(14, 4.6 * 10 ** (-0.4 * 0.68 * magnitude)) * (1 - near) + 60 * 10 ** (-0.02 * (magnitude + 26.74)) * near;
}

/**
 * HDR brightness of a point of light. This is the same curve the star field
 * uses (src/sky/stars.js), so a planet and a star of equal magnitude match.
 * Worlds fainter than the eye could find fade out.
 */
export function pointBrightness(magnitude) {
  if (magnitude > 9) return 0;
  return Math.min(14, 4.6 * 10 ** (-0.4 * 0.68 * magnitude)) * Math.min(1, (9 - magnitude) / 2);
}

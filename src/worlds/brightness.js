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

/**
 * HDR brightness of a point about 2 pixels wide. The range is compressed, as
 * eyes and star charts do: 5 magnitudes are a factor of 100 in light but about
 * a factor of 8 here. Below magnitude 8 a point fades out.
 */
export function pointBrightness(magnitude) {
  if (magnitude > 9) return 0;
  const fade = Math.min(1, (9 - magnitude) / 2);
  return Math.min(6, 1.1 * 10 ** (-0.18 * magnitude)) * fade;
}

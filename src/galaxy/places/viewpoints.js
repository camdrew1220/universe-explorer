// The galaxy itself, as a place to go: a viewpoint high above it. Owned by the flight and
// interface area. The record format is in CLAUDE.md.

import { directionFromGalactic } from '../../core/frames.js';
import { add, normalize, scale } from '../../core/vec3.js';

const NORTH = directionFromGalactic(0, 90);

/** A direction from the center of the galaxy: degrees above the disk, and around it from the Sun's side. */
const above = (degrees, around) => {
  const up = (degrees * Math.PI) / 180;
  return normalize(add(scale(NORTH, Math.sin(up)), scale(directionFromGalactic(180 - around, 0), Math.cos(up))));
};

export const VIEWPOINTS = [
  {
    id: 'milky-way', name: 'The Milky Way', kind: 'galaxy', group: 'galaxy', at: { x: 0, y: 0, z: 0 }, radiusLy: 52000, solid: false,
    viewingLy: 82000, arriveFrom: above(52, 70), arriveUp: NORTH,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -21.9, redness: 0.42, up: NORTH, luck: 0.21 }, // how it looks from other galaxies
    note: 'Nobody has ever seen our galaxy from outside, because no spacecraft has gone anywhere near this far. Its size, bar and arms follow what we have measured from inside. Where each cloud and cluster lies is filled in.',
  },
];

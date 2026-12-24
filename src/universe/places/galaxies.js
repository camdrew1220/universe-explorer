// Real galaxies, each at its measured place. The record format is in CLAUDE.md.

import { diskAxes } from '../tilt.js';

const ANDROMEDA = { ra: 10.6847, dec: 41.2687 };
/** Tilted 77.5 degrees, its long side 38 degrees from north toward east, its northwestern edge nearer to us. */
export const ANDROMEDA_AXES = diskAxes({ ...ANDROMEDA, inclination: 77.5, angle: 38, near: 308 });

export const GALAXIES = [
  {
    id: 'andromeda', name: 'Andromeda Galaxy', kind: 'galaxy', group: 'galaxies', at: { ...ANDROMEDA, mly: 2.5 }, radiusLy: 76000,
    viewingLy: 215000,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -22.6, redness: 0.5, up: ANDROMEDA_AXES[2], luck: 0.7 },
    scene: () => import('../galaxies/andromeda.js'),
    note: 'Its place, size, tilt, colors and rings of dust are measured. Telescopes can only see it from our side, so its depth, and where each cloud lies, are filled in.',
    also: ['M31', 'Messier 31', 'NGC 224'],
    summary: 'The nearest large galaxy to our own, and a little larger. In a few billion years the two may drift together and merge.',
    seen: 'It is the farthest thing most people can see without a telescope: from a dark place, a faint smudge wider than the Moon.',
    rows: [['Stars', 'About 1 trillion']],
  },
];

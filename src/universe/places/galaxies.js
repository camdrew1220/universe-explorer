// Real galaxies, each at its measured place. The record format is in CLAUDE.md, and where each
// number comes from is in CREDITS.md and in DECISIONS.md, "Universe: real galaxies".

import { diskAxes } from '../tilt.js';

const turned = (at, tilt) => ({ at, axes: diskAxes({ ...at, ...tilt }) });

const ANDROMEDA = { ra: 10.6847, dec: 41.2687, mly: 2.5 };
/** Tilted 77.5 degrees, its long side 38 degrees from north toward east, its northwestern edge nearer to us. */
export const ANDROMEDA_AXES = diskAxes({ ...ANDROMEDA, inclination: 77.5, angle: 38, near: 308 });
export const M110 = turned({ ra: 10.0921, dec: 41.6853, mly: 2.63 }, { inclination: 65, angle: 170 });
export const M32 = turned({ ra: 10.6743, dec: 40.8652, mly: 2.48 }, { inclination: 40, angle: 170 });
/** Nearly seen from above; the northeastern edge is nearer. */
export const LARGE_CLOUD = turned({ ra: 80.5, dec: -69.4, mly: 0.1617 }, { inclination: 34, angle: 130, near: 40 });
/** Not a disk but a long, torn lump, its northeastern end nearer. Its axes only follow its bar on the sky. */
export const SMALL_CLOUD = turned({ ra: 14.5, dec: -72.8, mly: 0.2037 }, { inclination: 0, angle: 45, near: 135 });
/** Nearly from the side. The southeastern cone of gas points a little toward us. */
export const CIGAR = turned({ ra: 148.9685, dec: 69.6797, mly: 11.8 }, { inclination: 80, angle: 66, near: 336 });
/** 6 degrees from the side; the near half of the dust crosses just south of the middle. */
export const SOMBRERO = turned({ ra: 189.9976, dec: -11.6231, mly: 31.1 }, { inclination: 84, angle: 90, near: 180 });
export const M87 = turned({ ra: 187.7059, dec: 12.3911, mly: 54 }, { inclination: 40, angle: 155, near: 245 });
export const ANTENNAE = turned({ ra: 180.4730, dec: -18.8780, mly: 69 }, { inclination: 0, angle: 0 });
export const CARTWHEEL = turned({ ra: 9.4213, dec: -33.7163, mly: 420 }, { inclination: 40, angle: 129, near: 219 });

const HIDDEN_SIDE = 'Telescopes can only see it from our side, so its depth is filled in.';

const BRIGHTER = 'Shown far brighter than your eyes would see.';

export const GALAXIES = [
  {
    id: 'andromeda', name: 'Andromeda Galaxy', kind: 'galaxy', group: 'galaxies', at: ANDROMEDA, radiusLy: 76000,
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
  {
    id: 'm32', name: 'Messier 32', kind: 'galaxy', group: 'galaxies', at: M32.at, radiusLy: 3300,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -17.3, redness: 0.95, up: M32.axes[2], luck: 0.8, within: 'andromeda' },
    note: 'Its place on the sky, size and brightness are measured. How far it lies in front of Andromeda is uncertain, and its single stars are filled in.',
    also: ['M32', 'NGC 221'],
  },
  {
    id: 'm110', name: 'Messier 110', kind: 'galaxy', group: 'galaxies', at: M110.at, radiusLy: 8300,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -17.2, redness: 0.9, up: M110.axes[2], luck: 0.3, within: 'andromeda' },
    note: 'Its place, size, brightness and two small clouds of dust are measured. Its depth and single stars are filled in.',
    also: ['M110', 'NGC 205'],
  },
  {
    id: 'large-magellanic-cloud', name: 'Large Magellanic Cloud', kind: 'galaxy', group: 'galaxies', at: LARGE_CLOUD.at, radiusLy: 16000,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -18.7, redness: 0.12, up: LARGE_CLOUD.axes[2], luck: 0.4, inSkyMap: true },
    scene: () => import('../galaxies/large-magellanic-cloud.js'),
    note: `Its stars, dust and tilt are measured. ${HIDDEN_SIDE}`,
    also: ['LMC'],
  },
  {
    id: 'small-magellanic-cloud', name: 'Small Magellanic Cloud', kind: 'galaxy', group: 'galaxies', at: SMALL_CLOUD.at, radiusLy: 9500,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -17.1, redness: 0.12, up: SMALL_CLOUD.axes[2], luck: 0.4, inSkyMap: true },
    scene: () => import('../galaxies/small-magellanic-cloud.js'),
    note: 'Its stars and dust are measured, and so is roughly how deep it is: far deeper than it looks from Earth. The exact shape in depth is filled in.',
    also: ['SMC', 'NGC 292'],
  },
  {
    id: 'cigar', name: 'Cigar Galaxy', kind: 'galaxy', group: 'galaxies', at: CIGAR.at, radiusLy: 19000,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -20.6, redness: 0.45, up: CIGAR.axes[2], luck: 0.4 },
    scene: () => import('../galaxies/cigar.js'),
    note: `Its place, size, tilt, dust and red gas are measured. ${HIDDEN_SIDE}`,
    also: ['M82', 'Messier 82', 'NGC 3034'],
  },
  {
    id: 'sombrero', name: 'Sombrero Galaxy', kind: 'galaxy', group: 'galaxies', at: SOMBRERO.at, radiusLy: 45000,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -22.6, redness: 0.6, up: SOMBRERO.axes[2], luck: 0.6 },
    scene: () => import('../galaxies/sombrero.js'),
    note: `Its place, size, tilt, glow and ring of dust are measured. ${HIDDEN_SIDE}`,
    also: ['M104', 'Messier 104', 'NGC 4594'],
  },
  {
    id: 'm87', name: 'M87', kind: 'galaxy', group: 'galaxies', at: M87.at, radiusLy: 66000,
    viewingLy: 105000,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -23.0, redness: 1, up: M87.axes[2], luck: 0.9 },
    scene: () => import('../galaxies/m87.js'),
    note: 'Its place, size, glow and the knots of its jet are measured. How far the jet leans toward us, and where each star cluster lies, are filled in.',
    also: ['Messier 87', 'Virgo A', 'NGC 4486'],
  },
  {
    id: 'antennae', name: 'Antennae Galaxies', kind: 'galaxy', group: 'galaxies', at: ANTENNAE.at, radiusLy: 170000,
    viewingLy: 380000,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -22.3, redness: 0.2, up: ANTENNAE.axes[2], luck: 0.8 },
    scene: () => import('../galaxies/antennae.js'),
    note: 'Their place, shape, star clusters and dust are measured as seen from Earth. How the two galaxies and their tails reach toward us and away follows computer models of the collision.',
    also: ['NGC 4038', 'NGC 4039', 'Arp 244'],
  },
  {
    id: 'cartwheel', name: 'Cartwheel Galaxy', kind: 'galaxy', group: 'galaxies', at: CARTWHEEL.at, radiusLy: 75000,
    viewingLy: 235000,
    label: 'modeled', drawn: true,
    galaxy: { magnitude: -21.6, redness: 0.15, up: CARTWHEEL.axes[2], luck: 0.4 },
    scene: () => import('../galaxies/cartwheel.js'),
    note: `Its ring, spokes, size and tilt are measured. ${HIDDEN_SIDE}`,
    also: ['ESO 350-40'],
  },
].map((place) => ({ ...place, note: `${place.note} ${BRIGHTER}` }));

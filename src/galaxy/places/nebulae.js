// Real nebulae and the black hole at the center of the galaxy. The record format is in
// CLAUDE.md. Sources are in CREDITS.md under "Galaxy: nebulae".

import { PULSAR_AXIS, PULSAR_VIEW } from '../nebulae/pulsar-axis.js';
import { EAGLE_UP, PILLARS_AT, along, axesAt } from '../nebulae/sky-axes.js';
import { DISK_AXIS, DISK_VIEW } from '../black-hole/axis.js';
import { KM_PER_LIGHT_YEAR } from '../../core/frames.js';
import { scale } from '../../core/vec3.js';

const EAGLE = axesAt(274.7, -13.807, EAGLE_UP);

const DEPTH_NOTE = 'Its place and size are measured. We only see it from one side, so its depth is Modeled. The colors are those of telescope pictures, far brighter than eyes would see.';
// The telescope pictures are sharpest from Earth's side, so that is where the ship arrives:
// 5 degrees to one side of it, which leaves room for a curve on the way in.
const nebula = (id, name, ra, dec, ly, radiusLy, extra = {}) => ({
  id, name, kind: 'nebula', group: 'nebulae', at: { ra, dec, ly }, radiusLy, label: 'modeled', note: DEPTH_NOTE, arriveFrom: along(axesAt(ra, dec), [-0.07, 0.05, 1]), ...extra,
});

export const NEBULAE = [
  nebula('orion-nebula', 'Orion Nebula', 83.8221, -5.3911, 1344, 11, { drawn: true, viewingLy: 16, scene: () => import('../nebulae/orion.js') }),
  nebula('eagle-nebula', 'Eagle Nebula', 274.7, -13.807, 5700, 30, { drawn: true, arriveUp: EAGLE[1], viewingLy: 50, scene: () => import('../nebulae/eagle.js') }),
  {
    // Part of the Eagle's own scene, with a view of its own.
    id: 'pillars-of-creation', name: 'Pillars of Creation', kind: 'nebula', group: 'nebulae', radiusLy: 2.8, drawn: true,
    at: { near: 'eagle-nebula', offsetKm: () => scale(along(EAGLE, PILLARS_AT), KM_PER_LIGHT_YEAR) },
    arriveFrom: along(EAGLE, [0.12, -0.06, 1]), arriveUp: EAGLE[1], viewingLy: 8.5, label: 'modeled',
    note: 'Their outline and the light on their near side come from Webb. How deep each one lies is Modeled.',
  },
  nebula('carina-nebula', 'Carina Nebula', 161.265, -59.684, 7500, 85, { drawn: true, viewingLy: 125, scene: () => import('../nebulae/carina.js') }),
  nebula('ring-nebula', 'Ring Nebula', 283.3962, 33.0292, 2570, 1.3, { drawn: true, scene: () => import('../nebulae/ring.js') }),
  nebula('helix-nebula', 'Helix Nebula', 337.4107, -20.8372, 650, 1.45, { drawn: true, scene: () => import('../nebulae/helix.js') }),
  nebula('crab-nebula', 'Crab Nebula', 83.6332, 22.0145, 6500, 5.5, { drawn: true, scene: () => import('../nebulae/crab.js') }),
  {
    id: 'crab-pulsar', name: 'Crab Pulsar', kind: 'neutron-star', group: 'nebulae', at: { near: 'crab-nebula', offsetKm: () => ({ x: 0, y: 0, z: 0 }) },
    radiusKm: 12, viewingKm: 260, arriveFrom: PULSAR_VIEW, arriveUp: PULSAR_AXIS, loadLy: 0.02, drawn: true, scene: () => import('../nebulae/pulsar.js'), label: 'modeled', note: 'Its spin is measured. Its size comes from theory, and its look is filled in. It is shown as in a long exposure, because it really flashes 30 times a second.',
  },
  {
    // Radius of the event horizon for 4.15 million Suns, the mass that goes with a distance of 26,670 light-years.
    id: 'sagittarius-a', name: 'Sagittarius A*', kind: 'black-hole', group: 'nebulae', at: { ra: 266.41683, dec: -29.00781, ly: 26670 },
    radiusKm: 1.227e7, viewingKm: 2.5e8, arriveFrom: DISK_VIEW, arriveUp: DISK_AXIS, loadLy: 60, drawn: true, scene: () => import('../black-hole/sagittarius.js'), label: 'modeled', note: 'Its place, mass and size are measured. The disk is based on the Event Horizon Telescope’s picture, and its glow is translated from radio waves.',
  },
];

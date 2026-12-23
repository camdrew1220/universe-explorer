// Real nebulae and the black hole at the center of the galaxy. The record format is in
// CLAUDE.md. Sources are in CREDITS.md under "Galaxy: nebulae".

import { PULSAR_AXIS, PULSAR_VIEW } from '../nebulae/pulsar-axis.js';
import { DISK_AXIS, DISK_VIEW } from '../black-hole/axis.js';

const DEPTH_NOTE = 'Its place, size and colors are measured. We only see it from one side, so its depth is Modeled.';
const nebula = (id, name, ra, dec, ly, radiusLy, extra = {}) => ({
  id, name, kind: 'nebula', group: 'nebulae', at: { ra, dec, ly }, radiusLy, label: 'modeled', note: DEPTH_NOTE, ...extra,
});

export const NEBULAE = [
  nebula('orion-nebula', 'Orion Nebula', 83.8221, -5.3911, 1344, 11, { drawn: true, scene: () => import('../nebulae/orion.js') }),
  nebula('eagle-nebula', 'Eagle Nebula', 274.7, -13.807, 5700, 30, { drawn: true, scene: () => import('../nebulae/eagle.js') }),
  nebula('carina-nebula', 'Carina Nebula', 161.265, -59.684, 7500, 85, { drawn: true, scene: () => import('../nebulae/carina.js') }),
  nebula('ring-nebula', 'Ring Nebula', 283.3962, 33.0292, 2570, 1.3, { drawn: true, scene: () => import('../nebulae/ring.js') }),
  nebula('helix-nebula', 'Helix Nebula', 337.4107, -20.8372, 650, 1.45, { drawn: true, scene: () => import('../nebulae/helix.js') }),
  nebula('crab-nebula', 'Crab Nebula', 83.6332, 22.0145, 6500, 5.5, { drawn: true, scene: () => import('../nebulae/crab.js') }),
  {
    id: 'crab-pulsar', name: 'Crab Pulsar', kind: 'neutron-star', group: 'nebulae', at: { near: 'crab-nebula', offsetKm: () => ({ x: 0, y: 0, z: 0 }) },
    radiusKm: 12, viewingKm: 260, arriveFrom: PULSAR_VIEW, arriveUp: PULSAR_AXIS, loadLy: 0.02, drawn: true, scene: () => import('../nebulae/pulsar.js'), label: 'modeled', note: 'Its spin is measured. Its size comes from theory, and its look is filled in.',
  },
  {
    // Radius of the event horizon for 4.15 million Suns, the mass that goes with a distance of 26,670 light-years.
    id: 'sagittarius-a', name: 'Sagittarius A*', kind: 'black-hole', group: 'nebulae', at: { ra: 266.41683, dec: -29.00781, ly: 26670 },
    radiusKm: 1.227e7, viewingKm: 2.5e8, arriveFrom: DISK_VIEW, arriveUp: DISK_AXIS, loadLy: 60, drawn: true, scene: () => import('../black-hole/sagittarius.js'), label: 'modeled', note: 'Its place, mass and size are measured. The disk is based on the Event Horizon Telescope’s picture.',
  },
];

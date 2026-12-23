// Regions we made up, on the far side of the galaxy, where dust and distance hide the most
// from us. The record format is in CLAUDE.md.
//
// `x, y, z` are light-years from the galactic center on J2000 ecliptic axes; `l, b, ly` are
// galactic longitude, latitude and distance from the Sun. The far side is l near 0 and
// ly between about 35,000 and 65,000.

import { CATHEDRAL_VIEW, LANTERN_VIEW, SEA_VIEW, UP } from '../imagined/views.js';

const region = (id, name, at, radiusLy, extra) => ({ id, name, kind: 'region', group: 'imagined', at, radiusLy, label: 'imagined', drawn: true, arriveUp: UP, ...extra });

// The Cathedral's card is in src/ui/place-facts.js.
export const IMAGINED = [
  region('cathedral', 'The Cathedral', { l: 8, b: -0.3, ly: 47000 }, 60, {
    arriveFrom: CATHEDRAL_VIEW, viewingLy: 76, loadLy: 1500,
    scene: () => import('../imagined/cathedral.js'),
    note: 'Made up, inspired by the dust pillars Webb and Hubble have seen. Nobody knows what is here.',
  }),
  region('still-sea', 'The Still Sea', { l: 352, b: 0.4, ly: 52000 }, 47, {
    arriveFrom: SEA_VIEW, viewingLy: 48, loadLy: 1500,
    scene: () => import('../imagined/still-sea.js'),
    note: 'Made up, inspired by the waves seen on clouds in Orion. Nobody knows what is here.',
    summary: 'A floor of cloud nearly 100 light-years across, rolled into long waves by a wind of hot gas and then left in peace. '
      + 'A blue cluster stands low over the horizon like a moon and lays a path of light across it.',
    seen: 'The rippled clouds of Orion, seen by Spitzer; the wind-swept edge of the Horsehead Nebula, seen by Webb; and blue starlight scattered by dust, as around the Pleiades.',
  }),
  region('lantern', 'The Lantern', { l: 1.5, b: 0.6, ly: 43500 }, 17, {
    arriveFrom: LANTERN_VIEW, viewingLy: 36,
    scene: () => import('../imagined/lantern.js'),
    note: 'Made up, inspired by the shells of dust Webb and Hubble have seen around dying stars. Nobody knows what is here.',
    summary: 'A dying star has breathed out shell after shell of glowing dust, each inside the last. '
      + 'Every shell is torn in its own places, so the light escapes in beams. You can fly through all of them to the pair of stars in the middle.',
    seen: 'The 17 dust rings of the double star WR 140, seen by Webb; the Cat’s Eye Nebula and the beams of the Egg Nebula, seen by Hubble.',
  }),
];

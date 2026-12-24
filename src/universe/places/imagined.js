// Imagined galaxies, far beyond what is mapped, each with a second viewpoint worth finding.
// The record format is in CLAUDE.md.

import {
  BELL_MIDDLE, DRIFTER_AT, DRIFTER_AXES, HEARTH_AT, HEARTH_AXES, TEMPEST_AT, TEMPEST_AXES, along, offsetIn,
} from '../imagined/views.js';

const galaxy = (id, name, at, axes, extra) => ({
  id, name, kind: 'galaxy', group: 'imagined', at, label: 'imagined', drawn: true, arriveUp: axes[2], ...extra,
});
/** A place inside one of them, drawn by its scene. `place` is in thousands of light-years from the middle. */
const viewpoint = (id, name, near, axes, place, extra) => ({
  id, name, kind: 'region', group: 'imagined', at: { near, offsetKm: () => offsetIn(axes, place) }, label: 'imagined', drawn: true, arriveUp: axes[2], ...extra,
});

export const IMAGINED_GALAXIES = [
  galaxy('pale-drifter', 'The Pale Drifter', DRIFTER_AT, DRIFTER_AXES, {
    radiusLy: 400000, viewingLy: 0.95e6, arriveFrom: along(DRIFTER_AXES, [1, 0.35, -0.3]),
    scene: () => import('../imagined/drifter.js'),
    galaxy: { magnitude: -21.8, redness: 0.3, up: DRIFTER_AXES[2], shapeless: true },
    note: 'Made up, inspired by the jellyfish galaxies that Hubble has seen. Nobody knows what is here.',
    also: ['jellyfish galaxy'],
    summary: 'A pale, silent bell of stars, drifting through the hot gas of a galaxy cluster. That gas blows against it like a wind and combs its own gas out into long strands, '
      + 'where new stars are born far from any galaxy. Nobody has ever seen one this large, or this even.',
    seen: 'Jellyfish galaxies are real. The one called ESO 137-001 trails gas for 260,000 light-years, with bright young stars in its strands, seen by Hubble.',
    rows: [['Length', 'About 800,000 light-years'], ['Newest stars', 'In its tentacles']],
  }),
  viewpoint('beneath-the-bell', 'Beneath the Bell', 'pale-drifter', DRIFTER_AXES, [0, 0, BELL_MIDDLE], {
    radiusLy: 100000, viewingLy: 190000, arriveFrom: along(DRIFTER_AXES, [0.42, -0.2, -0.9]),
    note: 'Made up, inspired by the jellyfish galaxies that Hubble has seen. Nobody knows what is here.',
    summary: 'Between the tentacles, looking up into the bell. The strands around you are gas that has cooled enough to make stars, each knot a cluster only a few million years old.',
    seen: 'Hubble and the Very Large Telescope have found knots of newborn stars all along the tails of real jellyfish galaxies.',
  }),

  galaxy('tempest', 'The Tempest', TEMPEST_AT, TEMPEST_AXES, {
    radiusLy: 250000, viewingLy: 560000, arriveFrom: along(TEMPEST_AXES, [0.7, -0.35, 0.62]),
    scene: () => import('../imagined/tempest.js'),
    galaxy: { magnitude: -23, redness: 0.4, up: TEMPEST_AXES[2], shapeless: true },
    note: 'Made up, inspired by colliding galaxies that Hubble and Webb have seen. Nobody knows what is here.',
    also: ['colliding galaxies', 'merger'],
    summary: 'Three galaxies tearing each other apart. Their pull has drawn out long tails of stars. Where their gas collides it glows red in walls taller than a galaxy, '
      + 'and behind those walls new stars light up by the million. Two of the three hearts have already met.',
    seen: 'The Antennae and their long tails; the wall of shocked gas in Stephan’s Quintet, which is larger than the Milky Way; '
      + 'and the twin black holes of 3C 75, whose jets wind around each other.',
    rows: [['Galaxies', '3, soon to be 1'], ['Black holes', '2 at the center, circling']],
  }),
  viewpoint('duel', 'The Duel', 'tempest', TEMPEST_AXES, [0, 0, 0], {
    radiusLy: 26, viewingLy: 68, arriveFrom: along(TEMPEST_AXES, [0.8, 0.5, 0.42]), loadLy: 3000,
    scene: () => import('../imagined/duel.js'),
    note: 'Made up, inspired by pairs of black holes and by the rings of dust seen around single ones. Nobody knows what is here.',
    also: ['black holes', 'binary black hole'],
    summary: 'Two black holes, each a billion times as heavy as the Sun and only 15 light-years apart. Each hides in a thick ring of dust and gas, lit from inside by what is falling in. '
      + 'They circle each other once in about 20,000 years. Their jets turn with them, which winds the two into a corkscrew.',
    seen: 'Rings of dust and gas around black holes, seen by ALMA; the jet of M87; and pairs of black holes in merging galaxies such as NGC 6240.',
    rows: [['Mass', 'About 1 billion Suns each'], ['One turn', 'About 20,000 years']],
  }),

  galaxy('hearth', 'The Hearth', HEARTH_AT, HEARTH_AXES, {
    radiusLy: 330000, viewingLy: 780000, arriveFrom: along(HEARTH_AXES, [1, -0.3, 0.12]),
    scene: () => import('../imagined/hearth.js'),
    galaxy: { magnitude: -23.8, redness: 0.95, up: HEARTH_AXES[2], shapeless: true },
    note: 'Made up, inspired by real old galaxies with shells around them. Nobody knows what is here.',
    also: ['elliptical galaxy', 'shell galaxy'],
    summary: 'An old giant that swallowed all of its neighbors and now stands alone. No star has been born here for billions of years, and its light is slowly turning red as the brighter stars burn out. '
      + 'Each shell and thin stream around it is what is left of a galaxy that fell in.',
    seen: 'The shells and streams of NGC 474; giant galaxies left alone in “fossil groups”; and star clusters by the thousand around M87, seen by Hubble.',
    rows: [['Newest stars', 'About 10 billion years old'], ['Star clusters', 'Tens of thousands']],
  }),
  viewpoint('domes', 'The Domes', 'hearth', HEARTH_AXES, [0, 0, 62], {
    radiusLy: 60000, viewingLy: 165000, arriveFrom: along(HEARTH_AXES, [0.9, 0.4, -0.06]),
    note: 'Made up, inspired by real old galaxies with shells around them. Nobody knows what is here.',
    summary: 'Among the shells of the Hearth. From here they stand inside one another like domes, all in the same old light. '
      + 'Each marks where the stars of a fallen galaxy slow down, turn and fall back in.',
    seen: 'Surveys have found shells like these around at least one in six old galaxies that live far from crowds. Stars pile up in them because they are slowest there.',
  }),
];

// Where The Last Journey ends. The record format is in CLAUDE.md. It is `secret`: no list, search, map,
// name or telescope gives it away, and only the journey leads here (?at=edge opens it for testing).
//
// It lies toward the patch of sky in Ursa Major that Hubble stared at for ten days in 1995, and
// found full of galaxies: the Hubble Deep Field. The way back from there also comes in high above
// the Milky Way's disk, on the side away from its center, so the whole of it is seen on the way home.

import { OLDEST_LIGHT_LY } from '../../core/cosmology.js';
import { directionFromRaDec } from '../../core/frames.js';
import { cross, normalize, scale } from '../../core/vec3.js';

const DEEP_FIELD = { ra: 189.2058, dec: 62.2161 };
const outward = directionFromRaDec(DEEP_FIELD.ra, DEEP_FIELD.dec);
const right = normalize(cross(outward, directionFromRaDec(0, 90)));
/** The place's own axes: to the right of the arriving ship, up, and back the way it came. */
export const EDGE_AXES = Object.freeze({ right, up: cross(right, outward), back: scale(outward, -1) });

// It is made as soon as the ship is more than halfway there, and let go half again as far away.
export const EDGE = [
  {
    id: 'edge', name: 'Beyond the Oldest Light', kind: 'region', group: 'edge',
    at: { ...DEEP_FIELD, mly: OLDEST_LIGHT_LY / 1e6 }, radiusLy: 1e7, viewingLy: 3e5, loadLy: 3e10,
    arriveUp: EDGE_AXES.up, clearing: 1,
    label: 'modeled', drawn: true, secret: true,
    scene: () => import('../../journey/visuals/beyond.js'),
    note: 'Modeled as this place would be today. No telescope can show it: all we ever see from here is light that left before there were stars. '
      + 'So the galaxies have the sizes, colors and spacing that surveys find nearer home. The faint glow behind them is the oldest light, turned into a color you can see, with its ripples made much stronger.',
    also: ['Observable universe', 'Cosmic horizon', 'Oldest light', 'Cosmic microwave background', 'The end'],
    summary: 'You flew to the edge of what we can see, and it is not an edge. Galaxies go on in every direction, as they do at home, and nobody knows how far. '
      + 'Someone here would call our home the edge: it lies behind the same wall of ancient light.',
    truth: [
      ['real', 'How far away this is, and the order of what you passed. On the way out you saw the universe as its light reaches Earth. Farther means older: first settled galaxies, then smaller and younger ones, '
        + 'then the first stars, then a dark time before there were any, and at last the oldest light, from when the universe was 380,000 years old.'],
      ['modeled', 'The galaxies you passed on the way. Only a few are drawn, and far too large, or at that pace you would see none. '
        + 'Home’s fading is modeled too, and hurried: as space grows, light from home does redden and dim here, but that takes billions of years, not seconds.'],
      ['imagined', 'Making the trip. Nothing can travel this fast, and even light that leaves Earth today will never get here.'],
    ],
    seen: 'Telescopes do see this place, but as it was 13.8 billion years ago: a wall of glowing gas. '
      + 'Its light has cooled ever since, and today it reaches Earth from every part of the sky as faint microwaves. '
      + 'The Planck satellite mapped its ripples, which differ by one part in 100,000. They are the seeds of every galaxy.',
    rows: [['Why so far', 'Space grew while the light was on its way'], ['Beyond it', 'More of the same, as far as anyone can tell']],
  },
];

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
    id: 'edge', name: 'Edge of What We Can See', kind: 'region', group: 'edge',
    at: { ...DEEP_FIELD, mly: OLDEST_LIGHT_LY / 1e6 }, radiusLy: 1e7, viewingLy: 3e5, loadLy: 3e10,
    arriveUp: EDGE_AXES.up, clearing: 1,
    label: 'modeled', drawn: true, secret: true,
    scene: () => import('../../journey/visuals/beyond.js'),
    note: 'Real: how far this is, and that the universe goes on here. Modeled: every galaxy and thread around you, with the sizes, colors and spacing that surveys find nearer home, '
      + 'and the glow behind them. Imagined: being here. Light cannot make the trip, so nobody ever will.',
    also: ['Observable universe', 'Cosmic horizon', 'Oldest light', 'Cosmic microwave background', 'The end'],
    summary: 'The farthest place whose light has reached Earth. From home it looks like the edge of everything. '
      + 'From here there is no edge: galaxies go on in every direction, as they do at home, and nobody knows how far. '
      + 'Seen from here, home is at the edge. Turn around and look for it: it is lost in the same faint glow.',
    seen: 'Telescopes do see this place, but as it was 13.8 billion years ago, before there were any stars: a wall of glowing gas, the oldest light there is. '
      + 'That light has cooled ever since, and today it comes from every part of the sky as faint microwaves. '
      + 'The Planck satellite mapped its ripples, which differ by one part in 100,000. The glow behind the galaxies here is that light, turned into a color you can see, with the ripples made much stronger.',
    rows: [['Light from there has traveled', '13.8 billion years'], ['Why it is farther than that', 'Space grew while the light was on its way'], ['Beyond it', 'More of the same, as far as anyone can tell']],
  },
];

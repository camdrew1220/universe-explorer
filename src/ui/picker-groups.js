// How the destination picker groups, orders and searches places. Pure.

import { distanceKm } from '../core/frames.js';
import { PLACE_FACTS } from './place-facts.js';

const orbitSize = ({ orbit }) => (orbit ? orbit.a ?? orbit.values[0] : 0);

/** Sections of the Galaxy tab, in order. `take` decides what goes in; the last one takes the rest. */
const SECTIONS = [
  { title: 'The big picture', take: ({ id, kind, group }) => id === 'milky-way' || kind === 'black-hole' || group === 'galaxy' },
  { title: 'Stars and their planets', take: ({ group }) => group === 'stars' },
  { title: 'Star clusters', take: ({ group }) => group === 'clusters' },
  { title: 'Nebulae', take: ({ group }) => group === 'nebulae' },
  { title: 'Imagined places', imagined: true, take: ({ group }) => group === 'imagined' },
  { title: 'More places', take: () => true },
];
/** And of the Universe tab. */
const UNIVERSE_SECTIONS = [
  { title: 'Galaxies', take: ({ group }) => group === 'galaxies' },
  { title: 'Imagined galaxies', imagined: true, take: ({ group }) => group === 'imagined' },
  { title: 'Farther still', take: () => true },
];

/** What moves with a place: planets, viewpoints, and small galaxies beside a large one. */
const hostOf = ({ parent, galaxy }) => parent ?? galaxy?.within;

/** @returns {{tab, title, imagined, groups: {body, moons}[]}[]} */
export function pickerSections(atlas) {
  const { system } = atlas;
  const sun = system.get('sun').position;
  const solar = system.bodies.filter(({ kind }) => kind !== 'moon').sort((a, b) => orbitSize(a) - orbitSize(b))
    .map((body) => ({ body, moons: system.moonsOf(body.id) }));
  const section = (tab, left) => ({ title, take, imagined = false }) => {
    const mine = left.filter(take);
    for (const body of mine) left.splice(left.indexOf(body), 1);
    return { tab, title, imagined, groups: mine.map((body) => ({ body, moons: atlas.places.filter((place) => place.drawn && hostOf(place) === body.id) })) };
  };
  const places = (far) => atlas.places.filter((place) => place.drawn && !place.secret && !hostOf(place) && place.extragalactic === far)
    .sort((a, b) => distanceKm(a.position, sun) - distanceKm(b.position, sun));
  const galaxy = SECTIONS.map(section('galaxy', places(false)));
  const universe = UNIVERSE_SECTIONS.map(section('universe', places(true)));
  return [{ tab: 'solar', title: 'Solar system', imagined: false, groups: solar }, ...galaxy, ...universe].filter(({ groups }) => groups.length);
}

/** Lower case, with typewriter marks, so “Barnard's” finds “Barnard’s Star”. */
export const plain = (text) => text.toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

/** How well a place answers a search: 3 its name starts so, 2 a word of it does, 1 it is in there or in another name, 0 no. */
export function matches(body, text) {
  const name = plain(body.name);
  if (name.startsWith(text) || name.replace(/^the /, '').startsWith(text)) return 3;
  if (name.includes(` ${text}`)) return 2;
  const others = [...PLACE_FACTS[body.id]?.also ?? [], ...body.also ?? []];
  if (others.some((other) => plain(other).startsWith(text))) return 2;
  return name.includes(text) || others.some((other) => plain(other).includes(text)) ? 1 : 0;
}

// Regions we made up, on the far side of the galaxy, where dust and distance hide the most
// from us. The record format is in CLAUDE.md.
//
// `x, y, z` are light-years from the galactic center on J2000 ecliptic axes; `l, b, ly` are
// galactic longitude, latitude and distance from the Sun. The far side is l near 0 and
// ly between about 35,000 and 65,000.

export const IMAGINED = [
  {
    id: 'cathedral', name: 'The Cathedral', kind: 'region', group: 'imagined', at: { l: 8, b: -0.3, ly: 47000 }, radiusLy: 60,
    label: 'imagined', note: 'Made up, inspired by the dust pillars Webb and Hubble have seen. Nobody knows what is here.',
  },
];

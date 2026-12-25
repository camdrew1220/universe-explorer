// Where the speed test goes, in this order.

/** `inside`: how far from the middle, in radii. `trip`: a flight from the stop before. `story`: a stretch of The Last Journey, played as it is. */
export const STOPS = [
  { id: 'earth' }, { id: 'moon' }, { id: 'jupiter' }, { id: 'saturn' }, { id: 'sun' },
  { trip: 'orion-nebula', from: 'Earth' },
  { id: 'orion-nebula' }, { id: 'orion-nebula', inside: 0.3 },
  { id: 'eagle-nebula' }, { id: 'pillars-of-creation' }, { id: 'carina-nebula' }, { id: 'ring-nebula' }, { id: 'helix-nebula' },
  { id: 'crab-nebula' }, { id: 'crab-nebula', inside: 0.4 },
  { id: 'sagittarius-a' }, { id: 'betelgeuse' }, { id: 'pleiades' }, { id: 'omega-centauri' }, { id: 'milky-way' },
  { id: 'cathedral' }, { id: 'cathedral', inside: 0.3 }, { id: 'still-sea' }, { id: 'lantern' }, { id: 'lantern', inside: 0.3 },
  { trip: 'andromeda', from: 'the Lantern' },
  { id: 'andromeda' }, { id: 'large-magellanic-cloud' }, { id: 'small-magellanic-cloud' }, { id: 'cigar' }, { id: 'sombrero' }, { id: 'm87' },
  { id: 'antennae' }, { id: 'cartwheel' },
  { id: 'pale-drifter' }, { id: 'beneath-the-bell' }, { id: 'tempest' }, { id: 'tempest', inside: 0.2 }, { id: 'duel' }, { id: 'hearth' }, { id: 'domes' },
  { story: 'out', from: 24, to: 29, name: 'young galaxies' }, { story: 'out', from: 49, to: 54, name: 'the wall ahead' },
  { story: 'out', from: 56, to: 61, name: 'inside the wall' }, { story: 'out', from: 63, to: 68, name: 'the wall opens' },
  { story: 'out', from: 77, to: 83, name: 'the turn' }, { story: 'out', from: 87, to: 93, name: 'home sinks' },
  { id: 'edge' },
  { trip: 'earth', from: 'the edge' },
  { story: 'home', from: 3, to: 9, name: 'back through the wall' }, { story: 'home', from: 41, to: 47, name: 'the Milky Way' }, { story: 'home', from: 56, to: 61, name: 'the sunrise' },
];

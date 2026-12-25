// Where the speed test goes, in this order.

/** `inside`: how far from the middle, in radii. `trip`: a flight from the stop before. */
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
  { id: 'edge' },
  { trip: 'earth', from: 'the edge' },
];

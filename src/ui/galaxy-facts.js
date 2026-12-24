// What the fact cards say about real galaxies beyond our own. The fields are those of
// place-facts.js. What is real about each one is in the `note` of its record, which the card shows
// too. Distances and the age of light come from the record, so never write one here.

export const GALAXY_FACTS = Object.freeze({
  andromeda: {
    summary: 'The nearest large galaxy to our own: about a trillion stars in a wide, tilted disk, ringed with dust. It is the farthest thing most people will ever see with their own eyes. In billions of years it may merge with the Milky Way.',
    rows: [['Stars', 'About 1 trillion'], ['Central black hole', 'Over 100 million Suns']],
    seen: 'From a dark place it is a faint smudge, wider than the Moon. Hubble took more than ten years to photograph all of it, and picked out about 200 million single stars.',
    also: ['nearest galaxy'],
  },
  m32: {
    summary: 'A small, tightly packed ball of old stars beside Andromeda. It may be all that is left of a larger galaxy whose outer stars Andromeda pulled away.',
    rows: [['Central black hole', 'A few million Suns']],
    seen: 'A small telescope shows it as a round glow beside Andromeda. Hubble has separated its stars, almost to the middle.',
    also: ['companion of Andromeda'],
  },
  m110: {
    summary: 'A soft, stretched cloud of mostly old stars that keeps Andromeda company. Unlike most galaxies of its kind it still has a little dust, and some young stars near its middle.',
    seen: 'Charles Messier drew it beside Andromeda in the 1770s. Its outer stars have been measured as they are pulled out of line by its giant neighbor.',
    also: ['companion of Andromeda'],
  },
  'large-magellanic-cloud': {
    summary: 'A small, ragged galaxy next door to ours. Its Tarantula Nebula is the busiest nursery of stars anywhere near us. If that nebula were as close as the Orion Nebula, it would light up the night enough to cast shadows.',
    rows: [['Weight', 'About a tenth of our galaxy, or more']],
    seen: 'Easy to see without a telescope from the southern half of Earth. In 1987 a star exploded there, the nearest such blast in almost four centuries.',
    also: ['Tarantula Nebula', 'Magellanic Clouds'],
  },
  'small-magellanic-cloud': {
    summary: 'A torn little galaxy, pulled out of shape by its larger neighbor. It is several times deeper than it is wide, and we happen to look at it nearly end on.',
    seen: 'Visible without a telescope from the southern half of Earth. Here Henrietta Leavitt found the pulsing stars that became our first yardstick for the universe.',
    also: ['Magellanic Clouds'],
  },
  cigar: {
    summary: 'A galaxy in a hurry. A close pass by its neighbor M81 drove its gas inward, where it makes stars far faster than ours does. Their light and explosions blow red plumes of gas out above and below the disk.',
    rows: [['New stars', 'About 10 times as fast as our galaxy']],
    seen: 'Hubble photographed the red plumes, and Webb has looked through the dust at the young star clusters in the middle.',
    also: ['starburst galaxy'],
  },
  sombrero: {
    summary: 'A great, smooth glow of old stars around a thin disk, which we see almost from the side. Dust along the rim of the disk makes the dark brim of the hat.',
    rows: [['Central black hole', 'Up to 1 billion Suns'], ['Star clusters', 'About 2,000']],
    seen: 'Photographed by Hubble in visible light and by Webb in infrared, where the glow fades and the ring of dust shines.',
    also: ['hat'],
  },
  m87: {
    summary: 'A giant ball of trillions of old stars, at the heart of the nearest large cluster of galaxies. The black hole in its middle throws out a jet of glowing gas at nearly the speed of light, thousands of light-years long.',
    rows: [['Central black hole', 'About 6.5 billion Suns'], ['Star clusters', 'About 12,000']],
    seen: 'Its black hole was the first ever to be pictured, in 2019, by radio telescopes all around Earth working as one. Hubble has watched knots of gas move along the jet.',
    also: ['Virgo cluster', 'black hole picture', 'Event Horizon'],
  },
  antennae: {
    summary: 'Two spiral galaxies in the middle of a collision that has lasted hundreds of millions of years. Where their gas runs together, stars are born in brilliant clusters. The two long tails are stars flung out as they first swung past each other.',
    seen: 'Hubble found more than a thousand young star clusters in the wreck. Computer models show the two settling into a single, smooth galaxy in the end.',
    also: ['colliding galaxies', 'merger'],
  },
  cartwheel: {
    summary: 'A smaller galaxy plunged through the middle of this one a few hundred million years ago. The blow sent out a ring, like a stone dropped in a pond, and where it passes, new stars light up.',
    seen: 'Hubble showed the blue knots of young stars along the ring, and in 2022 Webb showed the dusty spokes between the ring and the middle.',
    also: ['ring galaxy'],
  },
});

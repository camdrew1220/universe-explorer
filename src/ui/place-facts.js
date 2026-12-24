// What the fact cards say about places beyond the solar system. Pure data; sources are in
// CREDITS.md. A place that is not listed here shows the `summary` and `seen` of its record.
//
// summary: two or three sentences for a curious adult
// rows:    extra lines for the table, [name, value]
// days:    how long a planet takes to circle its star
// truth:   what is real, besides the look: [label, text]
// seen:    how well this place has been observed, or what an Imagined one is based on
// also:    other names people may search for

import { GALAXY_FACTS } from './galaxy-facts.js';

const MEASURED = ['real', 'Its place, distance, size, color and brightness are measured.'];
const ORBIT_ONLY = [['real', 'Its orbit is measured from the way it tugs on its star.'], ['modeled', 'Its size is an estimate from its mass. It has never been seen crossing its star.']];
const TRANSIT = [['real', 'Its orbit and size are measured, because it passes in front of its star as seen from Earth.']];
const trappist = (summary, days, seen) => ({
  summary, days, truth: TRANSIT, seen: seen ?? 'Seen only as a tiny dip in its star’s light. No telescope can show its surface.',
});

export const PLACE_FACTS = Object.freeze({
  ...GALAXY_FACTS,
  'milky-way': {
    summary: 'Our whole galaxy: hundreds of billions of stars in a thin, turning disk with a bar of older stars across the middle. The Sun is one of them, a little over halfway out. One turn at our distance takes over 200 million years.',
    rows: [['Stars', 'About 100 to 400 billion']],
    truth: [['real', 'The bar, the main arms, the Sun’s place and the distance to the center are measured from inside.'], ['modeled', 'We cannot see through the center to the far side, so much of that half is filled in to match ours.']],
    seen: 'Never from out here. No spacecraft has traveled even one light-year. Maps come from measuring how far away the stars and gas clouds around us are.',
    also: ['galaxy', 'whole galaxy', 'above'],
  },
  proxima: {
    summary: 'The closest star to the Sun, and still 25 trillion miles away. It is a small red dwarf, so dim that nobody can see it from Earth without a telescope, and it often throws off violent flares.',
    metricSummary: 'The closest star to the Sun, and still 40 trillion km away. It is a small red dwarf, so dim that nobody can see it from Earth without a telescope, and it often throws off violent flares.',
    truth: [MEASURED], seen: 'Too small and far to show a surface. Its size comes from combining two of the world’s largest telescopes.', also: ['nearest star'],
  },
  'proxima-d': {
    summary: 'A very light planet, only about a quarter of Earth’s mass, that hugs its star. A year here lasts five days.',
    days: 5.12, truth: ORBIT_ONLY, seen: 'Known only from a tiny wobble of its star, slower than a person walks.',
  },
  'proxima-b': {
    summary: 'The closest world beyond the solar system. It gets about two thirds of the sunlight Earth does, so water could be liquid if it has air. Flares from its star may have stripped that air away.',
    days: 11.19, truth: ORBIT_ONLY, seen: 'Known only from the wobble of its star. Whether it has air or water is unknown.', also: ['nearest planet', 'exoplanet'],
  },
  'alpha-centauri-a': {
    summary: 'The nearest star like our own, and a little larger. It and Alpha Centauri B circle each other every 80 years, as close as Saturn is to the Sun and as far apart as Pluto.',
    truth: [MEASURED], seen: 'Its width has been measured directly. In 2025 astronomers using the Webb telescope reported signs of a giant planet around it, not yet confirmed.', also: ['rigil kentaurus'],
  },
  'alpha-centauri-b': {
    summary: 'The smaller and more orange of the two bright stars of Alpha Centauri. From Earth the pair looks like one star, the third brightest in the night sky.',
    truth: [MEASURED, ['real', 'Its place beside Alpha Centauri A comes from their measured orbit.']], seen: 'Followed around its orbit for over two centuries.', also: ['toliman'],
  },
  barnard: {
    summary: 'The nearest star of the northern sky, a dim red dwarf far older than the Sun. It crosses our sky faster than any other star, moving by the width of the full Moon in about 180 years.',
    truth: [MEASURED], seen: 'In 2025 astronomers confirmed four small planets very close to it. They are not shown here.',
  },
  'sirius-a': {
    summary: 'The brightest star in Earth’s night sky, because it is both close and about 25 times brighter than the Sun. It is twice as heavy as the Sun, and white with a hint of blue.',
    truth: [MEASURED], seen: 'Its width has been measured directly by combining telescopes.', also: ['dog star'],
  },
  'sirius-b': {
    summary: 'A white dwarf: the bare core of a star that ran out of fuel. It holds about as much matter as the Sun in a ball smaller than Earth. A teaspoon of it would weigh tons.',
    truth: [MEASURED, ['real', 'Its place beside Sirius A comes from their measured orbit.']], seen: 'Predicted from the wobble of Sirius in 1844 and first seen in 1862.', also: ['white dwarf', 'pup'],
  },
  vega: {
    summary: 'A young, blue-white star that spins so fast it bulges at the middle. It was the pole star about 14,000 years ago and will be again. A wide disk of dust surrounds it, the leftovers of building planets.',
    truth: [MEASURED, ['modeled', 'It is drawn as an even ball. The real star is wider at its equator, and we happen to look down on one of its poles.']],
    seen: 'Its flattened shape has been measured. Webb and Hubble have photographed its dust, which is not shown here.',
  },
  polaris: {
    summary: 'The North Star, almost exactly above Earth’s north pole. It is a yellow supergiant about 46 times wider than the Sun, and it swells and shrinks a little every four days.',
    truth: [MEASURED], seen: 'Telescopes working together have made out its disk, with hints of large spots.', also: ['north star', 'pole star'],
  },
  betelgeuse: {
    summary: 'A red supergiant near the end of its life. In the Sun’s place it would swallow Mars and reach into the asteroid belt. It will explode as a supernova, probably within the next 100,000 years or so.',
    truth: [['real', 'Its direction, color and brightness are measured.'], ['modeled', 'Its distance is uncertain by about a tenth, and its size depends on it. Published values differ.']],
    seen: 'One of the few stars whose face has been photographed, as a blurry, lopsided disk. In 2025 a small companion star was probably seen beside it.',
  },
  rigel: {
    summary: 'A blue supergiant, about 74 times wider than the Sun and over 100,000 times brighter. It burns its fuel so fast that it will last only millions of years, not billions.',
    truth: [['real', 'Its direction, color and brightness are measured.'], ['modeled', 'Its distance is uncertain by about a tenth, and so are its size and power.']],
    seen: 'Its width has been measured by combining telescopes. It has faint companion stars that are not shown here.',
  },
  'trappist-1': {
    summary: 'A star barely larger than Jupiter, with seven rocky planets packed closer to it than Mercury is to the Sun. A few of them may be mild enough for liquid water.',
    truth: [MEASURED], seen: 'Its planets were found in 2016 and 2017 as they crossed its face. Webb is now checking them for air.',
  },
  'trappist-1b': trappist('The innermost of the seven, roasted by its star. Its year lasts a day and a half, and one side probably always faces the star.', 1.511, 'Webb measured the heat of its day side in 2023 and found little or no air.'),
  'trappist-1c': trappist('A little smaller than b, with a year of two and a half days. It gets about as much light as Venus does.', 2.422, 'Webb measured the heat of its day side and ruled out a thick carbon dioxide atmosphere.'),
  'trappist-1d': trappist('A light, small world on the warm edge of the zone where water could be liquid.', 4.049, 'Webb found no sign of an atmosphere like Earth’s.'),
  'trappist-1e': trappist('The most Earth-like of the seven in size, density and the light it gets. If any of them has oceans, this is a good candidate.', 6.101, 'Webb is watching it now. Whether it has air is still an open question.'),
  'trappist-1f': trappist('A cool world very close to Earth in width. Standing on it, you would see the planets next door as disks in the sky.', 9.208),
  'trappist-1g': trappist('The largest of the seven, about 13% wider than Earth, on the cold side of the zone where water could be liquid.', 12.352),
  'trappist-1h': trappist('The outermost and smallest of the seven, and probably frozen.', 18.773),
  pleiades: {
    summary: 'The Seven Sisters: a family of over a thousand stars born together only about 100 million years ago. The brightest are hot and blue. Most people can see six of them without a telescope.',
    rows: [['Age', 'About 100 million years']],
    truth: [['real', 'All 1,131 stars have measured places and colors, each at its most likely distance.'], ['modeled', 'The blue dust is real, but its depth is filled in.']], seen: 'Known since prehistory. The blue haze in photographs is dust that the stars are passing through.', also: ['seven sisters', 'm45', 'subaru'],
  },
  'omega-centauri': {
    summary: 'The largest globular cluster of our galaxy: about 10 million stars, nearly as old as the universe, held in a ball by their own gravity. It may be the core of a small galaxy that the Milky Way tore apart.',
    rows: [['Stars', 'About 10 million'], ['Age', 'About 12 billion years']],
    truth: [['real', 'Its place, distance, size and total light are measured.'], ['modeled', 'Its brightest stars are where we see them on the sky. How deep each lies, and the fainter ones, are filled in to match.']],
    seen: 'Hubble has tracked over a million of its stars. Seven of them move so fast that a black hole of at least 8,200 Suns must be hiding at the center.', also: ['globular cluster', 'ngc 5139'],
  },
  'orion-nebula': {
    summary: 'The nearest place where massive stars are being born, and the easiest nebula to see without a telescope. Four hot young stars, the Trapezium, have hollowed a glowing bowl out of a dark cloud that is much larger.',
    rows: [['Young stars', 'Thousands']],
    truth: [['real', 'Its place, distance, width, colors and brightest stars are measured.'], ['modeled', 'Its depth is worked out from how the light falls on it.']],
    seen: 'Hubble and Webb have mapped it in great detail, including disks of dust where planets are forming.', also: ['m42', 'trapezium', 'sword of orion'],
  },
  'eagle-nebula': {
    summary: 'Home of the Pillars of Creation: columns of cold gas and dust several light-years tall. Light from hot young stars above wears them away, while new stars form inside.',
    truth: [['real', 'Its place, width and the outline of the pillars are measured.'], ['modeled', 'The pillars’ depth is partly measured, and the rest is filled in.']],
    seen: 'Made famous by Hubble in 1995 and seen through its dust by Webb in 2022.', also: ['m16'],
  },
  'pillars-of-creation': {
    summary: 'Three columns of cold gas and dust, the tallest about 5 light-years from top to foot. Hot young stars above are slowly wearing them away. In the glowing red spots at their tips and edges, new stars are forming inside.',
    truth: [['real', 'Their place, outline, color and the light on their near side come from Webb’s pictures.'], ['modeled', 'Their depth is partly measured, and the rest is filled in, as is the side we cannot see.']],
    seen: 'Made famous by Hubble in 1995. Webb’s picture from 2022 looks through much of the dust.', also: ['m16', 'eagle nebula'],
  },
  'carina-nebula': {
    summary: 'A giant star factory, far larger than the Orion Nebula. It holds some of the heaviest stars known, among them Eta Carinae, which nearly blew itself apart in the 1840s and outshone almost every star in the sky.',
    truth: [['real', 'Its place, width and brightest stars are measured. Published distances run from about 7,500 to 8,500 light-years.'], ['modeled', 'Its depth is filled in.']],
    seen: 'One edge of it, the Cosmic Cliffs, was among the first pictures from Webb in 2022.', also: ['cosmic cliffs', 'eta carinae', 'ngc 3372'],
  },
  'ring-nebula': {
    summary: 'The outer layers of a dying star, blown off within the last few thousand years. We happen to look almost straight down a barrel of glowing gas. The hot dot in the middle is what is left of the star.',
    rows: [['Central star', 'About 20 times hotter than the Sun']],
    truth: [['real', 'Its place, distance, width and colors are measured.'], ['modeled', 'Its depth follows measurements of how fast each part moves toward or away from us.']],
    seen: 'Webb’s 2023 pictures show about 20,000 dense knots of gas in the ring.', also: ['m57', 'planetary nebula'],
  },
  'helix-nebula': {
    summary: 'One of the closest nebulae made by a dying star like the Sun. Thousands of knots line its inner edge, each wider than the orbits of all our planets and trailing a tail like a comet. Our Sun may look like this in about 5 billion years.',
    rows: [['Age', 'About 10,000 years']],
    truth: [['real', 'Its place, distance, width and colors are measured.'], ['modeled', 'Its depth is worked out from the motion of its gas.']],
    seen: 'Photographed closely by Hubble, and by Webb in 2026.', also: ['eye of god', 'planetary nebula', 'ngc 7293'],
  },
  'crab-nebula': {
    summary: 'The wreck of a star that exploded. Astronomers in China saw it appear in July 1054, bright enough to see by day for weeks. The cloud is still growing by about 900 miles every second.',
    metricSummary: 'The wreck of a star that exploded. Astronomers in China saw it appear in July 1054, bright enough to see by day for weeks. The cloud is still growing by about 1,500 km every second.',
    truth: [['real', 'Its place, width, colors and motion are measured.'], ['modeled', 'Its depth is worked out from how fast each strand moves toward or away from us.']],
    seen: 'Hubble has watched it change over the years.', also: ['m1', 'supernova', 'remnant'],
  },
  'crab-pulsar': {
    summary: 'The crushed core of the star that exploded in 1054. It holds more matter than the Sun in a ball about 15 miles wide, and spins 30 times every second. Its wind of particles keeps the whole nebula glowing.',
    metricSummary: 'The crushed core of the star that exploded in 1054. It holds more matter than the Sun in a ball about 24 km wide, and spins 30 times every second. Its wind of particles keeps the whole nebula glowing.',
    truth: [['real', 'Its place and spin are measured.'], ['modeled', 'Its size comes from theory.']], seen: 'Its flashes are seen in radio, visible light and X-rays.', also: ['neutron star'],
  },
  'sagittarius-a': {
    summary: 'The black hole at the center of our galaxy, about 4 million times as heavy as the Sun. Nothing that crosses its edge comes back, not even light. Its gravity bends the light of whatever is behind it into a ring.',
    rows: [['Mass', 'About 4 million Suns']],
    truth: [['real', 'Its place and mass are measured from stars that whip around it.'], ['modeled', 'Its size and the way it bends light follow Einstein’s theory. The glowing disk is based on the picture from 2022.']],
    seen: 'The Event Horizon Telescope published the first picture of its shadow in 2022.', also: ['black hole', 'galactic center', 'sgr a*'],
  },
  cathedral: {
    summary: 'Towers of dust stand in two uneven rows on either side of an open aisle 100 light-years long. The tallest rise more than 50 light-years. A cluster of young stars glows at the far end, and pale starlight falls between the towers from above. Fly in slowly, and look up.',
    truth: [['imagined', 'All of it is made up, its place included. Dust hides this part of the galaxy from us, so nobody knows what is really here.']],
    seen: 'Based on real things: the Pillars of Creation and the cliffs of the Carina Nebula, as Hubble and Webb have seen them.', also: ['pillars', 'title'],
  },
});

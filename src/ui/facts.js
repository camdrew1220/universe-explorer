// What the fact cards say. Pure data; sources are in CREDITS.md.
//
// summary:     two or three sentences for a curious adult
// temperature: [coldest, hottest] or [typical], degrees Celsius
// where:       what the temperature describes
// gravity:     m/s² at the equator (planets), or gm in km³/s² (moons)
// moons:       known moons, from JPL's list in December 2026
// seen:        how well this place has really been observed

export const MOON_COUNT_DATE = 'December 2026';

export const FACTS = Object.freeze({
  sun: {
    summary: 'Our star holds 99.8% of all the mass in the solar system. Light made in its core takes many thousands of years to work its way out, then about eight minutes to reach Earth.',
    temperature: [5500], where: 'at the visible surface', gravity: 274,
    seen: 'Watched around the clock by spacecraft and telescopes. Spots and flares change daily, so the ones you see here are not today’s.',
  },
  mercury: {
    summary: 'The smallest planet and the fastest, circling the Sun in 88 days. With almost no air to hold heat, its ground swings between oven and deep freeze. Some craters at its poles never see sunlight and hold ice.',
    temperature: [-180, 430], where: 'night to day', gravity: 3.70, moons: 0,
    seen: 'NASA’s MESSENGER spacecraft mapped the whole surface between 2011 and 2015.',
  },
  venus: {
    summary: 'Nearly Earth’s twin in size, but buried under thick carbon dioxide and sulfuric acid clouds. It is the hottest planet, and it spins backward so slowly that one turn takes longer than its year.',
    temperature: [464], where: 'at the surface, day and night', gravity: 8.87, moons: 0,
    seen: 'Clouds hide the ground from ordinary cameras. NASA’s Magellan spacecraft mapped nearly all of it with radar.',
  },
  earth: {
    summary: 'Home, and the only place known to have life. Oceans cover 71% of its surface. Its large Moon helps keep its tilt, and so its seasons, steady.',
    temperature: [15], where: 'on average', gravity: 9.80, moons: 1,
    seen: 'The best-mapped world of all. The clouds shown here are typical ones, not today’s weather.',
  },
  moon: {
    summary: 'The only other world people have walked on. The dark patches are ancient lava plains. It always keeps the same face toward Earth, so nobody saw the far side until a spacecraft photographed it in 1959.',
    temperature: [-133, 121], where: 'night to day', gm: 4902.8,
    seen: 'Mapped in fine detail by NASA’s Lunar Reconnaissance Orbiter.',
  },
  mars: {
    summary: 'A cold desert colored by rusty dust. It has the tallest volcano in the solar system, Olympus Mons, and a canyon system about as long as the United States is wide. Rivers once ran here.',
    temperature: [-153, 20], where: 'coldest to warmest', gravity: 3.71, moons: 2,
    seen: 'Fully mapped from orbit and explored on the ground by rovers.',
  },
  phobos: {
    summary: 'A lumpy moon that races around Mars three times a day. It creeps about 6 feet closer each century, and within 50 million years it will crash or break up into a ring. Its biggest crater, Stickney, is about 6 miles wide.',
    metricSummary: 'A lumpy moon that races around Mars three times a day. It creeps about 1.8 meters closer each century, and within 50 million years it will crash or break up into a ring. Its biggest crater, Stickney, is about 10 km wide.',
    gm: 0.0007087,
    seen: 'Photographed closely by several Mars orbiters.',
  },
  deimos: {
    summary: 'The smaller of Mars’s two moons, only a few miles across and smoothed by a deep layer of dust. Gravity is so weak that you could throw a ball off it and never get it back.',
    metricSummary: 'The smaller of Mars’s two moons, about 12 km across and smoothed by a deep layer of dust. Gravity is so weak that you could throw a ball off it and never get it back.',
    gm: 0.0000962,
    seen: 'Photographed by Mars orbiters, mostly the side that faces Mars.',
  },
  ceres: {
    summary: 'The largest object in the asteroid belt and the closest dwarf planet. The bright spots in Occator Crater are salts left behind by salty water that rose from below.',
    temperature: [-163, -38], where: 'coldest to warmest', gravity: 0.27, moons: 0,
    seen: 'NASA’s Dawn spacecraft mapped it from orbit between 2015 and 2018.',
  },
  jupiter: {
    summary: 'More than twice as massive as all the other planets combined. Its stripes are bands of cloud driven by fierce winds, and the Great Red Spot is a storm wider than Earth. There is no solid ground to land on.',
    temperature: [-110], where: 'at the cloud tops', gravity: 24.79, moons: 115,
    seen: 'Studied by nine spacecraft so far. Its clouds move constantly, so today’s pattern differs from what you see here.',
  },
  io: {
    summary: 'The most volcanically active place known. Jupiter’s gravity kneads it like dough, which melts its insides and powers hundreds of volcanoes. Sulfur paints it yellow, orange and white.',
    temperature: [-130], where: 'on average, away from the lava', gm: 5959.91547,
    seen: 'Mapped by the Voyager and Galileo spacecraft, and seen again up close by Juno.',
  },
  europa: {
    summary: 'A cracked shell of ice that very likely covers a salty ocean with more water than all of Earth’s seas. That makes it one of the best places to look for life. NASA’s Europa Clipper is on its way there.',
    temperature: [-220, -160], where: 'poles to equator', gm: 3202.7121,
    seen: 'Mapped by Voyager and Galileo, with only some areas in fine detail.',
  },
  ganymede: {
    summary: 'The largest moon in the solar system, wider than Mercury. It is the only moon known to make its own magnetic field, and it probably hides a deep salty ocean under its ice.',
    temperature: [-183, -113], where: 'in the daytime', gm: 9887.83275,
    seen: 'Mapped by Voyager and Galileo, with only some areas in fine detail.',
  },
  callisto: {
    summary: 'One of the most heavily cratered worlds known. Its icy, dusty face has barely changed in four billion years. The bright rings of Valhalla mark a giant ancient impact.',
    temperature: [-139], where: 'on average', gm: 7179.2834,
    seen: 'Mapped by Voyager and Galileo, with only some areas in fine detail.',
  },
  saturn: {
    summary: 'Its rings are countless pieces of nearly pure water ice, from dust to house-sized chunks. The main rings are about 170,000 miles across, yet mostly only about 30 feet thick.',
    metricSummary: 'Its rings are countless pieces of nearly pure water ice, from dust to house-sized chunks. The main rings are about 273,000 km across, yet mostly only about 10 meters thick.',
    temperature: [-140], where: 'at the cloud tops', gravity: 10.44, moons: 293,
    seen: 'NASA’s Cassini spacecraft orbited it from 2004 to 2017 and measured the rings in great detail.',
  },
  mimas: {
    summary: 'A small ice moon with one enormous crater, Herschel, about a third as wide as the moon itself. Slight wobbles hint that a young ocean may be hiding inside.',
    gm: 2.50349,
    seen: 'Mapped by Cassini.',
  },
  enceladus: {
    summary: 'The most reflective world in the solar system. Cracks near its south pole spray water from a hidden ocean into space, and that spray feeds one of Saturn’s rings.',
    temperature: [-201], where: 'at noon', gm: 7.21037,
    seen: 'Mapped by Cassini, which flew straight through the spray.',
  },
  tethys: {
    summary: 'Made almost entirely of water ice. A huge canyon, Ithaca Chasma, runs most of the way from pole to pole, and the crater Odysseus covers a large part of one side.',
    gm: 41.21353,
    seen: 'Mapped by Cassini.',
  },
  dione: {
    summary: 'Bright, wispy streaks turned out to be cliffs of clean ice, hundreds of feet high, where the crust has cracked. It may have an ocean deep below.',
    metricSummary: 'Bright, wispy streaks turned out to be cliffs of clean ice, hundreds of meters high, where the crust has cracked. It may have an ocean deep below.',
    gm: 73.11607,
    seen: 'Mapped by Cassini.',
  },
  rhea: {
    summary: 'Saturn’s second-largest moon, a frozen ball of ice and rock covered in old craters. It has a trace of oxygen and carbon dioxide around it, far too thin to breathe.',
    gm: 153.94175,
    seen: 'Mapped by Cassini.',
  },
  titan: {
    summary: 'The only moon with a thick atmosphere, and the only other world known to have lakes, rivers and rain. The liquid is methane and ethane, not water. The Huygens probe landed here in 2005.',
    temperature: [-179], where: 'at the surface', gm: 8978.1371,
    seen: 'Orange haze hides the ground from ordinary cameras. Cassini saw through it with radar and infrared.',
  },
  iapetus: {
    summary: 'A two-faced moon: one side is as dark as charcoal and the other as bright as snow. A strange mountain ridge follows much of its equator.',
    gm: 120.51511,
    seen: 'Mapped by Cassini.',
  },
  uranus: {
    summary: 'An ice giant tipped on its side, so each pole gets about 42 years of sunlight and then 42 years of darkness. Methane in its air gives it a pale blue-green color.',
    temperature: [-195], where: 'at the cloud tops', gravity: 8.87, moons: 29,
    seen: 'Visited once, by Voyager 2 in 1986. Hubble and Webb have watched it since.',
  },
  miranda: {
    summary: 'A patchwork moon that looks as if it was broken and put back together. Its canyons are up to 12 times as deep as the Grand Canyon, and it has some of the tallest cliffs known.',
    gm: 4.3,
    seen: 'Voyager 2 saw only the southern half, in 1986. Nobody has seen the north.',
  },
  ariel: {
    summary: 'The brightest of Uranus’s large moons, with perhaps the youngest surface. Long valleys cut across it, and some look as if slushy ice once flowed along them.',
    gm: 83.5,
    seen: 'Voyager 2 saw only the southern half, in 1986. Nobody has seen the north clearly.',
  },
  umbriel: {
    summary: 'The darkest of Uranus’s large moons, old and heavily cratered. One bright ring on the floor of a crater called Wunda stands out against the gloom.',
    gm: 85.1,
    seen: 'Voyager 2 saw only the southern half, in 1986, and from far away.',
  },
  titania: {
    summary: 'Uranus’s largest moon. Great canyons cross its gray face, which suggests that it swelled and cracked as its insides froze.',
    gm: 226.9,
    seen: 'Voyager 2 saw only the southern half, in 1986.',
  },
  oberon: {
    summary: 'The most distant of Uranus’s large moons. Dark material covers the floors of many of its craters, and one mountain stands several miles above the horizon.',
    metricSummary: 'The most distant of Uranus’s large moons. Dark material covers the floors of many of its craters, and one mountain stands about 11 km above the horizon.',
    gm: 205.3,
    seen: 'Voyager 2 saw only the southern half, in 1986, and from far away.',
  },
  neptune: {
    summary: 'The farthest planet from the Sun, found in 1846 by mathematics before anyone saw it. Its winds are the fastest measured on any planet.',
    temperature: [-200], where: 'at the cloud tops', gravity: 11.15, moons: 16,
    seen: 'Visited once, by Voyager 2 in 1989. Early pictures made it look too deep a blue. Its true color is paler.',
  },
  triton: {
    summary: 'The only large moon that orbits backward, so it was probably a wandering dwarf planet that Neptune captured. Plumes of gas and dust rise from its pinkish nitrogen ice.',
    temperature: [-235], where: 'at the surface', gm: 1428.49546,
    seen: 'Voyager 2 saw about 40% of it in 1989. The rest is unknown.',
  },
  proteus: {
    summary: 'A dark, boxy moon, about as large as a body can be before gravity pulls it into a ball. It is so dark and so close to Neptune that nobody noticed it until Voyager 2 arrived in 1989.',
    gm: 2.58342,
    seen: 'Known from a few Voyager 2 pictures of one side.',
  },
  pluto: {
    summary: 'A dwarf planet with mountains of water ice and a heart-shaped plain of frozen nitrogen. Pluto and its moon Charon always show each other the same face.',
    temperature: [-240, -226], where: 'coldest to warmest', gravity: 0.62, moons: 5,
    seen: 'NASA’s New Horizons flew past in 2015. It saw one side sharply, the other only as a blur, and part of the south not at all.',
  },
  charon: {
    summary: 'Half as wide as Pluto, and so heavy by comparison that the two circle a point in the space between them. Its north pole is stained dark red by gas that escaped from Pluto.',
    gm: 106.1,
    seen: 'New Horizons saw one side sharply in 2015. The other side is blurry, and part of the south was in darkness.',
  },
});

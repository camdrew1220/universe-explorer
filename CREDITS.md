# Credits

Everything in Universe Explorer that came from somewhere else. The in-app credits screen shows this file.

## Foundation

- **Three.js 0.188.0**, by the three.js authors. MIT License. https://threejs.org
- **Planet orbits:** E. M. Standish, "Keplerian Elements for Approximate Positions of the Major Planets", NASA/JPL Solar System Dynamics. https://ssd.jpl.nasa.gov/planets/approx_pos.html
- **Ceres orbit:** NASA/JPL Small-Body Database elements for June 8, 2026, read through TheSkyLive. https://theskylive.com/ceres-info
- **Moon orbits:** NASA/JPL Planetary Satellite Mean Elements. https://ssd.jpl.nasa.gov/sats/elem/
- **Our Moon's position:** low-precision formula published in The Astronomical Almanac.
- **Spin, poles and sizes:** IAU Working Group on Cartographic Coordinates and Rotational Elements, 2015 report (Mars from the 2009 report), through NASA's NAIF planetary constants file. https://naif.jpl.nasa.gov
- **Moon sizes:** NASA/JPL Planetary Satellite Physical Parameters. https://ssd.jpl.nasa.gov/sats/phys_par/
- **Ceres size:** NASA's Dawn mission (Park and others, 2016).
- **Galactic center distance:** GRAVITY Collaboration, 2019.
- **Checking only:** Astronomy Engine 2.1.19 by Don Cross, MIT License, supplied the reference positions in the tests. https://github.com/cosinekitty/astronomy

## Worlds

NASA, ESA and USGS do not endorse this app. Maps were resized, and most had their color or contrast adjusted toward what eyes would see. `tools/worlds/bake-maps.py` records every change.

**Maps from the USGS Astrogeology Science Center** (public domain), https://astrogeology.usgs.gov

- **Mercury:** MESSENGER color mosaic and terrain heights. NASA/JHUAPL/Carnegie Institution of Washington/USGS.
- **Moon:** Lunar Reconnaissance Orbiter camera mosaic and laser heights (LOLA). NASA/GSFC/Arizona State University.
- **Mars:** Viking color mosaic, and laser heights (MOLA) from Mars Global Surveyor. NASA/JPL/GSFC/USGS.
- **Phobos:** Viking mosaic and Mars Express shape model. NASA/USGS, ESA/DLR/FU Berlin.
- **Ceres:** Dawn mosaic and heights. NASA/JPL-Caltech/UCLA/MPS/DLR/IDA.
- **Io, Europa, Ganymede, Callisto:** Galileo and Voyager mosaics. NASA/JPL/USGS.
- **Triton:** Voyager 2 color mosaic. NASA/JPL/USGS.
- **Pluto and Charon:** New Horizons mosaics, and Pluto's heights. NASA/JHUAPL/SwRI/LPI/USGS.

**Other maps**

- **Pluto's color:** New Horizons map PIA11707. NASA/JHUAPL/SwRI. https://photojournal.jpl.nasa.gov/catalog/PIA11707
- **Mimas:** Cassini map PIA17214. NASA/JPL-Caltech/Space Science Institute. https://photojournal.jpl.nasa.gov/catalog/PIA17214
- **Enceladus, Tethys, Dione, Rhea, Iapetus:** Cassini maps PIA18435, PIA18439, PIA18434, PIA18438 and PIA18436. NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute. https://photojournal.jpl.nasa.gov
- The Pluto color map and the Saturn moon maps were read from the npm package astraeus-data 0.15.1.
- **Earth's land and sea:** Blue Marble Next Generation, by Reto Stöckli, NASA Earth Observatory. Read from the Python package basemap-data 2.0.0. https://visibleearth.nasa.gov/collection/1484/blue-marble
- **Earth's clouds, coastlines and heights:** NASA Blue Marble, read from the npm package earth-visualization 1.1.0 (MIT License).
- **Earth's city lights:** NASA Earth at Night, read from the npm package three-globe 2.45.7 (MIT License). https://earthobservatory.nasa.gov/features/NightLights
- **Jupiter and Saturn:** textures by Solar System Scope (INOVE), based on NASA imagery. License: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Changed here: colors adjusted, fine detail added, and Saturn's polar hexagon added. https://www.solarsystemscope.com/textures/

**Measurements and methods**

- **Rings:** published edges, gaps and densities of Saturn's rings from Cassini and Voyager, and of Uranus's and Neptune's rings from Voyager 2 and star occultations.
- **Brightness of worlds:** published geometric albedos.
- **Sun's corona:** brightness fall-off after Baumbach (1937).
- **Sunlight through air:** path-length approximation by Christian Schüler, GPU Pro 3 (2012).

## Flight

- **Both ships (the Samara tree-ship and the Wren scout), their cockpits and engine effects** are original work made in code for this project. No outside models or textures.

## Interface

- **B612 typeface**, by the B612 Project Authors. SIL Open Font License 1.1. https://github.com/polarsys/b612
- **Jost typeface**, by the Jost Project Authors. SIL Open Font License 1.1. https://github.com/indestructible-type/Jost
- **Marcellus typeface** (title screen), by Brian J. Bonislawsky, Astigmatic. SIL Open Font License 1.1. https://fonts.google.com/specimen/Marcellus
- **Planet and dwarf planet gravity:** NASA/JPL Planetary Physical Parameters. https://ssd.jpl.nasa.gov/planets/phys_par.html
- **Moon gravity:** calculated from NASA/JPL Planetary Satellite Physical Parameters. https://ssd.jpl.nasa.gov/sats/phys_par/
- **Moon counts:** NASA/JPL list of planetary satellites, December 2026. https://ssd.jpl.nasa.gov/sats/discovery.html
- **Planet temperatures:** NASA Planetary Fact Sheet. https://nssdc.gsfc.nasa.gov/planetary/factsheet/
- **Fact cards:** written for this app from general reference knowledge, then checked in December 2026 against NASA's pages for Mars, Pluto and the moons of Mars, Jupiter, Saturn, Uranus and Neptune. https://science.nasa.gov/solar-system/moons/
- **Ceres's temperatures and the height of Oberon's mountain:** published measurements, read through Wikipedia (CC BY-SA 4.0). https://en.wikipedia.org/wiki/1_Ceres and https://en.wikipedia.org/wiki/Oberon_(moon)

## Sky and sound

- **Milky Way map:** made for this app by adding up the light of the 1.8 billion stars in Gaia Data Release 3. This work has made use of data from the European Space Agency (ESA) mission Gaia (https://www.cosmos.esa.int/gaia), processed by the Gaia Data Processing and Analysis Consortium (DPAC, https://www.cosmos.esa.int/web/gaia/dpac/consortium). Read from the public copy that the Space Telescope Science Institute keeps on Amazon Web Services (https://registry.opendata.aws). `tools/sky/` has the steps.
- **Stars:** XHIP, an Extended Hipparcos Compilation (Anderson and Francis, 2012, VizieR V/137D), from ESA's Hipparcos mission. Read from d3-celestial 0.7.35, copyright 2015 Olaf Frohn, BSD 3-Clause License (full text in `assets/sky/LICENSE-d3-celestial.txt`). https://github.com/ofrohn/d3-celestial
- **Star colors:** temperature formula by F. J. Ballesteros (2012); blackbody colors by Kim and others (2002).
- **Bloom:** sampling pattern by Jorge Jimenez, "Next Generation Post Processing in Call of Duty: Advanced Warfare" (2014).
- **Title pictures** (dust pillars, galaxy and cosmic web): original, generated in the browser. Inspired by features seen by the Webb and Hubble telescopes; no image was copied or used.
- **Title music, flight music and ship sounds:** original, generated in the browser with Web Audio.

## Galaxy: foundation

- **Star distances:** Gaia Data Release 3 (ESA/Gaia/DPAC, as credited under Sky and sound), and the new reduction of the Hipparcos data (F. van Leeuwen, 2007), from ESA's Hipparcos mission. Hipparcos was read from the Python package hipparcos-catalog 0.1.0 (MIT License). `tools/stars/` has the steps.
- **Methods for distances:** C. A. L. Bailer-Jones (2015) for uncertain ones; L. Lindegren and others (2021) for Gaia's parallax offset.
- **Shape of the Milky Way:** published measurements of its bar, arms, thickness and dust, simplified. The picture is generated.
- **Numbers of stars of each brightness:** published counts of stars near the Sun, simplified.

## Galaxy: stars

- **Stars of the Pleiades and Omega Centauri:** Gaia Data Release 3 (ESA/Gaia/DPAC, as credited under Sky and sound). `tools/stars/find-clusters.py` picks the members by place, motion and distance. Gaia's colors are converted with the formulas in its own papers (M. Riello and others, 2021).
- **160 globular clusters:** places and distances by E. Vasiliev and H. Baumgardt (2021), read from the Python package galpy 1.12.2 by Jo Bovy, BSD 3-Clause License (full text in `assets/stars/LICENSE-galpy.txt`). https://github.com/jobovy/galpy
- **Distance of Omega Centauri:** H. Baumgardt and E. Vasiliev (2021), read through Wikipedia (CC BY-SA 4.0). https://en.wikipedia.org/wiki/Omega_Centauri
- **Alpha Centauri A and B, orbit and sizes:** R. Akeson and others (2021), read through Wikipedia (CC BY-SA 4.0). https://en.wikipedia.org/wiki/Alpha_Centauri
- **Proxima Centauri and its planets:** A. Suárez Mascareño and others (2025), https://arxiv.org/abs/2507.21751, and J. P. Faria and others (2022), https://arxiv.org/abs/2202.05188
- **TRAPPIST-1 and its planets:** E. Agol and others (2021). https://arxiv.org/abs/2010.01074
- **Polaris, size and spots:** N. R. Evans and others (2024). https://arxiv.org/abs/2407.09641
- **Vega, Betelgeuse, Rigel and Barnard’s Star:** published values read through Wikipedia (CC BY-SA 4.0). https://en.wikipedia.org/wiki/Vega, https://en.wikipedia.org/wiki/Betelgeuse, https://en.wikipedia.org/wiki/Rigel, https://en.wikipedia.org/wiki/Barnard%27s_Star
- **Sirius A and B:** published values, from general reference knowledge.
- **Method:** Plummer’s law (H. C. Plummer, 1911) for the shape of round clusters.
- **Pictures** of the galaxy, stars, planets and the dust in the Pleiades: original, generated in the browser. No image was copied.

## Galaxy: flight, interface and sound

- **Fact cards:** rewritten from public pages by NASA, ESA, JPL and the University of Chicago: Betelgeuse's companion, Alpha Centauri and TRAPPIST-1 as seen by Webb, Barnard's Star and its planets, the Orion Nebula, the Pillars of Creation, the Ring Nebula, and Omega Centauri and its likely black hole (ESA/Hubble heic2409).
- **Helix, Ring and Carina Nebulae:** ages and sizes also checked against Wikipedia (CC BY-SA 4.0).
- **What was happening on Earth, for Light from home:** general history, with the oldest dates checked against Wikipedia's Timeline of prehistory (CC BY-SA 4.0). https://en.wikipedia.org/wiki/Timeline_of_prehistory
- **The map** draws the app's own model of the galaxy. **The music** is generated in the browser.

## Galaxy: nebulae

- **Hubble observations:** NASA, ESA and STScI. The Orion Nebula from program 10246 (M. Robberto and others) and the Carina Nebula from programs 10241 and 10475 (N. Smith and others), taken with the Advanced Camera for Surveys. The brightest stars of the Orion Nebula's cluster were found in the same pictures.
- **Webb observations:** NASA, ESA, CSA and STScI. The Pillars of Creation from program 2739 (K. Pontoppidan and others), the Crab Nebula from program 1714 (T. Temim and others) and the Ring Nebula from program 1558 (M. Barlow and others).
- **How they are used:** as maps that guide the 3D clouds, with stars taken out and gaps filled in. All were read from the public copy of the archive that the Space Telescope Science Institute keeps on Amazon Web Services (https://registry.opendata.aws/hst and https://registry.opendata.aws/jwst). `tools/nebulae/bake-maps.py` has the steps.
- **Places, distances and sizes:** published values, from general reference knowledge.
- **Sagittarius A\*:** mass and distance follow the GRAVITY Collaboration, and the disk's tilt and faintness follow the Event Horizon Telescope Collaboration (2022), from general reference knowledge. The bending of light is Karl Schwarzschild's solution of Einstein's equations (1916), calculated in the app.
- **The Crab Pulsar's axis:** published measurements of the ring and jets in X-ray pictures by the Chandra observatory, from general reference knowledge.
- **The Cathedral, the Still Sea and the Lantern:** original, generated in the browser. Inspired by features seen by Webb, Hubble and Spitzer; no image was copied or used.

## Stand-ins

Simple versions used until something better is available.

- **Surfaces of Deimos, Miranda, Ariel, Umbriel, Titania, Oberon and Proteus** are generated. No free map was within reach. Sizes and brightness are real.
- **Cloud patterns on Venus, Titan, Uranus and Neptune** are generated. Colors follow measurements, except that Venus is shown the way ultraviolet cameras see it.
- **Parts of Pluto, Charon and Triton that no spacecraft has seen** are filled in, and so is fine detail where the photos are blurry, including a few places on Mimas.
- **Relief on worlds without height maps** is estimated from the photos. Only Mercury, the Moon, Mars, Ceres, Pluto and Earth use measured heights.
- **The Milky Way seen from outside, and every star no catalog lists,** are generated from what is known of the galaxy.
- **The Helix Nebula, the back of every nebula, and the parts outside the telescopes' pictures** are generated from what is known of their shape.
- **The faces of other stars, and the planets of Proxima and TRAPPIST-1,** are generated. The stars have the right size and color. Nobody has seen the planets.
- **The dust in the Pleiades, and the depth and fainter stars of Omega Centauri,** are filled in.
- **The Sun's surface, corona and loops, and the jets of Enceladus,** are generated.

## Universe

- **Galaxies and their distances:** the Dark Energy Spectroscopic Instrument (DESI), Data Release 1, and its extended halo-based group catalog, which includes redshifts from earlier surveys. License: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Changed here: thinned to the brighter galaxies, redshifts turned into distances, members of groups given a common distance. DESI Collaboration (2025), https://arxiv.org/abs/2503.14745. Data: https://data.desi.lbl.gov/doc/releases/dr1/
- **NGC and IC galaxies, their sizes, tilts and colors:** OpenNGC by Mattia Verga, read from the Python package pyongc. License: CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/. `assets/universe/catalog.bin` is adapted from it and is shared under the same license. https://github.com/mattiaverga/OpenNGC
- **Distances of near galaxies:** the Extragalactic Distance Database, and I. Karachentsev and others (2013), from general reference knowledge.
- **Dust of our own galaxy:** D. Schlegel, D. Finkbeiner and M. Davis (1998), read in a small version from the Python package gdpyc.
- **History of the expansion:** the numbers of the Planck Collaboration (2018), https://arxiv.org/abs/1807.06209
- **How many galaxies there are of each brightness:** M. Blanton and others (2003), https://arxiv.org/abs/astro-ph/0210215
- **The Modeled cosmic web** was grown for this app by `tools/universe/grow-web.py`, with the starting ripples after D. Eisenstein and W. Hu (1998).
- **Andromeda:** size, tilt, rings and dust follow published measurements, from general reference knowledge. The picture is generated; no image was copied.

## Universe: interface

- **Fact cards of the real galaxies:** general reference knowledge, checked against Wikipedia (CC BY-SA 4.0): Andromeda, Messier 82, Messier 87, the Sombrero, the Antennae, the Cartwheel and both Magellanic Clouds.
- **What was happening on Earth, for Light from home:** general reference knowledge, with dates checked against Wikipedia's Timeline of the evolutionary history of life, Oldowan and Pneumodesmus (CC BY-SA 4.0), D. Edwards and others on the first land plants (https://pmc.ncbi.nlm.nih.gov/articles/PMC4360123), and T. Holtz, University of Maryland, on the last dinosaurs (https://www.geol.umd.edu/~tholtz/G104/10439kt4.htm).
- **The wide views of the map** show the galaxies of the DESI, NGC and IC catalogs credited above.

## Universe: Imagined galaxies

- **The Pale Drifter, the Tempest and the Hearth** are made up and generated for this app. No image was copied. The collision in `assets/imagined/tempest.bin` was worked out by `tools/imagined/`, after the method of A. Toomre and J. Toomre (1972).
- **What inspired them,** checked on pages of NASA, ESA/Hubble, JPL and Wikipedia: ESO 137-001 (jellyfish galaxy), Stephan's Quintet (shocked gas), 3C 75 (twin black holes with winding jets), NGC 474 (shells) and Abell 1689 (star clusters). From general reference knowledge: the Antennae, NGC 6240, Messier 87 and ALMA's rings of dust.
- **How common shells are:** D. Malin and D. Carter (1983), and J. Kormendy's review in the NASA/IPAC Extragalactic Database.

## The Last Journey

- **Where the edge lies:** the direction of the Hubble Deep Field (R. Williams and others, 1996), from general reference knowledge.
- **The oldest light:** its age, distance and the strength of its ripples follow the Planck Collaboration's published results (2018, credited above). The ripples shown are generated, not Planck's map.
- **How the universe looked at each distance:** ages and distances follow the Planck Collaboration's values. That early galaxies are smaller, bluer and irregular, and that the first stars lit up when the universe was a few hundred million years old, follows Hubble and Webb surveys, from general reference knowledge. The galaxies shown on the way are generated.
- **The galaxies and threads there** are generated. The threads join the galaxies of the Modeled web credited above.

## Universe: real galaxies

- **Andromeda, its dust and glowing gas:** the Wide-field Infrared Survey Explorer (WISE, AllWISE images), NASA, JPL-Caltech and UCLA. **Its young stars:** the Galaxy Evolution Explorer (GALEX), NASA and Caltech. https://registry.opendata.aws/wise-allwise and https://registry.opendata.aws/galex
- **Magellanic Clouds:** 35,000 single stars at their places, and the pattern of young and old ones, from Gaia Data Release 3 (ESA/Gaia/DPAC, as credited under Sky and sound). Warm dust and gas from WISE.
- **The Cigar's red wind and dust, and the light, gas, dust and 2,000 clusters of the Antennae:** NASA, ESA and STScI. Hubble programs 10776 (M. Mountain and others) and 10188 (B. Whitmore and others).
- **The Cartwheel and its ragged companion:** NASA, ESA, CSA and STScI. Webb program 2727 (K. Pontoppidan and others).
- **The course of the tails of the Antennae, and the edge of M87's glow:** the Pan-STARRS1 Surveys (Institute for Astronomy of the University of Hawaii and partners). https://registry.opendata.aws/panstarrs
- **The Sombrero:** drawn from its measured size, tilt and glow, and compared with Hubble's pictures. No picture is used as a map.
- **How they are used:** as maps that guide the light and dust in 3D, turned to be seen from above, with stars of our own galaxy taken out and gaps filled in. The archives' public copies on Amazon Web Services were read. `tools/galaxies/bake-maps.py` has the steps. `assets/galaxies/portraits.webp` are pictures taken inside the app.
- **Distances, sizes and tilts:** published values, checked against Wikipedia (CC BY-SA 4.0) and the Carnegie-Chicago Hubble Program (https://arxiv.org/abs/2408.03474) for the Antennae. The Sombrero's distance is by K. McQuinn and others (2016).
- **Depth of the collision in the Antennae:** Modeled after published simulations, from general reference knowledge.

## Voyage

- **The poem:** lines from “Ulysses” by Alfred, Lord Tennyson (written 1833, published 1842). Public domain.
- **Shapes, music and sounds** are generated by the app. The lost ships' song was made for Voyage.

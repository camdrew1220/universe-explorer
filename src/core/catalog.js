// Measured properties of every body in Stage 1. Sources are in CREDITS.md.
//
// radiiKm: [equatorial toward prime meridian, equatorial, polar]
// spin:    IAU pole (J2000 right ascension, declination in degrees), prime
//          meridian w0 (degrees) and rate (degrees per day). Rates per century
//          for the pole are raRate and decRate.
// cloudTopKm: height of the visible cloud or haze layer, where it hides the ground.
// orbit:   planets use JPL's 1800-2050 element table; moons use mean elements.

const body = (id, name, kind, parent, radiiKm, color, extra = {}) =>
  Object.freeze({ id, name, kind, parent, radiiKm, radiusKm: Math.max(...radiiKm), color, ...extra });

// Elements at J2000 and their change per century: a (au), e, inclination, mean
// longitude, longitude of perihelion, longitude of the node (degrees).
const planetOrbit = (values, rates) => ({ type: 'jpl', values, rates });

// a (km), e, periapsis, mean anomaly, inclination, node (degrees) at J2000,
// orbital rate (degrees/day), node precession period (years, 0 = none), and
// the pole of the reference plane [ra, dec].
const moonOrbit = (a, e, w, m, i, node, rate, nodeYears, pole) => ({
  type: 'moon', a, e, w, m, i, node, rate, nodeYears, pole,
});

const spin = (ra, dec, w0, rate, raRate = 0, decRate = 0) => ({ ra, dec, w0, rate, raRate, decRate });

// Moons that keep one face toward their planet.
const LOCKED = Object.freeze({ locked: true });

const MARS_P = [317.7, 52.9];
const JUP_P = [268.1, 64.5];
const SAT_P = [40.6, 83.5];
const URA_P = [77.311, 15.175]; // Uranus's spin axis: its moons orbit around this pole
const NEP_P = [299.333, 42.95];
const PLU_P = [132.993, -6.163];

export const CATALOG = Object.freeze([
  body('sun', 'Sun', 'star', null, [695700, 695700, 695700], 0xfff4e8, {
    spin: spin(286.13, 63.87, 84.176, 14.1844),
  }),

  body('mercury', 'Mercury', 'planet', 'sun', [2440.53, 2440.53, 2438.26], 0x8c8680, {
    spin: spin(281.0103, 61.4155, 329.5988, 6.1385108, -0.0328, -0.0049),
    orbit: planetOrbit(
      [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
      [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]),
  }),
  body('venus', 'Venus', 'planet', 'sun', [6051.8, 6051.8, 6051.8], 0xe8d9b0, {
    cloudTopKm: 65, // what you see; the ship stays above it
    spin: spin(272.76, 67.16, 160.2, -1.4813688),
    orbit: planetOrbit(
      [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
      [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]),
  }),
  body('earth', 'Earth', 'planet', 'sun', [6378.1366, 6378.1366, 6356.7519], 0x4a78b5, {
    spin: spin(0, 90, 190.147, 360.9856235, -0.641, -0.557),
    // These elements are for the Earth-Moon barycenter; ephemeris.js corrects for it.
    orbit: planetOrbit(
      [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
      [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]),
    barycenterWith: { moon: 'moon', massRatio: 0.0123000371 },
  }),
  body('mars', 'Mars', 'planet', 'sun', [3396.19, 3396.19, 3376.2], 0xc1693c, {
    spin: spin(317.68143, 52.8865, 176.63, 350.89198226, -0.1061, -0.0609),
    orbit: planetOrbit(
      [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
      [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]),
  }),
  body('jupiter', 'Jupiter', 'planet', 'sun', [71492, 71492, 66854], 0xc9a886, {
    spin: spin(268.056595, 64.495303, 284.95, 870.536, -0.006499, 0.002413),
    orbit: planetOrbit(
      [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
      [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]),
    rings: { innerKm: 92000, outerKm: 129000, prominent: false },
  }),
  body('saturn', 'Saturn', 'planet', 'sun', [60268, 60268, 54364], 0xe0c896, {
    spin: spin(40.589, 83.537, 38.9, 810.7939024, -0.036, -0.004),
    orbit: planetOrbit(
      [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
      [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]),
    rings: { innerKm: 66900, outerKm: 136775, prominent: true },
  }),
  body('uranus', 'Uranus', 'planet', 'sun', [25559, 25559, 24973], 0xa9d9df, {
    spin: spin(257.311, -15.175, 203.81, -501.1600928),
    orbit: planetOrbit(
      [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503],
      [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]),
    rings: { innerKm: 41837, outerKm: 51149, prominent: false },
  }),
  body('neptune', 'Neptune', 'planet', 'sun', [24764, 24764, 24341], 0x5f86c9, {
    spin: spin(299.333, 42.95, 249.996, 541.1397757),
    orbit: planetOrbit(
      [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
      [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]),
    rings: { innerKm: 41900, outerKm: 62932, prominent: false },
  }),
  body('pluto', 'Pluto', 'dwarf', 'sun', [1188.3, 1188.3, 1188.3], 0xcdb49a, {
    spin: spin(132.993, -6.163, 302.695, 56.3625225),
    // Elements are for the Pluto-Charon barycenter; ephemeris.js corrects for it.
    orbit: planetOrbit(
      [39.48211675, 0.2488273, 17.14001206, 238.92903833, 224.06891629, 110.30393684],
      [-0.00031596, 0.0000517, 0.00004818, 145.20780515, -0.04062942, -0.01183482]),
    barycenterWith: { moon: 'charon', massRatio: 0.1218 },
  }),
  body('ceres', 'Ceres', 'dwarf', 'sun', [483.1, 481, 445.9], 0x77736e, {
    spin: spin(291.418, 66.764, 170.65, 952.1532),
    // JPL Small-Body Database elements at Julian date 2461200.5.
    orbit: {
      type: 'osculating', epochDays: 9655.5, a: 2.7655526, e: 0.0796923, i: 10.5880278,
      node: 80.248626820432, w: 73.294214530216, m: 274.41934637613,
    },
  }),

  body('moon', 'Moon', 'moon', 'earth', [1737.4, 1737.4, 1737.4], 0x8f8b86, {
    // The Moon's axis is tilted 6.7 degrees to its orbit, so it needs the IAU
    // model rather than LOCKED. Frozen so it stays facing the fixed Earth.
    spin: Object.freeze({ ...spin(269.9949, 66.5392, 38.3213, 13.17635815), frozen: true }),
    orbit: { type: 'earth-moon' },
  }),
  body('phobos', 'Phobos', 'moon', 'mars', [13, 11.4, 9.1], 0x776d64, {
    spin: LOCKED,
    orbit: moonOrbit(9375, 0.015, 216.3, 189.7, 1.1, 169.2, 1128.84475928, 2.3, MARS_P),
  }),
  body('deimos', 'Deimos', 'moon', 'mars', [7.8, 6, 5.1], 0x8d8172, {
    spin: LOCKED,
    orbit: moonOrbit(23457, 0, 0, 205, 1.8, 54.3, 285.16188899, 56.2, [316.6, 53.5]),
  }),
  body('io', 'Io', 'moon', 'jupiter', [1829.4, 1819.4, 1815.7], 0xd9c46a, {
    spin: LOCKED,
    orbit: moonOrbit(421800, 0.004, 49.1, 330.9, 0, 0, 203.4889538, 0, JUP_P),
  }),
  body('europa', 'Europa', 'moon', 'jupiter', [1562.6, 1560.3, 1559.5], 0xcfc3ad, {
    spin: LOCKED,
    orbit: moonOrbit(671100, 0.009, 45, 345.4, 0.5, 184, 101.3747235, 30.202, JUP_P),
  }),
  body('ganymede', 'Ganymede', 'moon', 'jupiter', [2631.2, 2631.2, 2631.2], 0x978a7a, {
    spin: LOCKED,
    orbit: moonOrbit(1070400, 0.001, 198.3, 324.8, 0.2, 58.5, 50.3176081, 137.812, [268.2, 64.6]),
  }),
  body('callisto', 'Callisto', 'moon', 'jupiter', [2410.3, 2410.3, 2410.3], 0x6d6256, {
    spin: LOCKED,
    orbit: moonOrbit(1882700, 0.007, 43.8, 87.4, 0.3, 309.1, 21.5710715, 577.264, [268.7, 64.8]),
  }),
  body('mimas', 'Mimas', 'moon', 'saturn', [207.8, 196.7, 190.6], 0xb8b6b2, {
    spin: LOCKED,
    orbit: moonOrbit(186000, 0.02, 160.4, 275.3, 1.6, 66.2, 381.994555, 0.986, SAT_P),
  }),
  body('enceladus', 'Enceladus', 'moon', 'saturn', [256.6, 251.4, 248.3], 0xf2f5f7, {
    spin: LOCKED,
    orbit: moonOrbit(238400, 0.005, 119.5, 57, 0, 0, 262.7318996, 0, SAT_P),
  }),
  body('tethys', 'Tethys', 'moon', 'saturn', [538.4, 528.3, 526.3], 0xd7d6d2, {
    spin: LOCKED,
    orbit: moonOrbit(295000, 0.001, 335.3, 0, 1.1, 273, 190.6979085, 4.982, SAT_P),
  }),
  body('dione', 'Dione', 'moon', 'saturn', [563.4, 561.3, 559.6], 0xc4c2be, {
    spin: LOCKED,
    orbit: moonOrbit(377700, 0.002, 116, 212, 0, 0, 131.5349316, 0, SAT_P),
  }),
  body('rhea', 'Rhea', 'moon', 'saturn', [765, 763.1, 762.4], 0xb9b5ae, {
    spin: LOCKED,
    orbit: moonOrbit(527200, 0.001, 44.3, 31.5, 0.3, 133.7, 79.6900478, 35.775, SAT_P),
  }),
  body('titan', 'Titan', 'moon', 'saturn', [2575.15, 2574.78, 2574.47], 0xd9a552, {
    cloudTopKm: 190, // height where the haze turns solid orange from outside
    spin: LOCKED,
    orbit: moonOrbit(1221900, 0.029, 78.3, 11.7, 0.3, 78.6, 22.5769768, 687.37, [36.4, 84]),
  }),
  body('iapetus', 'Iapetus', 'moon', 'saturn', [745.7, 745.7, 712.1], 0x8c7f70, {
    spin: LOCKED,
    orbit: moonOrbit(3561700, 0.028, 254.5, 74.8, 7.6, 86.5, 4.5379572, 3130.302, [288.7, 78.9]),
  }),
  body('miranda', 'Miranda', 'moon', 'uranus', [240.4, 234.2, 232.9], 0xa3a3a3, {
    spin: LOCKED,
    orbit: moonOrbit(129846, 0.001, 154.8, 73, 4.4, 100.9, 254.6906892, 17.787, URA_P),
  }),
  body('ariel', 'Ariel', 'moon', 'uranus', [581.1, 577.9, 577.7], 0xb3afaa, {
    spin: LOCKED,
    orbit: moonOrbit(190929, 0.001, 9.6, 193.5, 0, 0, 142.8356681, 0, URA_P),
  }),
  body('umbriel', 'Umbriel', 'moon', 'uranus', [584.7, 584.7, 584.7], 0x5f5e60, {
    spin: LOCKED,
    orbit: moonOrbit(265986, 0.004, 183.4, 253, 0.1, 174.8, 86.8688923, 129.945, URA_P),
  }),
  body('titania', 'Titania', 'moon', 'uranus', [788.9, 788.9, 788.9], 0x968b83, {
    spin: LOCKED,
    orbit: moonOrbit(436298, 0.002, 184, 68.1, 0.1, 29.5, 41.3514316, 1644.649, URA_P),
  }),
  body('oberon', 'Oberon', 'moon', 'uranus', [761.4, 761.4, 761.4], 0x86796f, {
    spin: LOCKED,
    orbit: moonOrbit(583511, 0.002, 132.2, 143.6, 0.1, 76.8, 26.7394932, 192.798, URA_P),
  }),
  body('proteus', 'Proteus', 'moon', 'neptune', [218, 208, 201], 0x55524f, {
    spin: LOCKED,
    orbit: moonOrbit(117700, 0.001, 357.2, 297.4, 0.6, 355.5, 320.7654228, 13.1, NEP_P),
  }),
  body('triton', 'Triton', 'moon', 'neptune', [1352.6, 1352.6, 1352.6], 0xd3bfb4, {
    spin: LOCKED,
    orbit: moonOrbit(354800, 0, 0, 63, 157.3, 177.7, 61.2572637, 299.4, NEP_P),
  }),
  body('charon', 'Charon', 'moon', 'pluto', [606, 606, 606], 0x8b8580, {
    // IAU dwarf-planet systems use the right-handed spin pole, so no flip.
    spin: Object.freeze({ locked: true, rightHandedPole: true }),
    orbit: moonOrbit(19600, 0, 0, 304.1, 0, 0, 56.3625225, 0, PLU_P),
  }),
]);

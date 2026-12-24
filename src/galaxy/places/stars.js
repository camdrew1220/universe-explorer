// Real stars, their known planets, and real star clusters. The record format is in CLAUDE.md.
// Sources are in CREDITS.md under "Galaxy: stars".

import { companionOrbit, planetOrbit } from '../../core/far-orbits.js';
import { directionFromGalactic } from '../../core/frames.js';

const NORTH = directionFromGalactic(0, 90); // of the galaxy
const SUN_KM = 695700;
const EARTH_KM = 6371;
const star = (id, name, at, solarRadii, shines, extra = {}) => ({
  id, name, kind: 'star', group: 'stars', at, radiusKm: solarRadii * SUN_KM, star: shines,
  label: 'modeled', note: 'Its place, size, color and brightness are measured. Its surface is filled in.', drawn: true, ...extra,
});
const planet = (id, name, near, earthRadii, orbit, note, extra = {}) => ({
  id, name, kind: 'planet', group: 'planets', at: { near, offsetKm: orbit }, radiusKm: earthRadii * EARTH_KM, label: 'imagined', note, drawn: true,
  scene: () => import('../stars/planet.js'), loadLy: 0.02, ...extra, // so its neighbors show in its sky
});

const ALPHA = { ra: 219.90206, dec: -60.83399, ly: 4.344 };
const PROXIMA = { ra: 217.42896, dec: -62.67949, ly: 4.2465 };
const SIRIUS = { ra: 101.28716, dec: -16.71612, ly: 8.6 };
const TRAPPIST = { ra: 346.62201, dec: -5.04146, ly: 40.66 };

const TRAPPIST_NOTE = 'Its orbit and size are measured. Nobody has seen its surface, so how it looks is Imagined.';
const trappist = (letter, au, days, front, i, size) => planet(`trappist-1${letter}`, `TRAPPIST-1 ${letter}`, 'trappist-1', size,
  planetOrbit({ ...TRAPPIST, au, days, front: 2450000 + front, i }), TRAPPIST_NOTE);
// The time it takes and its distance are measured well, but not where along its orbit it is today.
const PROXIMA_NOTE = 'The size of its orbit is measured. Its own size, and where it is along that orbit today, are estimates. Nobody has seen its surface, so how it looks is Imagined.';

export const STARS = [
  star('proxima', 'Proxima Centauri', PROXIMA, 0.1542, { magnitude: 11.13, colorIndex: 1.82, kelvin: 2900, luminosity: 0.00151 }),
  planet('proxima-d', 'Proxima d', 'proxima', 0.7, planetOrbit({ ...PROXIMA, au: 0.02885, days: 5.12338, front: 2459410, i: 47 }), PROXIMA_NOTE),
  planet('proxima-b', 'Proxima b', 'proxima', 1.03, planetOrbit({ ...PROXIMA, au: 0.04856, days: 11.18465, front: 2459416, i: 47 }), PROXIMA_NOTE),
  star('alpha-centauri-a', 'Alpha Centauri A', ALPHA, 1.2175, { magnitude: 0.01, colorIndex: 0.71, kelvin: 5790, luminosity: 1.5059 }),
  star('alpha-centauri-b', 'Alpha Centauri B', {
    near: 'alpha-centauri-a',
    offsetKm: companionOrbit({ ...ALPHA, a: 17.493, e: 0.51947, i: 79.243, node: 205.073, omega: 231.519, period: 79.762, periastron: 1955.42 }),
  }, 0.8591, { magnitude: 1.33, colorIndex: 0.88, kelvin: 5260, luminosity: 0.4981 }),
  star('barnard', 'Barnard’s Star', { ra: 269.45208, dec: 4.69336, ly: 5.963 }, 0.187, { magnitude: 9.51, colorIndex: 1.73, kelvin: 3195, luminosity: 0.0034 }),
  star('sirius-a', 'Sirius A', SIRIUS, 1.7144, { magnitude: -1.46, colorIndex: 0, kelvin: 9845, luminosity: 24.74 }),
  star('sirius-b', 'Sirius B', {
    near: 'sirius-a',
    offsetKm: companionOrbit({ ...SIRIUS, a: 7.4957, e: 0.59142, i: 136.336, node: 45.4, omega: 149.161, period: 50.1284, periastron: 1994.5715 }),
  }, 0.008098, { magnitude: 8.44, colorIndex: -0.03, kelvin: 25000, luminosity: 0.0245 }),
  star('vega', 'Vega', { ra: 279.23473, dec: 38.78369, ly: 25.04 }, 2.726, { magnitude: 0.03, colorIndex: 0, kelvin: 9600, luminosity: 47 }),
  star('polaris', 'Polaris', { ra: 37.95456, dec: 89.26411, ly: 447 }, 46.27, { magnitude: 1.98, colorIndex: 0.6, kelvin: 6015, luminosity: 2500 }),
  star('betelgeuse', 'Betelgeuse', { ra: 88.79294, dec: 7.40706, ly: 548 }, 764, { magnitude: 0.5, colorIndex: 1.85, kelvin: 3600, luminosity: 90000 }),
  star('rigel', 'Rigel', { ra: 78.63447, dec: -8.20164, ly: 863 }, 74.1, { magnitude: 0.13, colorIndex: -0.03, kelvin: 12100, luminosity: 120000 }),
  star('trappist-1', 'TRAPPIST-1', TRAPPIST, 0.1192, { magnitude: 18.8, colorIndex: 2.3, kelvin: 2566, luminosity: 0.000553 }),
  trappist('b', 0.01154, 1.510826, 7257.550, 89.73, 1.116),
  trappist('c', 0.0158, 2.421937, 7258.587, 89.78, 1.097),
  trappist('d', 0.02227, 4.049219, 7257.068, 89.9, 0.788),
  trappist('e', 0.02925, 6.101013, 7257.827, 89.79, 0.92),
  trappist('f', 0.03849, 9.20754, 7257.074, 89.74, 1.045),
  trappist('g', 0.04683, 12.352446, 7257.715, 89.74, 1.129),
  trappist('h', 0.06189, 18.772866, 7249.606, 89.81, 0.755),

  {
    id: 'pleiades', name: 'The Pleiades', kind: 'cluster', group: 'clusters', at: { ra: 56.601, dec: 24.114, ly: 444 }, radiusLy: 13, seenLy: 6,
    label: 'real', drawn: true, scene: () => import('../stars/pleiades.js'), loadLy: 260,
    arriveFrom: directionFromGalactic(192, -20), arriveUp: NORTH, // the bright side of the Milky Way behind it
    note: 'All 1,131 stars are real, with their measured places and colors. Each is at its most likely distance. The blue dust between them is real, but its depth and strands are filled in.',
  },
  {
    id: 'omega-centauri', name: 'Omega Centauri', kind: 'cluster', group: 'clusters', at: { ra: 201.697, dec: -47.4795, ly: 17700 }, radiusLy: 75, seenLy: 40,
    label: 'modeled', drawn: true, scene: () => import('../stars/omega-centauri.js'), loadLy: 5000,
    arriveFrom: directionFromGalactic(205, -4), arriveUp: NORTH, // from outside the galaxy, which spreads out below the cluster
    note: 'Its 17,557 brightest stars are where we see them on the sky, with their measured colors. How deep each one lies is filled in, and so are fainter stars: a small part of the ten million that are there.',
  },
];

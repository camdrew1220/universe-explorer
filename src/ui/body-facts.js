// Turns the catalog and the fact list into one card per place. Pure.

import { lookbackYears } from '../core/cosmology.js';
import { AU_KM, LIGHT_SPEED_KM_S, formatDistance, formatDuration, formatQuantity } from '../core/units.js';
import { KM_PER_LIGHT_YEAR, distanceKm } from '../core/frames.js';
import { FACTS } from './facts.js';
import { PLACE_FACTS } from './place-facts.js';
import { formatGravity, formatPeriod, formatTemperature } from './format.js';

/** One trip around the Sun or planet, in days. Null for the Sun. */
export function orbitDays(body) {
  const { orbit } = body;
  if (!orbit) return null;
  if (orbit.type === 'jpl') return (360 / orbit.rates[3]) * 36525;
  if (orbit.type === 'osculating') return 365.25 * orbit.a ** 1.5; // Kepler's third law
  if (orbit.type === 'earth-moon') return 27.321661;
  return 360 / orbit.rate;
}

/** One full turn against the stars, in days. Locked moons turn once per orbit. */
export const spinDays = (body) => (body.spin.locked ? orbitDays(body) : 360 / Math.abs(body.spin.rate));

export function surfaceGravity(body) {
  const { gravity, gm } = FACTS[body.id];
  const meanRadiusKm = Math.cbrt(body.radiiKm[0] * body.radiiKm[1] * body.radiiKm[2]);
  return gravity ?? (gm / meanRadiusKm ** 2) * 1000;
}

export function kindOf(body, system) {
  if (body.id === 'milky-way') return 'Our galaxy, from outside';
  if (body.galactic) return PLACE_KIND_IN[body.group]?.[body.kind] ?? PLACE_KIND[body.kind];
  if (body.kind === 'star') return 'Our star';
  if (body.kind === 'planet') return 'Planet';
  if (body.kind === 'dwarf') return 'Dwarf planet';
  const parent = system.get(body.parent).name;
  return body.id === 'moon' ? 'Earth’s moon' : `Moon of ${parent}`;
}

const PLACE_KIND = {
  star: 'Star', planet: 'Planet of another star', 'neutron-star': 'Neutron star', 'black-hole': 'Black hole',
  cluster: 'Star cluster', nebula: 'Nebula', region: 'Imagined place', galaxy: 'Galaxy',
};

const PLACE_KIND_IN = { imagined: { galaxy: 'Imagined galaxy' }, edge: { region: 'Past the edge of what we can see' } };

const SUN_RADIUS_KM = 695700;
const roundTo = (value, step) => Math.round(value / step) * step;
const trimmed = (value) => Number(value.toPrecision(value < 100 ? 2 : 3)).toLocaleString('en-US');

/** A star's power next to the Sun's: "25 times the Sun", "1/660 of the Sun". */
export const compared = (luminosity) => (luminosity >= 1 ? `${trimmed(luminosity)} times the Sun`
  : luminosity >= 0.1 ? `${Math.round(luminosity * 100)}% of the Sun` : `1/${Number((1 / luminosity).toPrecision(2)).toLocaleString('en-US')} of the Sun`);

/** The card for a place beyond the solar system. @param place from the atlas */
export function buildPlaceCard(place, atlas, units, look) {
  const facts = PLACE_FACTS[place.id] ?? {};
  const imagined = place.group === 'imagined';
  const rows = [];
  const sunWidths = place.radiusKm / SUN_RADIUS_KM;
  const wide = formatDistance(place.radiusKm * 2, units);
  if (place.group !== 'edge') rows.push(['Width', place.kind === 'star' && sunWidths > 0.05 ? `${wide} (${trimmed(sunWidths)} Suns)` : wide]);
  if (place.star) {
    rows.push(['Brightness', compared(place.star.luminosity)]);
    rows.push(['Surface temperature', formatTemperature([roundTo(place.star.kelvin - 273, 100)], units)]);
  }
  if (facts.days) rows.push(['Orbits its star in', formatPeriod(facts.days)]);
  rows.push(...facts.rows ?? place.rows ?? []);
  if (place.id !== 'milky-way') {
    const km = distanceKm(place.position, atlas.get('sun').position);
    rows.push(['From the Sun', formatDistance(km, units)]);
    if (!place.extragalactic) rows.push(['Its light reaches us in', formatDuration(km / LIGHT_SPEED_KM_S)]);
    else rows.push(['Its light traveled for', `${formatQuantity(lookbackYears(km / KM_PER_LIGHT_YEAR))} years`]);
  }
  const truth = (facts.truth ?? place.truth ?? []).map(([label, text]) => ({ label, text }));
  truth.push({ label: look.label, text: look.note, isLook: truth.length > 0 });
  return {
    summary: (units === 'km' && facts.metricSummary) || facts.summary || (place.summary ?? ''), rows, truth,
    seen: facts.seen ?? place.seen ?? '', seenTitle: imagined ? 'What inspired it' : 'What we have seen',
  };
}

/** @returns {{summary: string, rows: [string, string][], truth: {label: string, text: string}[]}} */
export function buildCard(body, system, units, look) {
  const facts = FACTS[body.id];
  const { radiiKm } = body;
  const rows = [];
  const add = (name, value) => rows.push([name, value]);

  const lumpy = Math.min(...radiiKm) / Math.max(...radiiKm) < 0.85;
  add(lumpy ? 'Longest width' : 'Width', formatDistance(radiiKm[0] * 2, units));
  if (body.id !== 'sun') {
    const sunKm = distanceKm(body.position, system.get('sun').position);
    if (body.kind === 'moon') {
      const parent = system.get(body.parent);
      add(`From ${parent.name}`, formatDistance(distanceKm(body.position, parent.position), units));
    } else {
      add('From the Sun today', `${formatDistance(sunKm, units)} (${(sunKm / AU_KM).toFixed(2)} au)`);
    }
    add('Sunlight gets here in', formatDuration(sunKm / LIGHT_SPEED_KM_S));
  }
  const turn = formatPeriod(spinDays(body));
  if (body.kind === 'moon') add('Orbits and turns once in', turn);
  else {
    add('Turns once in', turn);
    if (body.orbit) add('Orbits the Sun in', formatPeriod(orbitDays(body)));
  }
  add('Gravity', formatGravity(surfaceGravity(body)));
  if (facts.temperature) add('Temperature', `${formatTemperature(facts.temperature, units)} ${facts.where}`);
  if (facts.moons) add('Known moons', facts.moons.toLocaleString('en-US'));

  const truth = [{ label: 'real', text: 'Size, shape and tilt are measured.' }];
  if (body.kind === 'moon') {
    truth.push({ label: 'modeled', text: 'Its place comes from a simplified orbit, so it can be off by a little.' });
  } else if (body.id !== 'sun') {
    truth[0].text += ' Its place is calculated from NASA orbit data for the moment you opened the app.';
  }
  truth.push({ label: look.label, text: look.note, isLook: true });

  return {
    summary: (units === 'km' && facts.metricSummary) || facts.summary,
    rows,
    truth,
    seen: facts.seen,
  };
}

// Display wording that only the interface needs. Pure, so Node can test it.

import { LIGHT_SPEED_KM_S, formatDuration, formatQuantity, formatSpeed, kmToMiles } from '../core/units.js';

const SECONDS_PER_HOUR = 3600;

const trim = (value, digits) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value);

/** Speeds under 1 mi/s (or km/s) read better per hour: 112 mph, not 0.07 mi/s. */
export function formatShipSpeed(kmPerSecond, units = 'mi') {
  const value = units === 'km' ? kmPerSecond : kmToMiles(kmPerSecond);
  if (value > 0 && value < 0.9995) {
    return `${formatQuantity(Math.round(value * SECONDS_PER_HOUR))} ${units === 'km' ? 'km/h' : 'mph'}`;
  }
  return value === 0 ? `0 ${units === 'km' ? 'km/s' : 'mi/s'}` : formatSpeed(kmPerSecond, units);
}

/** Above 1x, how many times light speed: ["870×", "light speed"]. Otherwise miles or kilometers. */
export function formatTrueSpeed(kmPerSecond, units = 'mi') {
  const times = kmPerSecond / LIGHT_SPEED_KM_S;
  if (times <= 1 + 1e-9) return splitUnit(formatShipSpeed(kmPerSecond, units));
  // Rounded up below 10x, so a speed just over 1x never reads as a legal "1.0×".
  if (times >= 999999.5) {
    const [size, name] = [[1e15, 'quadrillion'], [1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']].find(([size]) => times >= size * 0.999995);
    return [`${trim(times / size, times / size < 100 ? 1 : 0)} ${name}×`, 'light speed'];
  }
  return [`${times < 10 ? (Math.ceil(times * 10 - 1e-6) / 10).toFixed(1) : trim(times, 0)}×`, 'light speed'];
}

/** Splits "93.0 million mi" into a number and a unit, so they can be styled apart. */
export function splitUnit(text) {
  const space = text.indexOf(' ');
  return space < 0 ? [text, ''] : [text.slice(0, space), text.slice(space + 1)];
}

/** "less than a second" is clearer than 0:00 for short hops. */
export function formatTripTime(seconds) {
  if (seconds > 0 && seconds < 1) return 'under 1 sec';
  return formatDuration(seconds);
}

const temperature = (celsius, units) => (units === 'km'
  ? `${celsius}°C`
  : `${Math.round((celsius * 9) / 5 + 32).toLocaleString('en-US')}°F`).replace('-', '−');

/** @param {number[]} range one typical value, or [coldest, hottest], in Celsius */
export function formatTemperature(range, units = 'mi') {
  return range.map((value) => temperature(value, units)).join(' to ');
}

/** Gravity compared with Earth's, for example "38% of Earth’s" or "2.5 times Earth’s". */
export function formatGravity(metersPerSecond2) {
  const share = metersPerSecond2 / 9.8;
  if (Math.abs(share - 1) < 0.005) return '1 g';
  if (share >= 1.5) return `${trim(share, share < 10 ? 1 : 0)} times Earth’s`;
  if (share >= 0.01) return `${trim(share * 100, share < 0.1 ? 1 : 0)}% of Earth’s`;
  return `1/${Number((1 / share).toPrecision(2)).toLocaleString('en-US')} of Earth’s`;
}

/** Spin and orbit periods: "9 hr 55 min", "27.3 days", "165 years". */
export function formatPeriod(days) {
  const minutes = Math.round(days * 1440);
  if (days < 2) return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
  if (days < 1000) return `${trim(days, days < 100 ? 1 : 0)} days`;
  const years = days / 365.25;
  return `${trim(years, years < 100 ? 1 : 0)} years`;
}

/** The name of a file for a saved photo. */
export function photoName(placeName, date) {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
    + `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `universe-explorer-${placeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${stamp}.png`;
}

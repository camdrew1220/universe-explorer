// Units and constants. Internal units are always kilometers and seconds.

export const AU_KM = 149597870.7; // exact, IAU 2012
export const LIGHT_SPEED_KM_S = 299792.458; // exact, SI
export const KM_PER_MILE = 1.609344; // exact, international mile
export const SECONDS_PER_DAY = 86400;
export const DEG = Math.PI / 180;

export const kmToMiles = (km) => km / KM_PER_MILE;
export const milesToKm = (miles) => miles * KM_PER_MILE;

const numberFormat = (digits) =>
  new Intl.NumberFormat('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
const formats = [0, 1, 2, 3].map(numberFormat);

const LARGE = [[1e21, 'sextillion'], [1e18, 'quintillion'], [1e15, 'quadrillion'], [1e12, 'trillion']];

/** 1,234,567 or 12.3 million or 3.67 billion, with sensible precision. */
export function formatQuantity(value) {
  const size = Math.abs(value);
  for (const [unit, name] of LARGE) if (size >= unit) return `${formats[2].format(value / unit)} ${name}`;
  if (size >= 1e9) return `${formats[2].format(value / 1e9)} billion`;
  if (size >= 1e7) return `${formats[1].format(value / 1e6)} million`;
  if (size >= 100) return formats[0].format(value);
  if (size >= 10) return formats[1].format(value);
  return formats[2].format(value);
}

/** Light-years and years read better in words from a million up: 2.50 million. */
const formatVast = (value) => (value >= 1e6 && value < 1e7 ? `${formats[2].format(value / 1e6)} million` : formatQuantity(value));

const KM_PER_LIGHT_YEAR = 9460730472580.8; // exact, Julian year
const LIGHT_YEARS_FROM = 0.1; // shorter distances stay in miles or kilometers

/** Miles or kilometers, and light-years between the stars. @param {'mi'|'km'} units */
export function formatDistance(km, units = 'mi') {
  const lightYears = km / KM_PER_LIGHT_YEAR;
  if (lightYears >= LIGHT_YEARS_FROM) return `${formatVast(lightYears >= 10000 ? Math.round(lightYears / 10) * 10 : lightYears)} light-years`;
  return `${formatQuantity(units === 'km' ? km : kmToMiles(km))} ${units === 'km' ? 'km' : 'mi'}`;
}

/** @param {'mi'|'km'} units */
export function formatSpeed(kmPerSecond, units = 'mi') {
  const value = units === 'km' ? kmPerSecond : kmToMiles(kmPerSecond);
  return `${formatQuantity(value)} ${units === 'km' ? 'km/s' : 'mi/s'}`;
}

/** 8:19, 1:02:03, "12 days 4 hr", "312 years". Rounds down, like a clock. */
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const whole = Math.max(0, Math.floor(seconds));
  const pad = (n) => String(n).padStart(2, '0');
  if (whole < 3600) return `${Math.floor(whole / 60)}:${pad(whole % 60)}`;
  if (whole < SECONDS_PER_DAY) {
    return `${Math.floor(whole / 3600)}:${pad(Math.floor(whole / 60) % 60)}:${pad(whole % 60)}`;
  }
  const days = whole / SECONDS_PER_DAY;
  if (days < 365.25) {
    const hours = Math.floor((whole % SECONDS_PER_DAY) / 3600);
    const wholeDays = Math.floor(days);
    return `${wholeDays} ${wholeDays === 1 ? 'day' : 'days'} ${hours} hr`;
  }
  const years = days / 365.25;
  return `${years < 100 ? formats[1].format(years) : formatVast(Math.floor(years))} years`;
}

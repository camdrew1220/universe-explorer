// Dates. JPL's elements and the IAU rotation models use days from J2000 (TDB).

export const J2000_JD = 2451545.0;
/** Terrestrial time minus UTC. 37 leap seconds + 32.184 s, valid since 2017. */
const TT_MINUS_UTC_SECONDS = 69.184;

export const julianDateUTC = (date) => date.getTime() / 86400000 + 2440587.5;

/** Days since J2000 in dynamical time. */
export const daysSinceJ2000 = (date) =>
  julianDateUTC(date) - J2000_JD + TT_MINUS_UTC_SECONDS / 86400;

export const centuriesSinceJ2000 = (days) => days / 36525;

/** JPL's 1800-2050 element table covers this date. */
export const isEphemerisRange = (date) => {
  const year = date.getUTCFullYear();
  return year >= 1800 && year < 2050;
};

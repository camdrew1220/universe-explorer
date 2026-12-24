// Distance, light and time across the universe. Pure math.
//
// The app shows where things are today and holds the universe's expansion still, so distances
// here are present-day ("comoving") ones. While light travels, the space behind it and ahead of
// it stretches. So from far away its trip took less time than the distance in light-years
// suggests: light from 32 billion light-years away has been on its way for 13 billion years.
//
// Standard cosmology: a flat universe with the numbers measured by the Planck satellite (2018,
// with galaxy surveys), and the radiation left over from the beginning.

const KM_PER_MPC = 3.0856775814913673e19;
const KM_PER_LIGHT_YEAR = 9460730472580.8;
const LY_PER_MPC = KM_PER_MPC / KM_PER_LIGHT_YEAR;
const SECONDS_PER_YEAR = 31557600; // Julian, so light covers exactly one light-year in one

export const HUBBLE_KM_S_MPC = 67.66;
const MATTER = 0.3111;
const RADIATION = 9.14e-5;
const DARK_ENERGY = 1 - MATTER - RADIATION;

const HUBBLE_YEARS = KM_PER_MPC / HUBBLE_KM_S_MPC / SECONDS_PER_YEAR;
const OLDEST_LIGHT_REDSHIFT = 1090; // when the first light could travel freely

/** Expansion rate when the universe was `size` times as large as today, where today is 1. */
const rate = (size) => Math.sqrt(RADIATION / size ** 4 + MATTER / size ** 3 + DARK_ENERGY);

// Followed back in time in steps of the logarithm of size, tiny at first, with Simpson's rule.
const STEPS = 3000;
const LAST = 18; // e-folds: so early that what came before adds nothing
const table = (() => {
  const logs = Float64Array.from({ length: STEPS + 1 }, (_, i) => LAST * (i / STEPS) ** 2);
  const ly = new Float64Array(STEPS + 1); // how far light has come since then, in today's light-years
  const years = new Float64Array(STEPS + 1); // how long ago that was
  const each = (logSize) => {
    const size = Math.exp(-logSize);
    return [1 / (size * rate(size)), 1 / rate(size)];
  };
  for (let i = 1; i <= STEPS; i++) {
    const step = logs[i] - logs[i - 1];
    const [a, b, c] = [logs[i - 1], logs[i - 1] + step / 2, logs[i]].map(each);
    ly[i] = ly[i - 1] + (HUBBLE_YEARS * step * (a[0] + 4 * b[0] + c[0])) / 6;
    years[i] = years[i - 1] + (HUBBLE_YEARS * step * (a[1] + 4 * b[1] + c[1])) / 6;
  }
  return { logs, ly, years };
})();

/** Where `value` lies in a rising list, as an index with a fraction. */
function indexOf(list, value) {
  let low = 0;
  let high = list.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (list[middle] <= value) low = middle; else high = middle;
  }
  return low + Math.min(1, Math.max(0, (value - list[low]) / (list[high] - list[low])));
}
const read = (list, index) => {
  const i = Math.min(list.length - 2, Math.floor(index));
  return list[i] + (list[i + 1] - list[i]) * (index - i);
};

/** How long ago the universe began. */
export const UNIVERSE_AGE_YEARS = table.years[STEPS];
/** The farthest that anything at all could have reached us from, in light-years. */
export const HORIZON_LY = table.ly[STEPS];

/**
 * How long light has traveled that arrives now from `lightYears` away.
 * Never more than the age of the universe: from beyond `HORIZON_LY` none has arrived.
 */
export function lookbackYears(lightYears) {
  return lightYears >= HORIZON_LY ? UNIVERSE_AGE_YEARS : read(table.years, indexOf(table.ly, lightYears));
}

/** Present-day distance in light-years of something whose light left `years` ago. */
export const distanceAtLookback = (years) => read(table.ly, indexOf(table.years, Math.min(years, UNIVERSE_AGE_YEARS)));

/** How much light from there has been stretched: 0 for none, 1 for twice as long. */
export const redshiftAt = (lightYears) => Math.expm1(read(table.logs, indexOf(table.ly, Math.min(lightYears, HORIZON_LY))));

/** Present-day distance in light-years of something with this redshift. */
export const distanceAtRedshift = (redshift) => read(table.ly, indexOf(table.logs, Math.log1p(redshift)));

/** The edge of everything we can see: where the oldest light there is set out. */
export const OLDEST_LIGHT_LY = distanceAtRedshift(OLDEST_LIGHT_REDSHIFT);
export const lyToMpc = (lightYears) => lightYears / LY_PER_MPC;
export const mpcToLy = (mpc) => mpc * LY_PER_MPC;

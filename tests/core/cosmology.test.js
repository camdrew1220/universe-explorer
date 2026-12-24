import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HORIZON_LY, OLDEST_LIGHT_LY, UNIVERSE_AGE_YEARS, distanceAtLookback, distanceAtRedshift, lookbackYears, redshiftAt,
} from '../../src/core/cosmology.js';

const near = (value, wanted, share) => assert.ok(Math.abs(value / wanted - 1) < share, `${value}, not ${wanted}`);

test('the universe is as old and as large as Planck measured', () => {
  near(UNIVERSE_AGE_YEARS, 13.787e9, 0.001);
  near(OLDEST_LIGHT_LY, 45.4e9, 0.01);
  near(HORIZON_LY, 46.2e9, 0.01);
});

test('distances and light travel times agree with published cosmology', () => {
  // astropy, Planck18: redshift, present-day distance and light travel time in billions
  for (const [z, ly, years] of [[0.1, 1.4108, 1.3452], [0.5, 6.3484, 5.1962], [1, 11.0751, 7.9355], [3, 21.2132, 11.6431], [10, 31.4294, 13.3155]]) {
    near(distanceAtRedshift(z), ly * 1e9, 0.001);
    near(lookbackYears(distanceAtRedshift(z)), years * 1e9, 0.001);
    near(redshiftAt(distanceAtRedshift(z)), z, 1e-6);
  }
});

test('near home light takes a year for each light-year, and farther out less, without a step', () => {
  near(lookbackYears(4.2465), 4.2465, 1e-6);
  near(lookbackYears(2.5e6), 2.5e6, 2e-4);
  let last = 0;
  let lastShare = 1;
  for (let ly = 1; ly < HORIZON_LY * 2; ly *= 1.01) {
    const years = lookbackYears(ly);
    assert.ok(years >= last && years <= ly && years <= UNIVERSE_AGE_YEARS);
    assert.ok(lastShare - years / ly < 0.011, `a step at ${ly}`);
    if (ly < HORIZON_LY * 0.99) near(distanceAtLookback(years), ly, 1e-6);
    last = years;
    lastShare = years / ly;
  }
  assert.equal(lookbackYears(HORIZON_LY * 2), UNIVERSE_AGE_YEARS);
});

// Orbits around other stars, as astronomers publish them: how things look on Earth's sky.
// Each function returns `offsetKm(days since J2000)`, a vector from the main star.

import { KM_PER_LIGHT_YEAR, directionFromRaDec } from './frames.js';
import { J2000_JD } from './time.js';
import { AU_KM, DEG } from './units.js';

/** Unit vectors on the sky at a star: north, east, and away from Earth. */
const skyAxes = (ra, dec) => ({
  north: directionFromRaDec(ra, dec + 90), east: directionFromRaDec(ra + 90, 0), away: directionFromRaDec(ra, dec),
});
const combine = ({ north, east, away }, n, e, a) => ({
  x: north.x * n + east.x * e + away.x * a, y: north.y * n + east.y * e + away.y * a, z: north.z * n + east.z * e + away.z * a,
});

/**
 * A companion star, from the elements of its path on the sky: `a` in seconds of arc,
 * angles in degrees, `period` and `periastron` in years.
 */
export function companionOrbit({ ra, dec, ly, a, e, i, node, omega, period, periastron }) {
  const axes = skyAxes(ra, dec);
  const km = Math.tan((a / 3600) * DEG) * ly * KM_PER_LIGHT_YEAR;
  const [cw, sw, cn, sn, ci, si] = [omega, node, i].flatMap((angle) => [Math.cos(angle * DEG), Math.sin(angle * DEG)]);
  return (days) => {
    const mean = (2 * Math.PI * (2000 + days / 365.25 - periastron)) / period;
    let E = mean;
    for (let step = 0; step < 30; step++) E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
    const x = (Math.cos(E) - e) * km;
    const y = Math.sqrt(1 - e * e) * Math.sin(E) * km;
    return combine(axes, // Thiele-Innes elements
      x * (cw * cn - sw * sn * ci) + y * (-sw * cn - cw * sn * ci),
      x * (cw * sn + sw * cn * ci) + y * (-sw * sn + cw * cn * ci),
      x * sw * si + y * cw * si);
  };
}

/**
 * A planet on a circle. `front` is a moment (Julian date) when it was nearest Earth, such
 * as the middle of a transit. `node` turns the orbit on the sky; it is seldom measured.
 */
export function planetOrbit({ ra, dec, au, days: period, front, i = 90, node = 90 }) {
  const axes = skyAxes(ra, dec);
  const [ci, si, cn, sn] = [Math.cos(i * DEG), Math.sin(i * DEG), Math.cos(node * DEG), Math.sin(node * DEG)];
  return (days) => {
    const turn = (2 * Math.PI * (((days + J2000_JD - front) / period) % 1));
    const along = Math.sin(turn) * au * AU_KM;
    const toward = Math.cos(turn) * au * AU_KM;
    return combine(axes, along * cn - toward * ci * sn, along * sn + toward * ci * cn, -toward * si);
  };
}

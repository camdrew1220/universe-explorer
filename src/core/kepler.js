// Two-body orbit math.

/** Solve M = E - e sin E for E, in radians. */
export function solveKepler(meanAnomaly, eccentricity) {
  const m = Math.atan2(Math.sin(meanAnomaly), Math.cos(meanAnomaly));
  let e = m + eccentricity * Math.sin(m);
  for (let i = 0; i < 30; i++) {
    const step = (m - (e - eccentricity * Math.sin(e))) / (1 - eccentricity * Math.cos(e));
    e += step;
    if (Math.abs(step) < 1e-14) break;
  }
  return e;
}

/**
 * Position on an orbit, in the reference plane's own axes. Angles in radians;
 * the result has the same length unit as `a`.
 */
export function orbitPosition({ a, e, inclination, node, periapsis, meanAnomaly }) {
  const E = solveKepler(meanAnomaly, e);
  const xp = a * (Math.cos(E) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(periapsis);
  const sw = Math.sin(periapsis);
  const cn = Math.cos(node);
  const sn = Math.sin(node);
  const ci = Math.cos(inclination);
  const si = Math.sin(inclination);
  return {
    x: (cw * cn - sw * sn * ci) * xp + (-sw * cn - cw * sn * ci) * yp,
    y: (cw * sn + sw * cn * ci) * xp + (-sw * sn + cw * cn * ci) * yp,
    z: sw * si * xp + cw * si * yp,
  };
}

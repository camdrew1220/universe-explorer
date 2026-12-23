// How a black hole that does not spin bends light. Pure math, in units of the radius of the
// event horizon. Light keeps to a plane, so one table of angles describes the whole sky.

/** Light aimed closer than this to the center falls in: 1.5 times the square root of 3. */
export const CAPTURE = 1.5 * Math.sqrt(3);

/** The angle from the center within which a viewer at distance `r` sees only the hole's shadow. */
export function shadowAngle(r) {
  const sine = Math.min(1, (CAPTURE * Math.sqrt(1 - 1 / r)) / r);
  return r > 1.5 ? Math.asin(sine) : Math.PI - Math.asin(sine);
}

/**
 * Follow light backward from a viewer at distance `r`, looking `angle` away from the center,
 * out to where it came from.
 * @returns the angle around the hole it has turned through by then, or Infinity if it never gets out.
 *   Without any gravity this would be pi minus `angle`.
 */
export function sweep(r, angle) {
  if (angle <= shadowAngle(r)) return Infinity;
  if (angle > Math.PI - 1e-9) return 0;
  // u = 1 / distance follows u'' = 1.5 u^2 - u as the light goes around.
  let u = 1 / r;
  let v = (u * Math.sqrt(1 - u)) / Math.tan(angle);
  const pull = (x) => 1.5 * x * x - x;
  let turned = 0;
  while (turned < 60) {
    const h = Math.min(0.04, 0.02 + 0.02 * Math.abs(u / (Math.abs(v) + 1e-12)));
    const k1 = v, l1 = pull(u);
    const k2 = v + h / 2 * l1, l2 = pull(u + h / 2 * k1);
    const k3 = v + h / 2 * l2, l3 = pull(u + h / 2 * k2);
    const k4 = v + h * l3, l4 = pull(u + h * k3);
    const next = u + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4);
    if (next <= 0) return turned + h * u / (u - next);
    if (next > 1) return Infinity;
    v += h / 6 * (l1 + 2 * l2 + 2 * l3 + l4);
    u = next;
    turned += h;
  }
  return Infinity;
}

/**
 * How far light is turned from a straight line, for `count` angles from the edge of the shadow
 * (first) to straight behind the viewer (last), closer together near the shadow.
 */
export function bendingTable(r, count, out = new Float32Array(count)) {
  const edge = shadowAngle(r);
  for (let i = count - 1; i >= 0; i--) {
    const angle = edge + (Math.PI - edge) * ((i + 0.02) / (count - 0.98)) ** 4;
    const turned = sweep(r, angle);
    out[i] = Number.isFinite(turned) ? turned - (Math.PI - angle) : out[i + 1] + 3; // lost in the last hair's breadth
  }
  return out;
}

/** Seconds for one turn of a circular orbit, seen from far away. `lightSeconds` is the horizon's radius. */
export const orbitSeconds = (radius, lightSeconds) => 2 * Math.PI * Math.sqrt(2 * radius ** 3) * lightSeconds;

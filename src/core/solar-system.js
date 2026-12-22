// The solar system as the rest of the app sees it: positions fixed at the
// moment the app opened, with planets still spinning in place.

import { CATALOG } from './catalog.js';
import { computePositions } from './ephemeris.js';
import { lockedOrientation, spinOrientation } from './orientation.js';
import { daysSinceJ2000 } from './time.js';
import { SECONDS_PER_DAY } from './units.js';
import { cross, normalize, sub } from './vec3.js';

export function createSolarSystem(date = new Date()) {
  const days = daysSinceJ2000(date);
  const positions = computePositions(days);
  const soon = computePositions(days + 0.01); // only used to find each orbit's pole

  const bodies = CATALOG.map((entry) => Object.freeze({
    ...entry,
    position: Object.freeze({ ...positions.get(entry.id), frame: 'solar' }),
  }));
  const byId = new Map(bodies.map((body) => [body.id, body]));

  const lockedFacing = new Map();
  for (const body of bodies) {
    if (!body.spin.locked) continue;
    const parent = positions.get(body.parent);
    const here = sub(positions.get(body.id), parent);
    const next = sub(soon.get(body.id), soon.get(body.parent));
    lockedFacing.set(body.id, lockedOrientation(
      positions.get(body.id), parent, normalize(cross(here, next)), body.spin.rightHandedPole));
  }

  return Object.freeze({
    date,
    /** Every body; parents come before their moons. */
    bodies: Object.freeze(bodies),
    get(id) {
      const body = byId.get(id);
      if (!body) throw new Error(`Unknown body: ${id}`);
      return body;
    },
    moonsOf: (id) => bodies.filter((body) => body.parent === id && body.kind === 'moon'),
    /** Body orientation `elapsedSeconds` after the app opened. Locked moons hold still. */
    orientationAt(body, elapsedSeconds = 0) {
      const elapsedDays = body.spin.frozen ? 0 : elapsedSeconds / SECONDS_PER_DAY;
      return lockedFacing.get(body.id) ?? spinOrientation(body.spin, days + elapsedDays);
    },
  });
}

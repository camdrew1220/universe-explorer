// Which galaxies can be seen from here. Pure, so Node can test it.
//
// Half a million galaxies are known to the app, and the Modeled ones repeat without end. Only those
// bright enough to see from where the ship is are worth drawing. So they are sorted into cells, the
// brightest first in each, and a look around takes from every cell just as many as could be seen.
// The list holds for some way around the point where it was made, so it is made anew only now and then,
// a slice at a time, while the old one is on screen.

const CELL_MPC = 50;
const HALF_DIAGONAL = (CELL_MPC * Math.sqrt(3)) / 2;
/** The apparent magnitude of an absolute one at a distance in megaparsecs is their sum. */
export const modulus = (mpc) => 5 * Math.log10(mpc) + 25;

/**
 * Sorts a herd into cells. @param period the size of a block that repeats, or 0
 * @returns a generator that returns `{ herd, period, side, low, order, starts, brightest }`
 */
export function* sortIntoCells(herd, period = 0) {
  const { count, x, y, z, byMagnitude } = herd;
  let low = 0;
  let side = period / CELL_MPC;
  if (!period) {
    let far = 0;
    for (let i = 0; i < count; i++) far = Math.max(far, Math.abs(x[i]), Math.abs(y[i]), Math.abs(z[i]));
    side = 2 * Math.ceil((far + 1) / CELL_MPC);
    low = (-side / 2) * CELL_MPC;
  }
  // First by brightness, then by cell, which keeps the brightest first in each.
  const byBrightness = new Uint32Array(count);
  const tally = new Uint32Array(257);
  for (let i = 0; i < count; i++) tally[256 - byMagnitude[i]] += 1;
  for (let i = 1; i < 257; i++) tally[i] += tally[i - 1];
  for (let i = 0; i < count; i++) byBrightness[tally[255 - byMagnitude[i]]++] = i;
  yield;
  const cell = new Uint32Array(count);
  const starts = new Uint32Array(side ** 3 + 1);
  const at = (value) => Math.min(side - 1, Math.floor((value - low) / CELL_MPC));
  for (let i = 0; i < count; i++) {
    cell[i] = (at(z[i]) * side + at(y[i])) * side + at(x[i]);
    starts[cell[i] + 1] += 1;
  }
  yield;
  for (let i = 1; i < starts.length; i++) starts[i] += starts[i - 1];
  const next = starts.slice(0, -1);
  const order = new Uint32Array(count);
  for (let i = 0; i < count; i++) order[next[cell[byBrightness[i]]]++] = byBrightness[i];
  return { herd, period, side, low, order, starts, brightest: herd.magnitude[byBrightness[0]] };
}

/** Columns for up to `room` galaxies as they are drawn: see field.js. */
export const makeList = (room) => ({
  room, count: 0, origin: [0, 0, 0], reach: 0, limit: 0,
  position: new Float32Array(room * 3), axis: new Int8Array(room * 4), look: new Uint8Array(room * 4),
  /** Those that can look large through some lens, by number, and the radius of each in megaparsecs. */
  close: [], radius: [],
});
const CLOSE = 1.2e-4; // radians

/** The size of a galaxy as one byte: from 1,000 to 400,000 light-years. */
export const radiusByte = (mpc) => Math.max(0, Math.min(255, Math.round((Math.log(mpc * 3261.56) / Math.log(400)) * 255)));

export const radiusOf = (byte) => 400 ** (byte / 255) / 3261.56;

/**
 * Fills `list` with everything as bright as `limit`, seen from anywhere within `reach` of `eye` (in megaparsecs).
 * @param limitToward from decodeSky: a Modeled galaxy that surveys would have seen from Earth is left out
 * @param clearings `[x, y, z, radius]` of places with nothing else in them
 * @returns a generator that yields after every slice of work
 */
export function* lookAround(list, sorted, { eye, reach, limit, limitToward, clearings = [] }, slice = 30000) {
  Object.assign(list, { count: 0, origin: [...eye], reach, limit, close: [], radius: [] });
  let work = 0;
  for (const { herd, period, side, low, order, starts, brightest } of sorted) {
    const far = 10 ** ((limit - brightest - 25) / 5) + reach + HALF_DIAGONAL;
    const [from, to] = [0, 1, 2].reduce(([a, b], k) => {
      const first = Math.floor((eye[k] - far - low) / CELL_MPC);
      const last = Math.floor((eye[k] + far - low) / CELL_MPC);
      return [[...a, period ? first : Math.max(0, first)], [...b, period ? last : Math.min(side - 1, last)]];
    }, [[], []]);
    for (let cz = from[2]; cz <= to[2]; cz++) for (let cy = from[1]; cy <= to[1]; cy++) for (let cx = from[0]; cx <= to[0]; cx++) {
      const away = Math.hypot(low + (cx + 0.5) * CELL_MPC - eye[0], low + (cy + 0.5) * CELL_MPC - eye[1], low + (cz + 0.5) * CELL_MPC - eye[2]);
      const near = away - HALF_DIAGONAL - reach;
      const faintest = near < 0.5 ? 0 : limit - modulus(near);
      if (faintest < brightest) continue;
      const [ix, iy, iz] = period ? [cx, cy, cz].map((c) => ((c % side) + side) % side) : [cx, cy, cz];
      const [ox, oy, oz] = [(cx - ix) * CELL_MPC, (cy - iy) * CELL_MPC, (cz - iz) * CELL_MPC];
      const cell = (iz * side + iy) * side + ix;
      for (let k = starts[cell]; k < starts[cell + 1]; k++) {
        const i = order[k];
        const magnitude = herd.magnitude[i];
        if (magnitude > faintest || list.count === list.room) break;
        work += 1;
        const [x, y, z] = [herd.x[i] + ox, herd.y[i] + oy, herd.z[i] + oz];
        const seen = Math.hypot(x - eye[0], y - eye[1], z - eye[2]) - reach;
        if (seen > 0.5 && magnitude + modulus(seen) > limit) continue;
        if (period) {
          const fromHome = Math.hypot(x, y, z);
          if (magnitude + modulus(Math.max(fromHome, 1e-3)) < limitToward(x / fromHome, y / fromHome, z / fromHome)) continue;
          if (clearings.some(([a, b, c, r]) => (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 < r * r)) continue;
        }
        const n = list.count++;
        list.position[n * 3] = x - eye[0];
        list.position[n * 3 + 1] = y - eye[1];
        list.position[n * 3 + 2] = z - eye[2];
        list.axis[n * 4] = herd.normal[i * 3];
        list.axis[n * 4 + 1] = herd.normal[i * 3 + 1];
        list.axis[n * 4 + 2] = herd.normal[i * 3 + 2];
        list.axis[n * 4 + 3] = (i * 37) & 127; // its luck, for the shape of its arms
        list.look[n * 4] = herd.byMagnitude[i];
        list.look[n * 4 + 1] = herd.redness[i];
        list.look[n * 4 + 2] = radiusByte(herd.radius[i]);
        list.look[n * 4 + 3] = period ? 1 : 0; // Modeled
        if (herd.radius[i] > CLOSE * seen) {
          list.close.push(n);
          list.radius.push(radiusOf(list.look[n * 4 + 2]));
        }
      }
      work += 1;
      if (work > slice) { work = 0; yield; }
    }
  }
  return list;
}

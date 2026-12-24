// The Tempest's collision, worked out: three heavy hearts pull on each other and on the stars and
// gas of their disks, step by step, as astronomers first did it in 1972. Lengths are in thousands of
// light-years, times in millions of years, so a speed of 1 is a thousandth of the speed of light.

const RAD = Math.PI / 180;
const CLOUD = 110; // particles in a cloud of gas

export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pull of one galaxy and its dark matter, per unit of distance: its stars circle at the same speed everywhere, out to its edge. */
function pull(d2, { speed, core, edge }) {
  const r2 = d2 + core * core;
  const e2 = edge * edge;
  return r2 < e2 ? (speed * speed) / r2 : (speed * speed * edge) / (r2 * Math.sqrt(r2));
}

/** A disk's own axes from its tilt and turn, in degrees. */
function diskFrame({ tilt, turn }) {
  const [ct, st, cn, sn] = [Math.cos(tilt * RAD), Math.sin(tilt * RAD), Math.cos(turn * RAD), Math.sin(turn * RAD)];
  return { a: [cn, sn, 0], b: [-sn * ct, cn * ct, st], n: [sn * st, -cn * st, ct] };
}

/**
 * @param setup { galaxies: [{ at, going, speed, core, edge, disk, scale, tilt, turn, share }], years, step, drag }
 * @returns {{ hearts, stars: Float32Array, from: Uint8Array, born: Float32Array, cloud: Uint8Array }} `from` is the galaxy a particle was in, `born` how far from its middle (0 to 1),
 *   and `cloud` is 1 if it began in one of the clouds of gas along its arms: the tides draw each of them out into a thread
 */
export function tear(setup, count, seed = 7) {
  const random = createRandom(seed);
  const bell = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const { galaxies, years, step, drag } = setup;
  const hearts = galaxies.map(({ at, going }) => ({ at: [...at], going: [...going] }));
  const stars = new Float32Array(count * 3);
  const speeds = new Float32Array(count * 3);
  const from = new Uint8Array(count);
  const born = new Float32Array(count);
  const cloud = new Uint8Array(count);
  let n = 0;
  galaxies.forEach((galaxy, g) => {
    const { a, b, n: up } = diskFrame(galaxy);
    const last = g === galaxies.length - 1 ? count : Math.min(count, n + Math.round(count * galaxy.share));
    const radius = (scale) => { let r; do r = -scale * Math.log((1 - random()) * (1 - random())); while (r > galaxy.disk); return r; }; // thins out evenly
    let left = 0; // particles still to come in this cloud of gas
    let middle; let wide;
    for (; n < last; n++) {
      let r = radius(galaxy.scale);
      let angle = 2 * Math.PI * random();
      let calm = 1;
      cloud[n] = left > 0 || random() < 0.5 / CLOUD ? 1 : 0;
      if (cloud[n]) {
        if (left <= 0) {
          left = Math.round(CLOUD * (0.3 + 1.4 * random()));
          const at = Math.max(galaxy.disk * 0.10, radius(galaxy.scale * 1.35));
          // Along two arms, more or less.
          const turn = Math.PI * Math.floor(2 * random()) - 2.6 * Math.log(at) + bell() * 0.38;
          middle = [at * Math.cos(turn), at * Math.sin(turn)];
          wide = 0.35 + 1.1 * random() ** 2;
        }
        left -= 1;
        const [x, y] = [middle[0] + bell() * wide, middle[1] + bell() * wide];
        r = Math.min(galaxy.disk, Math.hypot(x, y));
        angle = Math.atan2(y, x);
        calm = 0.16;
      }
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const high = bell() * 0.35 * (calm < 1 ? 0.5 : 1);
      const v = Math.sqrt(pull(r * r, galaxy)) * r;
      const [vr, vt, vz] = [bell() * 0.028 * calm, bell() * 0.028 * calm, bell() * 0.02 * calm];
      for (let k = 0; k < 3; k++) {
        stars[n * 3 + k] = galaxy.at[k] + r * (c * a[k] + s * b[k]) + high * up[k];
        speeds[n * 3 + k] = galaxy.going[k] + (v + vt) * (c * b[k] - s * a[k]) + vr * (c * a[k] + s * b[k]) + vz * up[k];
      }
      from[n] = g;
      born[n] = r / galaxy.disk;
    }
  });

  const steps = Math.round(years / step);
  const pulls = hearts.map(() => [0, 0, 0]);
  const mass = galaxies.map(({ speed, edge }) => speed * speed * edge);
  for (let i = 0; i < steps; i++) {
    for (const p of pulls) p.fill(0);
    for (let g = 0; g < hearts.length; g++) {
      for (let h = 0; h < hearts.length; h++) {
        if (g === h) continue;
        const d = [0, 1, 2].map((k) => hearts[h].at[k] - hearts[g].at[k]);
        const d2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
        const f = pull(d2 + 60, galaxies[h]);
        // Passing through another's dark matter slows a galaxy down, until the two are one.
        const slow = drag * (mass[h] / (mass[g] + mass[h])) * Math.exp(-d2 / (0.35 * galaxies[h].edge) ** 2);
        for (let k = 0; k < 3; k++) pulls[g][k] += d[k] * f - slow * (hearts[g].going[k] - hearts[h].going[k]);
      }
    }
    hearts.forEach((heart, g) => { for (let k = 0; k < 3; k++) { heart.going[k] += pulls[g][k] * step; heart.at[k] += heart.going[k] * step; } });
    for (let j = 0; j < count * 3; j += 3) {
      const [x, y, z] = [stars[j], stars[j + 1], stars[j + 2]];
      let ax = 0; let ay = 0; let az = 0;
      for (let g = 0; g < hearts.length; g++) {
        const { at } = hearts[g];
        const dx = at[0] - x; const dy = at[1] - y; const dz = at[2] - z;
        const f = pull(dx * dx + dy * dy + dz * dz, galaxies[g]);
        ax += dx * f; ay += dy * f; az += dz * f;
      }
      speeds[j] += ax * step; speeds[j + 1] += ay * step; speeds[j + 2] += az * step;
      stars[j] = x + speeds[j] * step; stars[j + 1] = y + speeds[j + 1] * step; stars[j + 2] = z + speeds[j + 2] * step;
    }
  }
  // Seen from where the two first hearts have met
  const middle = [0, 1, 2].map((k) => (hearts[0].at[k] * mass[0] + hearts[1].at[k] * mass[1]) / (mass[0] + mass[1]));
  for (let j = 0; j < count * 3; j++) stars[j] -= middle[j % 3];
  return { hearts: hearts.map(({ at }) => at.map((x, k) => x - middle[k])), stars, from, born, cloud };
}

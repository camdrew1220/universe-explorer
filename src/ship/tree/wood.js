// Builds the grown wood: hull, husk, limbs and vines, all as one mesh. Pure
// arrays, no Three.js.

import {
  add, cross, dot, HULL, hullPoint, grainTwist, mix, seedAt, smooth, unit,
} from './growth.js';

export function createWoodBuilder() {
  const data = { position: [], normal: [], along: [], uv: [], shade: [] };
  const index = [];

  /**
   * A sheet of points. `at(row, column)` returns { point, uv, ao, moss }.
   * Rows run along the grain. `closed` joins the last column to the first.
   */
  function sheet(rows, columns, at, { closed = false } = {}) {
    const first = data.position.length / 3;
    const grid = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) grid.push(at(i, j));
    const stride = columns + 1;
    const get = (i, j) => {
      const row = Math.max(0, Math.min(rows, i));
      const column = closed ? (j + columns) % columns : Math.max(0, Math.min(columns, j));
      return grid[row * stride + column].point;
    };
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= columns; j++) {
        const { point, uv, ao = 1, moss = 1 } = grid[i * stride + j];
        const along = unit(add(get(i + 1, j), get(i - 1, j), -1));
        const around = add(get(i, j + 1), get(i, j - 1), -1);
        data.position.push(...point);
        data.normal.push(...unit(cross(around, along)));
        data.along.push(...along);
        data.uv.push(...uv);
        data.shade.push(ao, moss);
        if (i && j) {
          const a = first + (i - 1) * stride + j - 1;
          const b = a + stride;
          index.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    }
  }

  /** A tapering tube through points; `radius(t)` in meters. */
  function tube(points, radius, { sides = 7, ao = () => 1, moss = 0.6, grain = 1.3, seed = 0 } = {}) {
    const rows = points.length - 1;
    const frames = [];
    let side = null;
    let length = 0;
    points.forEach((point, i) => {
      const tangent = unit(add(points[Math.min(rows, i + 1)], points[Math.max(0, i - 1)], -1));
      side ??= cross(tangent, Math.abs(tangent[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0]);
      side = unit(add(side, tangent, -dot(side, tangent)));
      if (i) length += Math.hypot(...add(point, points[i - 1], -1));
      frames.push({ side, up: cross(tangent, side), length });
    });
    sheet(rows, sides, (i, j) => {
      const { side: x, up, length: l } = frames[i];
      const angle = -(j / sides) * Math.PI * 2;
      const r = radius(i / rows) * (1 + 0.13 * Math.sin(angle * 2 + l * 2.1 + seed));
      return {
        point: add(add(points[i], x, Math.cos(angle) * r), up, Math.sin(angle) * r),
        uv: [(j / sides) * 0.3 + seed * 0.37, l * 0.11 * grain + seed], ao: ao(i / rows), moss,
      };
    }, { closed: true });
  }

  return { data, index, sheet, tube };
}

export function growHull(wood) {
  const rows = 190;
  const columns = 170;
  const from = HULL.front - 0.75;
  wood.sheet(rows, columns, (i, j) => {
    const z = mix(from, HULL.back, i / rows);
    const angle = grainTwist(z) + (j / columns) * Math.PI * 2;
    const { point, bulge } = hullPoint(z, angle);
    return { point, uv: [(j / columns) * 2, z * 0.115], ao: mix(0.3, 1, smooth(0.0, 0.75, bulge)) };
  }, { closed: true });
}

/** The husk: long woody scales around the nose, opening like a bud. */
export function growHusk(wood) {
  const rings = [
    { count: 7, turn: 0.45, back: -3.6, tip: -8.75, width: 1.0, lift: 0.07, mouth: 0.86, flare: 0.1 },
    { count: 7, turn: 0.0, back: -1.6, tip: -6.7, width: 0.98, lift: 0.17, mouth: 1.68, flare: 0.3 },
    { count: 6, turn: 0.3, back: 0.9, tip: -3.9, width: 0.8, lift: 0.2, mouth: 2.16, flare: 0.22 },
  ];
  for (const [ringIndex, ring] of rings.entries()) {
    for (let k = 0; k < ring.count; k++) {
      const vary = Math.sin(k * 12.9898 + ringIndex * 78.233) * 0.5 + 0.5;
      const center = ((k + 0.12 * (vary - 0.5)) / ring.count) * Math.PI * 2 + ring.turn + Math.PI / 2;
      const tip = ring.tip + 0.55 * (vary - 0.3) * (ringIndex ? 1 : 0.35);
      const half = (Math.PI / ring.count) * ring.width;
      // Two skins a few centimeters apart give each scale a real edge.
      for (const skin of [1, -1]) {
        const rows = 30;
        const columns = 12;
        wood.sheet(rows, columns, (i, j) => {
          const t = i / rows; // 0 at the tip
          const u = (j / columns) * 2 - 1;
          const z = mix(tip, ring.back, t);
          const taper = Math.min(1, Math.sin(Math.min(1, t * 1.25 + 0.012) * Math.PI * 0.5) ** 0.72);
          const angle = center + skin * u * half * taper * (1 - 0.35 * smooth(0.75, 1, t)) + (grainTwist(z) - grainTwist(ring.back)) * 0.5;
          const { radius, y } = seedAt(z);
          const rise = smooth(0.42, 0, t);
          const body = radius * 1.03 + ring.lift * smooth(1, 0.8, t);
          const keel = 0.07 * (1 - Math.abs(u)) ** 1.5 * smooth(1, 0.5, t);
          const thick = skin > 0 ? 0.045 * (1 - u * u) + 0.012 : -0.03 * (1 - u * u);
          const r = mix(body, ring.mouth + 0.02 * u * u, rise ** 2) + keel + ring.flare * rise * (1 - rise) + thick
            - 0.1 * (1 - smooth(0.93, 1, t) * 0) * smooth(0.9, 1, t);
          return {
            point: [Math.cos(angle) * r, y + Math.sin(angle) * r, z],
            uv: [k * 0.31 + u * 0.13, z * 0.16 + k * 0.17],
            ao: skin > 0 ? mix(0.55, 1, smooth(1, 0.65, t)) * mix(0.75, 1, 1 - Math.abs(u) ** 4) : 0.4,
            moss: skin > 0 ? 0.55 * t : 0,
          };
        });
      }
    }
  }
}

/** Vines that wind along the hull. Returns their points, for leaves and flowers. */
export function growVines(wood, random) {
  const vines = [];
  for (let k = 0; k < 7; k++) {
    const start = random.between(-6.2, -2.5);
    const end = random.between(3.4, 6.2);
    const angle0 = (k / 7) * Math.PI * 2 + random.between(-0.3, 0.3);
    const wind = random.between(0.12, 0.34) * (k % 2 ? 1 : -1);
    const phase = random.between(0, 6);
    const thickness = random.between(0.05, 0.1);
    const points = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const z = mix(start, end, t);
      const angle = angle0 + wind * (z - start) + 0.16 * Math.sin(z * 1.3 + phase);
      const { point } = hullPoint(z, angle);
      const { y, radius } = seedAt(z);
      const out = unit([point[0], point[1] - y, 0]);
      const lift = 1 + 0.03 / radius;
      points.push([out[0] * Math.max(radius * 1.03, Math.hypot(point[0], point[1] - y)) * lift,
        y + out[1] * Math.max(radius * 1.03, Math.hypot(point[0], point[1] - y)) * lift, z]);
    }
    wood.tube(points, (t) => thickness * mix(1, 0.45, t) * smooth(0, 0.05, t) * smooth(1, 0.94, t) + 0.004,
      { sides: 6, seed: k * 0.7, moss: 1, grain: 2 });
    vines.push(points);
  }
  return vines;
}

/** Limbs grow up from the back and sweep aft, like a tree on a windy ridge. */
export function growCrown(wood, random) {
  const twigs = []; // { point, direction, group }
  const hull = (z, angle) => hullPoint(z, angle).point;

  function limb(start, direction, length, radius, level, group) {
    const steps = level === 0 ? 16 : level === 1 ? 10 : 6;
    const points = [start];
    let heading = unit(direction);
    const drift = [random.between(-0.5, 0.5), random.between(-0.3, 0.3), random.between(-0.3, 0.3)];
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sweep = level === 0 ? [0, mix(0.1, 0.02, t), mix(0.02, 0.22, t)] : [0, 0.05, 0.09];
      heading = unit(add(add(add(heading, sweep), drift, 0.13),
        [Math.sin(t * 7 + group) * 0.09, Math.cos(t * 6 + group * 2) * 0.05, 0]));
      points.push(add(points[i - 1], heading, length / steps));
    }
    wood.tube(points, (t) => radius * (level === 0 ? 1 + 0.9 * (1 - smooth(0, 0.16, t)) : 1) * mix(1, 0.3, t) + 0.008,
      { sides: level === 0 ? 10 : level === 1 ? 6 : 4, seed: group + level, moss: level ? 0.3 : 1, ao: (t) => (level ? 0.85 : mix(0.6, 1, t)) });
    if (level === 2) {
      twigs.push({ point: points.at(-1), direction: heading, group });
      return;
    }
    const count = level === 0 ? 7 : 4;
    for (let k = 0; k < count; k++) {
      const t = mix(level === 0 ? 0.36 : 0.35, 1, (k + 0.6) / count);
      const at = Math.min(steps, Math.round(t * steps));
      const turn = (k + random() * 0.5) * 2.4 + group;
      const sideways = unit(cross(heading, [0.1, 1, 0.2]));
      const upward = cross(sideways, heading);
      const out = add(add(heading.map((x) => x * 0.75), sideways, Math.cos(turn) * 0.85), upward, Math.sin(turn) * 0.6 + 0.12);
      limb(points[at], out, length * mix(0.5, 0.3, t) * random.between(0.8, 1.15) * (level ? 0.9 : 1),
        radius * mix(0.5, 0.34, t), level + 1, group);
    }
    twigs.push({ point: points.at(-1), direction: heading, group });
  }

  const starts = [
    // z on the hull, angle from the top, lean out, length, radius
    [-0.9, 0.06, 0.05, 4.4, 0.25], [0.9, -0.42, -0.34, 4.5, 0.21], [1.4, 0.46, 0.38, 4.6, 0.22],
    [2.7, -0.08, 0.0, 5.0, 0.23], [3.4, 0.75, 0.75, 3.7, 0.16], [3.0, -0.8, -0.78, 3.8, 0.16],
  ];
  starts.forEach(([z, angle, lean, length, radius], group) => {
    limb(add(hull(z, Math.PI / 2 - angle), [0, -0.15, 0]), [lean, 1, 0.42], length, radius, 0, group);
  });
  return twigs;
}

/** Soft ellipsoids around each part of the crown, used for its shade. */
export function crownShade(leaves) {
  const groups = new Map();
  for (const { point, group } of leaves) {
    if (group < 0) continue;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(point);
  }
  return [...groups.values()].map((points) => {
    const center = [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
    const radii = [0, 1, 2].map((k) => 1.9 * Math.sqrt(points.reduce((sum, p) => sum + (p[k] - center[k]) ** 2, 0) / points.length));
    return { center, radii };
  });
}

const randomDirection = (random) => {
  const z = random.between(-1, 1);
  const a = random.between(0, Math.PI * 2);
  const r = Math.sqrt(1 - z * z);
  return [Math.cos(a) * r, Math.sin(a) * r, z];
};

/** Where every leaf and blossom grows. */
export function placeFoliage(twigs, vines, random) {
  const leaves = [];
  const blossoms = [];
  const leaf = (point, axis, normal, size, group, inner) => leaves.push({
    point, axis: unit(axis), normal: unit(normal), size, group, phase: random() * 6.28, tint: random(), inner,
  });
  for (const { point, direction, group } of twigs) {
    const reach = random.between(0.55, 0.85);
    for (let k = 0; k < 17; k++) {
      const d = unit(add(add(randomDirection(random), direction, 0.55), [0, 0.35, 0.15]));
      const spot = add(point, d, reach * (0.15 + 0.85 * Math.sqrt(random())));
      leaf(spot, add(d, [0, -0.1, 0.35]), add(d, [0, 1.1, 0]), random.between(0.36, 0.62), group, 0);
    }
    if (random() < 0.17) {
      blossoms.push({ point: add(point, unit(add(direction, [0, 0.7, 0])), reach * 0.95), axis: unit(add(direction, [0, 0.9, 0.1])), size: random.between(0.3, 0.42) });
    }
  }
  for (const [k, points] of vines.entries()) {
    for (let i = 3; i < points.length - 1; i++) {
      const point = points[i];
      const { y } = seedAt(point[2]);
      const out = unit([point[0], point[1] - y, 0]);
      const along = unit(add(points[i + 1], points[i - 1], -1));
      const side = cross(along, out);
      if (random() < 0.62) {
        const s = random() < 0.5 ? 1 : -1;
        leaf(add(point, out, 0.03), add(add(along.map((x) => x * 0.6), side, s), out, 0.4),
          add(out, side, -0.3 * s), random.between(0.2, 0.36), -1, 0);
      }
      if ((i + k * 5) % 15 === 7) {
        blossoms.push({ point: add(point, out, 0.1), axis: unit(add(out, along, 0.35)), size: random.between(0.24, 0.4) });
      }
    }
  }
  return { leaves, blossoms };
}


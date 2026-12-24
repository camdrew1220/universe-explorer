// Decides which names to draw and where. Pure, so Node can test it.

/** True if a nearer body covers the point at `spot`. Spots come from view.project. */
export function isCovered(spot, blockers) {
  return blockers.some((other) => other !== spot && other.inFront && other.distanceKm < spot.distanceKm
    && Math.hypot(other.x - spot.x, other.y - spot.y) < other.radiusPx);
}

const MARGIN = 6; // pixels between a world's edge, or its marker, and its name
const FRAMED_ABOVE = 40; // a marker this big has room for a name between its corners

/**
 * Places a name may go, best first, as [left, top]. All of them touch the disk's
 * edge (or its marker's) with the same small gap, however big the disk is.
 * @param rx and ry: half the width and height of what can be seen, if it is not a disk
 * @param frame and frameY: half the width and height of the marker around it, or 0
 */
export function labelSpots({ x, y, radiusPx, rx = radiusPx, ry = radiusPx, width, height, frame = 0, frameY = frame }) {
  const across = Math.max(rx, frame) + MARGIN;
  const down = Math.max(ry, frameY) + MARGIN;
  const middle = x - width / 2;
  if (frame > FRAMED_ABOVE) return [[middle, y - down - height], [middle, y + down], [x + across, y - height / 2], [x - across - width, y - height / 2]];
  // A small marker is a box, so its corners stick out. A disk's do not.
  const share = frame ? 1 : Math.SQRT1_2;
  const [right, low] = [across * share, down * share];
  const lift = frame ? height / 2 : height;
  return [
    [x + right, y - low - lift], [x + right, y + low - (height - lift)],
    [x - right - width, y - low - lift], [x - right - width, y + low - (height - lift)],
    [middle, y - down - height], [middle, y + down],
  ];
}

/**
 * Makes a test for whether a world's bright rings cover a point on screen.
 * @param north and center: the ring plane's north, and the world's place in km, both in
 *   view axes (x right, y up, z toward the viewer)
 * @param focal the view's focal length in pixels; x and y are the middle of the screen
 */
export function ringCover({ north, center, outerKm, focal, x, y }) {
  const plane = north.x * center.x + north.y * center.y + north.z * center.z;
  return (left, top) => {
    // Follow the line of sight through this pixel to the ring plane.
    const right = (left - x) / focal;
    const up = (y - top) / focal;
    const depth = plane / (north.x * right + north.y * up - north.z);
    return depth > 0 && Math.hypot(depth * right - center.x, depth * up - center.y, -depth - center.z) < outerKm;
  };
}

const touches = (covers, left, top, { width, height }) => [0, 0.5, 1].some((across) =>
  [0, 0.5, 1].some((down) => covers(left + width * across, top + height * down)));

/**
 * Places labels in order of importance and drops any that would overlap one
 * already placed.
 * @param items [{ x, y, radiusPx, rx?, ry?, width, height, priority, slot?, frame?, frameY?, rings?, crowd? }], x and y
 *   at the body's center, `rings` from ringCover. `slot` is the place used last time, tried first so names stay put.
 *   `crowd` drops a name whose place is within that many pixels of one already named.
 * @param disks worlds big enough to see as disks; names keep off them where they can
 * @returns the kept items, each with left, top and slot added
 */
export function placeLabels(items, size, blocked = [], disks = []) {
  const boxes = [...blocked];
  const kept = [];
  for (const item of [...items].sort((a, b) => b.priority - a.priority)) {
    if (item.crowd && kept.some((other) => Math.hypot(other.x - item.x, other.y - item.y) < item.crowd)) continue;
    const spots = labelSpots(item);
    // A name on another world's face would read as that world's name.
    const isOnDisk = spots.map(([left, top]) => (item.rings && touches(item.rings, left, top, item)) || disks.some((disk) => !(disk.x === item.x && disk.y === item.y)
      && Math.hypot(left + item.width / 2 - disk.x, top + item.height / 2 - disk.y) < disk.radiusPx + item.width / 4));
    const order = spots.map((_, index) => index).sort((a, b) =>
      isOnDisk[a] - isOnDisk[b] || (b === item.slot) - (a === item.slot));
    const slot = order.find((index) => {
      const [left, top] = spots[index];
      return left >= 4 && top >= 4
        && left + item.width <= size.width - 4 && top + item.height <= size.height - 4
        && !boxes.some((box) => left < box.right + 4 && left + item.width > box.left - 4
          && top < box.bottom + 2 && top + item.height > box.top - 2);
    });
    if (slot === undefined) continue;
    const [left, top] = spots[slot];
    boxes.push({ left, top, right: left + item.width, bottom: top + item.height });
    kept.push({ ...item, left, top, slot });
  }
  return kept;
}

/**
 * Where to put an arrow for something off screen: on the edge of the clear area,
 * in its direction. `project` keeps left and right correct behind the camera.
 */
export function edgeArrow(spot, area) {
  const cx = (area.left + area.right) / 2;
  const cy = (area.top + area.bottom) / 2;
  let dx = spot.x - cx;
  let dy = spot.y - cy;
  if (Math.hypot(dx, dy) < 1e-6) { dx = 0; dy = 1; } // directly behind
  const reach = Math.min(
    dx ? (area.right - area.left) / 2 / Math.abs(dx) : Infinity,
    dy ? (area.bottom - area.top) / 2 / Math.abs(dy) : Infinity);
  return { x: cx + dx * reach, y: cy + dy * reach, angle: Math.atan2(dy, dx) };
}

/** Is the spot inside the clear area, and in front of us? */
export const isClear = (spot, area) => spot.inFront
  && spot.x >= area.left && spot.x <= area.right && spot.y >= area.top && spot.y <= area.bottom;

// Decides which names to draw and where. Pure, so Node can test it.

/** True if a nearer body covers the point at `spot`. Spots come from view.project. */
export function isCovered(spot, blockers) {
  return blockers.some((other) => other !== spot && other.inFront && other.distanceKm < spot.distanceKm
    && Math.hypot(other.x - spot.x, other.y - spot.y) < other.radiusPx);
}

/**
 * Places labels in order of importance and drops any that would overlap one
 * already placed.
 * @param items [{ x, y, radiusPx, width, height, priority, slot?, gap? }], x and y at
 *   the body's center. `slot` is the corner used last time, tried first so names stay put.
 * @returns the kept items, each with left, top and slot added
 */
export function placeLabels(items, size, blocked = []) {
  const boxes = [...blocked];
  const kept = [];
  for (const item of [...items].sort((a, b) => b.priority - a.priority)) {
    const gap = item.gap ?? 9 + Math.min(item.radiusPx, 4000) * 0.72; // clear the disk along the diagonal
    const spots = [
      [item.x + gap, item.y - gap - item.height / 2],
      [item.x + gap, item.y + gap - item.height / 2],
      [item.x - gap - item.width, item.y - gap - item.height / 2],
      [item.x - gap - item.width, item.y + gap - item.height / 2],
    ];
    const order = [0, 1, 2, 3].sort((a, b) => (b === item.slot) - (a === item.slot));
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

// The plan behind src/engine/refine.js: where each frame looks between the pixels, how many
// rays it follows, and when a picture has settled. Pure, so Node can test it.

const ENOUGH = 14; // clear looks at every pixel before a still picture counts as finished
const REACH = Math.PI / 2; // how much one ray adds to the pixels around it, all together (see SETTLE)
const STILL_PX = 0.02; // less movement than this cannot be seen
const PATTERN = 64;

function halton(index, base) {
  let share = 1;
  let sum = 0;
  for (let i = index; i > 0; i = Math.floor(i / base)) {
    share /= base;
    sum += share * (i % base);
  }
  return sum;
}
const SHIFTS = Object.freeze(Array.from({ length: PATTERN }, (_, i) => Object.freeze([halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5])));

/** Where frame `n` looks inside its large pixels, from -0.5 to 0.5 each way. Evenly spread, however few frames there are. */
export const shiftAt = (n) => SHIFTS[n % PATTERN];

/** The size of the small picture whose rays are followed this frame, at most `rays` of them. */
export function smallSize(width, height, rays) {
  const share = Math.min(1, Math.sqrt(rays / (width * height)));
  return [Math.max(2, Math.round(width * share)), Math.max(2, Math.round(height * share))];
}

/** Frames until a still picture is finished, when `rays` of its `pixels` are followed each frame. */
export const framesToFinish = (rays, pixels) => Math.ceil(ENOUGH / (REACH * Math.min(1, rays / pixels)));

/** The part of the screen `rect` (-1 to 1: left, bottom, right, top) grown to whole pixels. @returns {[x, y, width, height]} */
export function wholePixels([x0, y0, x1, y1], width, height) {
  const down = (v, size) => Math.max(0, Math.floor(((v + 1) / 2) * size + 1e-6));
  const up = (v, size) => Math.min(size, Math.ceil(((v + 1) / 2) * size - 1e-6));
  const [left, bottom] = [Math.min(down(x0, width), width - 1), Math.min(down(y0, height), height - 1)];
  return [left, bottom, Math.max(1, up(x1, width) - left), Math.max(1, up(y1, height) - bottom)];
}

/**
 * How far the picture has moved since `before`, in pixels, at most. A pose is
 * `{ eye, turn, spread, height }`: place, a 3 x 3 turn as nine numbers, tangents of half the
 * view, and pixels from top to bottom. @param near distance of the nearest thing worth seeing
 */
export function movedPx(before, now, near) {
  const focal = now.height / 2 / now.spread[1];
  const turned = Math.max(...now.turn.map((x, i) => Math.abs(x - before.turn[i])));
  const slid = Math.hypot(...now.eye.map((x, i) => x - before.eye[i])) / near;
  const zoomed = Math.abs(now.spread[1] / before.spread[1] - 1);
  return (turned + slid) * focal + (zoomed * now.height) / 2;
}

/** Tells whether the camera stands still, measured from where it came to rest, so a slow drift is noticed. */
export function createStillness() {
  let rest = null;
  let frames = 0;
  return {
    /** Frames drawn since the camera came to rest. */
    get frames() { return frames; },
    /** @returns {boolean} true if this pose looks the same as the one at rest */
    add(pose, near) {
      const same = rest !== null && rest.height === pose.height && movedPx(rest, pose, near) < STILL_PX;
      frames = same ? frames + 1 : 0;
      if (!same) rest = { ...pose, eye: [...pose.eye], turn: [...pose.turn], spread: [...pose.spread] };
      return same;
    },
    reset() { rest = null; frames = 0; },
  };
}

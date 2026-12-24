// The plan behind src/engine/refine.js: where each frame looks between the pixels, how many
// rays it follows, and when a picture has settled. Pure, so Node can test it.

const SHARP = 5; // clear looks at every pixel before a still picture looks sharp
const ENOUGH = 20; // and before it is finished, when more would change nothing. At 14, bright edges kept a fine weave.
const REACH = Math.PI / 2; // how much one ray adds to the pixels around it, all together (see SETTLE)
const STILL_PX = 0.05; // less movement than this cannot be seen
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

/** Cuts a picture into five parts of the same size: the middle, and four around it like the sails of a windmill. @returns {[x, y, width, height][]} the middle first */
export function windmill(width, height) {
  const side = (1 - Math.sqrt(0.2)) / 2;
  const [x0, y0] = [Math.round(width * side), Math.round(height * side)];
  const [x1, y1] = [width - x0, height - y0];
  return [[x0, y0, x1 - x0, y1 - y0], [0, 0, x1, y0], [x1, 0, width - x1, y1], [x0, y1, width - x0, height - y1], [0, y0, x0, height - y0]];
}

/**
 * Says where to look next while the camera stands still. A picture with more pixels than there
 * are rays in a frame is made sharp part by part: first the middle, where people look, then the
 * rest. After that every part gets the remaining looks in turn.
 */
export function createSharpening() {
  let parts = []; // { rect, looks, turn }
  const least = () => parts.reduce((a, b) => (b.looks < a.looks ? b : a));
  return {
    /** Every pixel has had enough looks to seem sharp, and enough for good. */
    get sharp() { return parts.length > 0 && least().looks >= SHARP; },
    get finished() { return parts.length > 0 && least().looks >= ENOUGH; },
    /** The camera came to rest, or moved on. */
    start(width, height, rays) {
      const rects = width * height > rays * 1.6 && width > 16 && height > 16 ? windmill(width, height) : [[0, 0, width, height]];
      parts = rects.map((rect) => ({ rect, looks: 0, turn: 0 }));
    },
    stop() { parts = []; },
    /**
     * What to draw in this frame, in order. `turn` counts the looks at that part, for `shiftAt`.
     * @param most parts in one frame
     * @returns {{ rect, size, turn }[]} `size` is that of the small picture whose rays are followed
     */
    next(rays, most) {
      const jobs = [];
      let left = rays;
      while (jobs.length < most) {
        const part = parts[0].looks < SHARP ? parts[0] : least();
        const [, , width, height] = part.rect;
        const pixels = width * height;
        if (jobs.length && (left < pixels * 0.6 || this.finished)) break;
        const size = smallSize(width, height, left);
        jobs.push({ rect: part.rect, size, turn: part.turn });
        part.turn += 1;
        part.looks += REACH * Math.min(1, (size[0] * size[1]) / pixels);
        left -= size[0] * size[1];
      }
      return jobs;
    },
  };
}

const QUICK_S = 0.040; // frames shorter than this leave room for more rays
const SLOW_S = 0.075; // longer ones would make the ship itself seem to stutter
const MOST_PATIENCE = 2.5;

/**
 * Every frame also has work that has nothing to do with clouds. So while the camera stands still
 * and a picture is not finished yet, a few long frames get there sooner than many short ones.
 */
export function createPatience() {
  let share = 1;
  return {
    /** @param dt seconds since the last frame, @returns {number} how many times the usual rays to follow in the next one */
    add(dt, sharpening) {
      if (!sharpening) share = 1;
      else if (dt > SLOW_S) share = Math.max(1, share * 0.8);
      else if (dt > 0 && dt < QUICK_S) share = Math.min(MOST_PATIENCE, share * 1.25);
      return share;
    },
  };
}

const LATE_S = 0.036; // longer frames than this cannot even keep to 30 a second
const EARLY_S = 0.028;
const FEWEST = 0.6; // with fewer, turning would start to look softer
const LOOK_AT = 8; // frames

/**
 * While the view moves, the kept picture gathers rays from many frames. So where frames take very
 * long, following fewer in each and drawing more frames looks as sharp, and moves more evenly.
 */
export function createHaste() {
  let share = 1;
  let sum = 0;
  let count = 0;
  return {
    /** @param dt seconds since the last frame, @returns {number} the share of the usual rays to follow in the next one */
    add(dt, moving) {
      if (!moving || !(dt > 0) || dt > 0.25) return share;
      sum += dt;
      count += 1;
      if (count < LOOK_AT) return share;
      const mean = sum / count;
      sum = count = 0;
      if (mean > LATE_S) share = Math.max(FEWEST, share * 0.85);
      else if (mean < EARLY_S) share = Math.min(1, share * 1.1);
      return share;
    },
  };
}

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

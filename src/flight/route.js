// Autopilot routes: straight lines joined by arcs that curve around any body in
// the way. Pure math. A route is described by distance along it, so a trip at a
// constant speed takes exactly length / speed however the path bends.
//
// Between stars the path has two halves, each kept in the frame of its own end, and every
// point is measured from the nearer end. So both ends are exact however far apart they are.

import { clearanceRadiusKm, distanceToSphere } from '../core/collision.js';
import { directionTo } from '../core/atlas.js';
import { displacementKm, distanceKm, moveKm, toFrame } from '../core/frames.js';
import { viewingDistanceKm } from '../core/navigation.js';
import {
  add, addScaled, cross, distance, dot, length, normalize, scale, sub, vec,
} from '../core/vec3.js';

const MAX_DETOURS = 6;
const MAX_PHASE = (65 * Math.PI) / 180; // arrive with at least this good a view of the day side
const WIDENINGS = [1, 1.5, 2.2, 3.5]; // tried in turn when a tight pass is blocked by something else
// Between stars the ship is so fast that a star passed close by would flash across the screen in
// one frame. It is given this much room, in its own radii: for the Sun, a little more than Mercury's orbit.
const BERTHS = [100, 60, 30]; // tried in turn
const SWINGS = [1.1, 0.7, 1.8, 0.4]; // sizes of the last curve, in viewing distances, tried in turn
const FITS = 12; // tries at joining two curves smoothly
const STRAIGHT = 0.02; // radians: a curve smaller than this is not worth flying

/** How close a route may pass: 15% of the radius up, or less if the trip starts or ends lower. */
function passingRadiusKm(body, start, end, widen, berth) {
  const limit = Math.min(distance(start, body.position), distance(end, body.position));
  if (berth && body.kind === 'star' && limit > body.radiusKm * 20) return Math.min(body.radiusKm * berth, limit * 0.6);
  const wanted = Math.max(body.radiusKm * 1.15, clearanceRadiusKm(body) * 1.05) * widen;
  return Math.max(clearanceRadiusKm(body), Math.min(wanted, limit));
}

/** Room for rounding, so a path that only touches a sphere counts as clear. */
const slack = (radius) => Math.max(1e-5, radius * 1e-7);

function lineSegment(start, end) {
  const km = distance(start, end);
  const direction = normalize(sub(end, start));
  return {
    km,
    pointAt: (along, left = km - along) => (along <= left ? addScaled(start, direction, along) : addScaled(end, direction, -left)),
    directionAt: () => direction,
    firstHit(spheres) {
      let first = null;
      let reachKm = km;
      for (const sphere of spheres) {
        const reach = distanceToSphere(start, direction, sphere.center, sphere.radius - slack(sphere.radius));
        if (reach < reachKm) {
          reachKm = reach;
          first = sphere;
        }
      }
      return first;
    },
  };
}

/** Part of a circle around `center`: from unit vector `u` toward perpendicular `w`. */
function arcSegment(center, radius, u, w, angle) {
  const outward = (theta) => add(scale(u, Math.cos(theta)), scale(w, Math.sin(theta)));
  return {
    km: radius * angle,
    pointAt: (along) => addScaled(center, outward(along / radius), radius),
    directionAt: (along) => outward(along / radius + Math.PI / 2),
    firstHit: (spheres) => spheres.find((sphere) => {
      const toSphere = sub(sphere.center, center);
      let nearest = Math.atan2(dot(toSphere, w), dot(toSphere, u));
      if (nearest < 0) nearest += 2 * Math.PI;
      const ends = [0, angle];
      if (nearest < angle) ends.push(nearest);
      return ends.some((theta) => distance(addScaled(center, outward(theta), radius), sphere.center)
        < sphere.radius - slack(sphere.radius));
    }) ?? null,
  };
}

/** Segments from start to end around every sphere, or null if this many bends are not enough. */
function connect(start, end, spheres, detours) {
  const line = lineSegment(start, end);
  const blocker = line.firstHit(spheres);
  if (!blocker) return line.km > 0 ? [line] : [];
  if (detours === 0) return null;

  const { center, radius } = blocker;
  const a = sub(start, center);
  const b = sub(end, center);
  const u = normalize(a);
  let w = addScaled(b, u, -dot(b, u));
  if (length(w) < length(b) * 1e-12) {
    // The body is exactly in the middle, so every way around is equally short.
    w = cross(u, Math.abs(u.z) < 0.9 ? vec(0, 0, 1) : vec(1, 0, 0));
  }
  w = normalize(w);
  const total = Math.atan2(length(cross(a, b)), dot(a, b));
  const leave = Math.acos(Math.min(1, radius / length(a)));
  const rejoin = total - Math.acos(Math.min(1, radius / length(b)));
  const angle = Math.max(0, rejoin - leave);
  const outward = (theta) => add(scale(u, Math.cos(theta)), scale(w, Math.sin(theta)));
  const first = outward(leave);
  const arc = arcSegment(center, radius, first, normalize(outward(leave + Math.PI / 2)), angle);
  if (arc.firstHit(spheres.filter((sphere) => sphere !== blocker))) return null;

  const before = connect(start, arc.pointAt(0), spheres, detours - 1);
  const after = before && connect(arc.pointAt(arc.km), end, spheres, detours - 1);
  return after && [...before, { ...arc, around: blocker.id }, ...after];
}

/** Segments around the bodies of one frame, or a straight line if there is no way around. */
function planPath(start, end, bodies, betweenStars = false) {
  const tries = [...(betweenStars ? BERTHS.map((berth) => [1, berth]) : []), ...WIDENINGS.map((widen) => [widen, 0])];
  for (const [widen, berth] of tries) {
    const spheres = bodies.map((body) => ({
      id: body.id, center: body.position, radius: passingRadiusKm(body, start, end, widen, berth),
    }));
    const segments = connect(start, end, spheres, MAX_DETOURS);
    if (segments) return { segments, clear: true };
  }
  return { segments: [lineSegment(start, end)], clear: false };
}

/**
 * The last curve of a long trip: part of a circle that ends at `end` facing `center`, so the
 * ship swings around a place and comes to rest looking at it, from any side.
 * @returns {{gate, arc}} where the straight way ends, and the curve, or null if there is no need or no room
 */
function swingIn(start, end, center, bodies) {
  const out = sub(end, center);
  const viewing = length(out);
  const o = scale(out, 1 / viewing);
  const away = sub(start, end);
  let n = addScaled(away, o, -dot(away, o));
  if (length(n) < length(away) * 1e-6) n = cross(o, Math.abs(o.z) < 0.9 ? vec(0, 0, 1) : vec(1, 0, 0));
  n = normalize(n);
  const spheres = bodies.map((body) => ({ id: body.id, center: body.position, radius: clearanceRadiusKm(body) * 1.05 }));
  for (const size of SWINGS) {
    const radius = viewing * size;
    const middle = addScaled(end, n, radius);
    const from = sub(start, middle);
    const across = dot(from, n);
    const along = dot(from, o);
    const tangent = Math.sqrt(Math.max(0, across * across + along * along - radius * radius));
    // The line from the start touches the circle this far around, counted back from the end.
    const angle = Math.atan2(across, along) + Math.atan2(radius, tangent);
    if (!(tangent > radius)) continue;
    if (!(angle > STRAIGHT)) return null;
    const u = add(scale(n, -Math.cos(angle)), scale(o, Math.sin(angle)));
    const w = add(scale(n, -Math.sin(angle)), scale(o, -Math.cos(angle)));
    const arc = arcSegment(middle, radius, u, w, angle);
    if (!arc.firstHit(spheres)) return { gate: { ...arc.pointAt(0), frame: end.frame }, arc: { ...arc, isSwing: true } };
  }
  return null;
}

/** True if the way in runs into the last curve without a corner. */
const meets = (path, swing) => {
  const line = path.segments.at(-1);
  return !line || dot(line.directionAt(line.km), swing.arc.directionAt(0)) > 1 - 1e-6;
};

const frameOfPosition = ({ frame }) => frame ?? 'solar';

/**
 * Plan a path that stays clear of every body near either end. The ends may be in different frames.
 * @returns {{distanceKm, aroundIds: string[], clear: boolean, at(km, leftKm): {position, direction}}}
 *   `clear` is false only if no way around was found; the path is then a straight line.
 *   Give `leftKm` to `at` when it is known exactly, because far from the start it is the finer number.
 * @param facing center of the place ahead: between stars, the path then curves in to end facing it
 */
export function planRoute(start, end, bodies, facing = null) {
  const [near, far] = [start, end].map(frameOfPosition);
  const inFrame = (frame) => bodies.filter((body) => frameOfPosition(body.position) === frame);
  const parts = [];
  if (near === far) parts.push({ frame: near, ...planPath(start, end, inFrame(near)) });
  else {
    const aim = facing && toFrame(facing, far);
    const solids = inFrame(far);
    let swing = facing && swingIn(toFrame(start, far), end, aim, solids);
    const across = displacementKm(start, swing?.gate ?? end);
    parts.push({ frame: near, ...planPath(start, moveKm(start, across, 0.5), inFrame(near), true) });
    const reach = (gate, wide) => planPath(moveKm(gate, across, -0.5), gate, solids, wide);
    let last = reach(swing?.gate ?? end, true);
    // Going around a star changes where the last curve is entered from, so they are fitted to each other.
    for (let i = 0; i < FITS && swing && !meets(last, swing); i++) {
      const line = last.segments.at(-1);
      const again = swingIn({ ...line.pointAt(0), frame: far }, end, aim, solids);
      if (!again) break;
      swing = again;
      last = reach(swing.gate, true);
    }
    if (swing && !meets(last, swing)) {
      swing = swingIn(toFrame(start, far), end, aim, solids);
      last = reach(swing.gate, false);
    }
    parts.push({ frame: far, ...last, segments: swing ? [...last.segments, swing.arc] : last.segments });
  }
  const segments = parts.flatMap(({ frame, segments: list }) => list.map((segment) => ({ ...segment, frame })));
  const totalKm = segments.reduce((sum, segment) => sum + segment.km, 0);
  const swing = segments.at(-1)?.isSwing ? segments.at(-1).km : 0;

  return Object.freeze({
    distanceKm: totalKm,
    swingKm: swing, // length of the last curve, or 0
    clear: parts.every((part) => part.clear),
    aroundIds: [...new Set(segments.map((segment) => segment.around).filter(Boolean))],
    at(traveledKm, leftKm = totalKm - traveledKm) {
      const fromStart = traveledKm <= leftKm;
      let along = Math.max(0, fromStart ? traveledKm : leftKm);
      for (const segment of fromStart ? segments : [...segments].reverse()) {
        if (along < segment.km && (fromStart || along > 0)) {
          const [gone, left] = fromStart ? [along, segment.km - along] : [segment.km - along, along];
          return { position: { ...segment.pointAt(gone, left), frame: segment.frame }, direction: segment.directionAt(gone) };
        }
        along -= segment.km;
      }
      const last = segments.at(-1);
      return { position: { x: end.x, y: end.y, z: end.z, frame: far }, direction: last ? last.directionAt(last.km) : vec() };
    },
  });
}

/** True if nothing solid sits at `point` or between it and the body it looks at. */
export function hasClearView(point, target, bodies) {
  const toTarget = directionTo(point, target.position);
  const range = distanceKm(point, target.position);
  return bodies.every((body) => body === target || (
    distanceKm(point, body.position) > clearanceRadiusKm(body) * 1.5
    && distanceToSphere(point, toTarget, body.position, body.radiusKm) > range));
}

/**
 * Where to stop at a body: viewing distance away, on the approach side, but
 * swung around toward its star if that side is dark. A place that has a best
 * side says so with `arriveFrom`, a direction from its center.
 */
export function arrivalSpot(from, target, star, bodies) {
  let outward = target.arriveFrom ? normalize(target.arriveFrom) : directionTo(target.position, from);
  if (length(outward) === 0) outward = vec(1, 0, 0);
  const viewing = viewingDistanceKm(target);
  const spot = (direction) => moveKm(target.position, direction, viewing);
  const toSun = directionTo(target.position, star.position);
  if (target === star || target.arriveFrom || length(toSun) === 0) return spot(outward);

  const cosine = dot(outward, toSun);
  let side = addScaled(outward, toSun, -cosine);
  if (length(side) < 1e-6) side = cross(vec(0, 0, 1), toSun);
  side = normalize(side);
  const phase = Math.min(Math.acos(Math.max(-1, Math.min(1, cosine))), MAX_PHASE);
  const other = cross(toSun, side);
  for (let turn = 0; turn < 12; turn++) {
    // Only matters if a moon happens to be in the way: try farther around.
    const spinAngle = (turn * Math.PI) / 6;
    const tilt = turn === 0 ? phase : MAX_PHASE;
    const around = add(scale(side, Math.cos(spinAngle)), scale(other, Math.sin(spinAngle)));
    const point = spot(add(scale(toSun, Math.cos(tilt)), scale(around, Math.sin(tilt))));
    if (hasClearView(point, target, bodies)) return point;
  }
  return spot(outward);
}

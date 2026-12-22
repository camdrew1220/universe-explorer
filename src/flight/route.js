// Autopilot routes: straight lines joined by arcs that curve around any body in
// the way. Pure math. A route is described by distance along it, so a trip at a
// constant speed takes exactly length / speed however the path bends.

import { clearanceRadiusKm, distanceToSphere } from '../core/collision.js';
import { viewingDistanceKm } from '../core/navigation.js';
import {
  add, addScaled, cross, distance, dot, length, normalize, scale, sub, vec,
} from '../core/vec3.js';

const MAX_DETOURS = 6;
const MAX_PHASE = (65 * Math.PI) / 180; // arrive with at least this good a view of the day side
const WIDENINGS = [1, 1.5, 2.2, 3.5]; // tried in turn when a tight pass is blocked by something else

/** How close a route may pass: 15% of the radius up, or less if the trip starts or ends lower. */
function passingRadiusKm(body, start, end, widen) {
  const wanted = Math.max(body.radiusKm * 1.15, clearanceRadiusKm(body) * 1.05) * widen;
  const limit = Math.min(distance(start, body.position), distance(end, body.position));
  return Math.max(clearanceRadiusKm(body), Math.min(wanted, limit));
}

/** Room for rounding, so a path that only touches a sphere counts as clear. */
const slack = (radius) => Math.max(1e-5, radius * 1e-7);

function lineSegment(start, end) {
  const km = distance(start, end);
  const direction = normalize(sub(end, start));
  return {
    km,
    pointAt: (along) => addScaled(start, direction, along),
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

/**
 * Plan a path that stays clear of every body.
 * @returns {{distanceKm, aroundIds: string[], clear: boolean, at(km): {position, direction}}}
 *   `clear` is false only if no way around was found; the path is then a straight line.
 */
export function planRoute(start, end, bodies) {
  let segments = null;
  for (const widen of WIDENINGS) {
    const spheres = bodies.map((body) => ({
      id: body.id, center: body.position, radius: passingRadiusKm(body, start, end, widen),
    }));
    segments = connect(start, end, spheres, MAX_DETOURS);
    if (segments) break;
  }
  const clear = segments !== null;
  segments ??= [lineSegment(start, end)];
  const distanceKm = segments.reduce((sum, segment) => sum + segment.km, 0);

  return Object.freeze({
    distanceKm,
    clear,
    aroundIds: [...new Set(segments.map((segment) => segment.around).filter(Boolean))],
    at(traveledKm) {
      let along = Math.max(0, traveledKm);
      for (const segment of segments) {
        if (along < segment.km) {
          return { position: segment.pointAt(along), direction: segment.directionAt(along) };
        }
        along -= segment.km;
      }
      const last = segments.at(-1);
      return { position: { x: end.x, y: end.y, z: end.z }, direction: last ? last.directionAt(last.km) : vec() };
    },
  });
}

/** True if nothing solid sits at `point` or between it and the body it looks at. */
function hasClearView(point, target, bodies) {
  const toTarget = normalize(sub(target.position, point));
  const range = distance(point, target.position);
  return bodies.every((body) => body === target || (
    distance(point, body.position) > clearanceRadiusKm(body) * 1.5
    && distanceToSphere(point, toTarget, body.position, body.radiusKm) > range));
}

/**
 * Where to stop at a body: viewing distance away, on the approach side, but
 * swung around toward the Sun if that side is dark.
 */
export function arrivalSpot(from, target, sun, bodies) {
  let outward = normalize(sub(from, target.position));
  if (length(outward) === 0) outward = vec(1, 0, 0);
  const viewing = viewingDistanceKm(target);
  const spot = (direction) => addScaled(target.position, direction, viewing);
  const toSun = normalize(sub(sun.position, target.position));
  if (target === sun || length(toSun) === 0) return spot(outward);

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

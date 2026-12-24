// The atlas: every place the ship can go, near and far, behind one interface.
//
// The solar system's bodies come from solar-system.js. Everything beyond is described by
// plain records in src/galaxy/places/ and src/universe/places/ and becomes a body here, with the same fields, so
// flight, labels and music treat a nebula like a planet. The record format is in CLAUDE.md.

import {
  KM_PER_LIGHT_YEAR, deepFrameName, defineFrame, directionFromGalactic, directionFromRaDec, displacementKm, distanceKm, moveKm, toFrame,
} from './frames.js';
import { daysSinceJ2000 } from './time.js';
import { normalize } from './vec3.js';

/** Inside this distance of a place, the ship's position is kept in that place's own frame. */
export const FRAME_REACH_KM = 0.5 * KM_PER_LIGHT_YEAR;
/** Farther from the Sun than this (about 2,000 au), the planets are too faint and close together to matter. */
export const LEFT_HOME_KM = 3e11;

export const PLACE_KINDS = Object.freeze(['star', 'planet', 'neutron-star', 'black-hole', 'cluster', 'nebula', 'region', 'galaxy']);
export const TRUTH_LABELS = Object.freeze(['real', 'modeled', 'imagined']);

/** Beyond our galaxy: given in millions of light-years, or in the universe's own frame. */
const isExtragalactic = ({ mly, frame }) => mly !== undefined || frame === 'universe';

/** A record's place, in light-years from the center of our galaxy. */
function galaxyPoint({ ra, dec, l, b, mly, ly = mly * 1e6, x, y, z, frame = 'galaxy' }) {
  if (x !== undefined) return toFrame({ x, y, z, frame }, 'galaxy');
  const direction = ra !== undefined ? directionFromRaDec(ra, dec) : directionFromGalactic(l, b);
  const sun = toFrame({ x: 0, y: 0, z: 0, frame: 'solar' }, 'galaxy');
  return moveKm(sun, direction, ly * KM_PER_LIGHT_YEAR);
}

function buildPlace(record, days, found) {
  const { id, at } = record;
  let position;
  if (at.near) {
    const anchor = found.get(at.near);
    if (!anchor) throw new Error(`${id} is near ${at.near}, which must come before it`);
    position = moveKm(anchor.position, at.offsetKm(days));
  } else {
    defineFrame(id, galaxyPoint(at));
    position = { x: 0, y: 0, z: 0, frame: id };
  }
  const radiusKm = record.radiusKm ?? record.radiusLy * KM_PER_LIGHT_YEAR;
  return Object.freeze({
    radiiKm: Object.freeze([radiusKm, radiusKm, radiusKm]), color: '#cfd8e6', spin: Object.freeze({ frozen: true }),
    drawn: false, parent: at.near ?? null,
    ...record,
    position: Object.freeze(position), radiusKm,
    solid: record.solid ?? !['nebula', 'cluster', 'region', 'galaxy'].includes(record.kind),
    galactic: true, // not in the solar system
    extragalactic: at.near ? found.get(at.near).extragalactic ?? false : isExtragalactic(at),
  });
}

/** @param system from createSolarSystem, @param records the lists in src/galaxy/places/ and src/universe/places/ */
export function createAtlas(system, records) {
  const days = daysSinceJ2000(system.date);
  const byId = new Map(system.bodies.map((body) => [body.id, body]));
  const places = [];
  for (const record of records) {
    if (byId.has(record.id)) throw new Error(`Two places are called ${record.id}`);
    const place = buildPlace(record, days, byId);
    byId.set(place.id, place);
    places.push(place);
  }
  const sun = system.get('sun');
  const bodies = Object.freeze([...system.bodies, ...places.filter(({ solid, drawn }) => solid && drawn)]);
  const roots = places.filter(({ parent }) => !parent);

  const get = (id) => {
    const body = byId.get(id);
    if (!body) throw new Error(`Unknown place: ${id}`);
    return body;
  };
  const solidsByFrame = new Map();
  for (const body of bodies) {
    const { frame } = body.position;
    solidsByFrame.set(frame, [...(solidsByFrame.get(frame) ?? []), body]);
  }

  return Object.freeze({
    system,
    get,
    has: (id) => byId.has(id),
    /** Everything solid that can be seen, near and far: what the ship can run into. */
    bodies,
    /** Everything beyond the solar system. Only those with `drawn` have something to see. */
    places: Object.freeze(places),
    /** Every star that lights its surroundings, the Sun first. */
    stars: Object.freeze([sun, ...places.filter(({ kind }) => kind === 'star')]),
    /** Solid bodies in one frame, such as 'solar' or a star's. */
    solidsIn: (frame) => solidsByFrame.get(frame) ?? [],
    /** Companions and planets that move with a place. */
    around: (id) => places.filter(({ parent }) => parent === id),
    /** The star that lights a body, or the body itself if it is one. */
    starOf(body) {
      if (!body.galactic) return sun;
      for (let at = body; at; at = at.parent && byId.get(at.parent)) if (at.kind === 'star') return at;
      return body;
    },
    orientationAt: (body, seconds) => (body.galactic ? { x: 0, y: 0, z: 0, w: 1 } : system.orientationAt(body, seconds)),

    /** The frame in which a position keeps the most precision. */
    frameFor(position) {
      if (distanceKm(position, sun.position) < FRAME_REACH_KM) return 'solar';
      let best = null;
      let reach = FRAME_REACH_KM;
      for (const place of roots) {
        const km = distanceKm(position, place.position);
        if (km < reach) { reach = km; best = place; }
      }
      return best ? best.position.frame : deepFrameName(toFrame(position, 'galaxy'));
    },
    /** The same position, in the frame that suits it best. */
    rehome(position) {
      const frame = this.frameFor(position);
      return frame === (position.frame ?? 'solar') ? position : toFrame(position, frame);
    },
    /** Light-years from the Sun. */
    lyFromHome: (position) => distanceKm(position, sun.position) / KM_PER_LIGHT_YEAR,
  });
}

/** Unit vector from one place toward another, or zero if they are the same. */
export const directionTo = (from, to) => normalize(displacementKm(from, to));

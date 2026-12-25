// What it takes for The Last Journey to be offered: three galaxies visited, other than our own.
// Saved in the browser, apart from the settings. Pure, except for the storage it is handed.

import { currentPlace } from '../core/navigation.js';

const STORAGE_KEY = 'universe-explorer.journey';
export const GALAXIES_NEEDED = 3;
const STAY_SECONDS = 2; // passing by is no visit
/** The two small galaxies that circle our own. */
const OUR_COMPANIONS = ['large-magellanic-cloud', 'small-magellanic-cloud'];

/** Does a visit to this place count? Not for a small galaxy beside a large one, nor for a viewpoint inside one. */
export const counts = (place) => place.kind === 'galaxy' && Boolean(place.extragalactic) && !place.galaxy?.within && !OUR_COMPANIONS.includes(place.id);

/** The galaxy the ship is visiting, or null. Looking at one through the telescope is no visit: only the ship's own place matters. */
export function visiting(state, atlas) {
  if (state.trip) return null;
  const { body, near } = currentPlace(state, atlas);
  if (!near || !counts(body)) return null;
  const target = state.targetId ? atlas.get(state.targetId) : null;
  return target && (target.parent === body.id || target.galaxy?.within === body.id) ? null : body; // it came for a viewpoint inside, or a companion
}

function browserStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null; // blocked in some private windows
  }
}

export function createProgress(atlas, storage = browserStorage()) {
  let galaxies = [];
  let seen = false; // the symbol has been noticed
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? '{}');
    if (Array.isArray(saved?.galaxies)) galaxies = [...new Set(saved.galaxies)].filter((id) => typeof id === 'string' && atlas.has(id) && counts(atlas.get(id)));
    seen = saved?.seen === true;
  } catch {
    // Damaged progress starts over.
  }
  const save = () => {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify({ galaxies, seen }));
    } catch {
      // Full or blocked storage: it still counts for this visit to the page.
    }
  };
  let staying = { id: null, seconds: 0 };

  return {
    /** Ids of the galaxies visited so far. */
    get galaxies() { return galaxies; },
    get earned() { return galaxies.length >= GALAXIES_NEEDED; },
    /** Has the symbol been noticed? Until then it asks for a little more attention. */
    get seen() { return seen; },
    notice() {
      if (seen) return;
      seen = true;
      save();
    },
    /** @returns the galaxy that was counted just now, or null */
    update(state, dt) {
      const body = visiting(state, atlas);
      const id = body?.id ?? null;
      staying = { id, seconds: id && id === staying.id ? staying.seconds + dt : 0 };
      if (!id || staying.seconds < STAY_SECONDS || galaxies.includes(id)) return null;
      galaxies = [...galaxies, id];
      save();
      return body;
    },
  };
}

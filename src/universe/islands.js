// Which galaxy is drawn in full. "Island universes" is what astronomers once called galaxies.
//
// A full picture follows rays through the whole galaxy and costs as much as the Milky Way, so there
// is only ever one: the largest in view, or the one a trip leads to. All others, and this one
// while it is small, are cards in the field (field.js). The two change places by melting into each other.

import * as THREE from 'three';
import { distanceKm } from '../core/frames.js';
import { galacticPlace } from '../core/navigation.js';

const FULL_PX = [14, 34]; // radius on screen between which the full picture takes over
const NEAR_RADII = 25; // farther than this it is not worth making, unless a trip leads there
const MELT_SECONDS = 0.9;
const LEAD = 1.3; // how much larger another has to be to take over

export function createIslands({ view, atlas, flight, galaxy }) {
  const islands = atlas.places.filter(({ extragalactic, kind, scene, drawn }) => extragalactic && kind === 'galaxy' && scene && drawn);
  const shares = new Map(islands.map(({ id }) => [id, 0]));
  let leader = null;

  const radiusPx = (place) => (place.radiusKm / distanceKm(view.cameraPosition(), place.position)) * view.focalPx();

  function choose() {
    const { trip } = flight.state;
    const position = view.cameraPosition();
    // Among our own stars there is nothing to gain from it.
    if (!galacticPlace(position).isOutside && !trip) return null;
    let best = leader && distanceKm(position, leader.position) < leader.radiusKm * NEAR_RADII ? leader : null;
    let size = best ? radiusPx(best) * LEAD : FULL_PX[0];
    for (const place of islands) {
      const px = radiusPx(place);
      const isNear = distanceKm(position, place.position) < place.radiusKm * NEAR_RADII || trip?.targetId === place.id;
      if (isNear && px > size) [best, size] = [place, px];
    }
    return best;
  }

  return {
    get leader() { return leader; },
    /** May this galaxy's scene be made, or kept? Asked by src/galaxy/scenes.js. */
    wants: (place) => place === leader || shares.get(place.id) > 0,
    /** How much of its full picture shows, 0 to 1. Its scene is given this too. */
    shareOf: (place) => shares.get(place.id) ?? 1,
    /** And how much of it the field draws instead. */
    spotShare: (place) => 1 - (shares.get(place.id) ?? 0),
    whenReady: async () => { while (leader && !galaxy.sceneOf(leader.id)) await new Promise((resolve) => { setTimeout(resolve, 0); }); },
    update({ dt }) {
      leader = choose();
      for (const place of islands) {
        const { ease = 0 } = place === leader && galaxy.sceneOf(place.id) ? { ease: THREE.MathUtils.smoothstep(radiusPx(place), ...FULL_PX) } : {};
        const now = shares.get(place.id);
        const step = dt / MELT_SECONDS;
        shares.set(place.id, now < ease ? Math.min(ease, now + step) : Math.max(ease, now - step));
      }
    },
  };
}

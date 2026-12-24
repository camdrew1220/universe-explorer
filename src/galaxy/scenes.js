// Brings places to life when the ship is near, and lets them go when it leaves.
//
// A place in src/galaxy/places/ or src/universe/places/ names the module that draws it: `scene: () => import('…')`.
// The module exports `create(ctx, place)`; what that returns is described in CLAUDE.md.
// Nothing is downloaded or built for a place until the ship comes near, or it is the target.

import { KM_PER_LIGHT_YEAR, distanceKm } from '../core/frames.js';

const NEAR_RADII = 60; // where a scene is wanted, unless the place says otherwise with `loadLy`
const KEEP = 1.5; // it is let go this much farther out, so hovering at the edge does not rebuild it
const CHOSEN_SECONDS = 0.8; // a place picked for this long gets ready, so it is there when the ship arrives
const PASSING_SECONDS = 1; // at a speed that would leave it behind in less, a place is not worth building

export function createScenes(ctx) {
  const { view, atlas, events, flight } = ctx;
  let chosen = { id: null, seconds: 0 };
  const live = new Map(); // place id to { place, scene, object, layer, loading }

  const reachKm = (place) => (place.loadLy ? place.loadLy * KM_PER_LIGHT_YEAR : place.radiusKm * NEAR_RADII);

  function open(place) {
    const entry = { place, scene: null, closed: false };
    live.set(place.id, entry);
    entry.loading = place.scene().then(async (module) => {
      if (entry.closed) return;
      const scene = await module.create(ctx, place);
      const layer = view.getLayer(scene.layer ?? 'galaxy');
      if (entry.closed) { scene.dispose(); return; }
      if (scene.object) {
        scene.object.name = place.id;
        scene.object.visible = false; // until its shaders are ready, so it never holds up a frame
        layer.scene.add(scene.object);
        await view.compile(layer);
      }
      await scene.ready;
      if (entry.closed) { scene.object?.removeFromParent(); scene.dispose(); return; }
      Object.assign(entry, { scene, layer, sinceSeconds: 0 });
    }).catch((error) => console.error(`${place.name} could not be drawn.`, error)).finally(() => { entry.loading = null; });
  }

  function close(entry) {
    entry.closed = true;
    live.delete(entry.place.id);
    if (!entry.scene) return;
    entry.scene.object?.removeFromParent();
    entry.scene.dispose();
  }

  events.on('settings:changed', ({ key }) => {
    if (key === 'quality') for (const entry of [...live.values()]) close(entry); // the next frame opens them again
  });

  return {
    /** What a scene says about itself right now, or null. */
    accuracyOf: (place) => live.get(place.id)?.scene?.accuracy ?? null,
    /** The live scene of a place, for tools, or null. */
    sceneOf: (id) => live.get(id)?.scene ?? null,
    /** True while a scene that is wanted is not ready yet. */
    get loading() { return [...live.values()].some(({ loading }) => loading); },
    /** True while a scene is drawn that costs as much as the Milky Way itself. */
    get crowded() { return [...live.values()].some(({ scene }) => scene?.heavy?.()); },
    /** Nothing here is drawn until the next update. */
    hide() { for (const { scene } of live.values()) if (scene?.object) scene.object.visible = false; },
    update(frame) {
      const { position, speedKmS, trip, targetId } = flight.state;
      chosen = { id: targetId, seconds: targetId === chosen.id ? chosen.seconds + frame.dt : 0 };
      for (const place of atlas.places) {
        if (!place.scene || !place.drawn) continue;
        const km = distanceKm(position, place.position);
        // Of the galaxies beyond our own, only one is drawn in full (src/universe/islands.js).
        const isIsland = place.extragalactic && place.kind === 'galaxy';
        // Through the telescope a place is as good as near, and is made and shown the way it looks from there.
        const { telescope } = flight.state;
        const inLens = !isIsland && telescope?.placeId === place.id;
        const reach = isIsland ? (ctx.universe?.islands.wants(place) ? Infinity : 0) : reachKm(place);
        const headed = trip?.targetId === place.id || (targetId === place.id && chosen.seconds > CHOSEN_SECONDS) || inLens;
        const entry = live.get(place.id);
        if (!entry) {
          if (headed || (km < reach && (isIsland || speedKmS * PASSING_SECONDS < reach))) open(place);
          continue;
        }
        if (km >= reach * KEEP && !headed) { close(entry); continue; }
        const { scene, layer } = entry;
        if (!scene) continue;
        entry.sinceSeconds += frame.dt;
        if (scene.object) {
          scene.object.visible = true;
          view.place(scene.object, place.position, layer.name);
        }
        const cameraKm = distanceKm(view.cameraPosition(), place.position);
        const nearKm = cameraKm / (telescope?.power ?? 1); // how near it seems
        scene.update({ frame, km: cameraKm, nearKm, radii: nearKm / place.radiusKm, shownSeconds: entry.sinceSeconds, share: isIsland ? ctx.universe.islands.shareOf(place) : 1 });
      }
    },
  };
}

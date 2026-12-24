// Everything beyond the solar system, except the star field and Gaia's map (src/sky/).
// See "The galaxy" in CLAUDE.md for who owns what in here.

import { LIGHT_SPEED_KM_S } from '../core/units.js';
import { createExtents } from './extents.js';
import { createMilkyWay } from './milky-way/index.js';
import { createNoise } from './noise.js';
import { createScenes } from './scenes.js';
import { createSuns } from './stars/suns.js';

const SETTLE_SECONDS = 4; // let the first page finish loading before getting the galaxy ready
const NOISE_SLICES = 4; // of 64, each frame

export function createGalaxy(ctx) {
  const { view, atlas, flight } = ctx;
  const noise = createNoise(view.renderer);
  ctx.noise = noise.texture; // for scenes: a repeating block of 3D noise, see noise.js
  const milkyWay = createMilkyWay(ctx, noise);
  const suns = createSuns(ctx);
  const scenes = createScenes(ctx);
  const extents = createExtents(ctx, scenes);
  // The title film draws its own galaxy.
  ctx.events.on('title:started', () => { milkyWay.hide(); suns.hide(); scenes.hide(); });
  let settled = 0;
  let noiseCompiled = null;
  let spaceCompiled = false;

  /** One small piece of work a frame, so the model is ready long before the ship needs it. */
  function prepare() {
    if (!noiseCompiled) {
      noiseCompiled = { done: false };
      noise.compile().catch(() => {}).finally(() => { noiseCompiled.done = true; });
    }
    if (!noiseCompiled.done) return;
    if (!noise.ready) noise.step(NOISE_SLICES);
    else if (!milkyWay.ready) milkyWay.prepare();
    else if (!spaceCompiled) {
      spaceCompiled = true;
      view.compile(view.getLayer('sky')).catch(() => {});
      view.compile(view.getLayer('space')).catch(() => {});
    }
  }

  return {
    milkyWay,
    /** True while there is nothing to do but wait for a scene to be made. */
    get waiting() { return !flight.state.trip && scenes.loading; },
    /** How true a place looks right now. @returns {{label: string, note: string}} */
    accuracyOf: (place) => scenes.accuracyOf(place) ?? { label: place.label, note: place.note },
    sceneOf: (id) => scenes.sceneOf(id),
    /** What can be seen of a nebula or region: `{ position, wide, high }`, or null while that is not known. See extents.js. */
    extentOf: (place) => extents.of(place),
    /** Settles when the galaxy and every scene now wanted can be drawn. For pictures and checks. */
    async whenReady() {
      while (!milkyWay.ready) {
        prepare();
        await new Promise((resolve) => { setTimeout(resolve, 0); });
      }
      while (scenes.loading) {
        await new Promise((resolve) => { setTimeout(resolve, 0); });
      }
    },
    update(frame) {
      const { state } = flight;
      const lyFromHome = atlas.lyFromHome(view.cameraPosition());
      settled += frame.dt;
      const leaving = state.speedKmS > LIGHT_SPEED_KM_S * 1e5 || lyFromHome > 0.01 || atlas.get(state.targetId ?? 'sun').galactic;
      if (settled > SETTLE_SECONDS || leaving) prepare();
      milkyWay.update(lyFromHome, { crowded: scenes.crowded });
      suns.update(frame);
      scenes.update(frame);
      extents.update(frame);
    },
  };
}


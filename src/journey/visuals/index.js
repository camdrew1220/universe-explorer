// What only The Last Journey shows. Each part reads how strong it is from `journey.lights`
// (../timeline.js) and where the ship is, and draws into the `universe` layer, or over everything.
//
//   past.js     the universe as seen from Earth: farther is older
//   wall.js     the oldest light from far off, a sphere around home
//   mist.js     the same from close by: a cloud to fly through and to look back at; crossing.js is its math
//   home.js     home as one warm point of light, and the waves that lead the eye to it
//   beyond.js   the place behind the wall; a scene of the place `edge`, see src/galaxy/scenes.js
//   curtain.js  the dark between two moments, when a part is skipped or motion is reduced

import { createCurtain } from './curtain.js';
import { createHome } from './home.js';
import { createMist } from './mist.js';
import { createPast } from './past.js';
import { createWall } from './wall.js';

export function createVisuals(ctx) {
  const layer = ctx.view.getLayer('universe');
  const past = createPast(ctx);
  const wall = createWall(ctx);
  const mist = createMist(ctx);
  const home = createHome(ctx);
  const curtain = createCurtain(ctx.view, mist.beforeShip);
  layer.scene.add(past.object, wall.object, mist.object, home.object);
  ctx.events.on('settings:changed', ({ key }) => { if (key === 'quality') { past.applyQuality(); mist.applyQuality(); } });
  const prepared = mist.prepare();

  return {
    whenReady: () => prepared,
    update(frame, journey) {
      past.update(frame, journey);
      wall.update(journey);
      home.update(journey);
      mist.update(journey, home.tint);
      curtain.update(journey.dark);
    },
  };
}

// What only The Last Journey shows. Each part reads how strong it is from `journey.lights`
// (../timeline.js) and where the ship is, and draws into the `universe` layer, or over everything.
//
//   past.js     the universe as seen from Earth: farther is older
//   wall.js     the oldest light, from inside, within and beyond, and home as one point of light
//   beyond.js   the place behind the wall; a scene of the place `edge`, see src/galaxy/scenes.js
//   curtain.js  the dark between two moments, when a part is skipped or motion is reduced

import { createCurtain } from './curtain.js';
import { createPast } from './past.js';
import { createWall } from './wall.js';

export function createVisuals(ctx) {
  const layer = ctx.view.getLayer('universe');
  const past = createPast(ctx);
  const wall = createWall(ctx);
  const curtain = createCurtain(ctx.view);
  layer.scene.add(past.object, wall.object);
  ctx.events.on('settings:changed', ({ key }) => { if (key === 'quality') past.applyQuality(); });

  return {
    update(frame, journey) {
      past.update(frame, journey);
      wall.update(frame, journey);
      curtain.update(journey.dark);
    },
  };
}

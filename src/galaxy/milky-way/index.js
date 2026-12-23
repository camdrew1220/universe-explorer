// The Milky Way beyond the reach of Gaia's map and the star catalog: a 3D model of the
// whole galaxy, and the stars around the ship that no catalog lists.

import { mapShare } from '../../sky/handover.js';
import { createLocalStars } from './local-stars.js';
import { createVolume } from './volume.js';

const STARS_FROM_LY = 3; // nearer home than this, no filled-in star could be bright enough to see

export function createMilkyWay(ctx, noise) {
  const { view, settings, events, sky } = ctx;
  const { scene } = view.getLayer('sky');
  let volume;
  let stars;
  let compiled = null;

  function build() {
    volume = createVolume(ctx, noise);
    stars = createLocalStars(ctx);
    stars.points.visible = false;
    scene.add(volume.overlay, stars.points);
    compiled = null;
  }
  function clear() {
    scene.remove(volume.overlay, stars.points);
    volume.dispose();
    stars.dispose();
  }
  build();
  events.on('settings:changed', ({ key }) => {
    if (key !== 'quality') return;
    clear();
    build();
  });

  return {
    label: 'modeled',
    note: 'We live inside the Milky Way, so nobody has ever seen it from outside. Its size, bar, arms and dust '
      + 'follow what we have measured from here. Where each cloud and cluster lies is filled in.',
    get ready() { return volume.ready; },
    /** Get the model ready a little at a time. Called every frame until it is. */
    prepare() {
      if (!compiled) {
        const mine = { done: false };
        compiled = mine;
        volume.compile().catch(() => {}).finally(() => { mine.done = true; });
      } else if (compiled.done) volume.step();
    },
    /** For tools/galaxy.mjs: the model alone, wherever the camera is. */
    compare() {
      scene.children.find(({ name }) => name === 'milky-way').visible = false;
      volume.update({ share: 1, brightness: sky.dimming });
    },
    hide() { volume.overlay.visible = false; stars.points.visible = false; },
    update(lyFromHome) {
      volume.update({ share: 1 - mapShare(lyFromHome), brightness: sky.dimming });
      stars.points.visible = lyFromHome > STARS_FROM_LY;
      if (stars.points.visible) stars.update({ brightness: 0.5 + 0.5 * sky.dimming });
    },
  };
}

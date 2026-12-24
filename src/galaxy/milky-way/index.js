// The Milky Way beyond the reach of Gaia's map and the star catalog: a 3D model of the
// whole galaxy, and the stars around the ship that no catalog lists.

import { mapShare } from '../../sky/handover.js';
import { createLocalStars } from './local-stars.js';
import { createSparks } from './sparks.js';
import { createVolume } from './volume.js';

const STARS_FROM_LY = 3; // nearer home than this, no filled-in star could be bright enough to see

export function createMilkyWay(ctx, noise) {
  const { view, settings, events, sky } = ctx;
  const { scene } = view.getLayer('sky');
  let volume;
  let stars;
  let sparks;
  let compiled = null;

  function build() {
    volume = createVolume(ctx, noise);
    stars = createLocalStars(ctx);
    stars.points.visible = false;
    sparks = createSparks(ctx, volume.map);
    scene.add(volume.overlay, sparks.points, stars.points);
    compiled = null;
  }
  function clear() {
    scene.remove(volume.overlay, sparks.points, stars.points);
    volume.dispose();
    sparks.dispose();
    stars.dispose();
  }
  build();
  /** @param share 0 to 1, how much of the galaxy's light is this model's */
  function show(share, how) {
    volume.update({ share, brightness: sky.dimming, ...how });
    sparks.points.visible = volume.overlay.visible;
    if (sparks.points.visible) sparks.update({ exposure: volume.exposure });
  }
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
    get mapTarget() { return volume.target; },
    /** The painted disk, for anything that has to know where its dust is. */
    get map() { return volume.map; },
    /** 0 to 1: how much of the galaxy is so small that src/universe/ draws it, among all the others. */
    get spotShare() { return volume.spotShare; },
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
      show(1);
    },
    hide() { volume.update({ share: 0 }); sparks.points.visible = false; stars.points.visible = false; },
    /** @param how `crowded` and `once`, see volume.js */
    update(lyFromHome, how) {
      show(1 - mapShare(lyFromHome), how);
      stars.points.visible = lyFromHome > STARS_FROM_LY;
      if (stars.points.visible) stars.update({ brightness: 0.5 + 0.5 * sky.dimming });
    },
  };
}

// Everything behind the solar system, plus how the lens reacts to bright light.

import { getQuality } from '../engine/quality.js';
import { createMilkyWay } from './milky-way.js';
import { createStars } from './stars.js';
import { createSkyPost } from './post.js';
import { litSkyShare, sunVisibility } from './sun-visibility.js';

export function createSky(ctx) {
  const { view, system, settings, events } = ctx;
  const { scene } = view.getLayer('sky');
  const milkyWay = createMilkyWay(view.renderer);
  const stars = createStars(ctx);
  scene.add(milkyWay.mesh, stars.points);

  const post = createSkyPost();
  const applyQuality = () => post.setBloom(getQuality(settings).bloom);
  const showMilkyWay = () => milkyWay.show(getQuality(settings).textureSize);
  applyQuality();
  view.setPost(post);
  events.on('settings:changed', ({ key }) => {
    if (key !== 'quality') return;
    applyQuality();
    showMilkyWay().catch((error) => console.warn('The sharper Milky Way did not load:', error.message));
  });

  const sun = system.get('sun');
  const others = system.bodies.filter((body) => body !== sun);

  // A missing file leaves that part of the sky black; the rest still works.
  const ready = Promise.allSettled([showMilkyWay(), stars.ready]).then((results) => {
    for (const { reason } of results) if (reason) console.error('The sky is incomplete.', reason);
  });

  return {
    /** Settles when the star catalog and Milky Way map are on screen. */
    ready,
    accuracy: Object.freeze({
      label: 'real',
      note: 'Every star is in its measured place, with its measured color and brightness order. '
        + 'The Milky Way is the added light of 1.8 billion stars measured by Gaia. Its warm and cool '
        + 'tones follow the measured colors. Both are shown much brighter than your eyes would see '
        + 'them next to a sunlit planet.',
    }),
    /** The title sequence passes `stars` and `glare` (0 to 1) to turn down the sky and the Sun's glare. */
    update(frame, { stars: starShare = 1, glare = 1 } = {}) {
      const sunRelative = view.relativeKm(sun.position);
      const blockers = others.map((body) => ({ relative: view.relativeKm(body.position), radiusKm: body.radiusKm }));
      const visible = sunVisibility({ relative: sunRelative, radiusKm: sun.radiusKm }, blockers);

      const spot = view.project(sun.position, sun.radiusKm);
      const { width, height, pixelRatio } = view.size;
      const radius = Math.min(spot.radiusPx, height * 4) / height;
      const x = spot.x / width;
      const y = 1 - spot.y / height;
      // Fade as the Sun leaves the frame. Up close, let its surface show.
      const outside = Math.max(0, Math.abs(x - 0.5) - 0.5, Math.abs(y - 0.5) - 0.5);
      const inView = spot.inFront ? Math.max(0, 1 - outside / 0.35) ** 2 : 0;
      const strength = visible * inView / (1 + (radius * 9) ** 2);
      post.setSun({ x, y, radius, strength: strength * glare });

      // Bright things in view make faint ones harder to see.
      let lit = 0;
      for (const { relative, radiusKm } of blockers) lit += litSkyShare(relative, radiusKm, sunRelative);
      const dimming = (1 - 0.65 * visible * inView) / (1 + 5 * lit);
      milkyWay.update(dimming * starShare);
      stars.update((0.5 + 0.5 * dimming) * starShare, pixelRatio);
    },
  };
}

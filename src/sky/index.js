// Everything behind the solar system, plus how the lens reacts to bright light.

import { distanceKm } from '../core/frames.js';
import { getQuality } from '../engine/quality.js';
import { SUN_LOOKS } from '../galaxy/stars/sun-looks.js';
import { sunMagnitude } from '../worlds/brightness.js';
import { glareShare, glowThrough, mapShare } from './handover.js';
import { createMilkyWay } from './milky-way.js';
import { createSkyPost } from './post.js';
import { glareTint } from './star-catalog.js';
import { createStars } from './stars.js';
import { litSkyShare, sunVisibility } from './sun-visibility.js';

const AT_HOME = Object.freeze({
  label: 'real',
  note: 'Every star is in its measured place, with its measured color and brightness order. '
    + 'The Milky Way is the added light of 1.8 billion stars measured by Gaia. Its warm and cool '
    + 'tones follow the measured colors. Both are shown much brighter than your eyes would see '
    + 'them next to a sunlit planet.',
});
const AWAY = Object.freeze({
  label: 'modeled',
  note: 'The 118,000 cataloged stars are in their measured places. About one in thirty is too far away for a good '
    + 'measurement, so its distance is an estimate. Stars too faint to see from Earth, and the Milky Way '
    + 'around you, are filled in from what is known of the galaxy.',
});
const AWAY_LY = 20; // where filled-in stars begin to show
const WHITE = [1, 1, 1];
const ADAPT_SECONDS = 0.3; // how slowly faint things come back once a bright one is out of view

export function createSky(ctx) {
  const { view, atlas, settings, events, sunlight } = ctx;
  const { scene } = view.getLayer('sky');
  const milkyWay = createMilkyWay(ctx);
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

  const sun = atlas.get('sun');
  const tints = new Map(atlas.stars.map((star) => [star.id, star === sun ? WHITE : glareTint(star.star.kelvin, SUN_LOOKS[star.id]?.glare)]));
  let lyFromHome = 0;
  let dimming = 1;
  let eye = null; // the part of it that takes time, like an eye getting used to the light
  events.on('flight:jumped', () => { eye = null; });

  // A missing file leaves that part of the sky black; the rest still works.
  const report = (results) => {
    for (const { reason } of results) if (reason) console.error('The sky is incomplete.', reason);
  };
  const ready = Promise.allSettled([showMilkyWay(), stars.ready]).then(report);
  const allReady = Promise.allSettled([ready, stars.distancesReady]).then(report);

  return {
    /** Settles when the star catalog and Milky Way map are on screen. */
    ready,
    /** Settles when the stars also have their distances, for pictures taken away from home. */
    allReady,
    get accuracy() { return lyFromHome > AWAY_LY ? AWAY : AT_HOME; },
    /** How much faint things are dimmed by bright ones in view, 0 to 1. For the galaxy, which updates next. */
    get dimming() { return dimming; },
    /** The title sequence passes `stars` and `glare` (0 to 1) to turn down the sky and the Sun's glare. */
    update(frame, { stars: starShare = 1, glare = 1 } = {}) {
      lyFromHome = atlas.lyFromHome(view.cameraPosition());
      const { star, lead } = sunlight.source;
      const starRelative = view.relativeKm(star.position);
      const blockers = atlas.solidsIn(star.position.frame).filter((body) => body !== star)
        .map((body) => ({ relative: view.relativeKm(body.position), radiusKm: body.radiusKm }));
      const visible = sunVisibility({ relative: starRelative, radiusKm: star.radiusKm }, blockers);

      const spot = view.project(star.position, star.radiusKm);
      const { width, height, pixelRatio } = view.size;
      const radius = Math.min(spot.radiusPx, height * 4) / height;
      const x = spot.x / width;
      const y = 1 - spot.y / height;
      // Fade as the star leaves the frame. Up close, let its surface show.
      const outside = Math.max(0, Math.abs(x - 0.5) - 0.5, Math.abs(y - 0.5) - 0.5);
      const inView = spot.inFront ? Math.max(0, 1 - outside / 0.35) ** 2 : 0;
      // From far away it is only a star, and stops dazzling.
      const magnitude = sunMagnitude(distanceKm(view.cameraPosition(), star.position)) - 2.5 * Math.log10(star.star?.luminosity ?? 1);
      const dazzle = visible * inView * glareShare(magnitude) * lead; // beside a pair, it passes from one to the other
      post.setSun({ x, y, radius, strength: (dazzle / (1 + (radius * 9) ** 2)) * glare, tint: tints.get(star.id) });

      // Bright things in view make faint ones harder to see.
      let lit = 0;
      for (const { relative, radiusKm } of blockers) lit += litSkyShare(relative, radiusKm, starRelative);
      const wanted = (1 - 0.65 * dazzle) / (1 + 5 * lit);
      eye = eye === null ? wanted : wanted + (eye - wanted) * Math.exp(-frame.dt / ADAPT_SECONDS);
      dimming = eye * starShare;
      const { power = 1 } = ctx.flight.state.telescope ?? {};
      milkyWay.update(dimming * mapShare(lyFromHome) * glowThrough(power));
      stars.update((0.5 * starShare + 0.5 * dimming), pixelRatio, power);
    },
  };
}
